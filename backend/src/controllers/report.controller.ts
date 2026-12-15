import type { Request, Response } from "express";
import { Employee } from "../models/employee.model";
import { Attendance } from "../models/attendance.model";
import { LeaveRequest } from "../models/leave-request.model";
import { Payslip } from "../models/payslip.model";
import type { Permission } from "../types/permissions";

const access: Record<string, Permission> = {
  employees: "VIEW_EMPLOYEES",
  attendance: "MANAGE_ATTENDANCE",
  leave: "APPROVE_LEAVE",
  payslips: "MANAGE_PAYSLIPS",
};

type ReportRow = Record<string, string | number>;
const nameOf = (person: { firstName?: string; lastName?: string; employeeId?: string } | null) =>
  person ? `${person.firstName ?? ""} ${person.lastName ?? ""}`.trim() || person.employeeId || "Unknown" : "Unknown";

export async function getReport(req: Request, res: Response) {
  const type = String(req.query.type ?? "employees");
  if (!Object.hasOwn(access, type)) { res.status(400).json({ message: "Unknown report type" }); return; }
  const permissions = req.auth?.permissions ?? [];
  const allowed = permissions.includes(access[type]) || (type === "employees" && (permissions.includes("MANAGE_EMPLOYEES") || permissions.includes("MANAGE_ROLES")));
  if (!allowed) { res.status(403).json({ message: "Insufficient permissions" }); return; }

  const from = String(req.query.from ?? "");
  const to = String(req.query.to ?? "");
  const validDate = /^\d{4}-\d{2}-\d{2}$/;
  if (!validDate.test(from) || !validDate.test(to)) { res.status(400).json({ message: "Select a valid date range" }); return; }
  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T23:59:59.999Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start.toISOString().slice(0, 10) !== from || end.toISOString().slice(0, 10) !== to || start > end || end.getTime() - start.getTime() > 366 * 86400000) {
    res.status(400).json({ message: "Date range must be within one year" }); return;
  }

  let columns: string[] = [];
  let rows: ReportRow[] = [];
  if (type === "employees") {
    columns = ["Employee ID", "Name", "Email", "Department", "Designation", "Joined", "Status"];
    const items = await Employee.find({ joiningDate: { $gte: start, $lte: end } }).select("employeeId firstName lastName email department designation joiningDate employmentStatus").populate("department", "name").populate("designation", "title").sort({ joiningDate: -1 }).lean();
    rows = items.map((item) => ({ "Employee ID": item.employeeId, Name: nameOf(item), Email: item.email, Department: (item.department as unknown as { name?: string } | null)?.name ?? "Unassigned", Designation: (item.designation as unknown as { title?: string } | null)?.title ?? "Unassigned", Joined: item.joiningDate.toISOString().slice(0, 10), Status: item.employmentStatus }));
  } else if (type === "attendance") {
    columns = ["Date", "Employee ID", "Employee", "Check in", "Check out", "Hours", "Late"];
    const items = await Attendance.find({ date: { $gte: start, $lte: end } }).populate("employee", "employeeId firstName lastName").sort({ date: -1 }).lean();
    rows = items.map((item) => { const person = item.employee as unknown as { employeeId?: string; firstName?: string; lastName?: string } | null; return { Date: item.date.toISOString().slice(0, 10), "Employee ID": person?.employeeId ?? "—", Employee: nameOf(person), "Check in": item.checkIn?.at ? item.checkIn.at.toISOString() : "—", "Check out": item.checkOut?.at ? item.checkOut.at.toISOString() : "—", Hours: item.workingHours ?? 0, Late: item.isLate ? "Yes" : "No" }; });
  } else if (type === "leave") {
    columns = ["Employee ID", "Employee", "Leave type", "From", "To", "Days", "Status", "Reason"];
    const items = await LeaveRequest.find({ startDate: { $lte: end }, endDate: { $gte: start } }).populate("employee", "employeeId firstName lastName").populate("leaveType", "name").sort({ startDate: -1 }).lean();
    rows = items.map((item) => { const person = item.employee as unknown as { employeeId?: string; firstName?: string; lastName?: string } | null; return { "Employee ID": person?.employeeId ?? "—", Employee: nameOf(person), "Leave type": (item.leaveType as unknown as { name?: string } | null)?.name ?? "Unknown", From: item.startDate.toISOString().slice(0, 10), To: item.endDate.toISOString().slice(0, 10), Days: item.days, Status: item.status, Reason: item.reason }; });
  } else {
    columns = ["Period", "Employee ID", "Employee", "Gross earnings", "LOP days", "Deductions", "Net pay", "Status"];
    const periods = [];
    for (let year = start.getUTCFullYear(); year <= end.getUTCFullYear(); year++) {
      periods.push({ year, month: { $gte: year === start.getUTCFullYear() ? start.getUTCMonth() + 1 : 1, $lte: year === end.getUTCFullYear() ? end.getUTCMonth() + 1 : 12 } });
    }
    const items = await Payslip.find({ $or: periods }).populate("employee", "employeeId firstName lastName").sort({ year: -1, month: -1 }).lean();
    rows = items.map((item) => { const person = item.employee as unknown as { employeeId?: string; firstName?: string; lastName?: string } | null; return { Period: `${item.year}-${String(item.month).padStart(2, "0")}`, "Employee ID": person?.employeeId ?? "—", Employee: nameOf(person), "Gross earnings": item.grossEarnings, "LOP days": item.lopDays, Deductions: item.totalDeductions, "Net pay": item.netPay, Status: item.status }; });
  }
  res.json({ type, from, to, columns, rows, total: rows.length });
}
