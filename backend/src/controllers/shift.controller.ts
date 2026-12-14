import type { Request, Response } from "express";
import { Shift } from "../models/shift.model";

const defaultSchedule = { startTime: "12:00", endTime: "00:00", breakMinutes: 180 };
const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

function summary(schedule: { startTime: string; endTime: string; breakMinutes: number }) {
  const durationMinutes = (minutes(schedule.endTime) - minutes(schedule.startTime) + 1440) % 1440;
  return { startTime: schedule.startTime, endTime: schedule.endTime, breakMinutes: schedule.breakMinutes, durationMinutes, workMinutes: durationMinutes - schedule.breakMinutes, crossesMidnight: minutes(schedule.endTime) < minutes(schedule.startTime) };
}

export async function getShiftSchedule(_req: Request, res: Response) {
  const schedule = await Shift.findOne({ key: "cafe" });
  res.json({ schedule: summary(schedule ?? defaultSchedule) });
}

export async function updateShiftSchedule(req: Request, res: Response) {
  const schedule = await Shift.findOneAndUpdate({ key: "cafe" }, { $set: req.body, $setOnInsert: { key: "cafe" } }, { upsert: true, new: true, runValidators: true });
  res.json({ schedule: summary(schedule) });
}
