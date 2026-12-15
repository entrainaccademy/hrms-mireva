import { z } from "zod";

export const updateMyProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().max(80),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(30),
});

export const changeMyPasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const uploadMyDocumentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  url: z
    .string()
    .regex(/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/, "Upload a JPG, PNG, WebP or PDF file")
    .max(1_800_000),
});

