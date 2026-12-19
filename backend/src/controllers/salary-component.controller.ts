import type { Request, Response } from "express";
import { Employee } from "../models/employee.model";
import { SalaryComponent } from "../models/salary-component.model";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function listSalaryComponents(_req: Request, res: Response) {
  const salaryComponents = await SalaryComponent.find().sort({ category: 1, name: 1 });
  res.json({ salaryComponents });
}

export async function createSalaryComponent(req: Request, res: Response) {
  if (req.body.name.trim().toLowerCase() === "lop") {
    res.status(400).json({ message: "LOP is calculated automatically from approved unpaid leave and cannot be a salary component" });
    return;
  }
  if (await SalaryComponent.exists({ name: { $regex: `^${escapeRegex(req.body.name)}$`, $options: "i" } })) {
    res.status(409).json({ message: "A salary component with this name already exists" });
    return;
  }
  const salaryComponent = await SalaryComponent.create(req.body);
  res.status(201).json({ salaryComponent });
}

export async function updateSalaryComponent(req: Request, res: Response) {
  if (req.body.name?.trim().toLowerCase() === "lop") {
    res.status(400).json({ message: "LOP is calculated automatically from approved unpaid leave and cannot be a salary component" });
    return;
  }
  if (req.body.name && (await SalaryComponent.exists({ _id: { $ne: req.params.id }, name: { $regex: `^${escapeRegex(req.body.name)}$`, $options: "i" } }))) {
    res.status(409).json({ message: "A salary component with this name already exists" });
    return;
  }
  const salaryComponent = await SalaryComponent.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!salaryComponent) {
    res.status(404).json({ message: "Salary component not found" });
    return;
  }
  res.json({ salaryComponent });
}

export async function deleteSalaryComponent(req: Request, res: Response) {
  const salaryComponent = await SalaryComponent.findById(req.params.id);
  if (!salaryComponent) {
    res.status(404).json({ message: "Salary component not found" });
    return;
  }
  if (await Employee.exists({ "salaryStructure.component": salaryComponent._id })) {
    res.status(409).json({ message: "This component is in use by an employee's salary structure. Deactivate it instead of deleting it." });
    return;
  }
  await salaryComponent.deleteOne();
  res.json({ message: "Salary component deleted" });
}
