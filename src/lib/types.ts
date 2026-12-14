export type Role = "super_admin" | "hr_admin" | "manager" | "accountant";

export type EmploymentStatus = "active" | "inactive" | "terminated" | "resigned";

export interface Department {
  _id: string;
  name: string;
  description?: string;
  isActive: boolean;
}

export interface Designation {
  _id: string;
  title: string;
  department: Department | string;
  isActive: boolean;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

export interface BankDetails {
  accountHolderName: string;
  accountNumber: string;
  bankName: string;
  ifscCode: string;
}

export interface SalaryStructure {
  basic: number;
  hra: number;
  da: number;
  otherAllowances: number;
}

export interface EmployeeDocument {
  name: string;
  url: string;
  uploadedAt: string;
}

export interface PreviousExperience {
  company: string;
  jobTitle: string;
  startDate?: string;
  endDate?: string;
  description?: string;
}

export interface Employee {
  _id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  photoUrl?: string;
  role: Role;
  department?: Department | string;
  designation?: Designation | string;
  reportingManager?: { _id: string; firstName: string; lastName: string; employeeId: string } | string;
  joiningDate: string;
  employmentStatus: EmploymentStatus;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  previousExperience?: PreviousExperience[];
  dateOfBirth?: string;
  emergencyContact?: EmergencyContact;
  bankDetails?: BankDetails;
  salaryStructure?: SalaryStructure;
  documents: EmployeeDocument[];
}


export interface AuthEmployee {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
}

export interface LeaveType {
  _id: string;
  name: string;
  isPaid: boolean;
  isActive: boolean;
}

export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface LeaveRequest {
  _id: string;
  employee: Pick<Employee, "_id" | "firstName" | "lastName" | "employeeId" | "email" | "designation">;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  startSession?: "forenoon" | "afternoon";
  endSession?: "forenoon" | "afternoon";
  days: number;
  reason: string;
  status: LeaveStatus;
  reviewNote?: string;
  reviewedBy?: Pick<Employee, "_id" | "firstName" | "lastName">;
  reviewedAt?: string;
  createdAt: string;
}
