import { Schema, model, Types } from "mongoose";

export interface WorkplaceDoc {
  _id: Types.ObjectId;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  shiftStartTime: string;
  graceMinutes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const workplaceSchema = new Schema<WorkplaceDoc>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    radiusMeters: { type: Number, required: true, min: 10, max: 50000 },
    shiftStartTime: { type: String, required: true, default: "09:30" },
    graceMinutes: { type: Number, required: true, default: 10, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Workplace = model<WorkplaceDoc>("Workplace", workplaceSchema);
