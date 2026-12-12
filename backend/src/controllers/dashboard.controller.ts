import type { Request, Response } from "express";
import { Employee } from "../models/employee.model";
import { Department } from "../models/department.model";

export async function getDashboardSummary(_req: Request, res: Response) {
  const [total, active, inactive, byDepartment] = await Promise.all([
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
  ]);

  const departmentCount = await Department.countDocuments({ isActive: true });

  res.json({
    totalEmployees: total,
    activeEmployees: active,
    inactiveEmployees: inactive,
    departmentCount,
    employeesByDepartment: byDepartment,
  });
}
