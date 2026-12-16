import { Schema, model, Types } from "mongoose";

export interface DesignationDoc {
  _id: Types.ObjectId;
  title: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const designationSchema = new Schema<DesignationDoc>(
  {
    title: { type: String, required: true, trim: true, unique: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Designation = model<DesignationDoc>("Designation", designationSchema);
