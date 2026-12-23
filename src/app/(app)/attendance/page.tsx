"use client";

import { startTransition, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarCheck, Loader2, LogIn, LogOut, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/lib/use-api";
import { apiFetch, ApiError } from "@/lib/api";
import type { Attendance, AttendanceRequest, Designation, Workplace } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AttendanceRequestDialog } from "./attendance-request-dialog";
import { AttendanceRequestsTable } from "./attendance-requests-table";

const todayStr = () => new Date().toLocaleDateString("en-CA");
const timeLabel = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "—");

export default function AttendancePage() {
  const { employee } = useAuth();
  const admin = employee?.permissions?.includes("MANAGE_ATTENDANCE");
  return admin ? <AdminAttendance /> : <MyAttendance />;
}

function getCurrentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location is not supported on this device"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      resolve,
      () => reject(new Error("Could not get your current location. Turn on location access and try again.")),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  });
}

function MyAttendance() {
  const { employee } = useAuth();
  const myId = employee?.id ?? (employee as unknown as { _id?: string } | null)?._id;
  const { data, loading, error, reload } = useApi<{ attendance: Attendance[] }>("/attendance/me");
  const { data: requestsData, loading: requestsLoading, error: requestsError, reload: reloadRequests } = useApi<{ attendanceRequests: AttendanceRequest[] }>("/attendance/requests?scope=mine");
  const [punching, setPunching] = useState<"in" | "out" | null>(null);
  const [today, setToday] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);
  const [cancelling, setCancelling] = useState<AttendanceRequest | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    startTransition(() => setToday(todayStr()));
  }, []);

  useEffect(() => {
    function onUpdated() { reload(); reloadRequests(); }
    window.addEventListener("mireva:attendance-updated", onUpdated);
    return () => window.removeEventListener("mireva:attendance-updated", onUpdated);
  }, [reload, reloadRequests]);

  const records = data?.attendance ?? [];
  const requests = requestsData?.attendanceRequests ?? [];
  const todayRecord = records.find((record) => record.date.slice(0, 10) === today);

  async function confirmCancel() {
    if (!cancelling) return;
    setBusy(true);
    try {
      await apiFetch(`/attendance/requests/${cancelling._id}/cancel`, { method: "PATCH" });
      toast.success("Attendance request cancelled");
      setCancelling(null);
      reloadRequests();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not cancel attendance request");
    } finally {
      setBusy(false);
    }
  }

  async function punch(kind: "in" | "out") {
    setPunching(kind);
    try {
      const position = await getCurrentPosition();
      await apiFetch(`/attendance/check-${kind}`, {
        method: "POST",
        body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      });
      toast.success(kind === "in" ? "Swiped in" : "Swiped out");
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Could not record attendance");
    } finally {
      setPunching(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Attendance</h1>
        <Button variant="outline" onClick={() => setRequestOpen(true)}><Plus /> Request attendance</Button>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Today</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-8">
            <div>
              <p className="text-xs text-muted-foreground">Check-in</p>
              <p className="text-lg font-semibold">{timeLabel(todayRecord?.checkIn?.at)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Check-out</p>
              <p className="text-lg font-semibold">{timeLabel(todayRecord?.checkOut?.at)}</p>
            </div>
            {todayRecord && (
              <Badge variant="outline" className={todayRecord.isLate ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}>
                {todayRecord.isLate ? "Late" : "On time"}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => punch("in")} disabled={!!punching || !!todayRecord?.checkIn}>
              {punching === "in" ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />} Swipe in
            </Button>
            <Button variant="outline" onClick={() => punch("out")} disabled={!!punching || !todayRecord?.checkIn || !!todayRecord?.checkOut}>
              {punching === "out" ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />} Swipe out
            </Button>
          </div>
          <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3" /> You need to be within the office location to swipe in or out.</p>
        </CardContent>
      </Card>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-5">Date</TableHead>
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
              <TableRow><TableCell colSpan={5} className="p-0"><EmptyState icon={CalendarCheck} title="No attendance yet" description="Your check-ins will show up here." /></TableCell></TableRow>
            ) : (
              records.map((record) => (
                <TableRow key={record._id} className="h-14 even:bg-muted/20">
                  <TableCell className="pl-5 font-medium">{new Date(record.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</TableCell>
                  <TableCell>{timeLabel(record.checkIn?.at)}</TableCell>
                  <TableCell>{timeLabel(record.checkOut?.at)}</TableCell>
                  <TableCell>{record.workingHours != null ? `${record.workingHours}h` : "—"}</TableCell>
                  <TableCell>{record.isLate ? <Badge variant="outline" className="bg-amber-50 text-amber-800">Late</Badge> : <Badge variant="outline" className="bg-emerald-50 text-emerald-800">On time</Badge>}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold tracking-tight">My attendance requests</h2>
        <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <AttendanceRequestsTable requests={requests} loading={requestsLoading} error={requestsError} admin={false} myId={myId} onRetry={reloadRequests} onAction={(_kind, request) => setCancelling(request)} />
        </div>
      </div>

      <AttendanceRequestDialog open={requestOpen} onOpenChange={setRequestOpen} onSaved={reloadRequests} />
      <Dialog open={!!cancelling} onOpenChange={(open) => { if (!open && !busy) setCancelling(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel attendance request</DialogTitle>
            <DialogDescription>Cancel this pending request?</DialogDescription>
          </DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setCancelling(null)} disabled={busy}>Back</Button><Button variant="destructive" onClick={confirmCancel} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Confirm</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AdminAttendance() {
  const searchParams = useSearchParams();
  const [section, setSection] = useState<"daily" | "requests" | "location">(searchParams.get("section") === "requests" ? "requests" : "daily");
  const [correction, setCorrection] = useState<{ record: Attendance; field: "checkIn" | "checkOut" } | null>(null);
  const [correctionValue, setCorrectionValue] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [correcting, setCorrecting] = useState(false);
  const [date, setDate] = useState("");
  const [status, setStatus] = useState<"all" | "late" | "not-checked-out">("all");
  const [designationFilter, setDesignationFilter] = useState("");
  const [requestStatus, setRequestStatus] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [decision, setDecision] = useState<{ kind: "approve" | "reject"; request: AttendanceRequest } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [deciding, setDeciding] = useState(false);

  useEffect(() => {
    startTransition(() => setDate(todayStr()));
  }, []);

  const params = new URLSearchParams();
  params.set("from", date);
  params.set("to", date);
  if (status !== "all") params.set("status", status);
  if (designationFilter) params.set("designation", designationFilter);
  const requestParams = new URLSearchParams();
  requestParams.set("scope", "approvals");
  if (requestStatus !== "all") requestParams.set("status", requestStatus);
  const { data, loading, error, reload } = useApi<{ attendance: Attendance[] }>(section === "daily" && date ? `/attendance?${params}` : null);
  const { data: designationsData } = useApi<{ designations: Designation[] }>(section === "daily" ? "/designations" : null);
  const { data: requestsData, loading: requestsLoading, error: requestsError, reload: reloadRequests } = useApi<{ attendanceRequests: AttendanceRequest[] }>(section === "requests" ? `/attendance/requests?${requestParams}` : null);
  const { data: workplacesData, loading: workplacesLoading, error: workplacesError, reload: reloadWorkplaces } = useApi<{ workplaces: Workplace[] }>(section === "location" ? "/attendance/workplaces" : null);

  useEffect(() => {
    function onUpdated() { reload(); reloadRequests(); }
    window.addEventListener("mireva:attendance-updated", onUpdated);
    return () => window.removeEventListener("mireva:attendance-updated", onUpdated);
  }, [reload, reloadRequests]);

  const records = data?.attendance ?? [];
  const attendanceRequests = requestsData?.attendanceRequests ?? [];
  const workplaces = workplacesData?.workplaces ?? [];
  const designations = designationsData?.designations ?? [];
  const failure = (err: unknown, fallback: string) => toast.error(err instanceof ApiError ? err.message : fallback);

  async function submitDecision() {
    if (!decision) return;
    setDeciding(true);
    try {
      await apiFetch(`/attendance/requests/${decision.request._id}/decision`, {
        method: "PATCH",
        body: JSON.stringify({ decision: decision.kind === "approve" ? "approved" : "rejected", reviewNote: reviewNote || undefined }),
      });
      toast.success("Attendance request updated");
      setDecision(null);
      setReviewNote("");
      reloadRequests();
    } catch (err) {
      failure(err, "Could not update attendance request");
    } finally {
      setDeciding(false);
    }
  }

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

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-semibold tracking-tight">Attendance</h1>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-6 rounded-xl border bg-card px-5 shadow-sm" role="tablist" aria-label="Attendance sections">
          {([ ["daily", "Daily attendance"], ["requests", "Requests"], ["location", "Workplace location"] ] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={section === id} onClick={() => setSection(id)} className={`border-b-2 py-3 text-sm font-medium transition-colors ${section === id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{label}</button>)}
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
                <TableRow><TableCell colSpan={5} className="p-0"><EmptyState icon={CalendarCheck} title="No attendance records" description="No one has swiped in for this date yet." /></TableCell></TableRow>
              ) : (
                records.map((record) => (
                  <TableRow key={record._id} className="h-16 even:bg-muted/20">
                    <TableCell className="pl-5">{record.employee ? <><span className="font-semibold">{record.employee.firstName} {record.employee.lastName}</span><span className="block text-xs text-muted-foreground">{record.employee.employeeId}</span></> : <span className="text-muted-foreground italic">Deleted employee</span>}</TableCell>
                    <TableCell><PunchCell punch={record.checkIn} onCorrect={() => setCorrection({ record, field: "checkIn" })} /></TableCell>
                    <TableCell><PunchCell punch={record.checkOut} onCorrect={() => setCorrection({ record, field: "checkOut" })} /></TableCell>
                    <TableCell>{record.workingHours != null ? `${record.workingHours}h` : "—"}</TableCell>
                    <TableCell>{record.isLate ? <Badge variant="outline" className="bg-amber-50 text-amber-800">Late</Badge> : <Badge variant="outline" className="bg-emerald-50 text-emerald-800">On time</Badge>}{record.corrections.length > 0 && <span className="ml-2 text-xs text-muted-foreground">{record.corrections.length} correction(s)</span>}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>}
        {section === "requests" && <div role="tabpanel" className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="flex flex-wrap gap-2 border-b px-5 py-3" aria-label="Filter attendance requests by status">{(["all", "pending", "approved", "rejected"] as const).map((item) => <button key={item} type="button" aria-pressed={requestStatus === item} onClick={() => setRequestStatus(item)} className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${requestStatus === item ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-accent"}`}>{item === "all" ? "Requests" : item === "rejected" ? "Declined" : item[0].toUpperCase() + item.slice(1)}</button>)}</div>
          <AttendanceRequestsTable requests={attendanceRequests} loading={requestsLoading} error={requestsError} admin onRetry={reloadRequests} onAction={(kind, request) => { if (kind === "approve" || kind === "reject") setDecision({ kind, request }); }} />
        </div>}
        {section === "location" && <div role="tabpanel">{workplacesLoading ? <Skeleton className="h-72 w-full" /> : workplacesError ? <EmptyState icon={MapPin} title="Could not load workplace location" description={workplacesError} action={<Button variant="outline" onClick={reloadWorkplaces}>Try again</Button>} /> : <WorkplaceSection key={workplaces[0]?._id ?? "new"} workplace={workplaces[0] ?? null} onSaved={reloadWorkplaces} />}</div>}
      </div>

      <Dialog open={!!decision} onOpenChange={(open) => { if (!open && !deciding) { setDecision(null); setReviewNote(""); } }}>
        <DialogContent className={decision?.kind === "reject" ? "gap-6 p-6 sm:max-w-xl sm:p-8" : undefined}>
          <DialogHeader>
            <DialogTitle>{decision?.kind === "reject" ? "Decline attendance request" : "Approve attendance request"}</DialogTitle>
            <DialogDescription>Confirm your decision for this attendance request.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="attReviewNote">Review note (optional)</Label>
            {decision?.kind === "reject" ? <textarea id="attReviewNote" maxLength={500} rows={4} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} className="w-full rounded-lg border border-input bg-background p-3 text-base outline-none focus-visible:border-ring" /> : <Input id="attReviewNote" maxLength={500} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} />}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setDecision(null)} disabled={deciding}>Back</Button><Button variant={decision?.kind === "reject" ? "destructive" : "default"} onClick={submitDecision} disabled={deciding}>{deciding && <Loader2 className="size-4 animate-spin" />} Confirm</Button></DialogFooter>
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

function PunchCell({ punch, onCorrect }: { punch?: Attendance["checkIn"]; onCorrect: () => void }) {
  if (!punch) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex items-center gap-2">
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
