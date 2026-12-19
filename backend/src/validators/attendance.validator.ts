import { z } from "zod";

export const punchSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const createWorkplaceSchema = z.object({
  name: z.string().trim().min(1).max(80),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusMeters: z.number().min(10).max(50000),
  shiftStartTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm format"),
  graceMinutes: z.number().min(0).max(120),
});

export const updateWorkplaceSchema = createWorkplaceSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const correctionSchema = z.object({
  field: z.enum(["checkIn", "checkOut"]),
  value: z.coerce.date(),
  reason: z.string().trim().min(1).max(500),
});

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine(
  (value) => !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value,
  "Invalid date",
);
const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm format");
const optionalTimeOfDay = z.preprocess((value) => (value === "" || value === null ? undefined : value), timeOfDay.optional());

export const createAttendanceRequestSchema = z.object({
  date: dateOnly,
  checkInTime: optionalTimeOfDay,
  checkOutTime: optionalTimeOfDay,
  reason: z.string().trim().min(5).max(500),
})
  .refine((data) => data.checkInTime ?? data.checkOutTime, { path: ["checkInTime"], message: "Provide a check-in time, a check-out time, or both" });
// No ordering check between checkInTime and checkOutTime: shifts can cross midnight, so a check-out
// time that is numerically earlier than the check-in time (e.g. in 13:00, out 01:00) is still valid —
// it just means check-out fell on the next calendar day. See decideAttendanceRequest for how that's resolved.

export const decideAttendanceRequestSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  reviewNote: z.string().trim().max(500).optional(),
});
