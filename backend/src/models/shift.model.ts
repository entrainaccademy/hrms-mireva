import { Schema, model, Types } from "mongoose";

export interface ShiftDoc {
  _id: Types.ObjectId;
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  graceMinutes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const shiftSchema = new Schema<ShiftDoc>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    breakMinutes: { type: Number, required: true, min: 0 },
    graceMinutes: { type: Number, required: true, default: 10, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Shift = model<ShiftDoc>("Shift", shiftSchema);
