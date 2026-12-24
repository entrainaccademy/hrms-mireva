import type { Request, Response } from "express";
import { Designation } from "../models/designation.model";
import { Employee } from "../models/employee.model";
import { logAudit } from "../utils/audit.util";

export async function listDesignations(req: Request, res: Response) {
  const { department } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = {};
  if (department) filter.department = department;
  const designations = await Designation.find(filter).populate("department", "name").sort({ title: 1 });
  res.json({ designations });
}

export async function createDesignation(req: Request, res: Response) {
  const designation = await Designation.create(req.body);
  res.status(201).json({ designation });

  logAudit(req, {
    category: "designation",
    action: "designation.create",
    targetType: "Designation",
    targetId: designation._id.toString(),
    targetLabel: designation.title,
    description: `Created designation "${designation.title}"`,
  });
}

export async function getDesignation(req: Request, res: Response) {
  const designation = await Designation.findById(req.params.id).populate("department", "name");
  if (!designation) {
    res.status(404).json({ message: "Designation not found" });
    return;
  }
  res.json({ designation });
}

export async function updateDesignation(req: Request, res: Response) {
  const designation = await Designation.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).populate("department", "name");
  if (!designation) {
    res.status(404).json({ message: "Designation not found" });
    return;
  }
  res.json({ designation });

  logAudit(req, {
    category: "designation",
    action: "designation.update",
    targetType: "Designation",
    targetId: designation._id.toString(),
    targetLabel: designation.title,
    description: `Updated designation "${designation.title}"`,
  });
}

export async function deleteDesignation(req: Request, res: Response) {
  const designation = await Designation.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true },
  );
  if (!designation) {
    res.status(404).json({ message: "Designation not found" });
    return;
  }
  res.json({ designation });

  logAudit(req, {
    category: "designation",
    action: "designation.deactivate",
    targetType: "Designation",
    targetId: designation._id.toString(),
    targetLabel: designation.title,
    description: `Deactivated designation "${designation.title}"`,
  });
}

export async function permanentlyDeleteDesignation(req: Request, res: Response) {
  const designation = await Designation.findById(req.params.id);
  if (!designation) { res.status(404).json({ message: "Designation not found" }); return; }
  if (await Employee.exists({ designation: designation._id })) {
    res.status(409).json({ message: "Remove this designation from employees before deleting it" });
    return;
  }
  const designationTitle = designation.title;
  const designationId = designation._id.toString();
  await designation.deleteOne();
  res.json({ message: "Designation deleted" });

  logAudit(req, {
    category: "designation",
    action: "designation.delete",
    targetType: "Designation",
    targetId: designationId,
    targetLabel: designationTitle,
    description: `Permanently deleted designation "${designationTitle}"`,
  });
}
