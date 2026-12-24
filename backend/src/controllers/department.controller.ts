import type { Request, Response } from "express";
import { Department } from "../models/department.model";
import { Employee } from "../models/employee.model";
import { Designation } from "../models/designation.model";
import { logAudit } from "../utils/audit.util";

export async function listDepartments(req: Request, res: Response) {
  const departments = await Department.find().sort({ name: 1 });
  res.json({ departments });
}

export async function createDepartment(req: Request, res: Response) {
  const department = await Department.create(req.body);
  res.status(201).json({ department });

  logAudit(req, {
    category: "department",
    action: "department.create",
    targetType: "Department",
    targetId: department._id.toString(),
    targetLabel: department.name,
    description: `Created department "${department.name}"`,
  });
}

export async function getDepartment(req: Request, res: Response) {
  const department = await Department.findById(req.params.id);
  if (!department) {
    res.status(404).json({ message: "Department not found" });
    return;
  }
  res.json({ department });
}

export async function updateDepartment(req: Request, res: Response) {
  const department = await Department.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!department) {
    res.status(404).json({ message: "Department not found" });
    return;
  }
  res.json({ department });

  logAudit(req, {
    category: "department",
    action: "department.update",
    targetType: "Department",
    targetId: department._id.toString(),
    targetLabel: department.name,
    description: `Updated department "${department.name}"`,
  });
}

export async function deleteDepartment(req: Request, res: Response) {
  const department = await Department.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true },
  );
  if (!department) {
    res.status(404).json({ message: "Department not found" });
    return;
  }
  res.json({ department });

  logAudit(req, {
    category: "department",
    action: "department.deactivate",
    targetType: "Department",
    targetId: department._id.toString(),
    targetLabel: department.name,
    description: `Deactivated department "${department.name}"`,
  });
}

export async function permanentlyDeleteDepartment(req: Request, res: Response) {
  const department = await Department.findById(req.params.id);
  if (!department) { res.status(404).json({ message: "Department not found" }); return; }
  if (await Employee.exists({ department: department._id })) {
    res.status(409).json({ message: "Remove this department from employees before deleting it" });
    return;
  }
  if (await Designation.exists({ department: department._id })) {
    res.status(409).json({ message: "Remove this department from designations before deleting it" });
    return;
  }
  const departmentName = department.name;
  const departmentId = department._id.toString();
  await department.deleteOne();
  res.json({ message: "Department deleted" });

  logAudit(req, {
    category: "department",
    action: "department.delete",
    targetType: "Department",
    targetId: departmentId,
    targetLabel: departmentName,
    description: `Permanently deleted department "${departmentName}"`,
  });
}
