import { z } from "zod";
import { DEVICE_PLATFORMS } from "../models/device-token.model";

export const registerDeviceSchema = z.object({
  token: z.string().trim().min(1).max(400),
  platform: z.enum(DEVICE_PLATFORMS),
});
