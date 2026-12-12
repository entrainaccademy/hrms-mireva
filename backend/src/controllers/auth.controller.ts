import type { Request, Response } from "express";
import { Employee } from "../models/employee.model";
import { signToken } from "../utils/jwt.util";
import type { LoginInput } from "../validators/auth.validator";

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as LoginInput;

  const employee = await Employee.findOne({ email }).select("+passwordHash");
  if (!employee || employee.employmentStatus !== "active") {
    res.status(401).json({ message: "Invalid email or password" });
    return;
  }

  const valid = await employee.comparePassword(password);
  if (!valid) {
    res.status(401).json({ message: "Invalid email or password" });
    return;
  }

  const token = signToken({ sub: employee._id.toString(), role: employee.role });
  res.json({
    token,
    employee: {
      id: employee._id,
      employeeId: employee.employeeId,
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      role: employee.role,
    },
  });
}

export async function me(req: Request, res: Response) {
  const employee = await Employee.findById(req.auth!.employeeId)
    .populate("department", "name")
    .populate("designation", "title");
  if (!employee) {
    res.status(404).json({ message: "Employee not found" });
    return;
  }
  res.json({ employee });
}
