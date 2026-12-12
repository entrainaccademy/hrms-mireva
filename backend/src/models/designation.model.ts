import { Schema, model, Types } from "mongoose";

export interface DesignationDoc {
  _id: Types.ObjectId;
  title: string;
  department: Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const designationSchema = new Schema<DesignationDoc>(
  {
    title: { type: String, required: true, trim: true },
    department: { type: Schema.Types.ObjectId, ref: "Department", required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

designationSchema.index({ title: 1, department: 1 }, { unique: true });

export const Designation = model<DesignationDoc>("Designation", designationSchema);
