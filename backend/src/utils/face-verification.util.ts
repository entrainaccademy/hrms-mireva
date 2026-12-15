import { FaceEnrollment } from "../models/face-enrollment.model";

export type FaceVerificationResult = { ok: true } | { ok: false; status: number; code: "FACE_ENROLLMENT_REQUIRED" | "FACE_VERIFIER_NOT_CONFIGURED" | "FACE_VERIFIER_UNAVAILABLE" | "FACE_VERIFIER_INVALID_RESPONSE" | "FACE_LIVENESS_FAILED" | "FACE_MISMATCH"; message: string };

export async function verifyAttendanceFace(employeeId: string, capture: string): Promise<FaceVerificationResult> {
  const enrollment = await FaceEnrollment.findOne({ employee: employeeId, status: "approved" }).select("capture");
  if (!enrollment) return { ok: false, status: 403, code: "FACE_ENROLLMENT_REQUIRED", message: "Approved face enrollment is required before marking attendance" };

  const url = process.env.FACE_VERIFY_URL;
  const token = process.env.FACE_VERIFY_TOKEN;
  if (!url || !token) return { ok: false, status: 503, code: "FACE_VERIFIER_NOT_CONFIGURED", message: "Face verification is not configured. Contact HR." };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ referenceImage: enrollment.capture, captureImage: capture }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return { ok: false, status: 503, code: "FACE_VERIFIER_UNAVAILABLE", message: "Face verification is temporarily unavailable" };
    const result: unknown = await response.json();
    if (!result || typeof result !== "object" || !("live" in result) || !("match" in result) || typeof result.live !== "boolean" || typeof result.match !== "boolean") {
      return { ok: false, status: 503, code: "FACE_VERIFIER_INVALID_RESPONSE", message: "Face verification returned an invalid result" };
    }
    if (!result.live) return { ok: false, status: 403, code: "FACE_LIVENESS_FAILED", message: "Live face check failed. Please retry with the camera." };
    if (!result.match) return { ok: false, status: 403, code: "FACE_MISMATCH", message: "Face did not match the approved enrollment. Please retry or contact HR." };
    return { ok: true };
  } catch {
    return { ok: false, status: 503, code: "FACE_VERIFIER_UNAVAILABLE", message: "Face verification is temporarily unavailable" };
  }
}
