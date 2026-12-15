import { z } from "zod";
import { PERMISSIONS } from "../types/permissions";

export const accessRoleSchema = z.object({
  name: z.string().trim().min(2).max(60),
  permissions: z.array(z.enum(PERMISSIONS)).default([]),
});
