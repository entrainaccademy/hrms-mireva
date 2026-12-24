import type { Request, Response } from "express";
import { Employee, type EmployeeDoc } from "../models/employee.model";
import { signToken } from "../utils/jwt.util";
import { consumeRefreshToken, issueRefreshToken, revokeRefreshToken } from "../utils/refresh-token.util";
import { isPhoneTaken } from "../utils/phone.util";
import type { LoginInput } from "../validators/auth.validator";
import { AccessRole } from "../models/access-role.model";
import { SYSTEM_PERMISSIONS } from "../types/permissions";
import bcrypt from "bcryptjs";
import { AuditLog } from "../models/audit-log.model";

async function buildLoginResponse(employee: EmployeeDoc) {
  const token = signToken({ sub: employee._id.toString(), role: employee.role });
  const [refreshToken, customRole] = await Promise.all([
    issueRefreshToken(employee._id.toString()),
    employee.accessRole ? AccessRole.findById(employee.accessRole) : Promise.resolve(null),
  ]);
  return {
    token,
    refreshToken,
    employee: {
      id: employee._id,
      employeeId: employee.employeeId,
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      role: employee.role,
      designation: employee.designation ?? null,
      department: employee.department ?? null,
      shift: employee.shift ?? null,
      accessRole: customRole ? { _id: customRole._id, name: customRole.name } : null,
      permissions: customRole ? customRole.permissions : SYSTEM_PERMISSIONS[employee.role],
    },
  };
}

function logLoginAudit(employee: EmployeeDoc) {
  const name = `${employee.firstName} ${employee.lastName ?? ""}`.trim() || employee.employeeId;
  AuditLog.create({
    actor: employee._id,
    actorName: name,
    actorRole: employee.role,
    category: "auth",
    action: "auth.login",
    targetType: "Employee",
    targetId: employee._id.toString(),
    targetLabel: name,
    description: `${name} logged in`,
  }).catch(() => {});
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as LoginInput;

  const employee = await Employee.findOne({ email })
    .select("+passwordHash")
    .populate("designation", "title")
    .populate("department", "name")
    .populate("shift", "name startTime endTime breakMinutes graceMinutes");
  if (!employee || employee.employmentStatus !== "active") {
    res.status(401).json({ message: "Invalid email or password" });
    return;
  }

  const valid = await employee.comparePassword(password);
  if (!valid) {
    res.status(401).json({ message: "Invalid email or password" });
    return;
  }

  res.json(await buildLoginResponse(employee));
  logLoginAudit(employee);
}

export async function loginWithPhone(req: Request, res: Response) {
  const { phone } = req.body as { phone: string };

  const matches = await Employee.find({ phone, employmentStatus: "active" })
    .populate("designation", "title")
    .populate("department", "name")
    .populate("shift", "name startTime endTime breakMinutes graceMinutes");

  if (matches.length === 0) {
    res.status(401).json({ message: "No active account found for this phone number" });
    return;
  }
  if (matches.length > 1) {
    res.status(409).json({ message: "Multiple accounts use this phone number. Log in with email and password instead." });
    return;
  }

  res.json(await buildLoginResponse(matches[0]));
  logLoginAudit(matches[0]);
}

export async function refreshAccessToken(req: Request, res: Response) {
  const { refreshToken } = req.body as { refreshToken: string };
  const employeeId = await consumeRefreshToken(refreshToken);
  if (!employeeId) {
    res.status(401).json({ message: "Invalid or expired refresh token" });
    return;
  }
  const employee = await Employee.findById(employeeId);
  if (!employee || employee.employmentStatus !== "active") {
    res.status(401).json({ message: "Account is inactive or unavailable" });
    return;
  }
  const token = signToken({ sub: employee._id.toString(), role: employee.role });
  const nextRefreshToken = await issueRefreshToken(employee._id.toString());
  res.json({ token, refreshToken: nextRefreshToken });
}

export async function logout(req: Request, res: Response) {
  const { refreshToken } = req.body as { refreshToken?: string };
  if (refreshToken) await revokeRefreshToken(refreshToken);
  res.json({ message: "Logged out" });
}

export async function me(req: Request, res: Response) {
  const employee = await Employee.findById(req.auth!.employeeId)
    .populate("designation", "title")
    .populate("department", "name")
    .populate("shift", "name startTime endTime breakMinutes graceMinutes");
  if (!employee) {
    res.status(404).json({ message: "Employee not found" });
    return;
  }
  const customRole = employee.accessRole ? await AccessRole.findById(employee.accessRole) : null;
  res.json({ employee: { ...employee.toObject(), id: employee._id.toString(), accessRole: customRole ? { _id: customRole._id, name: customRole.name } : null, permissions: req.auth!.permissions } });
}

export async function updateMyProfile(req: Request, res: Response) {
  const duplicate = await Employee.exists({ _id: { $ne: req.auth!.employeeId }, email: req.body.email });
  if (duplicate) { res.status(409).json({ message: "This email is already in use" }); return; }
  if (await isPhoneTaken(req.body.phone, req.auth!.employeeId)) {
    res.status(409).json({ message: "This phone number is already used by another employee" });
    return;
  }
  const employee = await Employee.findByIdAndUpdate(req.auth!.employeeId, req.body, { new: true, runValidators: true });
  if (!employee) { res.status(404).json({ message: "Employee not found" }); return; }
  res.json({ employee: { id: employee._id.toString(), firstName: employee.firstName, lastName: employee.lastName, email: employee.email, phone: employee.phone } });
}

export async function changeMyPassword(req: Request, res: Response) {
  const employee = await Employee.findById(req.auth!.employeeId).select("+passwordHash");
  if (!employee || !await employee.comparePassword(req.body.currentPassword)) {
    res.status(400).json({ message: "Current password is incorrect" });
    return;
  }
  if (req.body.currentPassword === req.body.newPassword) {
    res.status(400).json({ message: "Choose a different new password" });
    return;
  }
  employee.passwordHash = await bcrypt.hash(req.body.newPassword, 10);
  await employee.save();
  res.json({ message: "Password changed" });
}

export async function uploadMyDocument(req: Request, res: Response) {
  const { name, url } = req.body as { name: string; url: string };
  const employee = await Employee.findByIdAndUpdate(
    req.auth!.employeeId,
    { $push: { documents: { name, url, uploadedAt: new Date() } } },
    { new: true, runValidators: true },
  ).select("documents");
  if (!employee) { res.status(404).json({ message: "Employee not found" }); return; }
  res.status(201).json({ documents: employee.documents });
}

export async function deleteMyDocument(req: Request, res: Response) {
  const employee = await Employee.findByIdAndUpdate(
    req.auth!.employeeId,
    { $pull: { documents: { _id: req.params.id } } },
    { new: true },
  ).select("documents");
  if (!employee) { res.status(404).json({ message: "Employee not found" }); return; }
  res.json({ documents: employee.documents });
}
