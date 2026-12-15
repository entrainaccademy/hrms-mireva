import { model, Schema, type InferSchemaType } from "mongoose";
import { PERMISSIONS } from "../types/permissions";

const accessRoleSchema = new Schema({
  name: { type: String, required: true, trim: true, unique: true },
  permissions: { type: [{ type: String, enum: PERMISSIONS }], default: [] },
}, { timestamps: true });

export type AccessRoleDoc = InferSchemaType<typeof accessRoleSchema>;
export const AccessRole = model("AccessRole", accessRoleSchema);
