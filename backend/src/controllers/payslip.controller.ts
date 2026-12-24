import type { Request, Response } from "express";
import PDFDocument from "pdfkit";
import { existsSync } from "node:fs";
import path from "node:path";
import { Employee } from "../models/employee.model";
import { LeaveRequest } from "../models/leave-request.model";
import { LeaveType } from "../models/leave-type.model";
import { Payslip } from "../models/payslip.model";
import { sendPushToEmployees } from "../utils/push.util";
import { logAudit } from "../utils/audit.util";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const currency = (value: number) => `Rs. ${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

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
    .filter((item) => {
      const component = item.component as unknown as { category: string; name: string };
      return component.category === "deduction" && component.name.trim().toLowerCase() !== "lop";
    })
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

  const employeeLabel = `${employee.firstName} ${employee.lastName ?? ""}`.trim() || employee.employeeId;
  logAudit(req, {
    category: "payroll",
    action: "payslip.generate",
    targetType: "Payslip",
    targetId: payslip!._id.toString(),
    targetLabel: employeeLabel,
    description: `Generated payslip for ${employeeLabel} (${month}/${year})`,
  });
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
    select: "firstName lastName employeeId email designation bankDetails",
    populate: [{ path: "designation", select: "title" }],
  });
  if (!payslip) {
    res.status(404).json({ message: "Payslip not found" });
    return;
  }
  const admin = isPayrollAdmin(req.auth?.permissions);
  const ownsIt = !!payslip.employee && payslip.employee._id.toString() === req.auth!.employeeId;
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

export async function getPayslipPdf(req: Request, res: Response) {
  const payslip = await Payslip.findById(req.params.id).populate({
    path: "employee",
    select: "firstName lastName employeeId email designation bankDetails",
    populate: [{ path: "designation", select: "title" }],
  });
  if (!payslip) {
    res.status(404).json({ message: "Payslip not found" });
    return;
  }
  const admin = isPayrollAdmin(req.auth?.permissions);
  const employee = payslip.employee as unknown as { _id: { toString(): string }; firstName: string; lastName: string; employeeId: string; email?: string; designation?: { title?: string } | null; bankDetails?: { bankName?: string; accountNumber?: string } } | null;
  const ownsIt = !!employee && employee._id.toString() === req.auth!.employeeId;
  if (!admin && !ownsIt) {
    res.status(403).json({ message: "Insufficient permissions" });
    return;
  }
  if (!admin && payslip.status !== "published") {
    res.status(404).json({ message: "Payslip not found" });
    return;
  }

  const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="payslip-${MONTH_NAMES[payslip.month - 1]}-${payslip.year}.pdf"`);
  doc.pipe(res);

  const brown = "#705243";
  const rose = "#c8aa9b";
  const pale = "#e7d6ce";
  const left = 42;
  const width = 511;
  const right = left + width;
  const line = (y: number) => doc.strokeColor("#bcb5b0").lineWidth(0.5).moveTo(left, y).lineTo(right, y).stroke();
  const text = (value: string, x: number, y: number, w: number, align: "left" | "center" | "right" = "left", bold = false, size = 9) => {
    doc.fillColor("#241f1b").font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size).text(value, x, y, { width: w, align, lineBreak: false });
  };
  const band = (label: string, y: number, h = 23) => {
    doc.rect(left, y, width, h).fill(brown);
    doc.fillColor("#fff").font("Helvetica-Bold").fontSize(9).text(label, left + 8, y + 7, { width: width - 16 });
    return y + h;
  };
  const rows = [
    ...payslip.deductions.map((item) => ({ name: item.name, amount: item.amount })),
    ...(payslip.lopDays > 0 || payslip.lopAmount > 0 ? [{ name: `Loss of Pay (${payslip.lopDays} day${payslip.lopDays === 1 ? "" : "s"})`, amount: payslip.lopAmount }] : []),
  ];
  doc.addPage();
  doc.rect(left, 42, width, 754).strokeColor("#8b8580").lineWidth(0.8).stroke();
  const logoPath = path.resolve(__dirname, "../../../public/logo.png");
  if (existsSync(logoPath)) doc.image(logoPath, left + 12, 54, { width: 52 });
  else text("MIREVA", left + 12, 65, 120, "left", true, 18);
  doc.rect(right - 116, 54, 116, 42).fill(brown);
  doc.fillColor("#fff").font("Helvetica-Bold").fontSize(17).text("PAYSLIP", right - 108, 66, { width: 100, align: "center" });

  let y = 134;
  const infoWidth = 230;
  const cols = [94, 91, 96];
  doc.rect(left, y, width, 20).fill(rose);
  text("EMPLOYEE INFORMATION", left, y + 5, infoWidth, "center", true, 8);
  for (const [index, heading] of ["PAY PERIOD", "PAY TYPE", "PAYMENT METHOD"].entries()) {
    text(heading, left + infoWidth + cols.slice(0, index).reduce((a, b) => a + b, 0), y + 5, cols[index], "center", true, 8);
  }
  y += 20;
  const fields = [
    `Name: ${employee ? `${employee.firstName} ${employee.lastName}` : "Deleted employee"}`,
    `Position: ${employee?.designation?.title ?? "-"}`,
    `Employee ID: ${employee?.employeeId ?? "-"}`,
    `Email: ${employee?.email ?? "-"}`,
  ];
  for (const field of fields) { text(field, left + 7, y + 6, infoWidth - 14); y += 26; line(y); }
  const infoTop = 154;
  text(`${MONTH_NAMES[payslip.month - 1]} ${payslip.year}`, left + infoWidth, infoTop + 17, cols[0], "center");
  text("MONTHLY", left + infoWidth + cols[0], infoTop + 17, cols[1], "center");
  text(employee?.bankDetails?.bankName ? "Bank transfer" : "-", right - cols[2], infoTop + 17, cols[2], "center");
  doc.rect(left + infoWidth, infoTop + 52, width - infoWidth, 20).fill(rose);
  ["PAYROLL #", "ACCOUNT NUMBER", "BANK"].forEach((heading, index) => text(heading, left + infoWidth + cols.slice(0, index).reduce((a, b) => a + b, 0), infoTop + 57, cols[index], "center", true, 8));
  text(employee?.employeeId ?? "-", left + infoWidth, infoTop + 82, cols[0], "center");
  text(employee?.bankDetails?.accountNumber ? `**** ${employee.bankDetails.accountNumber.slice(-4)}` : "-", left + infoWidth + cols[0], infoTop + 82, cols[1], "center");
  text(employee?.bankDetails?.bankName ?? "-", right - cols[2], infoTop + 82, cols[2], "center");
  y = band("EARNINGS", y);
  doc.fillColor("#fff").font("Helvetica-Bold").fontSize(9).text("HOURS", left + 278, y - 16, { width: 60, align: "center" }).text("RATE", left + 350, y - 16, { width: 55, align: "center" }).text("AMOUNT", right - 104, y - 16, { width: 96, align: "center" });
  for (const item of payslip.earnings) {
    text(item.name, left + 7, y + 6, 265); text("-", left + 278, y + 6, 60, "center"); text("-", left + 350, y + 6, 55, "center");
    doc.rect(right - 108, y, 108, 25).fill(pale); text(currency(item.amount), right - 104, y + 6, 98, "right"); y += 25; line(y);
  }
  y = band("GROSS PAY", y);
  doc.fillColor("#fff").font("Helvetica-Bold").fontSize(9).text(currency(payslip.grossEarnings), right - 115, y - 16, { width: 107, align: "right" });
  y += 18;
  y = band("DEDUCTIONS", y);
  doc.fillColor("#fff").font("Helvetica-Bold").fontSize(9).text("AMOUNT", right - 105, y - 16, { width: 97, align: "center" });
  for (const item of rows) { text(item.name, left + 7, y + 6, 380); doc.rect(right - 108, y, 108, 25).fill(pale); text(currency(item.amount), right - 104, y + 6, 98, "right"); y += 25; line(y); }
  y = band("TOTAL DEDUCTIONS", y);
  doc.fillColor("#fff").font("Helvetica-Bold").fontSize(9).text(currency(payslip.totalDeductions), right - 115, y - 16, { width: 107, align: "right" });
  y += 15;
  doc.rect(right - 205, y, 205, 32).fill(brown);
  doc.fillColor("#fff").font("Helvetica-Bold").fontSize(9).text("NET PAY", right - 196, y + 11);
  doc.fontSize(14).text(currency(payslip.netPay), right - 116, y + 8, { width: 106, align: "right" });
  text(`Payslip for ${MONTH_NAMES[payslip.month - 1]} ${payslip.year} - ${payslip.status}`, left + 15, 758, width - 30, "center", false, 8);

  doc.end();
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

  sendPushToEmployees([payslip.employee.toString()], {
    title: "Payslip published",
    body: `Your payslip for ${payslip.month}/${payslip.year} is now available.`,
    data: { type: "payslip-published", payslipId: payslip._id.toString() },
  }).catch(() => {});

  logAudit(req, {
    category: "payroll",
    action: "payslip.publish",
    targetType: "Payslip",
    targetId: payslip._id.toString(),
    description: `Published payslip for ${payslip.month}/${payslip.year}`,
  });
}

export async function deletePayslip(req: Request, res: Response) {
  const payslip = await Payslip.findById(req.params.id);
  if (!payslip) {
    res.status(404).json({ message: "Payslip not found" });
    return;
  }
  if (payslip.status === "published") {
    const employeeExists = await Employee.exists({ _id: payslip.employee });
    if (employeeExists) {
      res.status(409).json({ message: "Published payslips cannot be deleted" });
      return;
    }
    // The employee this payslip belonged to has since been permanently deleted, so it can
    // never be viewed, regenerated, or matched to anyone again — safe to clean up.
  }
  const payslipId = payslip._id.toString();
  const { month, year } = payslip;
  await payslip.deleteOne();
  res.json({ message: "Payslip deleted" });

  logAudit(req, {
    category: "payroll",
    action: "payslip.delete",
    targetType: "Payslip",
    targetId: payslipId,
    description: `Deleted payslip for ${month}/${year}`,
  });
}
