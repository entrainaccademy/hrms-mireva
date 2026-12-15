import crypto from "crypto";
import { RefreshToken } from "../models/refresh-token.model";

const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const hash = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

export async function issueRefreshToken(employeeId: string): Promise<string> {
  const token = crypto.randomBytes(40).toString("hex");
  await RefreshToken.create({ employee: employeeId, tokenHash: hash(token), expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS) });
  return token;
}

export async function consumeRefreshToken(token: string): Promise<string | null> {
  const record = await RefreshToken.findOneAndDelete({ tokenHash: hash(token), expiresAt: { $gt: new Date() } });
  return record ? record.employee.toString() : null;
}

export async function revokeRefreshToken(token: string): Promise<void> {
  await RefreshToken.deleteOne({ tokenHash: hash(token) });
}
