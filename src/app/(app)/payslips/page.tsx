"use client";

import { useState } from "react";
import Link from "next/link";
import { FileText, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/lib/use-api";
import { apiFetch, ApiError } from "@/lib/api";
import type { Employee, Payslip } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const currency = (value: number) => `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

type Action = { kind: "publish" | "delete"; payslip: Payslip } | null;

export default function PayslipsPage() {
  const { employee } = useAuth();
  const admin = employee?.permissions?.includes("MANAGE_PAYSLIPS");
  const [generateOpen, setGenerateOpen] = useState(false);
  const [action, setAction] = useState<Action>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ employee: "", month: "", year: "" });

  const { data, loading, error, reload } = useApi<{ payslips: Payslip[] }>("/payslips");
  const { data: employeesData } = useApi<{ employees: Employee[] }>(admin ? "/employees?limit=200" : null);
  const payslips = data?.payslips ?? [];
  const employees = employeesData?.employees ?? [];
  const failure = (err: unknown, fallback: string) => toast.error(err instanceof ApiError ? err.message : fallback);

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/payslips/generate", {
        method: "POST",
        body: JSON.stringify({ employee: form.employee, month: Number(form.month), year: Number(form.year) }),
      });
      toast.success("Payslip generated");
      setGenerateOpen(false);
      reload();
    } catch (err) {
      failure(err, "Could not generate payslip");
    } finally {
      setBusy(false);
    }
  }

  async function runAction() {
    if (!action) return;
    setBusy(true);
    try {
      if (action.kind === "publish") await apiFetch(`/payslips/${action.payslip._id}/publish`, { method: "PATCH" });
      else await apiFetch(`/payslips/${action.payslip._id}`, { method: "DELETE" });
      toast.success(action.kind === "publish" ? "Payslip published" : "Payslip deleted");
      setAction(null);
      reload();
    } catch (err) {
      failure(err, "Could not update payslip");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{admin ? "Payslips" : "My payslips"}</h1>
        {admin && <Button onClick={() => { const now = new Date(); setForm((f) => ({ ...f, month: String(now.getMonth() + 1), year: String(now.getFullYear()) })); setGenerateOpen(true); }} disabled={employees.length === 0}><Plus /> Generate payslip</Button>}
      </div>
      <div className="max-w-full overflow-x-auto rounded-xl border bg-card shadow-sm">
        <Table className="min-w-[900px]">
          <TableHeader className="bg-muted">
            <TableRow>
              {admin && <TableHead className="pl-5">Employee</TableHead>}
              <TableHead className={admin ? undefined : "pl-5"}>Period</TableHead>
              <TableHead>Gross earnings</TableHead>
              <TableHead>Deductions</TableHead>
              <TableHead>Net pay</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-5 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <TableRow key={index}>
                  {Array.from({ length: admin ? 7 : 6 }).map((_, cell) => (
                    <TableCell key={cell}><Skeleton className="h-5 max-w-32" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow><TableCell colSpan={admin ? 7 : 6} className="p-0"><EmptyState icon={FileText} title="Could not load payslips" description={error} action={<Button variant="outline" onClick={reload}>Try again</Button>} /></TableCell></TableRow>
            ) : payslips.length === 0 ? (
              <TableRow><TableCell colSpan={admin ? 7 : 6} className="p-0"><EmptyState icon={FileText} title="No payslips" description={admin ? "Generate a payslip for an employee to get started." : "Your payslips will appear here once published."} /></TableCell></TableRow>
            ) : (
              payslips.map((payslip) => (
                <TableRow key={payslip._id} className="h-16 even:bg-muted/20">
                  {admin && (
                    <TableCell className="pl-5">
                      {payslip.employee ? (
                        <>
                          <span className="font-semibold">{payslip.employee.firstName} {payslip.employee.lastName}</span>
                          <span className="block text-xs text-muted-foreground">{payslip.employee.employeeId}</span>
                        </>
                      ) : (
                        <span className="text-muted-foreground italic">Deleted employee</span>
                      )}
                    </TableCell>
                  )}
                  <TableCell className={admin ? undefined : "pl-5"}>{MONTHS[payslip.month - 1]} {payslip.year}</TableCell>
                  <TableCell>{currency(payslip.grossEarnings)}</TableCell>
                  <TableCell>{currency(payslip.totalDeductions)}</TableCell>
                  <TableCell className="font-medium">{currency(payslip.netPay)}</TableCell>
                  <TableCell><Badge variant="outline" className={`capitalize ${payslip.status === "published" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{payslip.status}</Badge></TableCell>
                  <TableCell className="pr-5 text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/payslips/${payslip._id}`} />}>View</Button>
                      {admin && payslip.status === "draft" && <Button size="sm" onClick={() => setAction({ kind: "publish", payslip })}>Publish</Button>}
                      {admin && (payslip.status === "draft" || !payslip.employee) && <Button size="icon-sm" variant="ghost" aria-label="Delete payslip" onClick={() => setAction({ kind: "delete", payslip })}><Trash2 className="size-4 text-destructive" /></Button>}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={generateOpen} onOpenChange={(open) => { if (!busy) setGenerateOpen(open); }}>
        <DialogContent className="gap-6 p-6 sm:max-w-xl sm:p-8">
          <DialogHeader><DialogTitle>Generate payslip</DialogTitle></DialogHeader>
          <form onSubmit={generate} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="payslipEmployee">Employee</Label>
              <select id="payslipEmployee" required value={form.employee} onChange={(event) => setForm((f) => ({ ...f, employee: event.target.value }))} className="h-10 w-full max-w-md rounded-lg border border-input bg-background px-3 text-base">
                <option value="" disabled>Select employee</option>
                {employees.map((item) => <option key={item._id} value={item._id}>{item.firstName} {item.lastName} ({item.employeeId})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="payslipMonth">Month</Label>
                <select id="payslipMonth" value={form.month} onChange={(event) => setForm((f) => ({ ...f, month: event.target.value }))} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-base">
                  {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="payslipYear">Year</Label>
                <select id="payslipYear" value={form.year} onChange={(event) => setForm((f) => ({ ...f, year: event.target.value }))} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-base">
                  {Array.from({ length: 6 }).map((_, index) => {
                    const year = (Number(form.year) || 2026) - 2 + index;
                    return <option key={year} value={year}>{year}</option>;
                  })}
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGenerateOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy || !form.employee}>{busy && <Loader2 className="size-4 animate-spin" />} Generate</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!action} onOpenChange={(open) => { if (!open && !busy) setAction(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{action?.kind === "publish" ? "Publish payslip" : "Delete payslip"}</DialogTitle>
            <DialogDescription>
              {action?.kind === "publish"
                ? "Once published, this payslip becomes visible to the employee and its figures are locked."
                : action?.payslip.employee
                  ? "Delete this draft payslip permanently? It can be regenerated later."
                  : "This payslip's employee was permanently deleted, so it can never be regenerated or viewed by anyone. Delete this leftover record permanently?"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAction(null)} disabled={busy}>Back</Button>
            <Button variant={action?.kind === "delete" ? "destructive" : "default"} onClick={runAction} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
