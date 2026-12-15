import type { Request, Response } from "express";
import { AccessRole } from "../models/access-role.model";
import { Employee } from "../models/employee.model";

export async function listAccessRoles(_req: Request, res: Response) {
  const roles = await AccessRole.find().sort({ name: 1 });
  res.json({ roles });
}

export async function createAccessRole(req: Request, res: Response) {
  if (["super admin", "hr admin", "manager", "accountant"].includes(req.body.name.toLowerCase())) {
    res.status(409).json({ message: "This role name is reserved" });
    return;
  }
  const exists = await AccessRole.exists({ name: new RegExp(`^${req.body.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") });
  if (exists) { res.status(409).json({ message: "A role with this name already exists" }); return; }
  const role = await AccessRole.create(req.body);
  res.status(201).json({ role });
}

export async function updateAccessRole(req: Request, res: Response) {
  if (["super admin", "hr admin", "manager", "accountant"].includes(req.body.name.toLowerCase())) {
    res.status(409).json({ message: "This role name is reserved" });
    return;
  }
  const duplicate = await AccessRole.exists({
    _id: { $ne: req.params.id },
    name: new RegExp(`^${req.body.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
  });
  if (duplicate) { res.status(409).json({ message: "A role with this name already exists" }); return; }
  const role = await AccessRole.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!role) { res.status(404).json({ message: "Role not found" }); return; }
  res.json({ role });
}

export async function deleteAccessRole(req: Request, res: Response) {
  if (await Employee.exists({ accessRole: req.params.id })) {
    res.status(409).json({ message: "Reassign employees using this role before deleting it" });
    return;
  }
  const role = await AccessRole.findByIdAndDelete(req.params.id);
  if (!role) { res.status(404).json({ message: "Role not found" }); return; }
  res.json({ message: "Role deleted" });
}
