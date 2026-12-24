import type { Request } from "express";
import { AuditLog } from "../models/audit-log.model";
import { Employee } from "../models/employee.model";

type AuditInput = {
  category: string;
  action: string;
  description: string;
  targetType?: string;
  targetId?: string;
  targetLabel?: string;
  metadata?: Record<string, unknown>;
};

/** Records an audit log entry. Never throws — a logging failure must not break the request it describes. */
export async function logAudit(req: Request, input: AuditInput): Promise<void> {
  try {
    if (!req.auth) return;
    const actor = await Employee.findById(req.auth.employeeId).select("firstName lastName employeeId");
    const actorName = actor ? `${actor.firstName} ${actor.lastName ?? ""}`.trim() || actor.employeeId : "Unknown";
    await AuditLog.create({
      actor: req.auth.employeeId,
      actorName,
      actorRole: req.auth.role,
      ...input,
    });
  } catch {
    // Logging must never break the action it is describing.
  }
}
