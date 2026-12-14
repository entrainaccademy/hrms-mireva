import { z } from "zod";
import { SALARY_COMPONENT_CATEGORIES } from "../models/salary-component.model";

export const createSalaryComponentSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: z.enum(SALARY_COMPONENT_CATEGORIES),
});

export const updateSalaryComponentSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  category: z.enum(SALARY_COMPONENT_CATEGORIES).optional(),
  isActive: z.boolean().optional(),
});
