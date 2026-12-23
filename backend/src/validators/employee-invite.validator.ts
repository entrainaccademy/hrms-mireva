import { z } from "zod";
import { ROLES } from "../types/roles";
import { EMPLOYMENT_TYPES, GENDERS } from "../models/employee.model";
import { bankDetailsSchema, emergencyContactSchema, objectId, previousExperienceSchema, salaryStructureItemSchema } from "./employee.validator";

export const createInviteSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().optional(),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().regex(/^\d{10}$/, "Phone number must be 10 digits").optional(),
});

export const submitInviteSchema = z.object({
  phone: z.string().trim().regex(/^\d{10}$/, "Phone number must be 10 digits"),
  dateOfBirth: z.coerce.date().optional(),
  gender: z.enum(GENDERS).optional(),
  address: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  pincode: z.string().trim().regex(/^\d{6}$/, "PIN code must be 6 digits").optional(),
  aadhaarNumber: z.string().regex(/^\d{12}$/, "Aadhaar number must be 12 digits").optional(),
  panNumber: z.string().trim().toUpperCase().regex(/^[A-Z]{5}\d{4}[A-Z]$/, "Invalid PAN number").optional(),
  photoUrl: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Invalid photo format").max(1_500_000).optional(),
  emergencyContact: emergencyContactSchema.optional(),
  bankDetails: bankDetailsSchema.optional(),
  previousExperience: z.array(previousExperienceSchema).optional(),
});

export const approveInviteSchema = z.object({
  role: z.enum(ROLES).default("manager"),
  designation: objectId.optional(),
  department: objectId.optional(),
  shift: objectId.optional(),
  reportingManager: objectId.optional(),
  joiningDate: z.coerce.date(),
  employmentType: z.enum(EMPLOYMENT_TYPES).default("full_time"),
  password: z.string().min(8),
  salaryStructure: z.array(salaryStructureItemSchema).optional(),
});
