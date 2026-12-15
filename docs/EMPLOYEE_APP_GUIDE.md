# Mireva HRMS — Employee App Integration Guide

This document is for the team building the employee-facing app (mobile or otherwise). It explains what Mireva HRMS is, what already exists, what your app is expected to do, and exactly how to talk to the backend API. The canonical, always-up-to-date API reference is the live Swagger docs — this document is the narrative explanation around it.

## 1. What this project is

Mireva HRMS is an HR system for Mireva Café with two sides:

- **Admin web app** (built, in this repo, `src/`) — a Next.js app used by HR/admin staff to manage employees, departments, leave approvals, payroll, payslips, and to review attendance. This is done.
- **Employee app** (not built — this is your team's job) — the app regular employees use day-to-day: checking in/out for attendance, applying for leave, and viewing their own payslips. It talks to the same backend API as the admin web app.

There is one shared backend (`backend/`, Express + TypeScript + MongoDB) that serves both. You are not building a new backend — you are building a client against the existing one.

## 2. API reference (source of truth)

The backend serves live OpenAPI/Swagger docs:

- **Interactive UI:** `<backend-url>/api-docs`
- **Raw JSON spec** (import into Postman, Insomnia, or codegen): `<backend-url>/api-docs.json`

All business endpoints are mounted under `/api`, e.g. `<backend-url>/api/auth/login`. In local dev that's `http://localhost:5000/api/...`. In production it will be whatever Render URL the admin team gives you (currently being deployed — ask them for the live URL and update your app's base URL config accordingly; do not hardcode `localhost`).

Every endpoint in the spec is tagged with which roles can call it. For your app, the ones that matter are called out below.

## 3. Authentication

- `POST /api/auth/login` — body `{ "email": "...", "password": "..." }`. Returns `{ token, refreshToken, employee }` on success. `employee` here is a small summary (id, employeeId, name, email, role, `accessRole`, `permissions`) — not the full profile.
- Login fails (`401`) if the email/password is wrong, **or if the employee's account is not `active`** (deactivated employees cannot log in at all, on any client).
- Store `token` and send it as `Authorization: Bearer <token>` on every other request.
- **Access tokens expire** — default 8 hours (admin-configurable). **Refresh tokens now exist**: `POST /api/auth/refresh` with `{ "refreshToken": "..." }` returns a new `{ token, refreshToken }` pair. The refresh token is single-use and rotates on every call — always persist the *new* `refreshToken` you get back, discard the old one. It's valid for 30 days from issuance. If `/auth/refresh` itself returns `401`, the refresh token is expired/invalid/already used — send the user back to login.
- `POST /api/auth/logout` with `{ "refreshToken": "..." }` (optional body) revokes that refresh token server-side. Call this when the user explicitly logs out, and also unregister their push token first (see §11).
- `GET /api/auth/me` — returns the same small summary for whoever the current token belongs to. Good for a quick "am I still logged in" check on app launch.
- `PATCH /api/auth/me` — **self profile edit now exists**: body `{ firstName, lastName, email, phone }` (all required by the validator — send the current values for fields you aren't changing).
- `PATCH /api/auth/password` — change your own password: `{ currentPassword, newPassword }`.
- For the full profile (address, bank details, salary, documents, etc.), use `GET /api/employees/{id}` with the id from login/`/auth/me`.
- **Permissions changed from fixed roles to a flexible permission list.** Don't hardcode checks like `role === "hr_admin"` anymore — an admin can now grant any employee a custom set of permissions via an `AccessRole`. Always check `employee.permissions.includes("SOME_PERMISSION")` from the login/`/auth/me` response instead. The permissions relevant to your app: `REQUEST_LEAVE` (can apply for leave), `APPROVE_LEAVE` (can approve/reject others' leave — if present, also show them the "leave requests to review" notifications). Every logged-in employee can use the self-service endpoints below regardless of permissions — permissions only gate admin actions your app has no reason to call.

## 4. Attendance — the core of your app

This is the feature your app exists to drive. Read this section carefully; it encodes real business rules enforced server-side, not just UI conventions.

### 4.1 Rules that are enforced by the backend, not just suggested

- **Selfie must come from a live camera capture at the moment of punching in/out.** There is no "upload from gallery" concept anywhere in this system, by design. Your app should open the camera directly (not a file picker) and capture a frame right there. The backend cannot technically distinguish a live photo from a replayed one, but the product requirement is: camera only, never a file chooser.
- **Location must be the device's live GPS reading at that moment** — never a manually typed lat/lng. Read it right before sending the request, not from a cached value.
- **The backend validates the GPS position server-side.** It finds the nearest configured "workplace" (there's currently just one — Mireva Café's location, configured by an admin) and computes the distance. If the employee is farther than that workplace's configured radius, the request is **rejected with HTTP 403** and a message like `"You are 350m away from Main. Move within 200m to check in."` Your app must surface this message to the user — it's not a bug, it's the geofence doing its job.
- **One check-in and one check-out per employee per calendar day**, where "day" is the Asia/Kolkata calendar date. Calling check-in twice in the same day returns `409 Conflict`. Calling check-out without a check-in, or twice, also returns `409`.
- **Lateness is computed automatically**, not something your app decides. The backend compares the check-in time against the workplace's configured shift-start time + grace-period minutes and sets `isLate` on the record. Your app can just display whatever the server returns.

### 4.2 Endpoints

- `POST /api/attendance/check-in`
- `POST /api/attendance/check-out`

Both take the same body shape:
```json
{
  "latitude": 12.9716,
  "longitude": 77.5946,
  "selfie": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD..."
}
```
- `selfie` must be a base64 **data URL**, `image/jpeg`, `image/png`, or `image/webp`, and under roughly 1.5MB once base64-encoded. Compress/resize client-side before sending — don't send a raw multi-megapixel camera frame.
- Successful check-in returns `201` with the full `attendance` record (including the computed `isLate`, `distanceMeters`, and which workplace matched). Successful check-out returns `200` with `workingHours` now calculated.
- Failure cases to handle in your UI: `400` (no workplace configured at all — tell the user to contact HR), `403` (too far away — show the distance and ask them to get closer), `409` (already punched / punch order wrong).

### 4.3 Viewing your own attendance

- `GET /api/attendance/me?from=YYYY-MM-DD&to=YYYY-MM-DD` — your own last 60 days of attendance (or a date range you specify). Use this to show "today's status" (already checked in? already checked out?) and a history screen.

### 4.4 What your app does *not* need to worry about

- Workplace configuration (location, radius, shift start, grace period) is set by an admin in the web app. Your app only ever reads GPS and sends it — it never needs to know or display the workplace's coordinates.
- Manual corrections to a punch time are an **admin-only** action (`PATCH /api/attendance/{id}/correct`), done from the web app with a mandatory reason. Your app has no "edit my attendance" feature — if an employee punched wrong, they contact HR.
- Multi-location support exists in the backend (an employee is matched to whichever configured workplace is nearest), but right now there is only one workplace. Don't build UI around picking a location.

## 5. Face enrollment — may now block attendance check-in/out

A face-recognition layer has been added on top of attendance. **This is not yet fully working in production** — the backend code exists, but the external face-verification service it depends on isn't deployed/configured yet, so check-in/check-out may currently fail with a `503` and code `FACE_VERIFIER_NOT_CONFIGURED` for any employee with an approved enrollment. Ask the backend team for current status before relying on this in a release build. The flow, once it's live:

1. `GET /api/attendance/face-enrollment/me` — returns `{ enrollment: null }` if the employee has never enrolled, or `{ enrollment: { status, submittedAt, reviewedAt, reviewNote } }` where `status` is `"pending"`, `"approved"`, or `"rejected"`.
2. `POST /api/attendance/face-enrollment/me` — body `{ "capture": "data:image/jpeg;base64,..." }` (same live-camera-only rule as attendance selfies). Submits/resubmits an enrollment for HR review; sets status to `pending`. Returns `409` if already `approved` (ask HR to reset it) or already `pending`.
3. HR reviews it from the web app (approve/reject) — not something your app does.
4. Once `approved`, every `check-in`/`check-out` call additionally runs a face-match + liveness check against the approved enrollment photo. Possible new failure codes on those endpoints (in the JSON error body's `code` field): `FACE_ENROLLMENT_REQUIRED` (403 — employee hasn't been approved yet, direct them to enroll), `FACE_VERIFIER_NOT_CONFIGURED` / `FACE_VERIFIER_UNAVAILABLE` (503 — not your bug, show "try again later / contact HR"), `FACE_LIVENESS_FAILED` / `FACE_MISMATCH` (403 — ask the user to retry the selfie).
5. Build your UI to show enrollment status prominently (e.g., a banner: "Face enrollment pending HR review" / "Face enrollment rejected: resubmit") since an employee can't meaningfully use attendance without an approved enrollment once this is fully live.

## 6. Leave

- `GET /api/leave/types` — list of leave types (e.g. "Casual Leave", "Sick Leave"), each with `isPaid`. Show these as options when an employee requests leave. Inactive types (`isActive: false`) shouldn't be selectable for new requests.
- `POST /api/leave/requests` — apply for leave as the logged-in employee:
  ```json
  {
    "leaveType": "<leaveTypeId>",
    "startDate": "2026-01-15",
    "endDate": "2026-01-16",
    "startSession": "forenoon",
    "endSession": "afternoon",
    "reason": "Family function"
  }
  ```
  `startSession`/`endSession` are optional and only for half-day leave (`"forenoon"` or `"afternoon"`). Dates are plain `YYYY-MM-DD` strings. The backend rejects (`409`) requests that overlap an existing pending/approved request for the same employee.
- `GET /api/leave/requests` — without a `scope` query param, non-admins (everyone your app talks to, effectively) only ever see their own requests. Use this for a "my leave history" screen; filter client-side by `status` (`pending`/`approved`/`rejected`/`cancelled`) if you want tabs.
- `PATCH /api/leave/requests/{id}/cancel` — cancel your own request, but **only while it's still `pending`**. Once HR approves or rejects it, it's locked.
- Approving/rejecting leave is admin-only — not something your app does.
- Business note: a leave type's `isPaid: false` flag means that leave feeds automatically into payroll's "Loss of Pay" calculation for that employee's payslip. Your app doesn't need to do anything about this — just display the leave type name/paid status; payroll handles the rest.

## 7. Payslips

- `GET /api/payslips` — non-admins only ever see their own **published** payslips (drafts are invisible to employees by design — a draft might still change). Optionally filter with `month`/`year` query params.
- `GET /api/payslips/{id}` — full breakdown of one payslip: `earnings` (array of `{name, amount}` — e.g. Basic Pay, HRA, DA — configured per-employee by HR), `grossEarnings`, `deductions` (any fixed per-employee deductions), `lopDays`/`lopAmount` (Loss of Pay, computed from unpaid leave that month), `totalDeductions`, `netPay`.
- **`GET /api/payslips/{id}/pdf` now exists** — streams a ready-made PDF (`Content-Type: application/pdf`, with a `Content-Disposition: attachment` filename). Same ownership rules as `GET /api/payslips/{id}`: owner or admin, and non-admins only for `published` payslips. Use this directly instead of rendering your own PDF.
- Generating and publishing payslips is entirely admin-driven (done once a month from the web app). Your app is read-only here. You'll get a push notification (see §9) when one of your payslips is published.

## 8. Employee profile

- `GET /api/employees/{id}` with your own id (from login) gets the full profile: contact info, department/designation (populated objects with names), bank details, salary structure, documents, etc.
- Self-edit now exists: see `PATCH /api/auth/me` and `PATCH /api/auth/password` in §3.
- **Document upload now exists, self-service:**
  - `POST /api/auth/me/documents` — body `{ "name": "Aadhaar card", "url": "data:application/pdf;base64,..." }`. Accepts JPG/PNG/WebP/PDF as a base64 data URL, under ~1.8MB. Returns the updated `documents` array (each with its own `_id`).
  - `DELETE /api/auth/me/documents/{id}` — removes one of your own uploaded documents by its `_id`.

## 9. Push notifications

- **In-app notification feed** (polling, works today regardless of push setup): `GET /api/notifications` returns `{ notifications: [...], unreadCount }` — your own pending-leave-to-review items (if you have `APPROVE_LEAVE`), decisions on your own leave requests, and upcoming birthdays/anniversaries. `PATCH /api/notifications/read-all`, `PATCH /api/notifications/{key}/read`, `DELETE /api/notifications/{key}` (dismiss) manage per-item state.
- **Real push notifications now exist too**, via Expo's push service (no Firebase/APNs setup needed on your side if you're on Expo):
  1. After login, get the device's Expo push token (`expo-notifications`' `getExpoPushTokenAsync()`), then `POST /api/notifications/devices` with `{ "token": "ExponentPushToken[...]", "platform": "ios" | "android" | "web" }`.
  2. `DELETE /api/notifications/devices/{token}` when the user logs out (call this before `/auth/logout`).
  3. You'll then receive pushes for: a new leave request to review (if you can approve leave), a decision on your own leave request, a payslip being published, and a face-enrollment review decision (§5). Each push's `data` payload has a `type` field (`leave-request`, `leave-decision`, `payslip-published`, `face-enrollment-review`) plus relevant ids — use it to deep-link.
  4. Push delivery is best-effort (fire-and-forget on the backend) — always keep the in-app feed as the source of truth, don't rely on push alone.

## 10. Data model quick reference

These are the shapes you'll actually consume (see `/api-docs.json` for exhaustive schemas):

| Entity | Key fields |
|---|---|
| Employee | `_id`, `employeeId` (e.g. `MIR-0003`), `firstName`, `lastName`, `email`, `role`, `department`, `designation`, `employmentStatus`, `salaryStructure[]` |
| Attendance | `employee`, `date`, `checkIn { at, latitude, longitude, selfieUrl, distanceMeters, withinRadius, workplaceName }`, `checkOut { ... same shape }`, `isLate`, `workingHours`, `corrections[]` |
| LeaveType | `name`, `isPaid`, `isActive` |
| LeaveRequest | `employee`, `leaveType`, `startDate`, `endDate`, `startSession`, `endSession`, `days`, `reason`, `status`, `reviewNote` |
| Payslip | `employee`, `month`, `year`, `earnings[]`, `grossEarnings`, `deductions[]`, `lopDays`, `lopAmount`, `totalDeductions`, `netPay`, `status` (`draft`/`published`) |
| FaceEnrollment | `employee`, `status` (`pending`/`approved`/`rejected`), `submittedAt`, `reviewedAt`, `reviewNote` (no `capture` field in your responses — write-only) |
| Notification (computed, not stored) | `key`, `title`, `description`, `href`, `category` (`leave`/`occasion`), `date`, `read` |

## 11. Environment / networking notes

- The backend uses a **single** `CORS_ORIGIN` value (one origin, not a list). This matters only if your app is a web/PWA client calling the API directly from a browser — a native mobile app isn't subject to CORS at all, so this is a non-issue for a true native/Expo/React Native app. If you *are* building a web client, coordinate with the backend team on `CORS_ORIGIN` before you start hitting a shared environment.
- All requests must be HTTPS once deployed (the admin web app's camera/geolocation features require it too, so the deployed backend will be HTTPS by default via its host).
- Request bodies are JSON, capped at 2MB total (the selfie is the only thing close to that limit — stay well under).

## 12. What is explicitly out of scope / not built yet

So you don't spend time investigating things that don't exist:

- **Face verification is wired up but not yet operational** — see §5. The endpoints exist; the external verifier they call isn't deployed/configured, so check-in/check-out may 503 for anyone with an approved enrollment until that's resolved.
- `GET /api/shifts/schedule` is one global shift for everyone (start/end/break), not per-employee — there's no separate "my shift" endpoint because there's only ever one shift to show. Call that endpoint directly; it's open to any authenticated employee.
- No multi-workplace *selection* in your UI — there's one workplace right now, matched automatically by nearest distance (the backend does support multiple workplaces internally, but only one is configured today).
- No shift rotation/weekly-off assignment per employee.

If any of these turn out to be required for your app, flag it back to the backend team — they're known gaps, not things you missed.
