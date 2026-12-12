import { z } from "zod";
import { ROLES } from "../types/roles";
import { EMPLOYMENT_STATUSES } from "../models/employee.model";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

const emergencyContactSchema = z.object({
  name: z.string().trim().min(1),
  relationship: z.string().trim().min(1),
  phone: z.string().trim().min(1),
});

const bankDetailsSchema = z.object({
  accountHolderName: z.string().trim().min(1),
  accountNumber: z.string().trim().min(1),
  bankName: z.string().trim().min(1),
  ifscCode: z.string().trim().min(1),
});

const salaryStructureSchema = z.object({
  basic: z.number().min(0),
  hra: z.number().min(0).default(0),
  da: z.number().min(0).default(0),
  otherAllowances: z.number().min(0).default(0),
});

export const createEmployeeSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().optional(),
  password: z.string().min(8).optional(),
  role: z.enum(ROLES).default("manager"),
  department: objectId.optional(),
  designation: objectId.optional(),
  reportingManager: objectId.optional(),
  joiningDate: z.coerce.date(),
  dateOfBirth: z.coerce.date().optional(),
  address: z.string().trim().optional(),
  emergencyContact: emergencyContactSchema.optional(),
  bankDetails: bankDetailsSchema.optional(),
  salaryStructure: salaryStructureSchema.optional(),
});

export const updateEmployeeSchema = createEmployeeSchema
  .omit({ password: true, role: true })
  .partial()
  .extend({
    role: z.enum(ROLES).optional(),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
  });
