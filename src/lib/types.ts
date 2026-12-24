export type Role = "super_admin" | "hr_admin" | "manager" | "accountant";
export type Permission = "VIEW_DASHBOARD" | "VIEW_EMPLOYEES" | "MANAGE_EMPLOYEES" | "MANAGE_DESIGNATIONS" | "MANAGE_DEPARTMENTS" | "MANAGE_ATTENDANCE" | "MANAGE_SHIFTS" | "REQUEST_LEAVE" | "MANAGE_LEAVE_TYPES" | "APPROVE_LEAVE" | "MANAGE_PAYROLL" | "MANAGE_PAYSLIPS" | "MANAGE_ROLES" | "VIEW_AUDIT_LOGS";

export type EmploymentStatus = "active" | "inactive" | "terminated" | "resigned";
export type Gender = "male" | "female" | "other";
export type EmploymentType = "full_time" | "part_time" | "hybrid";

export interface Designation {
  _id: string;
  title: string;
  department?: Department | string | null;
  isActive: boolean;
}

export interface Department {
  _id: string;
  name: string;
  isActive: boolean;
}

export interface Shift {
  _id: string;
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  graceMinutes: number;
  durationMinutes: number;
  workMinutes: number;
  crossesMidnight: boolean;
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
  designation?: Designation | string;
  department?: Department | string;
  shift?: Shift | string;
  reportingManager?: { _id: string; firstName: string; lastName: string; employeeId: string } | string;
  joiningDate: string;
  employmentStatus: EmploymentStatus;
  gender?: Gender;
  employmentType: EmploymentType;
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


export type EmployeeInviteStatus = "pending" | "submitted" | "completed" | "cancelled";

export interface EmployeeInvite {
  _id: string;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  status: EmployeeInviteStatus;
  expiresAt: string;
  submittedData?: {
    phone?: string;
    dateOfBirth?: string;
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
  };
  submittedAt?: string;
  createdBy?: { _id: string; firstName: string; lastName: string } | string;
  completedBy?: { _id: string; firstName: string; lastName: string } | string;
  employee?: { _id: string; firstName: string; lastName: string; employeeId: string } | string;
  createdAt: string;
  updatedAt: string;
  token?: string;
}

export interface AuditLog {
  _id: string;
  actor: string;
  actorName: string;
  actorRole: string;
  action: string;
  category: string;
  targetType?: string;
  targetId?: string;
  targetLabel?: string;
  description: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AuthEmployee {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  designation?: { _id: string; title: string } | null;
  department?: { _id: string; name: string } | null;
  shift?: { _id: string; name: string; startTime: string; endTime: string; breakMinutes: number; graceMinutes: number } | null;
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
  employee: Pick<Employee, "_id" | "firstName" | "lastName" | "employeeId" | "email" | "designation" | "bankDetails"> | null;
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
  employee: Pick<Employee, "_id" | "firstName" | "lastName" | "employeeId" | "designation"> | null;
  date: string;
  checkIn?: AttendancePunch;
  checkOut?: AttendancePunch;
  isLate: boolean;
  workingHours?: number;
  corrections: AttendanceCorrection[];
}

export type AttendanceRequestStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface AttendanceRequest {
  _id: string;
  employee: Pick<Employee, "_id" | "firstName" | "lastName" | "employeeId" | "designation">;
  date: string;
  checkInTime?: string;
  checkOutTime?: string;
  reason: string;
  status: AttendanceRequestStatus;
  reviewNote?: string;
  reviewedBy?: Pick<Employee, "_id" | "firstName" | "lastName">;
  reviewedAt?: string;
  createdAt: string;
}
