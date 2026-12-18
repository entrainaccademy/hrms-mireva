import { Schema, model, Types } from "mongoose";

export interface DesignationDoc {
  _id: Types.ObjectId;
  title: string;
  department?: Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const designationSchema = new Schema<DesignationDoc>(
  {
    title: { type: String, required: true, trim: true, unique: true },
    department: { type: Schema.Types.ObjectId, ref: "Department" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Designation = model<DesignationDoc>("Designation", designationSchema);
