import { Schema, model, Types } from "mongoose";

export interface FaceEnrollmentDoc {
  employee: Types.ObjectId;
  capture: string;
  status: "pending" | "approved" | "rejected";
  submittedAt: Date;
  reviewedAt?: Date;
  reviewedBy?: Types.ObjectId;
  reviewNote?: string;
}

const schema = new Schema<FaceEnrollmentDoc>({
  employee: { type: Schema.Types.ObjectId, ref: "Employee", required: true, unique: true },
  capture: { type: String, required: true, select: false },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  submittedAt: { type: Date, default: Date.now },
  reviewedAt: Date,
  reviewedBy: { type: Schema.Types.ObjectId, ref: "Employee" },
  reviewNote: { type: String, trim: true },
}, { timestamps: true });

export const FaceEnrollment = model<FaceEnrollmentDoc>("FaceEnrollment", schema);
