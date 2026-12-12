import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { Employee } from "../models/employee.model";
import { formatEmployeeId, nextSequence } from "../utils/sequence.util";

export async function listEmployees(req: Request, res: Response) {
  const { search, department, designation, employmentStatus, page = "1", limit = "20" } = req.query as Record<
    string,
    string
  >;

  const filter: Record<string, unknown> = {};
  if (department) filter.department = department;
  if (designation) filter.designation = designation;
  if (employmentStatus) filter.employmentStatus = employmentStatus;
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
      .populate("department", "name")
      .populate("designation", "title")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Employee.countDocuments(filter),
  ]);

  res.json({ employees, total, page: pageNum, limit: limitNum, pages: Math.ceil(total / limitNum) });
}

export async function createEmployee(req: Request, res: Response) {
  const { password, ...rest } = req.body;

  const seq = await nextSequence("employeeId");
  const employeeId = formatEmployeeId(seq);

  const passwordHash = password ? await bcrypt.hash(password, 10) : undefined;

  const employee = await Employee.create({ ...rest, employeeId, passwordHash });
  res.status(201).json({ employee });
}

export async function getEmployee(req: Request, res: Response) {
  const employee = await Employee.findById(req.params.id)
    .populate("department", "name")
    .populate("designation", "title")
    .populate("reportingManager", "firstName lastName employeeId");
  if (!employee) {
    res.status(404).json({ message: "Employee not found" });
    return;
  }
  res.json({ employee });
}

export async function updateEmployee(req: Request, res: Response) {
  const employee = await Employee.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!employee) {
    res.status(404).json({ message: "Employee not found" });
    return;
  }
  res.json({ employee });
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
}
