import type { Request, Response } from "express";
import { Workplace } from "../models/workplace.model";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function listWorkplaces(_req: Request, res: Response) {
  const workplaces = await Workplace.find().sort({ name: 1 });
  res.json({ workplaces });
}

export async function createWorkplace(req: Request, res: Response) {
  if (await Workplace.exists({ name: { $regex: `^${escapeRegex(req.body.name)}$`, $options: "i" } })) {
    res.status(409).json({ message: "A workplace with this name already exists" });
    return;
  }
  const workplace = await Workplace.create(req.body);
  res.status(201).json({ workplace });
}

export async function updateWorkplace(req: Request, res: Response) {
  if (req.body.name && (await Workplace.exists({ _id: { $ne: req.params.id }, name: { $regex: `^${escapeRegex(req.body.name)}$`, $options: "i" } }))) {
    res.status(409).json({ message: "A workplace with this name already exists" });
    return;
  }
  const workplace = await Workplace.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!workplace) {
    res.status(404).json({ message: "Workplace not found" });
    return;
  }
  res.json({ workplace });
}

export async function deleteWorkplace(req: Request, res: Response) {
  const workplace = await Workplace.findByIdAndDelete(req.params.id);
  if (!workplace) {
    res.status(404).json({ message: "Workplace not found" });
    return;
  }
  res.json({ message: "Workplace deleted" });
}
