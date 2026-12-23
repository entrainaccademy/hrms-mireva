"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, Clock3 } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import type { Employee, Shift } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

const idOf = (value: { _id: string } | string | null | undefined) => (typeof value === "string" ? value : value?._id);

const formatTime = (value: string) => new Date(`2000-01-01T${value}:00`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
const minutesOf = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

const emptyForm = { name: "", startTime: "09:30", endTime: "18:30", breakHours: "1", graceMinutes: "10" };

type Period = "AM" | "PM";

function parseTime(value: string) {
  const [h24, minute] = value.split(":").map(Number);
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const period: Period = h24 >= 12 ? "PM" : "AM";
  return { hour12, minute, period };
}

function buildTime(hour12: number, minute: number, period: Period) {
  const h24 = (hour12 % 12) + (period === "PM" ? 12 : 0);
  return `${String(h24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function TimePicker({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  const { hour12, minute, period } = parseTime(value);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <Select value={String(hour12)} onValueChange={(v) => v && onChange(buildTime(Number(v), minute, period))}>
          <SelectTrigger id={id} className="h-10 w-18"><span>{hour12}</span></SelectTrigger>
          <SelectContent>{Array.from({ length: 12 }, (_, i) => i + 1).map((h) => <SelectItem key={h} value={String(h)}>{h}</SelectItem>)}</SelectContent>
        </Select>
        <Input type="number" min={0} max={59} aria-label={`${label} minutes`} className="h-10 w-18 text-center" value={String(minute).padStart(2, "0")} onChange={(event) => {
          const parsed = Number(event.target.value);
          const m = Number.isFinite(parsed) ? Math.min(59, Math.max(0, parsed)) : 0;
          onChange(buildTime(hour12, m, period));
        }} />
        <Select value={period} onValueChange={(v) => v && onChange(buildTime(hour12, minute, v as Period))}>
          <SelectTrigger className="h-10 w-20"><span>{period}</span></SelectTrigger>
          <SelectContent><SelectItem value="AM">AM</SelectItem><SelectItem value="PM">PM</SelectItem></SelectContent>
        </Select>
      </div>
    </div>
  );
}

export default function ShiftsPage() {
  const { employee } = useAuth();
  const canManage = !!employee?.permissions?.includes("MANAGE_SHIFTS");
  const { data, loading, error, reload } = useApi<{ shifts: Shift[] }>("/shifts?includeInactive=true");
  const shifts = data?.shifts ?? [];
  const { data: employeesData, reload: reloadEmployees } = useApi<{ employees: Employee[] }>("/employees?limit=100&employmentStatus=active");
  const employees = employeesData?.employees ?? [];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Shift | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Shift | null>(null);
  const [busy, setBusy] = useState(false);
  const failure = (err: unknown, fallback: string) => toast.error(err instanceof ApiError ? err.message : fallback);

  const duration = (minutesOf(form.endTime) - minutesOf(form.startTime) + 1440) % 1440;
  const breakMinutes = Math.round(Number(form.breakHours) * 60);
  const workMinutes = duration - breakMinutes;

  function openDialog(shift?: Shift) {
    setEditing(shift ?? null);
    setForm(shift ? { name: shift.name, startTime: shift.startTime, endTime: shift.endTime, breakHours: String(shift.breakMinutes / 60), graceMinutes: String(shift.graceMinutes) } : emptyForm);
    setSelectedEmployeeIds(shift ? employees.filter((item) => idOf(item.shift) === shift._id).map((item) => item._id) : []);
    setEmployeeSearch("");
    setOpen(true);
  }

  function toggleEmployeeSelection(employeeId: string) {
    setSelectedEmployeeIds((current) => current.includes(employeeId) ? current.filter((id) => id !== employeeId) : [...current, employeeId]);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!duration || !Number.isFinite(breakMinutes) || breakMinutes < 0 || breakMinutes >= duration) {
      toast.error("Break time must be shorter than the shift");
      return;
    }
    setBusy(true);
    const body = { name: form.name, startTime: form.startTime, endTime: form.endTime, breakMinutes, graceMinutes: Number(form.graceMinutes) };
    try {
      const result = await apiFetch<{ shift: Shift }>(editing ? `/shifts/${editing._id}` : "/shifts", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(body),
      });
      const shiftId = result.shift._id;

      const toAssign = selectedEmployeeIds.filter((id) => idOf(employees.find((item) => item._id === id)?.shift) !== shiftId);
      const toUnassign = employees.filter((item) => idOf(item.shift) === shiftId && !selectedEmployeeIds.includes(item._id));
      await Promise.all([
        ...toAssign.map((id) => apiFetch(`/employees/${id}`, { method: "PATCH", body: JSON.stringify({ shift: shiftId }) })),
        ...toUnassign.map((item) => apiFetch(`/employees/${item._id}`, { method: "PATCH", body: JSON.stringify({ shift: null }) })),
      ]);

      toast.success(editing ? "Shift updated" : "Shift added");
      setOpen(false);
      reload();
      reloadEmployees();
    } catch (err) {
      failure(err, "Could not save shift");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(shift: Shift) {
    try {
      await apiFetch(`/shifts/${shift._id}`, { method: "PATCH", body: JSON.stringify({ isActive: !shift.isActive }) });
      toast.success("Shift updated");
      reload();
    } catch (err) {
      failure(err, "Could not update shift");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/shifts/${deleteTarget._id}/permanent`, { method: "DELETE" });
      toast.success("Shift deleted");
      setDeleteTarget(null);
      reload();
    } catch (err) {
      failure(err, "Could not delete shift");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Shifts</h1>
        {canManage && <Button onClick={() => openDialog()}><Plus /> Add shift</Button>}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="border-b px-5 py-3">
          <p className="text-sm text-muted-foreground">Shifts employees can be assigned to. The assigned shift&apos;s start time and grace period decide whether a check-in is marked late.</p>
        </div>
        <Table className="min-w-[720px]">
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-5">Name</TableHead>
              <TableHead>Timing</TableHead>
              <TableHead>Break</TableHead>
              <TableHead>Grace</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-5 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <TableRow key={index}>{Array.from({ length: 6 }).map((_, cell) => <TableCell key={cell}><Skeleton className="h-5 max-w-32" /></TableCell>)}</TableRow>
              ))
            ) : error ? (
              <TableRow><TableCell colSpan={6} className="p-0"><EmptyState icon={Clock3} title="Could not load shifts" description={error} action={<Button variant="outline" onClick={reload}>Try again</Button>} /></TableCell></TableRow>
            ) : shifts.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="p-0"><EmptyState icon={Clock3} title="No shifts yet" description={canManage ? "Add your first shift to get started." : undefined} /></TableCell></TableRow>
            ) : (
              shifts.map((shift) => (
                <TableRow key={shift._id} className="h-16 even:bg-muted/20">
                  <TableCell className="pl-5 font-medium">{shift.name}</TableCell>
                  <TableCell>{formatTime(shift.startTime)} – {formatTime(shift.endTime)}{shift.crossesMidnight ? " (+1 day)" : ""}</TableCell>
                  <TableCell>{shift.breakMinutes / 60}h</TableCell>
                  <TableCell>{shift.graceMinutes}m</TableCell>
                  <TableCell><Badge variant="outline">{shift.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                  <TableCell className="pr-5 text-right">
                    {canManage && <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => openDialog(shift)}>Edit</Button>
                      <Button size="sm" variant="outline" onClick={() => toggleActive(shift)}>{shift.isActive ? "Deactivate" : "Activate"}</Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Delete ${shift.name}`} onClick={() => setDeleteTarget(shift)}><Trash2 className="size-4 text-destructive" /></Button>
                    </div>}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={(open) => { if (!busy) setOpen(open); }}>
        <DialogContent className="gap-6 p-6 sm:max-w-xl sm:p-8">
          <DialogHeader><DialogTitle>{editing ? "Edit shift" : "Add shift"}</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="shiftName">Name</Label>
              <Input id="shiftName" required maxLength={80} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Morning, Evening, Night" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TimePicker id="shiftStart" label="Start time" value={form.startTime} onChange={(value) => setForm((current) => ({ ...current, startTime: value }))} />
              <TimePicker id="shiftEnd" label="End time" value={form.endTime} onChange={(value) => setForm((current) => ({ ...current, endTime: value }))} />
              <div className="flex flex-col gap-2">
                <Label htmlFor="shiftBreak">Break hours</Label>
                <Input id="shiftBreak" type="number" min="0" max="23" step="0.25" required value={form.breakHours} onChange={(event) => setForm((current) => ({ ...current, breakHours: event.target.value }))} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="shiftGrace">Grace minutes</Label>
                <Input id="shiftGrace" type="number" min="0" max="120" required value={form.graceMinutes} onChange={(event) => setForm((current) => ({ ...current, graceMinutes: event.target.value }))} />
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              {duration === 0
                ? "Start and end time can't be the same. For a shift that ends at midnight, set End time to 12:00 AM."
                : `Expected working time: ${workMinutes > 0 ? `${Number((workMinutes / 60).toFixed(2))} hours` : "—"}`}
            </p>
            <div className="flex flex-col gap-2">
              <Label htmlFor="shiftEmployees">Assign employees {selectedEmployeeIds.length > 0 && <span className="text-muted-foreground font-normal">({selectedEmployeeIds.length} selected)</span>}</Label>
              <Input id="shiftEmployees" placeholder="Search employees" value={employeeSearch} onChange={(event) => setEmployeeSearch(event.target.value)} />
              <div className="flex max-h-48 flex-col overflow-y-auto rounded-md border">
                {employees.length === 0 ? (
                  <p className="p-3 text-sm text-muted-foreground">No active employees found.</p>
                ) : (
                  employees
                    .filter((item) => `${item.firstName} ${item.lastName} ${item.employeeId}`.toLowerCase().includes(employeeSearch.toLowerCase()))
                    .map((item) => {
                      const currentShiftId = idOf(item.shift);
                      const checked = selectedEmployeeIds.includes(item._id);
                      return (
                        <label key={item._id} className="flex items-center gap-2 border-b px-3 py-2 text-sm last:border-b-0 hover:bg-muted/40">
                          <input type="checkbox" className="size-4 accent-primary" checked={checked} onChange={() => toggleEmployeeSelection(item._id)} />
                          <span className="flex-1 truncate">{item.firstName} {item.lastName} <span className="text-muted-foreground">({item.employeeId})</span></span>
                          {currentShiftId && currentShiftId !== editing?._id && (
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {shifts.find((s) => s._id === currentShiftId)?.name ?? "Other shift"}
                            </span>
                          )}
                        </label>
                      );
                    })
                )}
              </div>
              <p className="text-xs text-muted-foreground">Selecting an employee already on another shift will move them to this one.</p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save shift</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open && !busy) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete shift</DialogTitle>
            <DialogDescription>Delete &quot;{deleteTarget?.name}&quot; permanently? Shifts assigned to employees must be removed from them first.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={busy}>Back</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
