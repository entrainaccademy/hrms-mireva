"use client";

import { useState } from "react";
import { Clock3, Coffee, Loader2, Pencil, Timer } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

interface Schedule {
  startTime: string;
  endTime: string;
  breakMinutes: number;
  durationMinutes: number;
  workMinutes: number;
  crossesMidnight: boolean;
}

const formatTime = (value: string) => new Date(`2000-01-01T${value}:00`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
const formatHours = (minutes: number) => `${Number((minutes / 60).toFixed(2))} ${minutes === 60 ? "hour" : "hours"}`;
const minutesOf = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

export default function ShiftsPage() {
  const { employee } = useAuth();
  const canEdit = employee?.role === "super_admin" || employee?.role === "hr_admin";
  const { data, loading, error, reload } = useApi<{ schedule: Schedule }>("/shifts/schedule");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ startTime: "12:00", endTime: "00:00", breakHours: "3" });
  const schedule = data?.schedule;
  const duration = (minutesOf(form.endTime) - minutesOf(form.startTime) + 1440) % 1440;
  const breakMinutes = Math.round(Number(form.breakHours) * 60);
  const workMinutes = duration - breakMinutes;

  function startEditing() {
    if (schedule) setForm({ startTime: schedule.startTime, endTime: schedule.endTime, breakHours: String(schedule.breakMinutes / 60) });
    setEditing(true);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!duration || !Number.isFinite(breakMinutes) || breakMinutes < 0 || breakMinutes >= duration) {
      toast.error("Break time must be shorter than the shift");
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/shifts/schedule", { method: "PUT", body: JSON.stringify({ startTime: form.startTime, endTime: form.endTime, breakMinutes }) });
      toast.success("Shift schedule updated");
      setEditing(false);
      reload();
    } catch (cause) {
      toast.error(cause instanceof ApiError ? cause.message : "Could not save shift schedule");
    } finally {
      setSaving(false);
    }
  }

  return <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-semibold tracking-tight">Shifts</h1>{canEdit && !editing && <Button onClick={startEditing} disabled={loading || !!error}><Pencil className="size-4" /> Edit schedule</Button>}</div>
    {error ? <Card><CardContent className="flex items-center justify-between gap-3 p-5"><p className="text-destructive">{error}</p><Button variant="outline" onClick={reload}>Try again</Button></CardContent></Card> : loading ? <div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div> : <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="flex items-center gap-4 p-5"><span className="rounded-lg bg-primary/10 p-3 text-primary"><Clock3 className="size-6" /></span><div><p className="text-sm text-muted-foreground">Café shift</p><p className="text-xl font-semibold">{formatTime(schedule!.startTime)} – {formatTime(schedule!.endTime)}</p><p className="text-sm text-muted-foreground">{formatHours(schedule!.durationMinutes)} total{schedule!.crossesMidnight ? " · ends next day" : ""}</p></div></CardContent></Card>
        <Card><CardContent className="flex items-center gap-4 p-5"><span className="rounded-lg bg-primary/10 p-3 text-primary"><Coffee className="size-6" /></span><div><p className="text-sm text-muted-foreground">Total breaks</p><p className="text-xl font-semibold">{formatHours(schedule!.breakMinutes)}</p></div></CardContent></Card>
        <Card><CardContent className="flex items-center gap-4 p-5"><span className="rounded-lg bg-primary/10 p-3 text-primary"><Timer className="size-6" /></span><div><p className="text-sm text-muted-foreground">Working time</p><p className="text-xl font-semibold">{formatHours(schedule!.workMinutes)}</p></div></CardContent></Card>
      </div>
      {editing && canEdit && <Card><CardContent className="p-5 sm:p-6"><form onSubmit={save} className="flex flex-col gap-5"><div className="grid gap-5 sm:grid-cols-3"><div className="flex flex-col gap-2"><Label htmlFor="shiftStart">Start time</Label><Input id="shiftStart" type="time" required value={form.startTime} onChange={(event) => setForm((current) => ({ ...current, startTime: event.target.value }))} /></div><div className="flex flex-col gap-2"><Label htmlFor="shiftEnd">End time</Label><Input id="shiftEnd" type="time" required value={form.endTime} onChange={(event) => setForm((current) => ({ ...current, endTime: event.target.value }))} /></div><div className="flex flex-col gap-2"><Label htmlFor="shiftBreak">Break hours</Label><Input id="shiftBreak" type="number" min="0" max="23" step="0.25" required value={form.breakHours} onChange={(event) => setForm((current) => ({ ...current, breakHours: event.target.value }))} /></div></div><p className="text-sm text-muted-foreground">Expected working time: {workMinutes > 0 ? formatHours(workMinutes) : "—"}</p><div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving && <Loader2 className="size-4 animate-spin" />} Save schedule</Button></div></form></CardContent></Card>}
    </>}
  </div>;
}
