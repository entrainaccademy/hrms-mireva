import { z } from "zod";

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().optional(),
});

export const updateDepartmentSchema = createDepartmentSchema.partial().extend({
  isActive: z.boolean().optional(),
});
