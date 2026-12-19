"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/lib/use-api";
import { apiFetch, ApiError } from "@/lib/api";
import type { LeaveRequest, LeaveStatus, LeaveType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LeaveRequestDialog } from "./leave-request-dialog";
import { LeaveRequestsTable } from "./leave-requests-table";

type Action = { kind: "approve" | "reject" | "cancel" | "deleteRequest"; request: LeaveRequest } | { kind: "deleteType"; leaveType: LeaveType } | null;

export default function LeavePage() {
  const { employee } = useAuth();
  const admin = !!employee?.permissions?.includes("APPROVE_LEAVE");
  const canManageTypes = employee?.permissions?.includes("MANAGE_LEAVE_TYPES");
  const canRequest = employee?.permissions?.includes("REQUEST_LEAVE");
  const myId = employee?.id ?? (employee as unknown as { _id?: string } | null)?._id;
  const [tab, setTab] = useState<"requests" | "types">("requests");
  const [status, setStatus] = useState<"all" | LeaveStatus>("all");
  const [requestOpen, setRequestOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const [editingType, setEditingType] = useState<LeaveType | null>(null);
  const [action, setAction] = useState<Action>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [typeForm, setTypeForm] = useState({ name: "", isPaid: true });
  const params = new URLSearchParams();
  params.set("scope", admin ? "approvals" : "mine");
  if (status !== "all") params.set("status", status);
  const { data: requestsData, loading: requestsLoading, error: requestsError, reload: reloadRequests } = useApi<{ leaveRequests: LeaveRequest[] }>(`/leave/requests?${params}`);
  const { data: typesData, loading: typesLoading, error: typesError, reload: reloadTypes } = useApi<{ leaveTypes: LeaveType[] }>("/leave/types");
  const types = typesData?.leaveTypes ?? [];
  const requests = requestsData?.leaveRequests ?? [];
  const refresh = () => { reloadRequests(); reloadTypes(); };
  const failure = (error: unknown, fallback: string) => toast.error(error instanceof ApiError ? error.message : fallback);

  useEffect(() => {
    window.addEventListener("mireva:leave-updated", reloadRequests);
    return () => window.removeEventListener("mireva:leave-updated", reloadRequests);
  }, [reloadRequests]);

  async function submitType(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      await apiFetch(editingType ? `/leave/types/${editingType._id}` : "/leave/types", { method: editingType ? "PATCH" : "POST", body: JSON.stringify(typeForm) });
      toast.success(editingType ? "Leave type updated" : "Leave type added"); setTypeOpen(false); refresh();
    } catch (error) { failure(error, "Could not save leave type"); }
    finally { setBusy(false); }
  }

  async function toggleType(leaveType: LeaveType) {
    try { await apiFetch(`/leave/types/${leaveType._id}`, { method: "PATCH", body: JSON.stringify({ isActive: !leaveType.isActive }) }); toast.success("Leave type updated"); refresh(); }
    catch (error) { failure(error, "Could not update leave type"); }
  }

  async function runAction() {
    if (!action) return;
    setBusy(true);
    try {
      if (action.kind === "deleteType") await apiFetch(`/leave/types/${action.leaveType._id}`, { method: "DELETE" });
      else if (action.kind === "deleteRequest") await apiFetch(`/leave/requests/${action.request._id}`, { method: "DELETE" });
      else if (action.kind === "cancel") await apiFetch(`/leave/requests/${action.request._id}/cancel`, { method: "PATCH" });
      else await apiFetch(`/leave/requests/${action.request._id}/decision`, { method: "PATCH", body: JSON.stringify({ decision: action.kind === "approve" ? "approved" : "rejected", reviewNote: reviewNote || undefined }) });
      toast.success("Leave updated"); setAction(null); setReviewNote(""); refresh();
    } catch (error) { failure(error, "Could not update leave"); }
    finally { setBusy(false); }
  }

  function openType(leaveType?: LeaveType) {
    setEditingType(leaveType ?? null);
    setTypeForm(leaveType ? { name: leaveType.name, isPaid: leaveType.isPaid } : { name: "", isPaid: true });
    setTypeOpen(true);
  }

  return <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-semibold tracking-tight">{admin ? "Leave Requests" : "My leave requests"}</h1>{!admin && canRequest && <Button onClick={() => setRequestOpen(true)} disabled={!types.some((item) => item.isActive)}><Plus /> Request leave</Button>}</div>
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center gap-x-5 border-b px-5"><button type="button" onClick={() => setTab("requests")} className={`border-b-2 py-3 font-medium ${tab === "requests" ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}>Requests</button>{canManageTypes && <button type="button" onClick={() => setTab("types")} className={`border-b-2 py-3 font-medium ${tab === "types" ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}>Leave types</button>}{canManageTypes && tab === "types" && <Button size="sm" className="ml-auto my-2" onClick={() => openType()}><Plus /> Add leave type</Button>}</div>
      {tab === "requests" ? <>
        <div className="flex flex-wrap gap-2 border-b px-5 py-3" aria-label="Filter leave requests by status">{(["all", "pending", "approved", "rejected"] as const).map((item) => <button key={item} type="button" aria-pressed={status === item} onClick={() => setStatus(item)} className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${status === item ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-accent"}`}>{item === "all" ? "Requests" : item === "rejected" ? "Declined" : item[0].toUpperCase() + item.slice(1)}</button>)}</div>
        <LeaveRequestsTable requests={requests} loading={requestsLoading} error={requestsError} admin={admin} myId={myId} onRetry={reloadRequests} onAction={(kind, request) => setAction({ kind, request })} />
      </> : <>
        <Table className="min-w-[620px]"><TableHeader className="bg-muted"><TableRow><TableHead className="pl-5">Leave type</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead className="pr-5 text-right">Actions</TableHead></TableRow></TableHeader><TableBody>
          {typesLoading ? Array.from({ length: 3 }).map((_, index) => <TableRow key={index}>{Array.from({ length: 4 }).map((_, cell) => <TableCell key={cell}><Skeleton className="h-5 max-w-32" /></TableCell>)}</TableRow>) : typesError ? <TableRow><TableCell colSpan={4} className="p-0"><EmptyState icon={CalendarDays} title="Could not load leave types" description={typesError} action={<Button variant="outline" onClick={reloadTypes}>Try again</Button>} /></TableCell></TableRow> : types.length === 0 ? <TableRow><TableCell colSpan={4} className="p-0"><EmptyState icon={CalendarDays} title="No leave types" /></TableCell></TableRow> : types.map((leaveType) => <TableRow key={leaveType._id} className="h-16 even:bg-muted/20"><TableCell className="pl-5 font-medium">{leaveType.name}</TableCell><TableCell>{leaveType.isPaid ? "Paid Leave" : "LOP"}</TableCell><TableCell><Badge variant="outline">{leaveType.isActive ? "Active" : "Inactive"}</Badge></TableCell><TableCell className="pr-5 text-right"><div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => openType(leaveType)}>Edit</Button><Button size="sm" variant="outline" onClick={() => toggleType(leaveType)}>{leaveType.isActive ? "Deactivate" : "Activate"}</Button><Button size="icon-sm" variant="ghost" aria-label={`Delete ${leaveType.name}`} onClick={() => setAction({ kind: "deleteType", leaveType })}><Trash2 className="size-4 text-destructive" /></Button></div></TableCell></TableRow>)}
        </TableBody></Table>
      </>}
    </div>
    <LeaveRequestDialog open={requestOpen} onOpenChange={setRequestOpen} leaveTypes={types} onSaved={refresh} />
    <Dialog open={typeOpen} onOpenChange={(open) => { if (!busy) setTypeOpen(open); }}><DialogContent className="gap-6 p-6 sm:max-w-xl sm:p-8"><DialogHeader><DialogTitle>{editingType ? "Edit leave type" : "Add leave type"}</DialogTitle></DialogHeader><form onSubmit={submitType} className="flex flex-col gap-4"><div className="flex flex-col gap-2"><Label htmlFor="typeName">Leave type name</Label><Input id="typeName" required maxLength={80} value={typeForm.name} onChange={(event) => setTypeForm((current) => ({ ...current, name: event.target.value }))} /></div><div className="flex flex-col gap-2"><Label htmlFor="typePayment">Type</Label><select id="typePayment" value={typeForm.isPaid ? "paid" : "lop"} onChange={(event) => setTypeForm((current) => ({ ...current, isPaid: event.target.value === "paid" }))} className="h-10 w-full max-w-md rounded-lg border border-input bg-background px-3 text-base"><option value="paid">Paid Leave</option><option value="lop">LOP</option></select></div><DialogFooter><Button type="button" variant="outline" onClick={() => setTypeOpen(false)} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save leave type</Button></DialogFooter></form></DialogContent></Dialog>
    <Dialog open={!!action} onOpenChange={(open) => { if (!open && !busy) { setAction(null); setReviewNote(""); } }}>
      <DialogContent className={action?.kind === "reject" ? "gap-6 p-6 sm:max-w-xl sm:p-8" : undefined}>
        <DialogHeader>
          <DialogTitle className="capitalize">{action?.kind === "deleteType" ? "Delete leave type" : action?.kind === "deleteRequest" ? "Delete request" : action?.kind === "reject" ? "Decline leave request" : `${action?.kind ?? ""} leave request`}</DialogTitle>
          <DialogDescription>{action?.kind === "deleteType" ? "Delete this leave type permanently? Types with requests must be deactivated instead." : action?.kind === "deleteRequest" ? "Delete this rejected or cancelled request permanently?" : action?.kind === "cancel" ? "Cancel this pending request?" : "Confirm your decision for this leave request."}</DialogDescription>
        </DialogHeader>
        {(action?.kind === "approve" || action?.kind === "reject") && <div className="flex flex-col gap-2">
          <Label htmlFor="reviewNote">Review note (optional)</Label>
          {action.kind === "reject" ? <textarea id="reviewNote" maxLength={500} rows={4} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} className="w-full rounded-lg border border-input bg-background p-3 text-base outline-none focus-visible:border-ring" /> : <Input id="reviewNote" maxLength={500} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} />}
        </div>}
        <DialogFooter><Button variant="outline" onClick={() => setAction(null)} disabled={busy}>Back</Button><Button variant={action?.kind === "reject" || action?.kind === "deleteRequest" || action?.kind === "deleteType" ? "destructive" : "default"} onClick={runAction} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Confirm</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
