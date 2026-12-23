import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const phoneLoginSchema = z.object({
  phone: z.string().trim().regex(/^\d{10}$/, "Phone number must be 10 digits"),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});
