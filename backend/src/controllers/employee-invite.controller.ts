import crypto from "crypto";
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { EmployeeInvite, type EmployeeInviteDoc } from "../models/employee-invite.model";
import { Employee } from "../models/employee.model";
import { formatEmployeeId, nextSequence } from "../utils/sequence.util";
import { isPhoneTaken } from "../utils/phone.util";
import { logAudit } from "../utils/audit.util";

const INVITE_TTL_DAYS = 7;

function generateToken() {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  return { token, tokenHash };
}

function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function present(invite: EmployeeInviteDoc, token?: string) {
  const payload = (invite as unknown as { toObject: () => Record<string, unknown> }).toObject();
  delete payload.tokenHash;
  return token ? { ...payload, token } : payload;
}

export async function createInvite(req: Request, res: Response) {
  const { firstName, lastName, email, phone } = req.body as { firstName: string; lastName?: string; email: string; phone?: string };

  const existingEmployee = await Employee.findOne({ email });
  if (existingEmployee) {
    res.status(409).json({ message: "An employee with this email already exists" });
    return;
  }
  const existingInvite = await EmployeeInvite.findOne({ email, status: { $in: ["pending", "submitted"] } });
  if (existingInvite) {
    res.status(409).json({ message: "An invite is already pending for this email" });
    return;
  }
  if (await isPhoneTaken(phone)) {
    res.status(409).json({ message: "This phone number is already used by another employee" });
    return;
  }

  const { token, tokenHash } = generateToken();
  const invite = await EmployeeInvite.create({
    firstName,
    lastName,
    email,
    phone,
    tokenHash,
    expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
    createdBy: req.auth!.employeeId,
  });
  res.status(201).json({ invite: present(invite, token) });

  logAudit(req, {
    category: "employee_invite",
    action: "employee_invite.create",
    targetType: "EmployeeInvite",
    targetId: invite._id.toString(),
    targetLabel: `${firstName} ${lastName ?? ""}`.trim(),
    description: `Sent onboarding invite to ${firstName} ${lastName ?? ""} (${email})`,
  });
}

export async function listInvites(req: Request, res: Response) {
  const invites = await EmployeeInvite.find()
    .sort({ createdAt: -1 })
    .populate("createdBy", "firstName lastName")
    .populate("employee", "firstName lastName employeeId");
  res.json({ invites: invites.map((invite) => present(invite)) });
}

export async function resendInvite(req: Request, res: Response) {
  const invite = await EmployeeInvite.findById(req.params.id);
  if (!invite) { res.status(404).json({ message: "Invite not found" }); return; }
  if (invite.status === "completed") { res.status(409).json({ message: "This invite has already been completed" }); return; }
  if (invite.status === "cancelled") { res.status(409).json({ message: "This invite has been cancelled" }); return; }

  const { token, tokenHash } = generateToken();
  invite.tokenHash = tokenHash;
  invite.expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
  invite.status = "pending";
  await invite.save();
  res.json({ invite: present(invite, token) });
}

export async function cancelInvite(req: Request, res: Response) {
  const invite = await EmployeeInvite.findOneAndUpdate(
    { _id: req.params.id, status: { $in: ["pending", "submitted"] } },
    { status: "cancelled" },
    { new: true },
  );
  if (!invite) { res.status(404).json({ message: "Invite not found, or it can no longer be cancelled" }); return; }
  res.json({ invite: present(invite) });

  logAudit(req, {
    category: "employee_invite",
    action: "employee_invite.cancel",
    targetType: "EmployeeInvite",
    targetId: invite._id.toString(),
    targetLabel: `${invite.firstName} ${invite.lastName ?? ""}`.trim(),
    description: `Cancelled onboarding invite for ${invite.firstName} ${invite.lastName ?? ""} (${invite.email})`,
  });
}

export async function getPublicInvite(req: Request, res: Response) {
  const invite = await EmployeeInvite.findOne({ tokenHash: hashToken(req.params.token as string) }).select("+tokenHash");
  if (!invite || invite.status !== "pending" || invite.expiresAt < new Date()) {
    res.status(404).json({ message: "This link is invalid or has expired" });
    return;
  }
  res.json({ invite: { firstName: invite.firstName, lastName: invite.lastName, email: invite.email, phone: invite.phone } });
}

export async function submitPublicInvite(req: Request, res: Response) {
  const invite = await EmployeeInvite.findOne({ tokenHash: hashToken(req.params.token as string) }).select("+tokenHash");
  if (!invite || invite.status !== "pending" || invite.expiresAt < new Date()) {
    res.status(404).json({ message: "This link is invalid or has expired" });
    return;
  }
  if (await isPhoneTaken(req.body.phone)) {
    res.status(409).json({ message: "This phone number is already used by another employee" });
    return;
  }
  invite.submittedData = req.body;
  if (req.body.phone) invite.phone = req.body.phone;
  invite.status = "submitted";
  invite.submittedAt = new Date();
  await invite.save();
  res.json({ message: "Thanks! Your details were submitted for HR to review." });
}

export async function approveInvite(req: Request, res: Response) {
  const invite = await EmployeeInvite.findById(req.params.id);
  if (!invite) { res.status(404).json({ message: "Invite not found" }); return; }
  if (invite.status !== "submitted") { res.status(409).json({ message: "This invite has no submitted details to review yet" }); return; }

  const { password, ...rest } = req.body;
  if (await isPhoneTaken(invite.phone)) {
    res.status(409).json({ message: "This phone number is already used by another employee" });
    return;
  }
  const seq = await nextSequence("employeeId");
  const employeeId = formatEmployeeId(seq);
  const passwordHash = await bcrypt.hash(password, 10);
  const submitted = invite.submittedData ? (invite.submittedData as unknown as { toObject: () => Record<string, unknown> }).toObject() : {};

  const employee = await Employee.create({
    ...submitted,
    ...rest,
    firstName: invite.firstName,
    lastName: invite.lastName,
    email: invite.email,
    phone: invite.phone,
    employeeId,
    passwordHash,
  });

  invite.status = "completed";
  invite.completedBy = req.auth!.employeeId as unknown as typeof invite.completedBy;
  invite.employee = employee._id;
  await invite.save();

  const employeePayload = employee.toObject();
  delete employeePayload.passwordHash;
  delete employeePayload.aadhaarNumber;
  delete employeePayload.panNumber;
  res.status(201).json({ employee: employeePayload });

  const employeeLabel = `${employee.firstName} ${employee.lastName ?? ""}`.trim() || employee.employeeId;
  logAudit(req, {
    category: "employee_invite",
    action: "employee_invite.approve",
    targetType: "Employee",
    targetId: employee._id.toString(),
    targetLabel: employeeLabel,
    description: `Approved onboarding invite and created employee ${employeeLabel} (${employee.employeeId})`,
  });
}
