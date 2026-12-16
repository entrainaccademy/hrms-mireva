import type { Request, Response } from "express";
import { Employee } from "../models/employee.model";
import { Designation } from "../models/designation.model";
import { LeaveRequest } from "../models/leave-request.model";

export async function getDashboardSummary(_req: Request, res: Response) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map((part) => [part.type, part.value]));
  const dayStart = new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00.000Z`);
  const [total, active, inactive, byDesignation, pendingLeaveRequests, onLeaveToday, employees] = await Promise.all([
    Employee.countDocuments({}),
    Employee.countDocuments({ employmentStatus: "active" }),
    Employee.countDocuments({ employmentStatus: { $ne: "active" } }),
    Employee.aggregate([
      { $match: { designation: { $ne: null } } },
      { $group: { _id: "$designation", count: { $sum: 1 } } },
      { $lookup: { from: "designations", localField: "_id", foreignField: "_id", as: "designation" } },
      { $unwind: "$designation" },
      { $project: { _id: 0, designation: "$designation.title", count: 1 } },
      { $sort: { count: -1 } },
    ]),
    LeaveRequest.countDocuments({ status: "pending" }),
    LeaveRequest.countDocuments({ status: "approved", startDate: { $lte: dayStart }, endDate: { $gte: dayStart } }),
    Employee.find().select("firstName lastName dateOfBirth joiningDate employmentStatus").lean(),
  ]);

  const designationCount = await Designation.countDocuments({ isActive: true });
  const windowEnd = new Date(dayStart);
  windowEnd.setUTCDate(windowEnd.getUTCDate() + 30);

  function nextOccurrence(date: Date) {
    const month = date.getUTCMonth();
    const day = date.getUTCDate();
    let year = dayStart.getUTCFullYear();
    let next = new Date(Date.UTC(year, month, day));
    if (next < dayStart) next = new Date(Date.UTC(++year, month, day));
    return next;
  }

  const birthdays = employees.filter((item) => item.employmentStatus === "active" && item.dateOfBirth).map((item) => ({
    employeeId: item._id.toString(), name: `${item.firstName} ${item.lastName}`.trim(), date: nextOccurrence(item.dateOfBirth!),
  })).filter((item) => item.date <= windowEnd).sort((a, b) => a.date.getTime() - b.date.getTime());

  const anniversaries = employees.filter((item) => item.employmentStatus === "active" && item.joiningDate).map((item) => ({
    employeeId: item._id.toString(), name: `${item.firstName} ${item.lastName}`.trim(), date: nextOccurrence(item.joiningDate), joiningDate: item.joiningDate,
  })).filter((item) => item.date <= windowEnd && item.date.getUTCFullYear() > item.joiningDate.getUTCFullYear()).sort((a, b) => a.date.getTime() - b.date.getTime());

  const hiringTrend = Array.from({ length: 6 }, (_, index) => {
    const monthStart = new Date(Date.UTC(dayStart.getUTCFullYear(), dayStart.getUTCMonth() - 5 + index, 1));
    const monthEnd = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1));
    return { label: monthStart.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }), count: employees.filter((item) => item.joiningDate >= monthStart && item.joiningDate < monthEnd).length };
  });

  res.json({
    totalEmployees: total,
    activeEmployees: active,
    inactiveEmployees: inactive,
    designationCount,
    employeesByDesignation: byDesignation,
    pendingLeaveRequests,
    onLeaveToday,
    upcomingBirthdayCount: birthdays.length,
    upcomingAnniversaryCount: anniversaries.length,
    upcomingBirthdays: birthdays.slice(0, 6).map((item) => ({ ...item, date: item.date.toISOString() })),
    upcomingAnniversaries: anniversaries.slice(0, 6).map((item) => ({ employeeId: item.employeeId, name: item.name, date: item.date.toISOString(), years: item.date.getUTCFullYear() - item.joiningDate.getUTCFullYear() })),
    hiringTrend,
  });
}
