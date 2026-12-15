import type { Request, Response } from "express";
import { Types } from "mongoose";
import { FaceEnrollment } from "../models/face-enrollment.model";
import { Employee } from "../models/employee.model";
import { sendPushToEmployees } from "../utils/push.util";

export async function myEnrollment(req: Request, res: Response) {
  const enrollment = await FaceEnrollment.findOne({ employee: req.auth!.employeeId }).select("status submittedAt reviewedAt reviewNote").lean();
  res.json({ enrollment: enrollment ?? null });
}

export async function submitEnrollment(req: Request, res: Response) {
  const employee = await Employee.findById(req.auth!.employeeId).select("employmentStatus");
  if (!employee || employee.employmentStatus !== "active") { res.status(403).json({ message: "Employee account is inactive" }); return; }
  const existing = await FaceEnrollment.findOne({ employee: employee._id }).select("status").lean();
  if (existing?.status === "approved") { res.status(409).json({ message: "Face enrollment is already approved. Ask HR to reset it." }); return; }
  if (existing?.status === "pending") { res.status(409).json({ message: "Face enrollment is awaiting HR review" }); return; }
  await FaceEnrollment.findOneAndUpdate({ employee: employee._id }, { $set: { capture: req.body.capture, status: "pending", submittedAt: new Date() }, $unset: { reviewedAt: 1, reviewedBy: 1, reviewNote: 1 } }, { upsert: true, new: true, runValidators: true });
  res.status(201).json({ message: "Enrollment submitted for in-person HR review", status: "pending" });
}

export async function listEnrollments(_req: Request, res: Response) {
  const enrollments = await FaceEnrollment.find().select("status submittedAt reviewedAt reviewNote").populate("employee", "employeeId firstName lastName employmentStatus photoUrl").sort({ submittedAt: -1 }).lean();
  res.json({ enrollments });
}

export async function enrollmentCapture(req: Request, res: Response) {
  if (!Types.ObjectId.isValid(String(req.params.id))) { res.status(400).json({ message: "Invalid employee ID" }); return; }
  const enrollment = await FaceEnrollment.findOne({ employee: req.params.id }).select("capture status");
  if (!enrollment) { res.status(404).json({ message: "Enrollment not found" }); return; }
  res.json({ capture: enrollment.capture, status: enrollment.status });
}

export async function reviewEnrollment(req: Request, res: Response) {
  if (!Types.ObjectId.isValid(String(req.params.id))) { res.status(400).json({ message: "Invalid employee ID" }); return; }
  const { decision, reviewNote } = req.body as { decision: "approved" | "rejected"; reviewNote?: string };
  const enrollment = await FaceEnrollment.findOneAndUpdate({ employee: req.params.id, status: "pending" }, { status: decision, reviewedAt: new Date(), reviewedBy: req.auth!.employeeId, reviewNote: reviewNote ?? "" }, { new: true });
  if (!enrollment) { res.status(404).json({ message: "Pending enrollment not found" }); return; }
  res.json({ status: enrollment.status });

  sendPushToEmployees([String(req.params.id)], {
    title: decision === "approved" ? "Face enrollment approved" : "Face enrollment rejected",
    body: decision === "approved" ? "You can now use face check-in for attendance." : (reviewNote || "Please resubmit your enrollment."),
    data: { type: "face-enrollment-review", status: decision },
  }).catch(() => {});
}

export async function resetEnrollment(req: Request, res: Response) {
  if (!Types.ObjectId.isValid(String(req.params.id))) { res.status(400).json({ message: "Invalid employee ID" }); return; }
  const result = await FaceEnrollment.deleteOne({ employee: req.params.id });
  if (!result.deletedCount) { res.status(404).json({ message: "Enrollment not found" }); return; }
  res.json({ message: "Face enrollment reset" });
}
