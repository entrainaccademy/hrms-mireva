import { Schema, model, Types } from "mongoose";

export const PAYSLIP_STATUSES = ["draft", "published"] as const;
export type PayslipStatus = (typeof PAYSLIP_STATUSES)[number];

interface PayslipLineItem {
  name: string;
  amount: number;
}

export interface PayslipDoc {
  _id: Types.ObjectId;
  employee: Types.ObjectId;
  month: number;
  year: number;
  earnings: PayslipLineItem[];
  grossEarnings: number;
  lopDays: number;
  lopAmount: number;
  deductions: PayslipLineItem[];
  totalDeductions: number;
  netPay: number;
  status: PayslipStatus;
  generatedBy: Types.ObjectId;
  generatedAt: Date;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const lineItemSchema = new Schema<PayslipLineItem>(
  {
    name: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const payslipSchema = new Schema<PayslipDoc>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true, min: 2000 },
    earnings: { type: [lineItemSchema], default: [] },
    grossEarnings: { type: Number, required: true, min: 0 },
    lopDays: { type: Number, default: 0, min: 0 },
    lopAmount: { type: Number, default: 0, min: 0 },
    deductions: { type: [lineItemSchema], default: [] },
    totalDeductions: { type: Number, required: true, min: 0 },
    netPay: { type: Number, required: true, min: 0 },
    status: { type: String, enum: PAYSLIP_STATUSES, default: "draft" },
    generatedBy: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    generatedAt: { type: Date, default: Date.now },
    publishedAt: { type: Date },
  },
  { timestamps: true },
);

payslipSchema.index({ employee: 1, month: 1, year: 1 }, { unique: true });

export const Payslip = model<PayslipDoc>("Payslip", payslipSchema);
