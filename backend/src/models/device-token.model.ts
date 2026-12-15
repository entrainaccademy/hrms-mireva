import { Schema, model, Types } from "mongoose";

export const DEVICE_PLATFORMS = ["ios", "android", "web"] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

export interface DeviceTokenDoc {
  _id: Types.ObjectId;
  employee: Types.ObjectId;
  token: string;
  platform: DevicePlatform;
  createdAt: Date;
  updatedAt: Date;
}

const deviceTokenSchema = new Schema<DeviceTokenDoc>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    token: { type: String, required: true, unique: true, trim: true },
    platform: { type: String, enum: DEVICE_PLATFORMS, required: true },
  },
  { timestamps: true },
);

export const DeviceToken = model<DeviceTokenDoc>("DeviceToken", deviceTokenSchema);
