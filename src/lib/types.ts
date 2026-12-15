export type Role = "super_admin" | "hr_admin" | "manager" | "accountant";
export type Permission = "VIEW_DASHBOARD" | "VIEW_EMPLOYEES" | "MANAGE_EMPLOYEES" | "MANAGE_DEPARTMENTS" | "MANAGE_ATTENDANCE" | "MANAGE_SHIFTS" | "REQUEST_LEAVE" | "MANAGE_LEAVE_TYPES" | "APPROVE_LEAVE" | "MANAGE_PAYROLL" | "MANAGE_PAYSLIPS" | "MANAGE_ROLES";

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

export type SalaryComponentCategory = "earning" | "deduction";

export interface SalaryComponent {
  _id: string;
  name: string;
  category: SalaryComponentCategory;
  isActive: boolean;
}

export interface SalaryStructureItem {
  component: SalaryComponent | string;
  amount: number;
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
  accessRole?: { _id: string; name: string } | string | null;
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
  salaryStructure: SalaryStructureItem[];
  documents: EmployeeDocument[];
}


export interface AuthEmployee {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  accessRole?: { _id: string; name: string } | null;
  permissions?: Permission[];
}

export interface LeaveType {
  _id: string;
  name: string;
  isPaid: boolean;
  isActive: boolean;
}

export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";

export type PayslipStatus = "draft" | "published";

export interface Payslip {
  _id: string;
  employee: Pick<Employee, "_id" | "firstName" | "lastName" | "employeeId" | "email" | "designation" | "department" | "bankDetails">;
  month: number;
  year: number;
  earnings: { name: string; amount: number }[];
  grossEarnings: number;
  lopDays: number;
  lopAmount: number;
  deductions: { name: string; amount: number }[];
  totalDeductions: number;
  netPay: number;
  status: PayslipStatus;
  generatedBy: Pick<Employee, "_id" | "firstName" | "lastName">;
  generatedAt: string;
  publishedAt?: string;
}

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

export interface Workplace {
  _id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  shiftStartTime: string;
  graceMinutes: number;
  isActive: boolean;
}

export interface AttendancePunch {
  at: string;
  latitude: number;
  longitude: number;
  selfieUrl: string;
  distanceMeters: number;
  withinRadius: boolean;
}

export interface AttendanceCorrection {
  field: "checkIn" | "checkOut";
  previousValue?: string;
  newValue: string;
  reason: string;
  correctedBy: string;
  correctedAt: string;
}

export interface Attendance {
  _id: string;
  employee: Pick<Employee, "_id" | "firstName" | "lastName" | "employeeId" | "department" | "designation">;
  date: string;
  checkIn?: AttendancePunch;
  checkOut?: AttendancePunch;
  isLate: boolean;
  workingHours?: number;
  corrections: AttendanceCorrection[];
}
