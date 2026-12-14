import { Schema, model, Types } from "mongoose";

export const LEAVE_STATUSES = ["pending", "approved", "rejected", "cancelled"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];
export type HalfDaySession = "forenoon" | "afternoon";

export interface LeaveRequestDoc {
  _id: Types.ObjectId;
  employee: Types.ObjectId;
  leaveType: Types.ObjectId;
  startDate: Date;
  endDate: Date;
  startSession?: HalfDaySession;
  endSession?: HalfDaySession;
  days: number;
  reason: string;
  status: LeaveStatus;
  reviewNote?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const leaveRequestSchema = new Schema<LeaveRequestDoc>({
  employee: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
  leaveType: { type: Schema.Types.ObjectId, ref: "LeaveType", required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  startSession: { type: String, enum: ["forenoon", "afternoon"] },
  endSession: { type: String, enum: ["forenoon", "afternoon"] },
  days: { type: Number, required: true, min: 0.5 },
  reason: { type: String, required: true, trim: true },
  status: { type: String, enum: LEAVE_STATUSES, default: "pending" },
  reviewNote: { type: String, trim: true },
  reviewedBy: { type: Schema.Types.ObjectId, ref: "Employee" },
  reviewedAt: { type: Date },
}, { timestamps: true });

leaveRequestSchema.index({ employee: 1, startDate: 1, endDate: 1 });

export const LeaveRequest = model<LeaveRequestDoc>("LeaveRequest", leaveRequestSchema);
