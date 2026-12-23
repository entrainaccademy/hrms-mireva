import type { Request, Response } from "express";
import PDFDocument from "pdfkit";
import { Employee } from "../models/employee.model";
import { Attendance } from "../models/attendance.model";
import { LeaveRequest } from "../models/leave-request.model";
import { Payslip } from "../models/payslip.model";
import type { Permission } from "../types/permissions";

const access: Record<string, Permission> = {
  employees: "VIEW_EMPLOYEES",
  attendance: "MANAGE_ATTENDANCE",
  "shift-wise": "MANAGE_ATTENDANCE",
  "working-hours": "MANAGE_ATTENDANCE",
  leave: "APPROVE_LEAVE",
  payslips: "MANAGE_PAYSLIPS",
};

const labels: Record<string, string> = {
  employees: "Employee Report",
  attendance: "Daily Punch Report",
  "shift-wise": "Shift Wise Report",
  "working-hours": "Working Hours Report",
  leave: "Leave Report",
  payslips: "Payslip Report",
};

type ReportRow = Record<string, string | number>;
type ReportResult = { type: string; from: string; to: string; columns: string[]; rows: ReportRow[] };
type ReportOutcome = { error: { status: number; message: string } } | { error?: undefined; report: ReportResult };

const nameOf = (person: { firstName?: string; lastName?: string; employeeId?: string } | null) =>
  person ? `${person.firstName ?? ""} ${person.lastName ?? ""}`.trim() || person.employeeId || "Unknown" : "Unknown";

const minutesOf = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
function shiftWorkMinutes(shift: { startTime?: string; endTime?: string; breakMinutes?: number } | null | undefined) {
  if (!shift?.startTime || !shift.endTime) return null;
  const duration = (minutesOf(shift.endTime) - minutesOf(shift.startTime) + 1440) % 1440;
  return duration - (shift.breakMinutes ?? 0);
}

const objectIdPattern = /^[0-9a-fA-F]{24}$/;
const dateHeaderPattern = /^\d{2}-\d{2}-\d{4}$/;

function formatDateDMY(date: Date): string {
  const d = String(date.getUTCDate()).padStart(2, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${d}-${m}-${date.getUTCFullYear()}`;
}

function formatTimeIST(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true }).formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  const dayPeriod = (parts.find((part) => part.type === "dayPeriod")?.value ?? "").toUpperCase();
  return `${hour}:${minute} ${dayPeriod}`;
}

async function computeReport(req: Request): Promise<ReportOutcome> {
  const type = String(req.query.type ?? "employees");
  if (!Object.hasOwn(access, type)) return { error: { status: 400, message: "Unknown report type" } };
  const permissions = req.auth?.permissions ?? [];
  const allowed = permissions.includes(access[type]) || (type === "employees" && (permissions.includes("MANAGE_EMPLOYEES") || permissions.includes("MANAGE_ROLES")));
  if (!allowed) return { error: { status: 403, message: "Insufficient permissions" } };

  const from = String(req.query.from ?? "");
  const to = String(req.query.to ?? "");
  const validDate = /^\d{4}-\d{2}-\d{2}$/;
  if (!validDate.test(from) || !validDate.test(to)) return { error: { status: 400, message: "Select a valid date range" } };
  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T23:59:59.999Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start.toISOString().slice(0, 10) !== from || end.toISOString().slice(0, 10) !== to || start > end || end.getTime() - start.getTime() > 366 * 86400000) {
    return { error: { status: 400, message: "Date range must be within one year" } };
  }

  // Optional narrowing by a specific employee, department, or designation. Resolves to a list of
  // employee ids so every report type can apply it the same way.
  const employeeIdParam = String(req.query.employeeId ?? "");
  const departmentIdParam = String(req.query.departmentId ?? "");
  const designationIdParam = String(req.query.designationId ?? "");
  let employeeIds: string[] | null = null;
  if (employeeIdParam || departmentIdParam || designationIdParam) {
    const filter: Record<string, unknown> = {};
    if (employeeIdParam && objectIdPattern.test(employeeIdParam)) filter._id = employeeIdParam;
    if (departmentIdParam && objectIdPattern.test(departmentIdParam)) filter.department = departmentIdParam;
    if (designationIdParam && objectIdPattern.test(designationIdParam)) filter.designation = designationIdParam;
    employeeIds = (await Employee.find(filter).select("_id").lean()).map((item) => item._id.toString());
  }

  if (employeeIds && employeeIds.length === 0) {
    // The employee/department/designation filter matched nobody; every report type is employee-scoped.
    return { report: { type, from, to, columns: [], rows: [] } };
  }

  let columns: string[] = [];
  let rows: ReportRow[] = [];

  if (type === "employees") {
    const filter: Record<string, unknown> = { joiningDate: { $gte: start, $lte: end } };
    if (employeeIds) filter._id = { $in: employeeIds };
    columns = ["Employee ID", "Name", "Email", "Designation", "Joined", "Status"];
    const items = await Employee.find(filter).select("employeeId firstName lastName email designation joiningDate employmentStatus").populate("designation", "title").sort({ joiningDate: -1 }).lean();
    rows = items.map((item) => ({ "Employee ID": item.employeeId, Name: nameOf(item), Email: item.email, Designation: (item.designation as unknown as { title?: string } | null)?.title ?? "Unassigned", Joined: formatDateDMY(item.joiningDate), Status: item.employmentStatus }));
  } else if (type === "attendance") {
    // Daily Punch Report: one row per employee, one column per day in the range, so cap the range
    // to something that still fits a day-per-column grid.
    const dayCount = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    if (dayCount > 31) return { error: { status: 400, message: "Select a range of 31 days or fewer for the Daily Punch Report" } };

    const employeeFilter: Record<string, unknown> = { employmentStatus: "active" };
    if (employeeIds) employeeFilter._id = { $in: employeeIds };
    const people = await Employee.find(employeeFilter).select("employeeId firstName lastName designation").populate("designation", "title").sort({ firstName: 1 }).lean();

    const records = await Attendance.find({ date: { $gte: start, $lte: end }, employee: { $in: people.map((person) => person._id) } }).select("employee date checkIn checkOut").lean();
    const byEmployeeDate = new Map<string, Map<string, { checkIn?: Date; checkOut?: Date }>>();
    for (const record of records) {
      const key = (record.employee as unknown as { toString: () => string }).toString();
      const dateKey = record.date.toISOString().slice(0, 10);
      if (!byEmployeeDate.has(key)) byEmployeeDate.set(key, new Map());
      byEmployeeDate.get(key)!.set(dateKey, { checkIn: record.checkIn?.at, checkOut: record.checkOut?.at });
    }

    const dateKeys: string[] = [];
    for (let cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) dateKeys.push(cursor.toISOString().slice(0, 10));
    const dateHeaders = dateKeys.map((key) => { const [y, m, d] = key.split("-"); return `${d}-${m}-${y}`; });

    columns = ["Employee ID", "Employee", "Role", ...dateHeaders];
    rows = people.map((person) => {
      const row: ReportRow = {
        "Employee ID": person.employeeId,
        Employee: nameOf(person),
        Role: (person.designation as unknown as { title?: string } | null)?.title ?? "Unassigned",
      };
      const byDate = byEmployeeDate.get(person._id.toString());
      dateKeys.forEach((dateKey, index) => {
        const punch = byDate?.get(dateKey);
        row[dateHeaders[index]] = punch ? `${punch.checkIn ? formatTimeIST(punch.checkIn) : "—"}\n${punch.checkOut ? formatTimeIST(punch.checkOut) : "—"}` : "—";
      });
      return row;
    });
  } else if (type === "shift-wise") {
    const filter: Record<string, unknown> = { date: { $gte: start, $lte: end } };
    if (employeeIds) filter.employee = { $in: employeeIds };
    columns = ["Date", "Employee ID", "Employee", "Shift", "Expected start", "Check in", "Check out", "Hours", "Late"];
    const items = await Attendance.find(filter).populate("employee", "employeeId firstName lastName").populate("shift", "name startTime").sort({ shiftName: 1, date: -1 }).lean();
    rows = items.map((item) => {
      const person = item.employee as unknown as { employeeId?: string; firstName?: string; lastName?: string } | null;
      const shift = item.shift as unknown as { name?: string; startTime?: string } | null;
      return {
        Date: formatDateDMY(item.date),
        "Employee ID": person?.employeeId ?? "—",
        Employee: nameOf(person),
        Shift: shift?.name ?? item.shiftName ?? "Unassigned",
        "Expected start": shift?.startTime ?? "—",
        "Check in": item.checkIn?.at ? formatTimeIST(item.checkIn.at) : "—",
        "Check out": item.checkOut?.at ? formatTimeIST(item.checkOut.at) : "—",
        Hours: item.workingHours ?? 0,
        Late: item.isLate ? "Yes" : "No",
      };
    });
  } else if (type === "working-hours") {
    const filter: Record<string, unknown> = { date: { $gte: start, $lte: end } };
    if (employeeIds) filter.employee = { $in: employeeIds };
    columns = ["Employee ID", "Employee", "Designation", "Department", "Days present", "Total hours", "Expected hours", "Overtime hours"];
    const items = await Attendance.find(filter)
      .populate({ path: "employee", select: "employeeId firstName lastName designation department shift", populate: [{ path: "designation", select: "title" }, { path: "department", select: "name" }, { path: "shift", select: "startTime endTime breakMinutes" }] })
      .lean();

    const perEmployee = new Map<string, { person: { employeeId?: string; firstName?: string; lastName?: string; designation?: { title?: string } | null; department?: { name?: string } | null; shift?: { startTime?: string; endTime?: string; breakMinutes?: number } | null }; days: number; totalMinutes: number }>();
    for (const item of items) {
      const person = item.employee as unknown as { _id: { toString: () => string }; employeeId?: string; firstName?: string; lastName?: string; designation?: { title?: string } | null; department?: { name?: string } | null; shift?: { startTime?: string; endTime?: string; breakMinutes?: number } | null } | null;
      if (!person || !item.checkIn?.at) continue;
      const key = person._id.toString();
      const entry = perEmployee.get(key) ?? { person, days: 0, totalMinutes: 0 };
      entry.days += 1;
      entry.totalMinutes += Math.round((item.workingHours ?? 0) * 60);
      perEmployee.set(key, entry);
    }

    rows = Array.from(perEmployee.values())
      .sort((a, b) => nameOf(a.person).localeCompare(nameOf(b.person)))
      .map(({ person, days, totalMinutes }) => {
        const expectedPerDay = shiftWorkMinutes(person.shift);
        const expectedMinutes = expectedPerDay != null ? expectedPerDay * days : null;
        const totalHours = Number((totalMinutes / 60).toFixed(2));
        return {
          "Employee ID": person.employeeId ?? "—",
          Employee: nameOf(person),
          Designation: person.designation?.title ?? "Unassigned",
          Department: person.department?.name ?? "Unassigned",
          "Days present": days,
          "Total hours": totalHours,
          "Expected hours": expectedMinutes != null ? Number((expectedMinutes / 60).toFixed(2)) : "—",
          "Overtime hours": expectedMinutes != null ? Math.max(0, Number(((totalMinutes - expectedMinutes) / 60).toFixed(2))) : "—",
        };
      });
  } else if (type === "leave") {
    const filter: Record<string, unknown> = { startDate: { $lte: end }, endDate: { $gte: start } };
    if (employeeIds) filter.employee = { $in: employeeIds };
    columns = ["Employee ID", "Employee", "Leave type", "From", "To", "Days", "Status", "Reason"];
    const items = await LeaveRequest.find(filter).populate("employee", "employeeId firstName lastName").populate("leaveType", "name").sort({ startDate: -1 }).lean();
    rows = items.map((item) => { const person = item.employee as unknown as { employeeId?: string; firstName?: string; lastName?: string } | null; return { "Employee ID": person?.employeeId ?? "—", Employee: nameOf(person), "Leave type": (item.leaveType as unknown as { name?: string } | null)?.name ?? "Unknown", From: formatDateDMY(item.startDate), To: formatDateDMY(item.endDate), Days: item.days, Status: item.status, Reason: item.reason }; });
  } else {
    const periods = [];
    for (let year = start.getUTCFullYear(); year <= end.getUTCFullYear(); year++) {
      periods.push({ year, month: { $gte: year === start.getUTCFullYear() ? start.getUTCMonth() + 1 : 1, $lte: year === end.getUTCFullYear() ? end.getUTCMonth() + 1 : 12 } });
    }
    const filter: Record<string, unknown> = { $or: periods };
    if (employeeIds) filter.employee = { $in: employeeIds };
    columns = ["Period", "Employee ID", "Employee", "Gross earnings", "LOP days", "Deductions", "Net pay", "Status"];
    const items = await Payslip.find(filter).populate("employee", "employeeId firstName lastName").sort({ year: -1, month: -1 }).lean();
    rows = items.map((item) => { const person = item.employee as unknown as { employeeId?: string; firstName?: string; lastName?: string } | null; return { Period: `${item.year}-${String(item.month).padStart(2, "0")}`, "Employee ID": person?.employeeId ?? "—", Employee: nameOf(person), "Gross earnings": item.grossEarnings, "LOP days": item.lopDays, Deductions: item.totalDeductions, "Net pay": item.netPay, Status: item.status }; });
  }
  return { report: { type, from, to, columns, rows } };
}

export async function getReport(req: Request, res: Response) {
  const outcome = await computeReport(req);
  if (outcome.error) { res.status(outcome.error.status).json({ message: outcome.error.message }); return; }
  res.json({ ...outcome.report, total: outcome.report.rows.length });
}

export async function getReportPdf(req: Request, res: Response) {
  const outcome = await computeReport(req);
  if (outcome.error) { res.status(outcome.error.status).json({ message: outcome.error.message }); return; }
  const { type, from, to, columns, rows } = outcome.report;

  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 28, bufferPages: true });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="mireva-${type}-${from}-to-${to}.pdf"`);
  doc.pipe(res);

  const left = doc.page.margins.left;
  const top = doc.page.margins.top;
  const usableWidth = doc.page.width - left - doc.page.margins.right;
  const bottomLimit = doc.page.height - doc.page.margins.bottom;

  // The Daily Punch grid has one column per day, which won't fit one page past a week or two, so its
  // date columns are split into chunks, each printed as its own set of pages with the identity columns
  // (Employee ID / Employee / Role) repeated. Every other report type has a handful of fixed columns
  // and keeps the original single-pass, evenly-split layout (isGrid is false, one "chunk" with nothing in it).
  const pinnedColumns = columns.filter((column) => !dateHeaderPattern.test(column));
  const dateColumns = columns.filter((column) => dateHeaderPattern.test(column));
  const isGrid = dateColumns.length > 0;

  const pinnedWidths: Record<string, number> = { "Employee ID": 55, Employee: 110, Role: 85 };
  const pinnedTotalWidth = isGrid ? pinnedColumns.reduce((sum, column) => sum + (pinnedWidths[column] ?? 80), 0) : 0;
  const dateColWidth = 60;
  const columnsPerChunk = isGrid ? Math.max(1, Math.floor((usableWidth - pinnedTotalWidth) / dateColWidth)) : columns.length;
  const chunks: string[][] = isGrid
    ? Array.from({ length: Math.ceil(dateColumns.length / columnsPerChunk) }, (_, index) => dateColumns.slice(index * columnsPerChunk, (index + 1) * columnsPerChunk))
    : [[]];

  const rowHeight = isGrid ? 24 : 18;

  function drawHeaderRow(chunkColumns: string[], chunkWidths: number[], y: number) {
    doc.rect(left, y, chunkWidths.reduce((a, b) => a + b, 0), rowHeight).fill("#705243");
    doc.fillColor("#fff").font("Helvetica-Bold").fontSize(8);
    let x = left;
    chunkColumns.forEach((column, index) => {
      doc.text(column, x + 4, y + rowHeight / 2 - 4, { width: chunkWidths[index] - 8, ellipsis: true, lineBreak: false });
      x += chunkWidths[index];
    });
    return y + rowHeight;
  }

  function drawDataCell(value: string, x: number, y: number, width: number) {
    if (value.includes("\n")) {
      value.split("\n").forEach((line, index) => doc.text(line, x + 4, y + 3 + index * 9, { width: width - 8, ellipsis: true, lineBreak: false }));
    } else {
      doc.text(value, x + 4, y + rowHeight / 2 - 4, { width: width - 8, ellipsis: true, lineBreak: false });
    }
  }

  chunks.forEach((dateChunk, chunkIndex) => {
    if (chunkIndex > 0) doc.addPage();
    const chunkColumns = isGrid ? [...pinnedColumns, ...dateChunk] : columns;
    const chunkWidths = isGrid
      ? [...pinnedColumns.map((column) => pinnedWidths[column] ?? 80), ...dateChunk.map(() => dateColWidth)]
      : columns.map(() => usableWidth / columns.length);

    doc.font("Helvetica-Bold").fontSize(14).fillColor("#241f1b").text(labels[type] ?? "Report", left, top);
    doc.font("Helvetica").fontSize(9).fillColor("#6b6460").text(`${from} to ${to} \u00b7 ${rows.length} record${rows.length === 1 ? "" : "s"}${isGrid && chunks.length > 1 ? ` \u00b7 page ${chunkIndex + 1} of ${chunks.length}` : ""}`, left, top + 18);

    let y = top + 40;
    y = drawHeaderRow(chunkColumns, chunkWidths, y);
    doc.font("Helvetica").fontSize(isGrid ? 7 : 8);

    rows.forEach((row, index) => {
      if (y + rowHeight > bottomLimit) {
        doc.addPage();
        y = top;
        y = drawHeaderRow(chunkColumns, chunkWidths, y);
        doc.font("Helvetica").fontSize(isGrid ? 7 : 8);
      }
      if (index % 2 === 1) doc.rect(left, y, chunkWidths.reduce((a, b) => a + b, 0), rowHeight).fill("#f5f1ee");
      doc.fillColor("#241f1b");
      let x = left;
      chunkColumns.forEach((column, colIndex) => {
        drawDataCell(String(row[column] ?? "—"), x, y, chunkWidths[colIndex]);
        x += chunkWidths[colIndex];
      });
      y += rowHeight;
    });

    if (rows.length === 0) {
      doc.font("Helvetica").fontSize(10).fillColor("#6b6460").text("No records in this period.", left, y + 8);
    }
  });

  const pageRange = doc.bufferedPageRange();
  for (let i = pageRange.start; i < pageRange.start + pageRange.count; i++) {
    doc.switchToPage(i);
    doc.font("Helvetica").fontSize(8).fillColor("#6b6460").text(
      `Page ${i - pageRange.start + 1} of ${pageRange.count}`,
      left,
      doc.page.height - doc.page.margins.bottom + 8,
      { width: usableWidth, align: "center" },
    );
  }

  doc.end();
}
