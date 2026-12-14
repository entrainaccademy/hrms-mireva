import { Schema, model, Types } from "mongoose";

export interface ShiftDoc {
  _id: Types.ObjectId;
  key: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  createdAt: Date;
  updatedAt: Date;
}

const shiftSchema = new Schema<ShiftDoc>({
  key: { type: String, required: true, unique: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  breakMinutes: { type: Number, required: true, min: 0 },
}, { timestamps: true });

export const Shift = model<ShiftDoc>("Shift", shiftSchema);
