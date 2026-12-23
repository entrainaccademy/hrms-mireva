import type { Request, Response } from "express";
import { Employee } from "../models/employee.model";
import { LeaveRequest } from "../models/leave-request.model";
import { AttendanceRequest } from "../models/attendance-request.model";
import { NotificationState } from "../models/notification-state.model";
import { DeviceToken } from "../models/device-token.model";

interface NotificationItem {
  key: string;
  title: string;
  description: string;
  href: string;
  category: "leave" | "attendance" | "occasion";
  date: Date;
}

function dateLabel(date: Date) {
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

async function buildNotifications(req: Request): Promise<NotificationItem[]> {
  const employeeId = req.auth!.employeeId;
  const canApprove = req.auth!.permissions.includes("APPROVE_LEAVE");
  const canApproveAttendance = req.auth!.permissions.includes("MANAGE_ATTENDANCE");
  const canViewEmployees = req.auth!.permissions.some((permission) => ["VIEW_EMPLOYEES", "MANAGE_EMPLOYEES", "MANAGE_ROLES"].includes(permission));
  const [pendingRequests, decisions, pendingAttendanceRequests, employees] = await Promise.all([
    canApprove ? LeaveRequest.find({ status: "pending", employee: { $ne: employeeId } }).sort({ createdAt: -1 }).limit(50).populate("employee", "firstName lastName").lean() : Promise.resolve([]),
    LeaveRequest.find({ employee: employeeId, status: { $in: ["approved", "rejected"] } }).sort({ reviewedAt: -1 }).limit(50).lean(),
    canApproveAttendance ? AttendanceRequest.find({ status: "pending", employee: { $ne: employeeId } }).sort({ createdAt: -1 }).limit(50).populate("employee", "firstName lastName").lean() : Promise.resolve([]),
    canViewEmployees ? Employee.find({ employmentStatus: "active" }).select("firstName lastName dateOfBirth joiningDate").lean() : Promise.resolve([]),
  ]);

  const items: NotificationItem[] = pendingRequests.map((request) => {
    const requester = request.employee as unknown as { firstName: string; lastName: string } | null;
    const name = requester ? [requester.firstName, requester.lastName].filter(Boolean).join(" ") : "An employee";
    return {
      key: `leave-request:${request._id}`,
      title: "Leave request to review",
      description: `${name} requested leave from ${dateLabel(request.startDate)} to ${dateLabel(request.endDate)}.`,
      href: "/leave",
      category: "leave",
      date: request.createdAt,
    };
  });

  for (const request of pendingAttendanceRequests) {
    const requester = request.employee as unknown as { firstName: string; lastName: string } | null;
    const name = requester ? [requester.firstName, requester.lastName].filter(Boolean).join(" ") : "An employee";
    items.push({
      key: `attendance-request:${request._id}`,
      title: "Attendance request to review",
      description: `${name} requested a correction for ${dateLabel(request.date)}.`,
      href: "/attendance?section=requests",
      category: "attendance",
      date: request.createdAt,
    });
  }

  for (const request of decisions) {
    items.push({
      key: `leave-decision:${request._id}:${request.status}`,
      title: request.status === "approved" ? "Leave approved" : "Leave declined",
      description: `Your leave request for ${dateLabel(request.startDate)} to ${dateLabel(request.endDate)} was ${request.status}.`,
      href: "/leave",
      category: "leave",
      date: request.reviewedAt ?? request.updatedAt,
    });
  }

  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map((part) => [part.type, part.value]));
  const today = new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00.000Z`);
  const lastDay = new Date(today);
  lastDay.setUTCDate(lastDay.getUTCDate() + 14);
  function occurrence(source: Date) {
    let date = new Date(Date.UTC(today.getUTCFullYear(), source.getUTCMonth(), source.getUTCDate()));
    if (date < today) date = new Date(Date.UTC(today.getUTCFullYear() + 1, source.getUTCMonth(), source.getUTCDate()));
    return date;
  }
  for (const employee of employees) {
    const name = [employee.firstName, employee.lastName].filter(Boolean).join(" ");
    if (employee.dateOfBirth) {
      const date = occurrence(employee.dateOfBirth);
      if (date <= lastDay) items.push({ key: `birthday:${employee._id}:${date.toISOString().slice(0, 10)}`, title: "Upcoming birthday", description: `${name}'s birthday is on ${dateLabel(date)}.`, href: `/employees/${employee._id}`, category: "occasion", date });
    }
    if (employee.joiningDate) {
      const date = occurrence(employee.joiningDate);
      const years = date.getUTCFullYear() - employee.joiningDate.getUTCFullYear();
      if (years > 0 && date <= lastDay) items.push({ key: `anniversary:${employee._id}:${date.toISOString().slice(0, 10)}`, title: "Work anniversary", description: `${name} completes ${years} ${years === 1 ? "year" : "years"} on ${dateLabel(date)}.`, href: `/employees/${employee._id}`, category: "occasion", date });
    }
  }
  return items.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 100);
}

export async function listNotifications(req: Request, res: Response) {
  const items = await buildNotifications(req);
  const states = await NotificationState.find({ employee: req.auth!.employeeId, key: { $in: items.map((item) => item.key) } }).lean();
  const stateByKey = new Map(states.map((state) => [state.key, state]));
  const notifications = items.filter((item) => !stateByKey.get(item.key)?.dismissedAt).map((item) => ({ ...item, read: !!stateByKey.get(item.key)?.readAt }));
  res.json({ notifications, unreadCount: notifications.filter((item) => !item.read).length });
}

export async function markNotificationRead(req: Request, res: Response) {
  const items = await buildNotifications(req);
  if (!items.some((item) => item.key === req.params.key)) { res.status(404).json({ message: "Notification not found" }); return; }
  await NotificationState.updateOne({ employee: req.auth!.employeeId, key: req.params.key }, { $set: { readAt: new Date() } }, { upsert: true });
  res.json({ message: "Notification marked as read" });
}

export async function markAllNotificationsRead(req: Request, res: Response) {
  const items = await buildNotifications(req);
  if (items.length) await NotificationState.bulkWrite(items.map((item) => ({ updateOne: { filter: { employee: req.auth!.employeeId, key: item.key }, update: { $set: { readAt: new Date() } }, upsert: true } })));
  res.json({ message: "Notifications marked as read" });
}

export async function dismissNotification(req: Request, res: Response) {
  const items = await buildNotifications(req);
  if (!items.some((item) => item.key === req.params.key)) { res.status(404).json({ message: "Notification not found" }); return; }
  await NotificationState.updateOne({ employee: req.auth!.employeeId, key: req.params.key }, { $set: { dismissedAt: new Date() } }, { upsert: true });
  res.json({ message: "Notification dismissed" });
}

export async function registerDevice(req: Request, res: Response) {
  const { token, platform } = req.body as { token: string; platform: string };
  await DeviceToken.findOneAndUpdate(
    { token },
    { employee: req.auth!.employeeId, platform },
    { upsert: true, new: true, runValidators: true },
  );
  res.status(201).json({ message: "Device registered" });
}

export async function unregisterDevice(req: Request, res: Response) {
  await DeviceToken.deleteOne({ token: req.params.token, employee: req.auth!.employeeId });
  res.json({ message: "Device unregistered" });
}
