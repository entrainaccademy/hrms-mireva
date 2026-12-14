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

- `POST /api/auth/login` — body `{ "email": "...", "password": "..." }`. Returns `{ token, employee }` on success. `employee` here is a small summary (id, employeeId, name, email, role) — not the full profile.
- Login fails (`401`) if the email/password is wrong, **or if the employee's account is not `active`** (deactivated employees cannot log in at all, on any client).
- Store the returned `token` and send it as `Authorization: Bearer <token>` on every other request.
- **Tokens expire** — default 8 hours (`JWT_EXPIRES_IN` on the backend, admin-configurable, so don't hardcode "8h" anywhere in your app — just handle a `401` from any endpoint by sending the user back to login). **There is no refresh-token endpoint.** When a token expires, the user has to log in again. Build your app expecting this.
- `GET /api/auth/me` — returns the same small summary for whoever the current token belongs to. Good for a quick "am I still logged in" check on app launch.
- For the full profile (phone, address, bank details, salary, etc.), use `GET /api/employees/{id}` with the id from login/`/auth/me`.
- Every role (`super_admin`, `hr_admin`, `manager`, `accountant`) can use the self-service endpoints below — there's no separate "employee" role. Whoever logs in just sees their own data on self-service endpoints, and admins additionally get access to admin-only endpoints (which your app has no reason to call).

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

## 5. Leave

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

## 6. Payslips

- `GET /api/payslips` — non-admins only ever see their own **published** payslips (drafts are invisible to employees by design — a draft might still change). Optionally filter with `month`/`year` query params.
- `GET /api/payslips/{id}` — full breakdown of one payslip: `earnings` (array of `{name, amount}` — e.g. Basic Pay, HRA, DA — configured per-employee by HR), `grossEarnings`, `deductions` (any fixed per-employee deductions), `lopDays`/`lopAmount` (Loss of Pay, computed from unpaid leave that month), `totalDeductions`, `netPay`.
- There is no PDF-generation endpoint. The admin web app renders a print-friendly HTML view and uses the browser's "print to PDF." If your app needs a downloadable PDF, you'll need to render the same fields into a PDF client-side, or ask the backend team to add a PDF export endpoint — it doesn't exist yet.
- Generating and publishing payslips is entirely admin-driven (done once a month from the web app). Your app is read-only here.

## 7. Employee profile

- `GET /api/employees/{id}` with your own id (from login) gets the full profile: contact info, department/designation (populated objects with names), bank details, salary structure, documents, etc.
- Editing your own profile is **not currently supported by any endpoint** — `PATCH /api/employees/{id}` is admin-only (`super_admin`/`hr_admin`). If "edit my profile" is a requirement for your app, that's new backend work to scope with the backend team, not something you can call today.

## 8. Data model quick reference

These are the shapes you'll actually consume (see `/api-docs.json` for exhaustive schemas):

| Entity | Key fields |
|---|---|
| Employee | `_id`, `employeeId` (e.g. `MIR-0003`), `firstName`, `lastName`, `email`, `role`, `department`, `designation`, `employmentStatus`, `salaryStructure[]` |
| Attendance | `employee`, `date`, `checkIn { at, latitude, longitude, selfieUrl, distanceMeters, withinRadius, workplaceName }`, `checkOut { ... same shape }`, `isLate`, `workingHours`, `corrections[]` |
| LeaveType | `name`, `isPaid`, `isActive` |
| LeaveRequest | `employee`, `leaveType`, `startDate`, `endDate`, `startSession`, `endSession`, `days`, `reason`, `status`, `reviewNote` |
| Payslip | `employee`, `month`, `year`, `earnings[]`, `grossEarnings`, `deductions[]`, `lopDays`, `lopAmount`, `totalDeductions`, `netPay`, `status` (`draft`/`published`) |

## 9. Environment / networking notes

- The backend uses a **single** `CORS_ORIGIN` value (one origin, not a list). This matters only if your app is a web/PWA client calling the API directly from a browser — a native mobile app isn't subject to CORS at all, so this is a non-issue for a true native/Expo/React Native app. If you *are* building a web client, coordinate with the backend team on `CORS_ORIGIN` before you start hitting a shared environment.
- All requests must be HTTPS once deployed (the admin web app's camera/geolocation features require it too, so the deployed backend will be HTTPS by default via its host).
- Request bodies are JSON, capped at 2MB total (the selfie is the only thing close to that limit — stay well under).

## 10. What is explicitly out of scope / not built yet

So you don't spend time investigating things that don't exist:

- No push notification endpoints.
- No refresh tokens — re-login on expiry.
- No profile self-edit endpoint.
- No PDF generation endpoint for payslips.
- No shift/schedule assignment endpoints beyond a single global shift schedule (shift *management* exists for admins, but there's no per-employee "my shift today" endpoint yet).
- No multi-workplace selection — there's one workplace right now, matched automatically by nearest distance.
- No document upload endpoint for employees (document upload exists as a data field on Employee but has no working upload UI/API yet, even on the admin side).

If any of these turn out to be required for your app, flag it back to the backend team — they're known gaps, not things you missed.
