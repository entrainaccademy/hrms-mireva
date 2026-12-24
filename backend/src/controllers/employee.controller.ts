import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { Employee } from "../models/employee.model";
import { formatEmployeeId, nextSequence } from "../utils/sequence.util";
import { isPhoneTaken } from "../utils/phone.util";
import { ROLES } from "../types/roles";
import { AccessRole } from "../models/access-role.model";
import { logAudit } from "../utils/audit.util";

const employeeLabel = (employee: { firstName?: string; lastName?: string; employeeId?: string }) =>
  `${employee.firstName ?? ""} ${employee.lastName ?? ""}`.trim() || employee.employeeId || "Unknown";

export async function listEmployees(req: Request, res: Response) {
  const { search, designation, department, shift, employmentStatus, role, accessRole, page = "1", limit = "20" } = req.query as Record<
    string,
    string
  >;

  const filter: Record<string, unknown> = {};
  if (designation) filter.designation = designation;
  if (department) filter.department = department;
  if (shift) filter.shift = shift;
  if (employmentStatus) filter.employmentStatus = employmentStatus;
  if (role) {
    if (!ROLES.includes(role as (typeof ROLES)[number])) {
      res.status(400).json({ message: "Invalid role" });
      return;
    }
    filter.role = role;
    filter.accessRole = { $exists: false };
  }
  if (accessRole) filter.accessRole = accessRole;
  if (search) {
    filter.$or = [
      { firstName: { $regex: search, $options: "i" } },
      { lastName: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { employeeId: { $regex: search, $options: "i" } },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

  const [employees, total] = await Promise.all([
    Employee.find(filter)
      .select("-photoUrl")
      .populate("designation", "title")
      .populate("department", "name")
      .populate("shift", "name startTime endTime")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Employee.countDocuments(filter),
  ]);

  res.json({ employees, total, page: pageNum, limit: limitNum, pages: Math.ceil(total / limitNum) });
}

export async function createEmployee(req: Request, res: Response) {
  const { password, ...rest } = req.body;

  if (await isPhoneTaken(rest.phone)) {
    res.status(409).json({ message: "This phone number is already used by another employee" });
    return;
  }

  const seq = await nextSequence("employeeId");
  const employeeId = formatEmployeeId(seq);

  const passwordHash = password ? await bcrypt.hash(password, 10) : undefined;

  const employee = await Employee.create({ ...rest, employeeId, passwordHash });
  const employeePayload = employee.toObject();
  delete employeePayload.passwordHash;
  delete employeePayload.aadhaarNumber;
  delete employeePayload.panNumber;
  res.status(201).json({ employee: employeePayload });

  logAudit(req, {
    category: "employee",
    action: "employee.create",
    targetType: "Employee",
    targetId: employee._id.toString(),
    targetLabel: employeeLabel(employee),
    description: `Added employee ${employeeLabel(employee)} (${employee.employeeId})`,
  });
}

export async function getEmployee(req: Request, res: Response) {
  const employee = await Employee.findById(req.params.id)
    .populate("designation", "title")
    .populate("department", "name")
    .populate("shift", "name startTime endTime breakMinutes graceMinutes")
    .populate("reportingManager", "firstName lastName employeeId");
  if (!employee) {
    res.status(404).json({ message: "Employee not found" });
    return;
  }
  res.json({ employee });
}

export async function updateEmployee(req: Request, res: Response) {
  const { password, ...changes } = req.body;
  if (changes.phone && (await isPhoneTaken(changes.phone, req.params.id as string))) {
    res.status(409).json({ message: "This phone number is already used by another employee" });
    return;
  }
  if (password) changes.passwordHash = await bcrypt.hash(password, 10);
  const employee = await Employee.findByIdAndUpdate(req.params.id, changes, {
    new: true,
    runValidators: true,
  });
  if (!employee) {
    res.status(404).json({ message: "Employee not found" });
    return;
  }
  res.json({ employee });

  logAudit(req, {
    category: "employee",
    action: "employee.update",
    targetType: "Employee",
    targetId: employee._id.toString(),
    targetLabel: employeeLabel(employee),
    description: `Updated employee ${employeeLabel(employee)} (${employee.employeeId})`,
    metadata: { changedFields: Object.keys(changes) },
  });
}

export async function changeEmployeeRole(req: Request, res: Response) {
  if (req.auth?.employeeId === req.params.id) {
    res.status(409).json({ message: "You cannot change your own role" });
    return;
  }
  if (req.body.role === "super_admin" && req.auth?.role !== "super_admin") {
    res.status(403).json({ message: "Only a Super Admin can grant Super Admin access" });
    return;
  }
  const employee = await Employee.findByIdAndUpdate(
    req.params.id,
    { role: req.body.role, $unset: { accessRole: 1 } },
    { new: true, runValidators: true },
  );
  if (!employee) {
    res.status(404).json({ message: "Employee not found" });
    return;
  }
  res.json({ employee });

  logAudit(req, {
    category: "employee",
    action: "employee.role_change",
    targetType: "Employee",
    targetId: employee._id.toString(),
    targetLabel: employeeLabel(employee),
    description: `Changed role of ${employeeLabel(employee)} (${employee.employeeId}) to ${req.body.role}`,
  });
}

export async function changeEmployeeAccessRole(req: Request, res: Response) {
  if (req.auth?.employeeId === req.params.id) {
    res.status(409).json({ message: "You cannot change your own role" });
    return;
  }
  const accessRole = await AccessRole.findById(req.body.accessRole);
  if (!accessRole) { res.status(404).json({ message: "Role not found" }); return; }
  const employee = await Employee.findByIdAndUpdate(req.params.id, { role: "manager", accessRole: accessRole._id }, { new: true, runValidators: true });
  if (!employee) { res.status(404).json({ message: "Employee not found" }); return; }
  res.json({ employee });

  logAudit(req, {
    category: "employee",
    action: "employee.access_role_change",
    targetType: "Employee",
    targetId: employee._id.toString(),
    targetLabel: employeeLabel(employee),
    description: `Assigned custom role "${accessRole.name}" to ${employeeLabel(employee)} (${employee.employeeId})`,
  });
}

export async function deactivateEmployee(req: Request, res: Response) {
  const employee = await Employee.findByIdAndUpdate(
    req.params.id,
    { employmentStatus: "inactive" },
    { new: true },
  );
  if (!employee) {
    res.status(404).json({ message: "Employee not found" });
    return;
  }
  res.json({ employee });

  logAudit(req, {
    category: "employee",
    action: "employee.deactivate",
    targetType: "Employee",
    targetId: employee._id.toString(),
    targetLabel: employeeLabel(employee),
    description: `Deactivated employee ${employeeLabel(employee)} (${employee.employeeId})`,
  });
}

export async function permanentlyDeleteEmployee(req: Request, res: Response) {
  if (req.auth?.employeeId === req.params.id) {
    res.status(409).json({ message: "You cannot delete your own account" });
    return;
  }
  const employee = await Employee.findById(req.params.id);
  if (!employee) { res.status(404).json({ message: "Employee not found" }); return; }
  if (await Employee.exists({ reportingManager: employee._id })) {
    res.status(409).json({ message: "Reassign employees reporting to this person before deleting them" });
    return;
  }
  await employee.deleteOne();
  res.json({ message: "Employee deleted" });

  logAudit(req, {
    category: "employee",
    action: "employee.delete",
    targetType: "Employee",
    targetId: employee._id.toString(),
    targetLabel: employeeLabel(employee),
    description: `Permanently deleted employee ${employeeLabel(employee)} (${employee.employeeId})`,
  });
}
