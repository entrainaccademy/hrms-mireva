import { Schema, model, Types } from "mongoose";
import bcrypt from "bcryptjs";
import { ROLES, type Role } from "../types/roles";

export const EMPLOYMENT_STATUSES = ["active", "inactive", "terminated", "resigned"] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const GENDERS = ["male", "female", "other"] as const;
export type Gender = (typeof GENDERS)[number];

export const EMPLOYMENT_TYPES = ["full_time", "part_time", "hybrid"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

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

interface SalaryStructureItem {
  component: Types.ObjectId;
  amount: number;
}

interface EmployeeDocument {
  _id: Types.ObjectId;
  name: string;
  url: string;
  uploadedAt: Date;
}

interface PreviousExperience {
  company: string;
  jobTitle: string;
  startDate?: Date;
  endDate?: Date;
  description?: string;
}

export interface EmployeeDoc {
  _id: Types.ObjectId;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  photoUrl?: string;
  passwordHash?: string;
  role: Role;
  accessRole?: Types.ObjectId;
  designation?: Types.ObjectId;
  department?: Types.ObjectId;
  shift?: Types.ObjectId;
  reportingManager?: Types.ObjectId;
  joiningDate: Date;
  employmentStatus: EmploymentStatus;
  gender?: Gender;
  employmentType: EmploymentType;
  emergencyContact?: EmergencyContact;
  bankDetails?: BankDetails;
  salaryStructure: SalaryStructureItem[];
  documents: EmployeeDocument[];
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  previousExperience: PreviousExperience[];
  dateOfBirth?: Date;
  aadhaarNumber?: string;
  panNumber?: string;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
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

const salaryStructureItemSchema = new Schema<SalaryStructureItem>(
  {
    component: { type: Schema.Types.ObjectId, ref: "SalaryComponent", required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const employeeDocumentSchema = new Schema<EmployeeDocument>({
  name: { type: String, required: true, trim: true },
  url: { type: String, required: true },
  uploadedAt: { type: Date, default: Date.now },
});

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

const employeeSchema = new Schema<EmployeeDoc>(
  {
    employeeId: { type: String, required: true, unique: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, default: "", trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    photoUrl: { type: String },
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ROLES, required: true, default: "manager" },
    accessRole: { type: Schema.Types.ObjectId, ref: "AccessRole" },
    designation: { type: Schema.Types.ObjectId, ref: "Designation" },
    department: { type: Schema.Types.ObjectId, ref: "Department" },
    shift: { type: Schema.Types.ObjectId, ref: "Shift" },
    reportingManager: { type: Schema.Types.ObjectId, ref: "Employee" },
    joiningDate: { type: Date, required: true },
    employmentStatus: { type: String, enum: EMPLOYMENT_STATUSES, default: "active" },
    gender: { type: String, enum: GENDERS },
    employmentType: { type: String, enum: EMPLOYMENT_TYPES, default: "full_time" },
    emergencyContact: emergencyContactSchema,
    bankDetails: bankDetailsSchema,
    salaryStructure: { type: [salaryStructureItemSchema], default: [] },
    documents: { type: [employeeDocumentSchema], default: [] },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },
    previousExperience: { type: [previousExperienceSchema], default: [] },
    dateOfBirth: { type: Date },
    aadhaarNumber: { type: String, trim: true, select: false },
    panNumber: { type: String, trim: true, uppercase: true, select: false },
  },
  { timestamps: true },
);

employeeSchema.methods.comparePassword = function (candidate: string) {
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(candidate, this.passwordHash);
};

export const Employee = model<EmployeeDoc>("Employee", employeeSchema);
