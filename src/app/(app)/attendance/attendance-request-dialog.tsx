"use client";

import { startTransition, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type RequestForm = { date: string; checkInTime: string; checkOutTime: string; reason: string };
const emptyForm: RequestForm = { date: "", checkInTime: "", checkOutTime: "", reason: "" };
const todayStr = () => new Date().toLocaleDateString("en-CA");

export function AttendanceRequestDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; onSaved: () => void }) {
  const [form, setForm] = useState<RequestForm>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [maxDate, setMaxDate] = useState("");

  useEffect(() => {
    startTransition(() => setMaxDate(todayStr()));
  }, []);

  function close() { onOpenChange(false); setForm(emptyForm); }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.checkInTime && !form.checkOutTime) { toast.error("Fill in whichever time you forgot to punch"); return; }
    if (form.checkInTime && form.checkOutTime && form.checkOutTime <= form.checkInTime) { toast.error("Check-out time must be after check-in time"); return; }
    setBusy(true);
    try {
      await apiFetch("/attendance/requests", {
        method: "POST",
        body: JSON.stringify({ date: form.date, checkInTime: form.checkInTime || undefined, checkOutTime: form.checkOutTime || undefined, reason: form.reason }),
      });
      toast.success("Attendance request submitted");
      close();
      onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not submit attendance request");
    } finally {
      setBusy(false);
    }
  }

  return <Dialog open={open} onOpenChange={(next) => { if (!busy) { if (next) onOpenChange(true); else close(); } }}>
    <DialogContent className="gap-6 p-6 sm:max-w-xl sm:p-8">
      <DialogHeader>
        <DialogTitle>Request attendance correction</DialogTitle>
        <DialogDescription>Forgot to punch in or out? Fill in only the time you missed, with a reason.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2"><Label htmlFor="attReqDate">Date</Label><Input id="attReqDate" type="date" required max={maxDate || undefined} value={form.date} onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2"><Label htmlFor="attReqIn">Check-in time</Label><Input id="attReqIn" type="time" value={form.checkInTime} onChange={(event) => setForm((current) => ({ ...current, checkInTime: event.target.value }))} /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="attReqOut">Check-out time</Label><Input id="attReqOut" type="time" value={form.checkOutTime} onChange={(event) => setForm((current) => ({ ...current, checkOutTime: event.target.value }))} /></div>
        </div>
        <p className="text-xs text-muted-foreground">Leave blank the time you did not miss — only fill in the one you forgot.</p>
        <div className="flex flex-col gap-2"><Label htmlFor="attReqReason">Reason</Label><textarea id="attReqReason" required minLength={5} maxLength={500} rows={3} value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} className="w-full rounded-lg border border-input bg-background p-3 text-base outline-none focus-visible:border-ring" /></div>
        <DialogFooter className="sm:justify-between"><Button type="button" variant="outline" onClick={close} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Submit request</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
