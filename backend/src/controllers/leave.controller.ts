import type { Request, Response } from "express";
import { Types } from "mongoose";
import { Employee } from "../models/employee.model";
import { LeaveRequest } from "../models/leave-request.model";
import { LeaveType } from "../models/leave-type.model";
import { findEmployeeIdsWithPermission, notifyEmployees } from "../utils/push.util";
import { emitToEmployee, emitToPermission } from "../realtime/socket";
import { logAudit } from "../utils/audit.util";

const isAdmin = (permissions?: readonly string[]) => !!permissions?.includes("APPROVE_LEAVE");
const dayMs = 24 * 60 * 60 * 1000;
const calendarDays = (start: Date, end: Date) => Math.round((end.getTime() - start.getTime()) / dayMs) + 1;

export async function listLeaveTypes(_req: Request, res: Response) {
  const leaveTypes = await LeaveType.find().sort({ name: 1 });
  res.json({ leaveTypes });
}

export async function createLeaveType(req: Request, res: Response) {
  if (await LeaveType.exists({ name: { $regex: `^${req.body.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } })) {
    res.status(409).json({ message: "A leave type with this name already exists" });
    return;
  }
  const leaveType = await LeaveType.create(req.body);
  res.status(201).json({ leaveType });
}

export async function updateLeaveType(req: Request, res: Response) {
  if (req.body.name && await LeaveType.exists({ _id: { $ne: req.params.id }, name: { $regex: `^${req.body.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } })) {
    res.status(409).json({ message: "A leave type with this name already exists" });
    return;
  }
  const leaveType = await LeaveType.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!leaveType) { res.status(404).json({ message: "Leave type not found" }); return; }
  res.json({ leaveType });
}

export async function deleteLeaveType(req: Request, res: Response) {
  const leaveType = await LeaveType.findById(req.params.id);
  if (!leaveType) { res.status(404).json({ message: "Leave type not found" }); return; }
  if (await LeaveRequest.exists({ leaveType: leaveType._id })) {
    res.status(409).json({ message: "This leave type has requests. Deactivate it instead of deleting it." });
    return;
  }
  await leaveType.deleteOne();
  res.json({ message: "Leave type deleted" });
}

export async function listLeaveRequests(req: Request, res: Response) {
  const filter: Record<string, unknown> = {};
  if (!isAdmin(req.auth?.permissions) || req.query.scope === "mine") filter.employee = req.auth!.employeeId;
  else if (req.query.scope === "approvals") filter.employee = { $ne: req.auth!.employeeId };
  if (typeof req.query.status === "string" && ["pending", "approved", "rejected", "cancelled"].includes(req.query.status)) filter.status = req.query.status;
  const leaveRequests = await LeaveRequest.find(filter)
    .populate({ path: "employee", select: "firstName lastName employeeId email designation", populate: { path: "designation", select: "title" } })
    .populate("leaveType", "name isPaid")
    .populate("reviewedBy", "firstName lastName")
    .sort({ createdAt: -1 });
  res.json({ leaveRequests });
}

export async function createLeaveRequest(req: Request, res: Response) {
  const employeeId = req.auth!.employeeId;
  const employee = await Employee.findById(employeeId);
  if (!employee || employee.employmentStatus !== "active") {
    res.status(403).json({ message: "Only active employees can request leave" });
    return;
  }
  const leaveType = await LeaveType.findById(req.body.leaveType);
  if (!leaveType || !leaveType.isActive) {
    res.status(400).json({ message: "Choose an active leave type" });
    return;
  }
  const startDate = new Date(`${req.body.startDate}T00:00:00.000Z`);
  const endDate = new Date(`${req.body.endDate}T00:00:00.000Z`);
  if (calendarDays(startDate, endDate) > 366) { res.status(400).json({ message: "A leave request cannot exceed 366 days" }); return; }
  const overlap = await LeaveRequest.exists({ employee: employeeId, status: { $in: ["pending", "approved"] }, startDate: { $lte: endDate }, endDate: { $gte: startDate } });
  if (overlap) { res.status(409).json({ message: "You already have a pending or approved request for these dates" }); return; }
  const days = calendarDays(startDate, endDate) - (req.body.startSession ? 0.5 : 0) - (req.body.endSession ? 0.5 : 0);
  const leaveRequest = await LeaveRequest.create({ employee: employeeId, leaveType: leaveType._id, startDate, endDate, startSession: req.body.startSession, endSession: req.body.endSession, days, reason: req.body.reason });
  res.status(201).json({ leaveRequest });

  emitToEmployee(employeeId, "leave:updated", { action: "created", leaveRequest });
  emitToPermission("APPROVE_LEAVE", "leave:updated", { action: "created", leaveRequest });
  findEmployeeIdsWithPermission("APPROVE_LEAVE")
    .then((approverIds) => notifyEmployees(approverIds.filter((id) => id !== employeeId), {
      title: "Leave request to review",
      body: `${employee.firstName} ${employee.lastName} requested leave from ${req.body.startDate} to ${req.body.endDate}.`,
      data: { type: "leave-request", leaveRequestId: leaveRequest._id.toString() },
    }))
    .catch(() => {});
}

export async function decideLeaveRequest(req: Request, res: Response) {
  const leaveRequest = await LeaveRequest.findById(req.params.id);
  if (!leaveRequest) { res.status(404).json({ message: "Leave request not found" }); return; }
  if (leaveRequest.status !== "pending") { res.status(409).json({ message: "Only pending requests can be reviewed" }); return; }
  if (leaveRequest.employee.toString() === req.auth!.employeeId) {
    res.status(403).json({ message: "You cannot approve or reject your own leave request" });
    return;
  }
  if (req.body.decision === "approved") {
    const overlap = await LeaveRequest.exists({ _id: { $ne: leaveRequest._id }, employee: leaveRequest.employee, status: "approved", startDate: { $lte: leaveRequest.endDate }, endDate: { $gte: leaveRequest.startDate } });
    if (overlap) { res.status(409).json({ message: "This employee already has approved leave for these dates" }); return; }
  }
  leaveRequest.status = req.body.decision;
  leaveRequest.reviewNote = req.body.reviewNote;
  leaveRequest.reviewedBy = new Types.ObjectId(req.auth!.employeeId);
  leaveRequest.reviewedAt = new Date();
  await leaveRequest.save();
  res.json({ leaveRequest });

  const employeeIdStr = leaveRequest.employee.toString();
  const action = leaveRequest.status === "approved" ? "approved" : "rejected";
  emitToEmployee(employeeIdStr, "leave:updated", { action, leaveRequest });
  emitToPermission("APPROVE_LEAVE", "leave:updated", { action, leaveRequest });
  notifyEmployees([employeeIdStr], {
    title: leaveRequest.status === "approved" ? "Leave approved" : "Leave declined",
    body: `Your leave request was ${leaveRequest.status}${req.body.reviewNote ? `: ${req.body.reviewNote}` : "."}`,
    data: { type: "leave-decision", leaveRequestId: leaveRequest._id.toString() },
  }).catch(() => {});

  const requester = await Employee.findById(leaveRequest.employee).select("firstName lastName employeeId");
  const requesterLabel = requester ? `${requester.firstName} ${requester.lastName ?? ""}`.trim() || requester.employeeId : "Unknown";
  logAudit(req, {
    category: "leave",
    action: "leave.decide",
    targetType: "LeaveRequest",
    targetId: leaveRequest._id.toString(),
    targetLabel: requesterLabel,
    description: `${leaveRequest.status === "approved" ? "Approved" : "Rejected"} leave request for ${requesterLabel}`,
  });
}

export async function cancelLeaveRequest(req: Request, res: Response) {
  const leaveRequest = await LeaveRequest.findById(req.params.id);
  if (!leaveRequest) { res.status(404).json({ message: "Leave request not found" }); return; }
  if (leaveRequest.employee.toString() !== req.auth!.employeeId) { res.status(403).json({ message: "You can only cancel your own requests" }); return; }
  if (leaveRequest.status !== "pending") { res.status(409).json({ message: "Only pending requests can be cancelled" }); return; }
  leaveRequest.status = "cancelled";
  await leaveRequest.save();
  res.json({ leaveRequest });

  emitToEmployee(req.auth!.employeeId, "leave:updated", { action: "cancelled", leaveRequest });
  emitToPermission("APPROVE_LEAVE", "leave:updated", { action: "cancelled", leaveRequest });
}

export async function deleteLeaveRequest(req: Request, res: Response) {
  const leaveRequest = await LeaveRequest.findById(req.params.id);
  if (!leaveRequest) { res.status(404).json({ message: "Leave request not found" }); return; }
  if (!isAdmin(req.auth?.permissions) && leaveRequest.employee.toString() !== req.auth!.employeeId) { res.status(403).json({ message: "Insufficient permissions" }); return; }
  if (leaveRequest.status === "approved" || leaveRequest.status === "pending") { res.status(409).json({ message: "Only rejected or cancelled requests can be deleted" }); return; }
  const employeeIdStr = leaveRequest.employee.toString();
  await leaveRequest.deleteOne();
  res.json({ message: "Leave request deleted" });

  emitToEmployee(employeeIdStr, "leave:updated", { action: "deleted", leaveRequestId: leaveRequest._id.toString() });
  emitToPermission("APPROVE_LEAVE", "leave:updated", { action: "deleted", leaveRequestId: leaveRequest._id.toString() });
}

