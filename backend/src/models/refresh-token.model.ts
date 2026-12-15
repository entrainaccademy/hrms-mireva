import { Schema, model, Types } from "mongoose";

export interface RefreshTokenDoc {
  _id: Types.ObjectId;
  employee: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

const refreshTokenSchema = new Schema<RefreshTokenDoc>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = model<RefreshTokenDoc>("RefreshToken", refreshTokenSchema);
