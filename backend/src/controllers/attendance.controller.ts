import type { Request, Response } from "express";
import { Types } from "mongoose";
import { Attendance } from "../models/attendance.model";
import { Workplace, type WorkplaceDoc } from "../models/workplace.model";
import { Employee } from "../models/employee.model";
import { distanceMeters } from "../utils/geo.util";
import { verifyAttendanceFace } from "../utils/face-verification.util";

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
  const { latitude, longitude, selfie } = req.body as { latitude: number; longitude: number; selfie: string };

  const nearest = await findNearestWorkplace(latitude, longitude);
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

  const face = await verifyAttendanceFace(employeeId, selfie);
  if (!face.ok) { res.status(face.status).json({ code: face.code, message: face.message }); return; }

  const now = new Date();
  const [startHour, startMinute] = workplace.shiftStartTime.split(":").map(Number);
  const [nowHour, nowMinute] = istTimeOfDay(now).split(":").map(Number);
  const isLate = nowHour * 60 + nowMinute > startHour * 60 + startMinute + workplace.graceMinutes;

  const checkIn = { at: now, latitude, longitude, selfieUrl: selfie, distanceMeters: Math.round(distance), withinRadius, workplace: workplace._id, workplaceName: workplace.name };
  const attendance = existing
    ? await Attendance.findByIdAndUpdate(existing._id, { checkIn, isLate }, { new: true, runValidators: true })
    : await Attendance.create({ employee: employeeId, date, checkIn, isLate });

  res.status(201).json({ attendance });
}

export async function checkOut(req: Request, res: Response) {
  const employeeId = req.auth!.employeeId;
  const { latitude, longitude, selfie } = req.body as { latitude: number; longitude: number; selfie: string };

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

  const face = await verifyAttendanceFace(employeeId, selfie);
  if (!face.ok) { res.status(face.status).json({ code: face.code, message: face.message }); return; }

  const now = new Date();
  attendance.checkOut = { at: now, latitude, longitude, selfieUrl: selfie, distanceMeters: Math.round(distance), withinRadius, workplace: workplace._id, workplaceName: workplace.name };
  attendance.workingHours = Math.round(((now.getTime() - attendance.checkIn.at.getTime()) / 3_600_000) * 100) / 100;
  await attendance.save();

  res.json({ attendance });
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
  const { employee, department, status, from, to } = req.query as Record<string, string>;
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
  if (department) {
    employeeIds = (await Employee.find({ department }).distinct("_id")).map(String);
    filter.employee = employee ?? { $in: employeeIds };
  }

  const attendance = await Attendance.find(filter)
    .populate({ path: "employee", select: "firstName lastName employeeId department designation", populate: [{ path: "department", select: "name" }, { path: "designation", select: "title" }] })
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
}
