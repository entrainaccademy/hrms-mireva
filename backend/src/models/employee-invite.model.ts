import { Schema, model, Types } from "mongoose";
import { GENDERS, type Gender } from "./employee.model";

export const EMPLOYEE_INVITE_STATUSES = ["pending", "submitted", "completed", "cancelled"] as const;
export type EmployeeInviteStatus = (typeof EMPLOYEE_INVITE_STATUSES)[number];

interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

interface BankDetails {
  accountHolderName: string;
  accountNumber: string;
  bankName: string;
  ifscCode: string;
}

interface PreviousExperience {
  company: string;
  jobTitle: string;
  startDate?: Date;
  endDate?: Date;
  description?: string;
}

interface SubmittedData {
  phone?: string;
  dateOfBirth?: Date;
  gender?: Gender;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  aadhaarNumber?: string;
  panNumber?: string;
  photoUrl?: string;
  emergencyContact?: EmergencyContact;
  bankDetails?: BankDetails;
  previousExperience?: PreviousExperience[];
}

export interface EmployeeInviteDoc {
  _id: Types.ObjectId;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  tokenHash: string;
  status: EmployeeInviteStatus;
  expiresAt: Date;
  submittedData?: SubmittedData;
  submittedAt?: Date;
  createdBy: Types.ObjectId;
  completedBy?: Types.ObjectId;
  employee?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const emergencyContactSchema = new Schema<EmergencyContact>(
  {
    name: { type: String, required: true, trim: true },
    relationship: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const bankDetailsSchema = new Schema<BankDetails>(
  {
    accountHolderName: { type: String, required: true, trim: true },
    accountNumber: { type: String, required: true, trim: true },
    bankName: { type: String, required: true, trim: true },
    ifscCode: { type: String, required: true, trim: true, uppercase: true },
  },
  { _id: false },
);

const previousExperienceSchema = new Schema<PreviousExperience>(
  {
    company: { type: String, required: true, trim: true },
    jobTitle: { type: String, required: true, trim: true },
    startDate: { type: Date },
    endDate: { type: Date },
    description: { type: String, trim: true },
  },
  { _id: false },
);

const submittedDataSchema = new Schema<SubmittedData>(
  {
    phone: { type: String, trim: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: GENDERS },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },
    aadhaarNumber: { type: String, trim: true },
    panNumber: { type: String, trim: true, uppercase: true },
    photoUrl: { type: String },
    emergencyContact: emergencyContactSchema,
    bankDetails: bankDetailsSchema,
    previousExperience: { type: [previousExperienceSchema], default: [] },
  },
  { _id: false },
);

const employeeInviteSchema = new Schema<EmployeeInviteDoc>(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    tokenHash: { type: String, required: true, select: false },
    status: { type: String, enum: EMPLOYEE_INVITE_STATUSES, default: "pending" },
    expiresAt: { type: Date, required: true },
    submittedData: submittedDataSchema,
    submittedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    completedBy: { type: Schema.Types.ObjectId, ref: "Employee" },
    employee: { type: Schema.Types.ObjectId, ref: "Employee" },
  },
  { timestamps: true },
);

employeeInviteSchema.index({ tokenHash: 1 }, { unique: true });
employeeInviteSchema.index({ email: 1, status: 1 });

export const EmployeeInvite = model<EmployeeInviteDoc>("EmployeeInvite", employeeInviteSchema);
