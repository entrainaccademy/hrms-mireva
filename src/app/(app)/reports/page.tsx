"use client";

import { Suspense, startTransition, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BarChart3, Download, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/lib/use-api";
import type { Department, Designation, Employee, Permission } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

type ReportType = "employees" | "attendance" | "shift-wise" | "working-hours" | "leave" | "payslips";
type Report = { type: ReportType; from: string; to: string; columns: string[]; rows: Record<string, string | number>[]; total: number };

const labels: Record<ReportType, string> = {
  employees: "Employees",
  attendance: "Daily Punch Report",
  "shift-wise": "Shift Wise Report",
  "working-hours": "Working Hours Report",
  leave: "Leave",
  payslips: "Payslips",
};
const descriptions: Record<ReportType, string> = {
  employees: "Employees who joined during this period",
  attendance: "Every check-in and check-out recorded during this period",
  "shift-wise": "Attendance broken down by assigned shift",
  "working-hours": "Total hours worked per employee over this period, against their shift's expected hours",
  leave: "Leave requests overlapping this period",
  payslips: "Payslips for months in this period",
};
const permissions: Record<ReportType, Permission> = {
  employees: "VIEW_EMPLOYEES",
  attendance: "MANAGE_ATTENDANCE",
  "shift-wise": "MANAGE_ATTENDANCE",
  "working-hours": "MANAGE_ATTENDANCE",
  leave: "APPROVE_LEAVE",
  payslips: "MANAGE_PAYSLIPS",
};
const dateString = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

type QuickRange = "today" | "week" | "month" | "last-month";
function quickRangeDates(range: QuickRange) {
  const now = new Date();
  if (range === "today") return { from: dateString(now), to: dateString(now) };
  if (range === "week") {
    const day = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((day + 6) % 7));
    return { from: dateString(monday), to: dateString(now) };
  }
  if (range === "last-month") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: dateString(start), to: dateString(end) };
  }
  return { from: dateString(new Date(now.getFullYear(), now.getMonth(), 1)), to: dateString(now) };
}

function csvCell(value: string | number) {
  const text = String(value ?? "");
  const safe = /^[=+@\-\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

const STICKY_COL_WIDTHS = [110, 150];
function stickyColStyle(index: number): React.CSSProperties | undefined {
  if (index !== 0 && index !== 1) return undefined;
  return { position: "sticky", left: index === 0 ? 0 : STICKY_COL_WIDTHS[0], minWidth: STICKY_COL_WIDTHS[index], maxWidth: STICKY_COL_WIDTHS[index] };
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<div className="flex flex-col gap-5"><h1 className="text-3xl font-semibold tracking-tight">Reports</h1><Skeleton className="h-96 w-full" /></div>}>
      <ReportsContent />
    </Suspense>
  );
}

function ReportsContent() {
  const { employee } = useAuth();
  const searchParams = useSearchParams();
  const available = (Object.keys(labels) as ReportType[]).filter((type) => employee?.permissions?.includes(permissions[type]) || (type === "employees" && (employee?.permissions?.includes("MANAGE_EMPLOYEES") || employee?.permissions?.includes("MANAGE_ROLES"))));
  const requested = searchParams.get("type") as ReportType | null;
  const [selected, setSelected] = useState<ReportType>(requested && requested in labels ? requested : "employees");
  useEffect(() => {
    if (requested && requested in labels) startTransition(() => setSelected(requested));
  }, [requested]);
  const type = available.includes(selected) ? selected : available[0];
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [designationId, setDesignationId] = useState("");

  const { data: employeesData } = useApi<{ employees: Employee[] }>("/employees?limit=100&employmentStatus=active");
  const { data: departmentsData } = useApi<{ departments: Department[] }>("/departments");
  const { data: designationsData } = useApi<{ designations: Designation[] }>("/designations");
  const employees = employeesData?.employees ?? [];
  const departments = departmentsData?.departments ?? [];
  const designations = designationsData?.designations ?? [];

  useEffect(() => {
    startTransition(() => {
      const range = quickRangeDates("month");
      setFrom(range.from);
      setTo(range.to);
    });
  }, []);

  const maxRangeDays = type === "attendance" ? 31 : 366;
  const valid = Boolean(from && to && from <= to && (new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) <= maxRangeDays * 86400000);
  const params = new URLSearchParams({ type, from, to });
  if (employeeId) params.set("employeeId", employeeId);
  if (departmentId) params.set("departmentId", departmentId);
  if (designationId) params.set("designationId", designationId);
  const path = type && valid ? `/reports?${params}` : null;
  const { data, loading, error, reload } = useApi<Report>(path);
  const visible = data && data.type === type && data.from === from && data.to === to ? data : null;
  const [exportingPdf, setExportingPdf] = useState(false);

  function download() {
    if (!visible || !visible.rows.length) return;
    const csv = [visible.columns.map(csvCell).join(","), ...visible.rows.map((row) => visible.columns.map((column) => csvCell(row[column])).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `mireva-${type}-${from}-to-${to}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function downloadPdf() {
    if (!path) return;
    setExportingPdf(true);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("mireva_token") : null;
      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";
      const res = await fetch(`${apiBase}/reports/pdf?${params}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? "Could not export PDF");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `mireva-${type}-${from}-to-${to}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not export PDF");
    } finally {
      setExportingPdf(false);
    }
  }

  return <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">{labels[type]}</p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" onClick={downloadPdf} disabled={exportingPdf || loading || !valid}>{exportingPdf ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />} Export PDF</Button>
        <Button onClick={download} disabled={loading || !visible?.rows.length}><Download className="size-4" /> Export CSV</Button>
      </div>
    </div>
    {available.length === 0 ? <EmptyState icon={BarChart3} title="No reports available" description="Your role does not have access to report data." /> : <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
        {([["today", "Today"], ["week", "This week"], ["month", "This month"], ["last-month", "Last month"]] as const).map(([value, label]) => <button key={value} type="button" onClick={() => { const range = quickRangeDates(value); setFrom(range.from); setTo(range.to); }} className="rounded-lg bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground hover:bg-accent">{label}</button>)}
      </div>

      <div className="flex flex-wrap items-end gap-4 border-b px-5 py-4">
        <div className="flex flex-col gap-1.5"><Label htmlFor="report-from">From</Label><input id="report-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-9 rounded-lg border border-input bg-background px-3 text-sm" /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="report-to">To</Label><input id="report-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-9 rounded-lg border border-input bg-background px-3 text-sm" /></div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="report-employee">Employee</Label>
          <Select value={employeeId || "all"} onValueChange={(value) => setEmployeeId(!value || value === "all" ? "" : value)}>
            <SelectTrigger id="report-employee" className="w-48"><span className="truncate">{employees.find((item) => item._id === employeeId) ? `${employees.find((item) => item._id === employeeId)?.firstName} ${employees.find((item) => item._id === employeeId)?.lastName}`.trim() : "All employees"}</span></SelectTrigger>
            <SelectContent><SelectItem value="all">All employees</SelectItem>{employees.map((item) => <SelectItem key={item._id} value={item._id}>{item.firstName} {item.lastName} ({item.employeeId})</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="report-department">Department</Label>
          <Select value={departmentId || "all"} onValueChange={(value) => setDepartmentId(!value || value === "all" ? "" : value)}>
            <SelectTrigger id="report-department" className="w-40"><span className="truncate">{departments.find((item) => item._id === departmentId)?.name ?? "All departments"}</span></SelectTrigger>
            <SelectContent><SelectItem value="all">All departments</SelectItem>{departments.map((item) => <SelectItem key={item._id} value={item._id}>{item.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="report-designation">Designation</Label>
          <Select value={designationId || "all"} onValueChange={(value) => setDesignationId(!value || value === "all" ? "" : value)}>
            <SelectTrigger id="report-designation" className="w-40"><span className="truncate">{designations.find((item) => item._id === designationId)?.title ?? "All designations"}</span></SelectTrigger>
            <SelectContent><SelectItem value="all">All designations</SelectItem>{designations.map((item) => <SelectItem key={item._id} value={item._id}>{item.title}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <span className="pb-2 text-sm text-muted-foreground">{!valid ? `Select a date range up to ${maxRangeDays} days` : loading || !visible ? "Loading…" : `${visible.total} records`}</span>
      </div>
      <p className="border-b px-5 py-2 text-sm text-muted-foreground">{descriptions[type]}</p>
      {!valid ? <EmptyState icon={BarChart3} title="Select a valid date range" /> : error ? <EmptyState icon={BarChart3} title="Could not load report" description={error} action={<Button variant="outline" onClick={reload}>Try again</Button>} /> : loading && !visible ? <div className="space-y-3 p-5">{Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-10 w-full" />)}</div> : visible?.rows.length === 0 ? <EmptyState icon={BarChart3} title="No records in this period" /> : <div className="max-h-[65vh] overflow-auto"><Table><TableHeader className="sticky top-0 z-20 bg-muted"><TableRow>{visible?.columns.map((column, index) => <TableHead key={column} style={stickyColStyle(index)} className={`whitespace-nowrap px-5 ${index < 2 ? "bg-muted" : ""}`}>{column}</TableHead>)}</TableRow></TableHeader><TableBody>{visible?.rows.map((row, rowIndex) => <TableRow key={rowIndex} className="even:bg-muted/20">{visible.columns.map((column, index) => { const value = String(row[column] ?? "—"); return <TableCell key={column} style={stickyColStyle(index)} className={`max-w-72 px-5 py-3 ${index < 2 ? "z-10 bg-card" : ""}`} title={value.replaceAll("\n", " / ")}>{value.includes("\n") ? <div className="flex flex-col gap-0.5 text-xs">{value.split("\n").map((line, lineIndex) => <span key={lineIndex} className="whitespace-nowrap">{line}</span>)}</div> : <span className="block truncate">{value}</span>}</TableCell>; })}</TableRow>)}</TableBody></Table></div>}
    </div>}
  </div>;
}
