"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import type { LeaveType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Session = "forenoon" | "afternoon";
type RequestForm = {
  startDate: string;
  endDate: string;
  startSession: Session | "";
  endSession: Session | "";
  leaveType: string;
  reason: string;
};

const emptyForm: RequestForm = { startDate: "", endDate: "", startSession: "", endSession: "", leaveType: "", reason: "" };

function totalDays(form: RequestForm) {
  if (!form.startDate || !form.endDate || form.endDate < form.startDate || (form.startDate === form.endDate && form.startSession && form.endSession)) return "";
  const start = Date.parse(`${form.startDate}T00:00:00.000Z`);
  const end = Date.parse(`${form.endDate}T00:00:00.000Z`);
  return String((end - start) / 86_400_000 + 1 - (form.startSession ? 0.5 : 0) - (form.endSession ? 0.5 : 0));
}

function HalfDayChoice({ label, value, onChange, disabled }: { label: string; value: Session | ""; onChange: (value: Session | "") => void; disabled?: boolean }) {
  return <fieldset className="space-y-2" disabled={disabled}>
    <legend className="mb-2 text-sm font-semibold">{label}</legend>
    <div className="max-w-md rounded-lg border border-input bg-muted/30 p-3">
      <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={!!value} onChange={(event) => onChange(event.target.checked ? "forenoon" : "")} className="size-4 accent-primary" /> Half day</label>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 pl-1">
        {(["forenoon", "afternoon"] as const).map((session) => <label key={session} className="flex cursor-pointer items-center gap-2 text-sm capitalize"><input type="radio" name={label} value={session} checked={value === session} disabled={!value} onChange={() => onChange(session)} className="size-4 accent-primary" /> {session}</label>)}
      </div>
    </div>
  </fieldset>;
}

export function LeaveRequestDialog({ open, onOpenChange, leaveTypes, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; leaveTypes: LeaveType[]; onSaved: () => void }) {
  const [form, setForm] = useState<RequestForm>(emptyForm);
  const [busy, setBusy] = useState(false);
  const days = totalDays(form);
  const sameDay = !!form.startDate && form.startDate === form.endDate;

  function close() { onOpenChange(false); setForm(emptyForm); }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.endDate < form.startDate) { toast.error("To date must be on or after From date"); return; }
    if (sameDay && form.startSession && form.endSession) { toast.error("Choose only one half-day option for a single date"); return; }
    setBusy(true);
    try {
      await apiFetch("/leave/requests", { method: "POST", body: JSON.stringify({ startDate: form.startDate, endDate: form.endDate, startSession: form.startSession || undefined, endSession: form.endSession || undefined, leaveType: form.leaveType, reason: form.reason }) });
      toast.success("Leave request submitted");
      close();
      onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not submit leave request");
    } finally {
      setBusy(false);
    }
  }

  return <Dialog open={open} onOpenChange={(next) => { if (!busy) { if (next) onOpenChange(true); else close(); } }}>
    <DialogContent className="max-h-[calc(100vh-2rem)] gap-5 overflow-y-auto p-6 sm:max-w-4xl sm:p-8">
      <DialogHeader><DialogTitle>Request leave</DialogTitle></DialogHeader>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
          <div className="flex flex-col gap-2"><Label htmlFor="leaveStart">From date</Label><Input id="leaveStart" type="date" required value={form.startDate} onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))} /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="leaveEnd">To date</Label><Input id="leaveEnd" type="date" required min={form.startDate || undefined} value={form.endDate} onChange={(event) => setForm((current) => ({ ...current, endDate: event.target.value }))} /></div>
          <HalfDayChoice label="From date half day" value={form.startSession} onChange={(value) => setForm((current) => ({ ...current, startSession: value, endSession: sameDay && value ? "" : current.endSession }))} disabled={!form.startDate} />
          <HalfDayChoice label="To date half day" value={form.endSession} onChange={(value) => setForm((current) => ({ ...current, endSession: value, startSession: sameDay && value ? "" : current.startSession }))} disabled={!form.endDate} />
          <div className="flex flex-col gap-2"><Label htmlFor="leaveDays">Total days</Label><Input id="leaveDays" readOnly value={days} placeholder="Total days" className="bg-muted/50" /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="leaveType">Leave type</Label><select id="leaveType" required value={form.leaveType} onChange={(event) => setForm((current) => ({ ...current, leaveType: event.target.value }))} className="h-10 w-full max-w-md rounded-lg border border-input bg-background px-3 text-base"><option value="">Select leave type</option>{leaveTypes.filter((item) => item.isActive).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></div>
          <div className="flex flex-col gap-2 sm:col-span-2"><Label htmlFor="leaveReason">Description</Label><textarea id="leaveReason" required maxLength={1000} rows={3} value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} className="w-full rounded-lg border border-input bg-background p-3 text-base outline-none focus-visible:border-ring" /></div>
        </div>
        <DialogFooter className="sm:justify-between"><Button type="button" variant="outline" onClick={close} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Apply request</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
