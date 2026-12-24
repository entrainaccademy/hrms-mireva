import type { Request, Response } from "express";
import { Shift, type ShiftDoc } from "../models/shift.model";
import { Employee } from "../models/employee.model";
import { logAudit } from "../utils/audit.util";

const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

function withSummary(shift: ShiftDoc) {
  const durationMinutes = (minutes(shift.endTime) - minutes(shift.startTime) + 1440) % 1440;
  return {
    ...(shift as unknown as Record<string, unknown>),
    durationMinutes,
    workMinutes: durationMinutes - shift.breakMinutes,
    crossesMidnight: minutes(shift.endTime) < minutes(shift.startTime),
  };
}

export async function listShifts(req: Request, res: Response) {
  const { includeInactive } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = includeInactive === "true" ? {} : { isActive: true };
  const shifts = await Shift.find(filter).sort({ startTime: 1 });
  res.json({ shifts: shifts.map((shift) => withSummary(shift.toObject())) });
}

export async function createShift(req: Request, res: Response) {
  const shift = await Shift.create(req.body);
  res.status(201).json({ shift: withSummary(shift.toObject()) });

  logAudit(req, {
    category: "shift",
    action: "shift.create",
    targetType: "Shift",
    targetId: shift._id.toString(),
    targetLabel: shift.name,
    description: `Created shift "${shift.name}"`,
  });
}

export async function getShift(req: Request, res: Response) {
  const shift = await Shift.findById(req.params.id);
  if (!shift) {
    res.status(404).json({ message: "Shift not found" });
    return;
  }
  res.json({ shift: withSummary(shift.toObject()) });
}

export async function updateShift(req: Request, res: Response) {
  const shift = await Shift.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!shift) {
    res.status(404).json({ message: "Shift not found" });
    return;
  }
  res.json({ shift: withSummary(shift.toObject()) });

  logAudit(req, {
    category: "shift",
    action: "shift.update",
    targetType: "Shift",
    targetId: shift._id.toString(),
    targetLabel: shift.name,
    description: `Updated shift "${shift.name}"`,
  });
}

export async function deactivateShift(req: Request, res: Response) {
  const shift = await Shift.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true },
  );
  if (!shift) {
    res.status(404).json({ message: "Shift not found" });
    return;
  }
  res.json({ shift: withSummary(shift.toObject()) });

  logAudit(req, {
    category: "shift",
    action: "shift.deactivate",
    targetType: "Shift",
    targetId: shift._id.toString(),
    targetLabel: shift.name,
    description: `Deactivated shift "${shift.name}"`,
  });
}

export async function permanentlyDeleteShift(req: Request, res: Response) {
  const shift = await Shift.findById(req.params.id);
  if (!shift) { res.status(404).json({ message: "Shift not found" }); return; }
  if (await Employee.exists({ shift: shift._id })) {
    res.status(409).json({ message: "Remove this shift from employees before deleting it" });
    return;
  }
  const shiftName = shift.name;
  const shiftId = shift._id.toString();
  await shift.deleteOne();
  res.json({ message: "Shift deleted" });

  logAudit(req, {
    category: "shift",
    action: "shift.delete",
    targetType: "Shift",
    targetId: shiftId,
    targetLabel: shiftName,
    description: `Permanently deleted shift "${shiftName}"`,
  });
}
