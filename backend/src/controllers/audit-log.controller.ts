import type { Request, Response } from "express";
import { AuditLog } from "../models/audit-log.model";

export async function listAuditLogs(req: Request, res: Response) {
  const { actor, category, action, from, to, search, page = "1", limit = "25" } = req.query as Record<string, string>;

  const filter: Record<string, unknown> = {};
  if (actor) filter.actor = actor;
  if (category) filter.category = category;
  if (action) filter.action = action;
  if (from || to) {
    const createdAt: Record<string, Date> = {};
    if (from) createdAt.$gte = new Date(`${from}T00:00:00.000Z`);
    if (to) createdAt.$lte = new Date(`${to}T23:59:59.999Z`);
    filter.createdAt = createdAt;
  }
  if (search) {
    filter.$or = [
      { description: { $regex: search, $options: "i" } },
      { actorName: { $regex: search, $options: "i" } },
      { targetLabel: { $regex: search, $options: "i" } },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    AuditLog.countDocuments(filter),
  ]);

  res.json({ logs, total, page: pageNum, limit: limitNum, pages: Math.ceil(total / limitNum) });
}

export async function listAuditCategories(_req: Request, res: Response) {
  const categories = await AuditLog.distinct("category");
  res.json({ categories });
}
