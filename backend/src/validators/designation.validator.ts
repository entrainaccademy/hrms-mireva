import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

export const createDesignationSchema = z.object({
  title: z.string().trim().min(1),
  department: objectId.optional(),
});

export const updateDesignationSchema = z.object({
  title: z.string().trim().min(1).optional(),
  department: objectId.nullable().optional(),
  isActive: z.boolean().optional(),
});
