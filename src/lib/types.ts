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
