import { Schema, model, Types } from "mongoose";

export const ATTENDANCE_REQUEST_STATUSES = ["pending", "approved", "rejected", "cancelled"] as const;
export type AttendanceRequestStatus = (typeof ATTENDANCE_REQUEST_STATUSES)[number];

export interface AttendanceRequestDoc {
  _id: Types.ObjectId;
  employee: Types.ObjectId;
  date: Date;
  checkInTime?: string;
  checkOutTime?: string;
  reason: string;
  status: AttendanceRequestStatus;
  reviewNote?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceRequestSchema = new Schema<AttendanceRequestDoc>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    date: { type: Date, required: true },
    checkInTime: { type: String, trim: true },
    checkOutTime: { type: String, trim: true },
    reason: { type: String, required: true, trim: true },
    status: { type: String, enum: ATTENDANCE_REQUEST_STATUSES, default: "pending" },
    reviewNote: { type: String, trim: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "Employee" },
    reviewedAt: { type: Date },
  },
  { timestamps: true },
);

attendanceRequestSchema.index({ employee: 1, date: 1 });

export const AttendanceRequest = model<AttendanceRequestDoc>("AttendanceRequest", attendanceRequestSchema);
