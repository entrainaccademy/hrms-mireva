import { z } from "zod";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

const shiftFieldsSchema = z.object({
  startTime: time,
  endTime: time,
  breakMinutes: z.number().int().min(0).max(1439),
});

export const shiftDetailsSchema = shiftFieldsSchema.refine((data) => {
  const duration = (minutes(data.endTime) - minutes(data.startTime) + 1440) % 1440;
  return duration > 0 && data.breakMinutes < duration;
}, { path: ["breakMinutes"], message: "Break must be shorter than the shift duration, and start and end times must differ" });

export const createShiftSchema = shiftDetailsSchema;
