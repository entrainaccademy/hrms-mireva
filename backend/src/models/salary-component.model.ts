import { Schema, model, Types } from "mongoose";

export const SALARY_COMPONENT_CATEGORIES = ["earning", "deduction"] as const;
export type SalaryComponentCategory = (typeof SALARY_COMPONENT_CATEGORIES)[number];

export interface SalaryComponentDoc {
  _id: Types.ObjectId;
  name: string;
  category: SalaryComponentCategory;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const salaryComponentSchema = new Schema<SalaryComponentDoc>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    category: { type: String, enum: SALARY_COMPONENT_CATEGORIES, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const SalaryComponent = model<SalaryComponentDoc>("SalaryComponent", salaryComponentSchema);

const DEFAULT_COMPONENTS: { name: string; category: SalaryComponentCategory }[] = [
  { name: "Basic Pay", category: "earning" },
  { name: "Dearness Allowance (DA)", category: "earning" },
  { name: "House Rent Allowance (HRA)", category: "earning" },
  { name: "Leave Travel Allowance (LTA)", category: "earning" },
  { name: "Special Allowance", category: "earning" },
];

export async function ensureDefaultSalaryComponents(): Promise<void> {
  for (const component of DEFAULT_COMPONENTS) {
    await SalaryComponent.updateOne({ name: component.name }, { $setOnInsert: component }, { upsert: true });
  }
}
