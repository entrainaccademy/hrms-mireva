import { z } from "zod";

const selfie = z
  .string()
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Invalid photo format")
  .max(1_500_000);

export const enrollmentSchema = z.object({ capture: selfie });
export const reviewEnrollmentSchema = z.object({ decision: z.enum(["approved", "rejected"]), reviewNote: z.string().trim().max(500).optional() });

export const punchSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  selfie,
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
