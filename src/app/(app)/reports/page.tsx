"use client";

import { startTransition, useEffect, useState } from "react";
import { BarChart3, Download } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/lib/use-api";
import type { Permission } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

type ReportType = "employees" | "attendance" | "leave" | "payslips";
type Report = { type: ReportType; from: string; to: string; columns: string[]; rows: Record<string, string | number>[]; total: number };
const labels: Record<ReportType, string> = { employees: "Employees", attendance: "Attendance", leave: "Leave", payslips: "Payslips" };
const permissions: Record<ReportType, Permission> = { employees: "VIEW_EMPLOYEES", attendance: "MANAGE_ATTENDANCE", leave: "APPROVE_LEAVE", payslips: "MANAGE_PAYSLIPS" };
const dateString = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function csvCell(value: string | number) {
  const text = String(value ?? "");
  const safe = /^[=+@\-\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export default function ReportsPage() {
  const { employee } = useAuth();
  const available = (Object.keys(labels) as ReportType[]).filter((type) => employee?.permissions?.includes(permissions[type]) || (type === "employees" && (employee?.permissions?.includes("MANAGE_EMPLOYEES") || employee?.permissions?.includes("MANAGE_ROLES"))));
  const [selected, setSelected] = useState<ReportType>("employees");
  const type = available.includes(selected) ? selected : available[0];
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    startTransition(() => {
      const date = new Date();
      setFrom(dateString(new Date(date.getFullYear(), date.getMonth(), 1)));
      setTo(dateString(date));
    });
  }, []);
  const valid = Boolean(from && to && from <= to && (new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) <= 366 * 86400000);
  const path = type && valid ? `/reports?type=${type}&from=${from}&to=${to}` : null;
  const { data, loading, error, reload } = useApi<Report>(path);
  const visible = data && data.type === type && data.from === from && data.to === to ? data : null;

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

  return <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-semibold tracking-tight">Reports</h1><Button onClick={download} disabled={loading || !visible?.rows.length}><Download className="size-4" /> Export CSV</Button></div>
    {available.length === 0 ? <EmptyState icon={BarChart3} title="No reports available" description="Your role does not have access to report data." /> : <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center gap-5 border-b px-5">{available.map((item) => <button key={item} type="button" onClick={() => setSelected(item)} aria-pressed={type === item} className={`border-b-2 py-3 font-medium ${type === item ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{labels[item]}</button>)}</div>
      <div className="flex flex-wrap items-end gap-4 border-b px-5 py-4"><div className="flex flex-col gap-1.5"><Label htmlFor="report-from">From</Label><Input id="report-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></div><div className="flex flex-col gap-1.5"><Label htmlFor="report-to">To</Label><Input id="report-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></div><span className="pb-2 text-sm text-muted-foreground">{!valid ? "Select a date range up to one year" : loading || !visible ? "Loading…" : `${visible.total} records`}</span></div>
      <p className="border-b px-5 py-2 text-sm text-muted-foreground">{type === "employees" ? "Employees who joined during this period" : type === "attendance" ? "Attendance recorded during this period" : type === "leave" ? "Leave requests overlapping this period" : "Payslips for months in this period"}</p>
      {!valid ? <EmptyState icon={BarChart3} title="Select a valid date range" /> : error ? <EmptyState icon={BarChart3} title="Could not load report" description={error} action={<Button variant="outline" onClick={reload}>Try again</Button>} /> : loading && !visible ? <div className="space-y-3 p-5">{Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-10 w-full" />)}</div> : visible?.rows.length === 0 ? <EmptyState icon={BarChart3} title="No records in this period" /> : <Table><TableHeader className="bg-muted"><TableRow>{visible?.columns.map((column) => <TableHead key={column} className="px-5">{column}</TableHead>)}</TableRow></TableHeader><TableBody>{visible?.rows.map((row, index) => <TableRow key={index} className="even:bg-muted/20">{visible.columns.map((column) => <TableCell key={column} className="max-w-72 truncate px-5 py-3" title={String(row[column])}>{String(row[column] ?? "—")}</TableCell>)}</TableRow>)}</TableBody></Table>}
    </div>}
  </div>;
}
