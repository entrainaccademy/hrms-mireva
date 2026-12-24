import type { Request, Response } from "express";
import { Types } from "mongoose";
import { Attendance } from "../models/attendance.model";
import { AttendanceRequest } from "../models/attendance-request.model";
import { Workplace, type WorkplaceDoc } from "../models/workplace.model";
import { Employee } from "../models/employee.model";
import { Shift, type ShiftDoc } from "../models/shift.model";
import { distanceMeters } from "../utils/geo.util";
import { findEmployeeIdsWithPermission, notifyEmployees } from "../utils/push.util";
import { emitToEmployee, emitToPermission } from "../realtime/socket";
import { logAudit } from "../utils/audit.util";

const REQUEST_WINDOW_DAYS = 7;
const isAttendanceAdmin = (permissions?: readonly string[]) => !!permissions?.includes("MANAGE_ATTENDANCE");

function dateLabel(date: Date) {
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function istTimeToUtc(dateOnly: Date, time: string): Date {
  const [hour, minute] = time.split(":").map(Number);
  return new Date(dateOnly.getTime() + (hour * 60 + minute - 330) * 60_000);
}

function istDateOnly(at: Date = new Date()): Date {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(at)
      .map((part) => [part.type, part.value]),
  );
  return new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00.000Z`);
}

function istTimeOfDay(at: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
}

async function findNearestWorkplace(latitude: number, longitude: number): Promise<{ workplace: WorkplaceDoc; distance: number } | null> {
  const workplaces = await Workplace.find({ isActive: true });
  if (workplaces.length === 0) return null;
  let nearest = { workplace: workplaces[0], distance: distanceMeters(latitude, longitude, workplaces[0].latitude, workplaces[0].longitude) };
  for (const workplace of workplaces.slice(1)) {
    const distance = distanceMeters(latitude, longitude, workplace.latitude, workplace.longitude);
    if (distance < nearest.distance) nearest = { workplace, distance };
  }
  return nearest;
}

export async function checkIn(req: Request, res: Response) {
  const employeeId = req.auth!.employeeId;
  const { latitude, longitude } = req.body as { latitude: number; longitude: number };

  const [nearest, employee] = await Promise.all([
    findNearestWorkplace(latitude, longitude),
    Employee.findById(employeeId).populate("shift"),
  ]);
  if (!nearest) {
    res.status(400).json({ message: "No workplace location has been configured yet. Ask an admin to set one up." });
    return;
  }

  const date = istDateOnly();
  const existing = await Attendance.findOne({ employee: employeeId, date });
  if (existing?.checkIn) {
    res.status(409).json({ message: "You have already checked in today" });
    return;
  }

  const { workplace, distance } = nearest;
  const withinRadius = distance <= workplace.radiusMeters;
  if (!withinRadius) {
    res.status(403).json({ message: `You are ${Math.round(distance)}m away from ${workplace.name}. Move within ${workplace.radiusMeters}m to check in.` });
    return;
  }

  const shift = employee?.shift as unknown as ShiftDoc | undefined;
  const shiftStartTime = shift?.startTime ?? workplace.shiftStartTime;
  const graceMinutes = shift?.graceMinutes ?? workplace.graceMinutes;

  const now = new Date();
  const [startHour, startMinute] = shiftStartTime.split(":").map(Number);
  const [nowHour, nowMinute] = istTimeOfDay(now).split(":").map(Number);
  const isLate = nowHour * 60 + nowMinute > startHour * 60 + startMinute + graceMinutes;

  const checkIn = { at: now, latitude, longitude, distanceMeters: Math.round(distance), withinRadius, workplace: workplace._id, workplaceName: workplace.name };
  const shiftFields = { shift: shift?._id, shiftName: shift?.name };
  const attendance = existing
    ? await Attendance.findByIdAndUpdate(existing._id, { checkIn, isLate, ...shiftFields }, { new: true, runValidators: true })
    : await Attendance.create({ employee: employeeId, date, checkIn, isLate, ...shiftFields });

  res.status(201).json({ attendance });
  emitToEmployee(employeeId, "attendance:updated", { action: "check-in", attendance });
  emitToPermission("MANAGE_ATTENDANCE", "attendance:updated", { action: "check-in", attendance });
}

export async function checkOut(req: Request, res: Response) {
  const employeeId = req.auth!.employeeId;
  const { latitude, longitude } = req.body as { latitude: number; longitude: number };

  const nearest = await findNearestWorkplace(latitude, longitude);
  if (!nearest) {
    res.status(400).json({ message: "No workplace location has been configured yet. Ask an admin to set one up." });
    return;
  }

  const date = istDateOnly();
  const attendance = await Attendance.findOne({ employee: employeeId, date });
  if (!attendance?.checkIn) {
    res.status(409).json({ message: "You haven't checked in today" });
    return;
  }
  if (attendance.checkOut) {
    res.status(409).json({ message: "You have already checked out today" });
    return;
  }

  const { workplace, distance } = nearest;
  const withinRadius = distance <= workplace.radiusMeters;
  if (!withinRadius) {
    res.status(403).json({ message: `You are ${Math.round(distance)}m away from ${workplace.name}. Move within ${workplace.radiusMeters}m to check out.` });
    return;
  }

  const now = new Date();
  attendance.checkOut = { at: now, latitude, longitude, distanceMeters: Math.round(distance), withinRadius, workplace: workplace._id, workplaceName: workplace.name };
  attendance.workingHours = Math.round(((now.getTime() - attendance.checkIn.at.getTime()) / 3_600_000) * 100) / 100;
  await attendance.save();

  res.json({ attendance });
  emitToEmployee(employeeId, "attendance:updated", { action: "check-out", attendance });
  emitToPermission("MANAGE_ATTENDANCE", "attendance:updated", { action: "check-out", attendance });
}

export async function createAttendanceRequest(req: Request, res: Response) {
  const employeeId = req.auth!.employeeId;
  const employee = await Employee.findById(employeeId);
  if (!employee || employee.employmentStatus !== "active") {
    res.status(403).json({ message: "Only active employees can request an attendance correction" });
    return;
  }

  const { date: dateStr, checkInTime, checkOutTime, reason } = req.body as { date: string; checkInTime?: string; checkOutTime?: string; reason: string };
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  const today = istDateOnly();
  if (date > today) {
    res.status(400).json({ message: "You cannot request attendance for a future date" });
    return;
  }
  const oldestAllowed = new Date(today);
  oldestAllowed.setUTCDate(oldestAllowed.getUTCDate() - REQUEST_WINDOW_DAYS);
  if (date < oldestAllowed) {
    res.status(403).json({ message: `Attendance requests can only be made for the last ${REQUEST_WINDOW_DAYS} days` });
    return;
  }

  const existing = await AttendanceRequest.exists({ employee: employeeId, date, status: "pending" });
  if (existing) {
    res.status(409).json({ message: "You already have a pending attendance request for this date" });
    return;
  }

  const attendanceRequest = await AttendanceRequest.create({ employee: employeeId, date, checkInTime, checkOutTime, reason });
  res.status(201).json({ attendanceRequest });

  emitToEmployee(employeeId, "attendance:updated", { action: "request-created", attendanceRequest });
  emitToPermission("MANAGE_ATTENDANCE", "attendance:updated", { action: "request-created", attendanceRequest });
  findEmployeeIdsWithPermission("MANAGE_ATTENDANCE")
    .then((approverIds) => notifyEmployees(approverIds.filter((id) => id !== employeeId), {
      title: "Attendance correction request",
      body: `${employee.firstName} ${employee.lastName} requested an attendance correction for ${dateLabel(date)}.`,
      data: { type: "attendance-request", attendanceRequestId: attendanceRequest._id.toString() },
    }))
    .catch(() => {});
}

export async function listAttendanceRequests(req: Request, res: Response) {
  const filter: Record<string, unknown> = {};
  if (!isAttendanceAdmin(req.auth?.permissions) || req.query.scope === "mine") filter.employee = req.auth!.employeeId;
  else if (req.query.scope === "approvals") filter.employee = { $ne: req.auth!.employeeId };
  if (typeof req.query.status === "string" && ["pending", "approved", "rejected", "cancelled"].includes(req.query.status)) filter.status = req.query.status;
  const attendanceRequests = await AttendanceRequest.find(filter)
    .populate({ path: "employee", select: "firstName lastName employeeId designation", populate: { path: "designation", select: "title" } })
    .populate("reviewedBy", "firstName lastName")
    .sort({ createdAt: -1 });
  res.json({ attendanceRequests });
}

export async function decideAttendanceRequest(req: Request, res: Response) {
  const attendanceRequest = await AttendanceRequest.findById(req.params.id);
  if (!attendanceRequest) {
    res.status(404).json({ message: "Attendance request not found" });
    return;
  }
  if (attendanceRequest.status !== "pending") {
    res.status(409).json({ message: "Only pending requests can be reviewed" });
    return;
  }

  const { decision, reviewNote } = req.body as { decision: "approved" | "rejected"; reviewNote?: string };
  if (decision === "approved") {
    const existing = await Attendance.findOne({ employee: attendanceRequest.employee, date: attendanceRequest.date });
    const update: Record<string, unknown> = {};
    if (attendanceRequest.checkInTime) update.checkIn = { at: istTimeToUtc(attendanceRequest.date, attendanceRequest.checkInTime), source: "manual" };
    if (attendanceRequest.checkOutTime) {
      // A check-out time that is numerically <= the check-in time means the shift crossed midnight
      // (e.g. in 13:00, out 01:00) — resolve it to the next calendar day so working hours come out positive.
      const crossesMidnight = !!attendanceRequest.checkInTime && attendanceRequest.checkOutTime <= attendanceRequest.checkInTime;
      const checkOutDate = crossesMidnight ? new Date(attendanceRequest.date.getTime() + 86_400_000) : attendanceRequest.date;
      update.checkOut = { at: istTimeToUtc(checkOutDate, attendanceRequest.checkOutTime), source: "manual" };
    }

    const attendance = existing
      ? await Attendance.findByIdAndUpdate(existing._id, update, { new: true, runValidators: true })
      : await Attendance.create({ employee: attendanceRequest.employee, date: attendanceRequest.date, ...update });

    if (attendance?.checkIn && attendance?.checkOut) {
      attendance.workingHours = Math.round(((attendance.checkOut.at.getTime() - attendance.checkIn.at.getTime()) / 3_600_000) * 100) / 100;
      await attendance.save();
    }
  }

  attendanceRequest.status = decision;
  attendanceRequest.reviewNote = reviewNote;
  attendanceRequest.reviewedBy = new Types.ObjectId(req.auth!.employeeId);
  attendanceRequest.reviewedAt = new Date();
  await attendanceRequest.save();
  res.json({ attendanceRequest });

  const employeeIdStr = attendanceRequest.employee.toString();
  const action = attendanceRequest.status === "approved" ? "request-approved" : "request-rejected";
  emitToEmployee(employeeIdStr, "attendance:updated", { action, attendanceRequest });
  emitToPermission("MANAGE_ATTENDANCE", "attendance:updated", { action, attendanceRequest });
  notifyEmployees([employeeIdStr], {
    title: attendanceRequest.status === "approved" ? "Attendance request approved" : "Attendance request rejected",
    body: `Your attendance request for ${dateLabel(attendanceRequest.date)} was ${attendanceRequest.status}${reviewNote ? `: ${reviewNote}` : "."}`,
    data: { type: "attendance-request-decision", attendanceRequestId: attendanceRequest._id.toString() },
  }).catch(() => {});

  const requester = await Employee.findById(attendanceRequest.employee).select("firstName lastName employeeId");
  const requesterLabel = requester ? `${requester.firstName} ${requester.lastName ?? ""}`.trim() || requester.employeeId : "Unknown";
  logAudit(req, {
    category: "attendance",
    action: "attendance_request.decide",
    targetType: "AttendanceRequest",
    targetId: attendanceRequest._id.toString(),
    targetLabel: requesterLabel,
    description: `${attendanceRequest.status === "approved" ? "Approved" : "Rejected"} attendance correction request for ${requesterLabel} (${dateLabel(attendanceRequest.date)})`,
  });
}

export async function cancelAttendanceRequest(req: Request, res: Response) {
  const attendanceRequest = await AttendanceRequest.findById(req.params.id);
  if (!attendanceRequest) {
    res.status(404).json({ message: "Attendance request not found" });
    return;
  }
  if (attendanceRequest.employee.toString() !== req.auth!.employeeId) {
    res.status(403).json({ message: "You can only cancel your own requests" });
    return;
  }
  if (attendanceRequest.status !== "pending") {
    res.status(409).json({ message: "Only pending requests can be cancelled" });
    return;
  }
  attendanceRequest.status = "cancelled";
  await attendanceRequest.save();
  res.json({ attendanceRequest });

  emitToEmployee(req.auth!.employeeId, "attendance:updated", { action: "request-cancelled", attendanceRequest });
  emitToPermission("MANAGE_ATTENDANCE", "attendance:updated", { action: "request-cancelled", attendanceRequest });
}

export async function getMyAttendance(req: Request, res: Response) {
  const employeeId = req.auth!.employeeId;
  const { from, to } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { employee: employeeId };
  if (from || to) {
    filter.date = {};
    if (from) (filter.date as Record<string, Date>).$gte = istDateOnly(new Date(from));
    if (to) (filter.date as Record<string, Date>).$lte = istDateOnly(new Date(to));
  }
  const attendance = await Attendance.find(filter).sort({ date: -1 }).limit(60);
  res.json({ attendance });
}

export async function listAttendance(req: Request, res: Response) {
  const { employee, designation, status, from, to } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = {};
  if (employee) filter.employee = employee;
  if (from || to) {
    filter.date = {};
    if (from) (filter.date as Record<string, Date>).$gte = istDateOnly(new Date(from));
    if (to) (filter.date as Record<string, Date>).$lte = istDateOnly(new Date(to));
  } else {
    filter.date = istDateOnly();
  }
  if (status === "late") filter.isLate = true;
  if (status === "not-checked-out") filter.checkOut = { $exists: false };

  let employeeIds: string[] | undefined;
  if (designation) {
    employeeIds = (await Employee.find({ designation }).distinct("_id")).map(String);
    filter.employee = employee ?? { $in: employeeIds };
  }

  const attendance = await Attendance.find(filter)
    .populate({ path: "employee", select: "firstName lastName employeeId designation", populate: [{ path: "designation", select: "title" }] })
    .sort({ date: -1, "checkIn.at": -1 });

  res.json({ attendance });
}

export async function correctAttendance(req: Request, res: Response) {
  const attendance = await Attendance.findById(req.params.id);
  if (!attendance) {
    res.status(404).json({ message: "Attendance record not found" });
    return;
  }
  const { field, value, reason } = req.body as { field: "checkIn" | "checkOut"; value: Date; reason: string };
  const punch = attendance[field];
  if (!punch) {
    res.status(400).json({ message: `No ${field === "checkIn" ? "check-in" : "check-out"} recorded for this day yet` });
    return;
  }
  attendance.corrections.push({ field, previousValue: punch.at, newValue: value, reason, correctedBy: new Types.ObjectId(req.auth!.employeeId), correctedAt: new Date() });
  punch.at = value;
  if (attendance.checkIn && attendance.checkOut) {
    attendance.workingHours = Math.round(((attendance.checkOut.at.getTime() - attendance.checkIn.at.getTime()) / 3_600_000) * 100) / 100;
  }
  await attendance.save();
  res.json({ attendance });

  const employeeIdStr = attendance.employee.toString();
  emitToEmployee(employeeIdStr, "attendance:updated", { action: "corrected", attendance });
  emitToPermission("MANAGE_ATTENDANCE", "attendance:updated", { action: "corrected", attendance });

  const owner = await Employee.findById(attendance.employee).select("firstName lastName employeeId");
  const ownerLabel = owner ? `${owner.firstName} ${owner.lastName ?? ""}`.trim() || owner.employeeId : "Unknown";
  logAudit(req, {
    category: "attendance",
    action: "attendance.correct",
    targetType: "Attendance",
    targetId: attendance._id.toString(),
    targetLabel: ownerLabel,
    description: `Corrected ${field === "checkIn" ? "check-in" : "check-out"} for ${ownerLabel} on ${dateLabel(attendance.date)}: ${reason}`,
  });
}
