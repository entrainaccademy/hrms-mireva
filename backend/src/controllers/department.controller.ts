import type { Request, Response } from "express";
import { Department } from "../models/department.model";
import { Designation } from "../models/designation.model";
import { Employee } from "../models/employee.model";

export async function listDepartments(_req: Request, res: Response) {
  const departments = await Department.find().sort({ name: 1 });
  res.json({ departments });
}

export async function createDepartment(req: Request, res: Response) {
  const department = await Department.create(req.body);
  res.status(201).json({ department });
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
}

export async function permanentlyDeleteDepartment(req: Request, res: Response) {
  const department = await Department.findById(req.params.id);
  if (!department) { res.status(404).json({ message: "Department not found" }); return; }
  const [employeeCount, designationCount] = await Promise.all([
    Employee.countDocuments({ department: department._id }),
    Designation.countDocuments({ department: department._id }),
  ]);
  if (employeeCount || designationCount) {
    res.status(409).json({ message: "Remove employees and designations from this department before deleting it" });
    return;
  }
  await department.deleteOne();
  res.json({ message: "Department deleted" });
}
