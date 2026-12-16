import { z } from "zod";

export const createDesignationSchema = z.object({
  title: z.string().trim().min(1),
});

export const updateDesignationSchema = z.object({
  title: z.string().trim().min(1).optional(),
  isActive: z.boolean().optional(),
});
