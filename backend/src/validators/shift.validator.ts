import { z } from "zod";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

const shiftFieldsSchema = z.object({
  name: z.string().trim().min(1),
  startTime: time,
  endTime: time,
  breakMinutes: z.number().int().min(0).max(1439),
  graceMinutes: z.number().int().min(0).max(120).default(10),
});

function validDuration(data: { startTime: string; endTime: string; breakMinutes: number }) {
  const duration = (minutes(data.endTime) - minutes(data.startTime) + 1440) % 1440;
  return duration > 0 && data.breakMinutes < duration;
}

export const createShiftSchema = shiftFieldsSchema.refine(validDuration, {
  path: ["breakMinutes"],
  message: "Break must be shorter than the shift duration, and start and end times must differ",
});

export const updateShiftSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    startTime: time.optional(),
    endTime: time.optional(),
    breakMinutes: z.number().int().min(0).max(1439).optional(),
    graceMinutes: z.number().int().min(0).max(120).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => {
    if (!data.startTime || !data.endTime || data.breakMinutes === undefined) return true;
    return validDuration({ startTime: data.startTime, endTime: data.endTime, breakMinutes: data.breakMinutes });
  }, { path: ["breakMinutes"], message: "Break must be shorter than the shift duration, and start and end times must differ" });
