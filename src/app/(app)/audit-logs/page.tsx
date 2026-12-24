"use client";

import { useState } from "react";
import { ScrollText, Search } from "lucide-react";
import { useApi } from "@/lib/use-api";
import type { AuditLog } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

const categoryLabels: Record<string, string> = {
  auth: "Login",
  employee: "Employees",
  employee_invite: "Onboarding",
  shift: "Shifts",
  department: "Departments",
  designation: "Designations",
  access_role: "Roles",
  leave: "Leave",
  attendance: "Attendance",
  payroll: "Payroll",
};

const categoryColor: Record<string, string> = {
  auth: "bg-slate-100 text-slate-800",
  employee: "bg-blue-50 text-blue-800",
  employee_invite: "bg-cyan-50 text-cyan-800",
  shift: "bg-violet-50 text-violet-800",
  department: "bg-indigo-50 text-indigo-800",
  designation: "bg-indigo-50 text-indigo-800",
  access_role: "bg-rose-50 text-rose-800",
  leave: "bg-amber-50 text-amber-800",
  attendance: "bg-emerald-50 text-emerald-800",
  payroll: "bg-fuchsia-50 text-fuchsia-800",
};

const dateTimeLabel = (value: string) =>
  new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

export default function AuditLogsPage() {
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data: categoriesData } = useApi<{ categories: string[] }>("/audit-logs/categories");
  const categories = categoriesData?.categories ?? [];

  const params = new URLSearchParams({ page: String(page), limit: "25" });
  if (category) params.set("category", category);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (search) params.set("search", search);

  const { data, loading, error, reload } = useApi<{ logs: AuditLog[]; total: number; page: number; pages: number }>(`/audit-logs?${params.toString()}`);
  const logs = data?.logs ?? [];
  const pages = data?.pages ?? 1;

  function resetAnd(fn: () => void) {
    setPage(1);
    fn();
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Audit logs</h1>
          <p className="text-sm text-muted-foreground">Who did what, and when, across the system.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4 shadow-sm">
        <div className="flex min-w-48 flex-1 flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="auditSearch">Search</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="auditSearch" className="pl-9" placeholder="Actor, action, or target" value={search} onChange={(event) => resetAnd(() => setSearch(event.target.value))} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="auditCategory">Category</label>
          <Select value={category || "all"} onValueChange={(value) => resetAnd(() => setCategory(!value || value === "all" ? "" : value))}>
            <SelectTrigger id="auditCategory" className="w-44"><span>{category ? (categoryLabels[category] ?? category) : "All categories"}</span></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((item) => <SelectItem key={item} value={item}>{categoryLabels[item] ?? item}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="auditFrom">From</label>
          <Input id="auditFrom" type="date" className="w-40" value={from} onChange={(event) => resetAnd(() => setFrom(event.target.value))} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="auditTo">To</label>
          <Input id="auditTo" type="date" className="w-40" value={to} onChange={(event) => resetAnd(() => setTo(event.target.value))} />
        </div>
        {(category || from || to || search) && (
          <Button variant="outline" onClick={() => resetAnd(() => { setCategory(""); setFrom(""); setTo(""); setSearch(""); })}>Clear filters</Button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-5">When</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="pr-5">Description</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 6 }).map((_, index) => <TableRow key={index}>{Array.from({ length: 4 }).map((_, cell) => <TableCell key={cell}><Skeleton className="h-5 max-w-40" /></TableCell>)}</TableRow>)
            ) : error ? (
              <TableRow><TableCell colSpan={4} className="p-0"><EmptyState icon={ScrollText} title="Could not load audit logs" description={error} action={<Button variant="outline" onClick={reload}>Try again</Button>} /></TableCell></TableRow>
            ) : logs.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="p-0"><EmptyState icon={ScrollText} title="No activity found" description="Nothing matches these filters yet." /></TableCell></TableRow>
            ) : (
              logs.map((log) => (
                <TableRow key={log._id} className="even:bg-muted/20">
                  <TableCell className="pl-5 whitespace-nowrap text-muted-foreground">{dateTimeLabel(log.createdAt)}</TableCell>
                  <TableCell>
                    <div className="font-medium">{log.actorName}</div>
                    <div className="text-xs capitalize text-muted-foreground">{log.actorRole.replace("_", " ")}</div>
                  </TableCell>
                  <TableCell><Badge variant="outline" className={categoryColor[log.category] ?? "bg-muted text-muted-foreground"}>{categoryLabels[log.category] ?? log.category}</Badge></TableCell>
                  <TableCell className="pr-5">{log.description}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {!loading && !error && logs.length > 0 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Page {data?.page ?? 1} of {pages} · {data?.total ?? 0} total</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((value) => Math.min(pages, value + 1))}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
