import type { Request, Response } from "express";
import { Employee } from "../models/employee.model";
import { Department } from "../models/department.model";
import { LeaveRequest } from "../models/leave-request.model";

export async function getDashboardSummary(_req: Request, res: Response) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map((part) => [part.type, part.value]));
  const dayStart = new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00.000Z`);
  const [total, active, inactive, byDepartment, pendingLeaveRequests, onLeaveToday] = await Promise.all([
    Employee.countDocuments({}),
    Employee.countDocuments({ employmentStatus: "active" }),
    Employee.countDocuments({ employmentStatus: { $ne: "active" } }),
    Employee.aggregate([
      { $match: { department: { $ne: null } } },
      { $group: { _id: "$department", count: { $sum: 1 } } },
      { $lookup: { from: "departments", localField: "_id", foreignField: "_id", as: "department" } },
      { $unwind: "$department" },
      { $project: { _id: 0, department: "$department.name", count: 1 } },
      { $sort: { count: -1 } },
    ]),
    LeaveRequest.countDocuments({ status: "pending" }),
    LeaveRequest.countDocuments({ status: "approved", startDate: { $lte: dayStart }, endDate: { $gte: dayStart } }),
  ]);

  const departmentCount = await Department.countDocuments({ isActive: true });

  res.json({
    totalEmployees: total,
    activeEmployees: active,
    inactiveEmployees: inactive,
    departmentCount,
    employeesByDepartment: byDepartment,
    pendingLeaveRequests,
    onLeaveToday,
  });
}
