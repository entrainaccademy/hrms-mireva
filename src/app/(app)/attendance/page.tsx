"use client";

import { startTransition, useEffect, useState } from "react";
import { CalendarCheck, Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/lib/use-api";
import { apiFetch, ApiError } from "@/lib/api";
import type { Attendance, Designation, Workplace } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FaceEnrollments } from "./face-enrollments";

const todayStr = () => new Date().toLocaleDateString("en-CA");
const timeLabel = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "—");

export default function AttendancePage() {
  const { employee } = useAuth();
  const admin = employee?.permissions?.includes("MANAGE_ATTENDANCE");
  const [section, setSection] = useState<"daily" | "faces" | "location">("daily");
  const [viewSelfie, setViewSelfie] = useState<string | null>(null);
  const [correction, setCorrection] = useState<{ record: Attendance; field: "checkIn" | "checkOut" } | null>(null);
  const [correctionValue, setCorrectionValue] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [correcting, setCorrecting] = useState(false);
  const [date, setDate] = useState("");
  const [status, setStatus] = useState<"all" | "late" | "not-checked-out">("all");
  const [designationFilter, setDesignationFilter] = useState("");

  useEffect(() => {
    startTransition(() => setDate(todayStr()));
  }, []);

  const params = new URLSearchParams();
  params.set("from", date);
  params.set("to", date);
  if (status !== "all") params.set("status", status);
  if (designationFilter) params.set("designation", designationFilter);
  const { data, loading, error, reload } = useApi<{ attendance: Attendance[] }>(admin && section === "daily" && date ? `/attendance?${params}` : null);
  const { data: designationsData } = useApi<{ designations: Designation[] }>(admin && section === "daily" ? "/designations" : null);
  const { data: workplacesData, loading: workplacesLoading, error: workplacesError, reload: reloadWorkplaces } = useApi<{ workplaces: Workplace[] }>(admin && section === "location" ? "/attendance/workplaces" : null);
  const records = data?.attendance ?? [];
  const workplaces = workplacesData?.workplaces ?? [];
  const designations = designationsData?.designations ?? [];
  const failure = (err: unknown, fallback: string) => toast.error(err instanceof ApiError ? err.message : fallback);

  async function submitCorrection() {
    if (!correction || !correctionValue || !correctionReason.trim()) return;
    setCorrecting(true);
    try {
      await apiFetch(`/attendance/${correction.record._id}/correct`, {
        method: "PATCH",
        body: JSON.stringify({ field: correction.field, value: new Date(correctionValue).toISOString(), reason: correctionReason }),
      });
      toast.success("Attendance corrected");
      setCorrection(null);
      setCorrectionValue("");
      setCorrectionReason("");
      reload();
    } catch (err) {
      failure(err, "Could not correct attendance");
    } finally {
      setCorrecting(false);
    }
  }

  if (!admin) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="text-3xl font-semibold tracking-tight">Attendance</h1>
        <EmptyState icon={CalendarCheck} title="Administrators only" description="Attendance is marked from the employee app and reviewed here by HR administrators." />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-semibold tracking-tight">Attendance</h1>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-6 rounded-xl border bg-card px-5 shadow-sm" role="tablist" aria-label="Attendance sections">
          {([ ["daily", "Daily attendance"], ["faces", "Face enrollment"], ["location", "Workplace location"] ] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={section === id} onClick={() => setSection(id)} className={`border-b-2 py-3 text-sm font-medium transition-colors ${section === id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{label}</button>)}
        </div>
        {section === "daily" && <div role="tabpanel" className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
            <div className="flex flex-col gap-1"><Label htmlFor="attDate" className="text-xs">Date</Label><Input id="attDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-40" /></div>
            <div className="flex flex-col gap-1"><Label htmlFor="attDesignation" className="text-xs">Designation</Label>
              <select id="attDesignation" value={designationFilter} onChange={(e) => setDesignationFilter(e.target.value)} className="h-9 rounded-lg border border-input bg-background px-2 text-sm">
                <option value="">All designations</option>
                {designations.map((d) => <option key={d._id} value={d._id}>{d.title}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1"><Label className="text-xs">Status</Label>
              <div className="flex gap-2">
                {(["all", "late", "not-checked-out"] as const).map((item) => (
                  <button key={item} type="button" aria-pressed={status === item} onClick={() => setStatus(item)} className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${status === item ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-accent"}`}>
                    {item === "all" ? "All" : item === "late" ? "Late" : "Not checked out"}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <Table className="min-w-[900px]">
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead className="pl-5">Employee</TableHead>
                <TableHead>Check-in</TableHead>
                <TableHead>Check-out</TableHead>
                <TableHead>Working hours</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, index) => <TableRow key={index}>{Array.from({ length: 5 }).map((_, cell) => <TableCell key={cell}><Skeleton className="h-5 max-w-32" /></TableCell>)}</TableRow>)
              ) : error ? (
                <TableRow><TableCell colSpan={5} className="p-0"><EmptyState icon={CalendarCheck} title="Could not load attendance" description={error} action={<Button variant="outline" onClick={reload}>Try again</Button>} /></TableCell></TableRow>
              ) : records.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="p-0"><EmptyState icon={CalendarCheck} title="No attendance records" description="No one has checked in for this date yet." /></TableCell></TableRow>
              ) : (
                records.map((record) => (
                  <TableRow key={record._id} className="h-16 even:bg-muted/20">
                    <TableCell className="pl-5"><span className="font-semibold">{record.employee.firstName} {record.employee.lastName}</span><span className="block text-xs text-muted-foreground">{record.employee.employeeId}</span></TableCell>
                    <TableCell><PunchCell punch={record.checkIn} onView={setViewSelfie} onCorrect={() => setCorrection({ record, field: "checkIn" })} /></TableCell>
                    <TableCell><PunchCell punch={record.checkOut} onView={setViewSelfie} onCorrect={() => setCorrection({ record, field: "checkOut" })} /></TableCell>
                    <TableCell>{record.workingHours != null ? `${record.workingHours}h` : "—"}</TableCell>
                    <TableCell>{record.isLate ? <Badge variant="outline" className="bg-amber-50 text-amber-800">Late</Badge> : <Badge variant="outline" className="bg-emerald-50 text-emerald-800">On time</Badge>}{record.corrections.length > 0 && <span className="ml-2 text-xs text-muted-foreground">{record.corrections.length} correction(s)</span>}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>}
        {section === "faces" && <div role="tabpanel"><FaceEnrollments /></div>}
        {section === "location" && <div role="tabpanel">{workplacesLoading ? <Skeleton className="h-72 w-full" /> : workplacesError ? <EmptyState icon={MapPin} title="Could not load workplace location" description={workplacesError} action={<Button variant="outline" onClick={reloadWorkplaces}>Try again</Button>} /> : <WorkplaceSection key={workplaces[0]?._id ?? "new"} workplace={workplaces[0] ?? null} onSaved={reloadWorkplaces} />}</div>}
      </div>

      <Dialog open={!!viewSelfie} onOpenChange={(open) => !open && setViewSelfie(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Selfie</DialogTitle></DialogHeader>
          {viewSelfie && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={viewSelfie} alt="Attendance selfie" className="w-full rounded-lg" />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!correction} onOpenChange={(open) => { if (!open && !correcting) { setCorrection(null); setCorrectionValue(""); setCorrectionReason(""); } }}>
        <DialogContent className="gap-6 p-6 sm:max-w-xl sm:p-8">
          <DialogHeader>
            <DialogTitle>Correct {correction?.field === "checkIn" ? "check-in" : "check-out"} time</DialogTitle>
            <DialogDescription>A reason is required and kept in this record&apos;s correction history.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2"><Label htmlFor="correctionValue">New time</Label><Input id="correctionValue" type="datetime-local" value={correctionValue} onChange={(e) => setCorrectionValue(e.target.value)} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="correctionReason">Reason</Label><textarea id="correctionReason" required rows={3} maxLength={500} value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)} className="w-full rounded-lg border border-input bg-background p-3 text-base outline-none focus-visible:border-ring" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCorrection(null)} disabled={correcting}>Cancel</Button>
            <Button onClick={submitCorrection} disabled={correcting || !correctionValue || !correctionReason.trim()}>{correcting && <Loader2 className="size-4 animate-spin" />} Save correction</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PunchCell({ punch, onView, onCorrect }: { punch?: Attendance["checkIn"]; onView: (url: string) => void; onCorrect: () => void }) {
  if (!punch) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => onView(punch.selfieUrl)} className="size-9 shrink-0 overflow-hidden rounded-full border">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={punch.selfieUrl} alt="Selfie" className="h-full w-full object-cover" />
      </button>
      <div>
        <p className="font-medium">{timeLabel(punch.at)}</p>
        <p className={`flex items-center gap-1 text-xs ${punch.withinRadius ? "text-muted-foreground" : "text-destructive"}`}><MapPin className="size-3" /> {punch.distanceMeters}m</p>
      </div>
      <Button size="sm" variant="ghost" onClick={onCorrect}>Correct</Button>
    </div>
  );
}

function WorkplaceSection({ workplace, onSaved }: { workplace: Workplace | null; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: workplace?.name ?? "Main",
    latitude: workplace?.latitude?.toString() ?? "",
    longitude: workplace?.longitude?.toString() ?? "",
    radiusMeters: workplace?.radiusMeters?.toString() ?? "200",
    shiftStartTime: workplace?.shiftStartTime ?? "09:30",
    graceMinutes: workplace?.graceMinutes?.toString() ?? "10",
  });
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);

  function useCurrentLocation() {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setForm((f) => ({ ...f, latitude: position.coords.latitude.toString(), longitude: position.coords.longitude.toString() }));
        setLocating(false);
      },
      () => {
        toast.error("Could not get your current location");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        name: form.name,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        radiusMeters: Number(form.radiusMeters),
        shiftStartTime: form.shiftStartTime,
        graceMinutes: Number(form.graceMinutes),
      };
      await apiFetch(workplace ? `/attendance/workplaces/${workplace._id}` : "/attendance/workplaces", {
        method: workplace ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      toast.success("Workplace location saved");
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save workplace location");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Workplace location</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2"><Label htmlFor="wpName">Name</Label><Input id="wpName" required maxLength={80} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="max-w-md" /></div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="flex flex-col gap-2"><Label htmlFor="wpLat">Latitude</Label><Input id="wpLat" type="number" step="any" required value={form.latitude} onChange={(e) => setForm((f) => ({ ...f, latitude: e.target.value }))} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="wpLng">Longitude</Label><Input id="wpLng" type="number" step="any" required value={form.longitude} onChange={(e) => setForm((f) => ({ ...f, longitude: e.target.value }))} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="wpRadius">Radius (m)</Label><Input id="wpRadius" type="number" min={10} required value={form.radiusMeters} onChange={(e) => setForm((f) => ({ ...f, radiusMeters: e.target.value }))} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="wpGrace">Grace (min)</Label><Input id="wpGrace" type="number" min={0} required value={form.graceMinutes} onChange={(e) => setForm((f) => ({ ...f, graceMinutes: e.target.value }))} /></div>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-2"><Label htmlFor="wpStart">Shift start time</Label><Input id="wpStart" type="time" required value={form.shiftStartTime} onChange={(e) => setForm((f) => ({ ...f, shiftStartTime: e.target.value }))} className="w-32" /></div>
            <Button type="button" variant="outline" onClick={useCurrentLocation} disabled={locating}>{locating ? <Loader2 className="size-4 animate-spin" /> : <MapPin />} Use my current location</Button>
            <Button type="submit" className="ml-auto" disabled={submitting}>{submitting && <Loader2 className="size-4 animate-spin" />} Save</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
