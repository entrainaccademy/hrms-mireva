import { z } from "zod";
import { ROLES } from "../types/roles";
import { EMPLOYMENT_STATUSES, EMPLOYMENT_TYPES, GENDERS } from "../models/employee.model";

export const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(1),
  relationship: z.string().trim().min(1),
  phone: z.string().trim().regex(/^\d{10}$/, "Phone number must be 10 digits"),
});

export const bankDetailsSchema = z.object({
  accountHolderName: z.string().trim().min(1),
  accountNumber: z.string().trim().min(1),
  bankName: z.string().trim().min(1),
  ifscCode: z.string().trim().min(1),
});

export const salaryStructureItemSchema = z.object({
  component: objectId,
  amount: z.number().min(0),
});

export const previousExperienceSchema = z.object({
  company: z.string().trim().min(1),
  jobTitle: z.string().trim().min(1),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  description: z.string().trim().optional(),
});

export const createEmployeeSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().default(""),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().regex(/^\d{10}$/, "Phone number must be 10 digits"),
  password: z.string().min(8),
  role: z.enum(ROLES).default("manager"),
  designation: objectId.optional(),
  department: objectId.optional(),
  shift: objectId.optional(),
  reportingManager: objectId.optional(),
  joiningDate: z.coerce.date(),
  dateOfBirth: z.coerce.date().optional(),
  gender: z.enum(GENDERS).optional(),
  employmentType: z.enum(EMPLOYMENT_TYPES).default("full_time"),
  address: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  pincode: z.string().trim().regex(/^\d{6}$/, "PIN code must be 6 digits").optional(),
  previousExperience: z.array(previousExperienceSchema).optional(),
  aadhaarNumber: z.string().regex(/^\d{12}$/, "Aadhaar number must be 12 digits").optional(),
  panNumber: z.string().trim().toUpperCase().regex(/^[A-Z]{5}\d{4}[A-Z]$/, "Invalid PAN number").optional(),
  photoUrl: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Invalid photo format").max(1_500_000).optional(),
  emergencyContact: emergencyContactSchema.optional(),
  bankDetails: bankDetailsSchema.optional(),
  salaryStructure: z.array(salaryStructureItemSchema).optional(),
});

export const updateEmployeeSchema = createEmployeeSchema
  .omit({ role: true, lastName: true })
  .partial()
  .extend({
    lastName: z.string().trim().optional(),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
    shift: objectId.nullable().optional(),
  });

export const changeEmployeeRoleSchema = z.object({ role: z.enum(ROLES) });
export const changeEmployeeAccessRoleSchema = z.object({ accessRole: objectId });
