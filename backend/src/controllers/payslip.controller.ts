import type { Request, Response } from "express";
import { Employee } from "../models/employee.model";
import { LeaveRequest } from "../models/leave-request.model";
import { LeaveType } from "../models/leave-type.model";
import { Payslip } from "../models/payslip.model";

const isPayrollAdmin = (permissions?: readonly string[]) => !!permissions?.includes("MANAGE_PAYSLIPS");
const dayMs = 24 * 60 * 60 * 1000;
const round2 = (value: number) => Math.round(value * 100) / 100;

async function calculateLopDays(employeeId: string, monthStart: Date, monthEnd: Date) {
  const unpaidLeaveTypeIds = await LeaveType.find({ isPaid: false }).distinct("_id");
  if (unpaidLeaveTypeIds.length === 0) return 0;

  const leaveRequests = await LeaveRequest.find({
    employee: employeeId,
    status: "approved",
    leaveType: { $in: unpaidLeaveTypeIds },
    startDate: { $lte: monthEnd },
    endDate: { $gte: monthStart },
  });

  let lopDays = 0;
  for (const request of leaveRequests) {
    const overlapStart = request.startDate > monthStart ? request.startDate : monthStart;
    const overlapEnd = request.endDate < monthEnd ? request.endDate : monthEnd;
    let days = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / dayMs) + 1;
    if (request.startSession && overlapStart.getTime() === request.startDate.getTime()) days -= 0.5;
    if (request.endSession && overlapEnd.getTime() === request.endDate.getTime()) days -= 0.5;
    lopDays += Math.max(0, days);
  }
  return lopDays;
}

export async function generatePayslip(req: Request, res: Response) {
  const { employee: employeeId, month, year } = req.body as { employee: string; month: number; year: number };

  const employee = await Employee.findById(employeeId).populate("salaryStructure.component", "name category isActive");
  if (!employee) {
    res.status(404).json({ message: "Employee not found" });
    return;
  }
  if (employee.salaryStructure.length === 0) {
    res.status(400).json({ message: "This employee has no salary structure set" });
    return;
  }

  const existing = await Payslip.findOne({ employee: employeeId, month, year });
  if (existing && existing.status === "published") {
    res.status(409).json({ message: "This payslip is already published. Delete it first to regenerate." });
    return;
  }

  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const monthEnd = new Date(Date.UTC(year, month, 0));
  const daysInMonth = monthEnd.getUTCDate();

  const lopDays = await calculateLopDays(employeeId, monthStart, monthEnd);

  const earnings = employee.salaryStructure
    .filter((item) => (item.component as unknown as { category: string }).category === "earning")
    .map((item) => ({ name: (item.component as unknown as { name: string }).name, amount: item.amount }));
  const deductions = employee.salaryStructure
    .filter((item) => (item.component as unknown as { category: string }).category === "deduction")
    .map((item) => ({ name: (item.component as unknown as { name: string }).name, amount: item.amount }));

  const grossEarnings = round2(earnings.reduce((sum, item) => sum + item.amount, 0));
  const fixedDeductions = round2(deductions.reduce((sum, item) => sum + item.amount, 0));
  const lopAmount = round2((grossEarnings / daysInMonth) * lopDays);
  const totalDeductions = round2(fixedDeductions + lopAmount);
  const netPay = round2(grossEarnings - totalDeductions);

  const payslip = await Payslip.findOneAndUpdate(
    { employee: employeeId, month, year },
    {
      employee: employeeId,
      month,
      year,
      earnings,
      grossEarnings,
      lopDays,
      lopAmount,
      deductions,
      totalDeductions,
      netPay,
      status: "draft",
      generatedBy: req.auth!.employeeId,
      generatedAt: new Date(),
      $unset: { publishedAt: "" },
    },
    { upsert: true, new: true, runValidators: true },
  );

  res.status(existing ? 200 : 201).json({ payslip });
}

export async function listPayslips(req: Request, res: Response) {
  const admin = isPayrollAdmin(req.auth?.permissions);
  const { employee, month, year, status } = req.query as Record<string, string>;

  const filter: Record<string, unknown> = {};
  filter.employee = admin && employee ? employee : admin ? undefined : req.auth!.employeeId;
  if (!filter.employee) delete filter.employee;
  if (month) filter.month = Number(month);
  if (year) filter.year = Number(year);
  if (status && ["draft", "published"].includes(status)) filter.status = status;
  if (!admin) filter.status = "published";

  const payslips = await Payslip.find(filter)
    .populate({ path: "employee", select: "firstName lastName employeeId email designation", populate: { path: "designation", select: "title" } })
    .populate("generatedBy", "firstName lastName")
    .sort({ year: -1, month: -1 });

  res.json({ payslips });
}

export async function getPayslip(req: Request, res: Response) {
  const payslip = await Payslip.findById(req.params.id).populate({
    path: "employee",
    select: "firstName lastName employeeId email designation department bankDetails",
    populate: [
      { path: "designation", select: "title" },
      { path: "department", select: "name" },
    ],
  });
  if (!payslip) {
    res.status(404).json({ message: "Payslip not found" });
    return;
  }
  const admin = isPayrollAdmin(req.auth?.permissions);
  const ownsIt = payslip.employee._id.toString() === req.auth!.employeeId;
  if (!admin && !ownsIt) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }
  if (!admin && payslip.status !== "published") {
    res.status(404).json({ message: "Payslip not found" });
    return;
  }
  res.json({ payslip });
}

export async function publishPayslip(req: Request, res: Response) {
  const payslip = await Payslip.findById(req.params.id);
  if (!payslip) {
    res.status(404).json({ message: "Payslip not found" });
    return;
  }
  if (payslip.status === "published") {
    res.status(409).json({ message: "This payslip is already published" });
    return;
  }
  payslip.status = "published";
  payslip.publishedAt = new Date();
  await payslip.save();
  res.json({ payslip });
}

export async function deletePayslip(req: Request, res: Response) {
  const payslip = await Payslip.findById(req.params.id);
  if (!payslip) {
    res.status(404).json({ message: "Payslip not found" });
    return;
  }
  if (payslip.status === "published") {
    res.status(409).json({ message: "Published payslips cannot be deleted" });
    return;
  }
  await payslip.deleteOne();
  res.json({ message: "Payslip deleted" });
}
