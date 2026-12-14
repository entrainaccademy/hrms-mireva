import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine(
  (value) => !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value,
  "Invalid date",
);

export const createLeaveTypeSchema = z.object({
  name: z.string().trim().min(1).max(80),
  isPaid: z.boolean().default(true),
});

export const updateLeaveTypeSchema = createLeaveTypeSchema.partial().extend({ isActive: z.boolean().optional() });

export const createLeaveRequestSchema = z.object({
  leaveType: objectId,
  startDate: dateOnly,
  endDate: dateOnly,
  startSession: z.enum(["forenoon", "afternoon"]).optional(),
  endSession: z.enum(["forenoon", "afternoon"]).optional(),
  reason: z.string().trim().min(1).max(1000),
}).refine((data) => data.endDate >= data.startDate, { path: ["endDate"], message: "End date must be on or after start date" })
  .refine((data) => data.startDate !== data.endDate || !data.startSession || !data.endSession, { path: ["endSession"], message: "Choose only one half-day option for a single date" });

export const decideLeaveRequestSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  reviewNote: z.string().trim().max(500).optional(),
});
