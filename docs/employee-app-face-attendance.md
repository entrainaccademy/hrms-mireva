# Employee app: face attendance handoff

## First-time enrollment

1. After sign-in, call `GET /api/attendance/face-enrollment/me` with the employee bearer token. It returns `{ enrollment: null }` or an object with `status` (`pending`, `approved`, `rejected`), `submittedAt`, `reviewedAt`, and `reviewNote`.
2. If there is no enrollment, or the previous request was rejected, show a camera-only enrollment screen. Guide the employee to face the camera in good light. Capture a clear JPEG, PNG, or WebP image. Do not expose a gallery or file picker.
3. Send `{ "capture": "data:image/jpeg;base64,..." }` to `POST /api/attendance/face-enrollment/me`. The image must be under the API's 1.5 MB encoded limit. A successful request returns status `pending`.
4. Show “Awaiting HR approval” until an administrator verifies the employee **in person** and approves the enrollment. A rejected enrollment can be resubmitted. An approved enrollment can only be replaced after HR resets it.

## Daily attendance

1. Once enrollment is approved, request camera and location permissions at check-in and check-out. Capture a fresh selfie with the camera. Do not allow gallery upload.
2. Send `{ "latitude": number, "longitude": number, "selfie": "data:image/jpeg;base64,..." }` to `POST /api/attendance/check-in` or `POST /api/attendance/check-out`.
3. Show the server response. `403` may mean outside the workplace, no approved enrollment, failed liveness, or a face mismatch. `503` means the verification service is unavailable or not configured; do not mark attendance locally as successful. `409` means the punch is already recorded or check-in is missing.
4. Use `GET /api/attendance/me` for the employee's attendance history.

## Face verification integration

The HRMS backend does **not** currently include a face recognition or liveness engine. It calls a server-to-server verifier configured with `FACE_VERIFY_URL` and `FACE_VERIFY_TOKEN`. The verifier receives `{ referenceImage, captureImage }` and must return JSON `{ "live": true|false, "match": true|false }`. The backend accepts a punch only when both are exactly `true`. If the verifier is absent, fails, or returns anything else, attendance is rejected.

Before launch, choose a verifier with independently tested liveness and face-match performance, connect its server-side API, and test printed-photo, screen-replay, low-light, and genuine employee cases. A still-image API alone cannot prove that the app captured a live face; the mobile team and verifier must agree on a trusted capture session or SDK that resists replay and API injection. The present enrollment request is an **admin-attended identity check**, not automated liveness proof.

The enrollment capture is sensitive biometric reference material. Keep it out of analytics and logs, restrict access to HR administrators, define a retention/deletion policy, and obtain the necessary employee notice and consent before production use.
