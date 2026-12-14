import { Schema, model, Types } from "mongoose";

export interface LeaveTypeDoc {
  _id: Types.ObjectId;
  name: string;
  isPaid: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const leaveTypeSchema = new Schema<LeaveTypeDoc>({
  name: { type: String, required: true, trim: true, unique: true },
  isPaid: { type: Boolean, default: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export const LeaveType = model<LeaveTypeDoc>("LeaveType", leaveTypeSchema);
