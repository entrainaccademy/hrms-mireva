import { z } from "zod";

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(1),
});

export const updateDepartmentSchema = z.object({
  name: z.string().trim().min(1).optional(),
  isActive: z.boolean().optional(),
});
