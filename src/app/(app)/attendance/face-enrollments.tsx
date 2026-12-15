"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ScanFace, Loader2 } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { apiFetch, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Enrollment = { employee: { _id: string; employeeId: string; firstName: string; lastName: string; employmentStatus: string; photoUrl?: string } | null; status: "pending" | "approved" | "rejected"; submittedAt: string; reviewedAt?: string; reviewNote?: string };
type Capture = { capture: string; status: Enrollment["status"] };

export function FaceEnrollments() {
  const { data, loading, error, reload } = useApi<{ enrollments: Enrollment[] }>("/attendance/face-enrollments");
  const [selected, setSelected] = useState<Enrollment | null>(null);
  const [capture, setCapture] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function open(enrollment: Enrollment) {
    if (!enrollment.employee) return;
    setSelected(enrollment); setCapture(null); setNote("");
    try { const result = await apiFetch<Capture>(`/attendance/face-enrollments/${enrollment.employee._id}/capture`); setCapture(result.capture); }
    catch (reason) { toast.error(reason instanceof ApiError ? reason.message : "Could not load enrollment image"); setSelected(null); }
  }

  async function act(action: "approved" | "rejected" | "reset") {
    if (!selected?.employee) return;
    setBusy(true);
    try {
      const path = `/attendance/face-enrollments/${selected.employee._id}`;
      if (action === "reset") await apiFetch(path, { method: "DELETE" });
      else await apiFetch(`${path}/review`, { method: "PATCH", body: JSON.stringify({ decision: action, reviewNote: note.trim() || undefined }) });
      toast.success(action === "reset" ? "Enrollment reset" : action === "approved" ? "Enrollment approved" : "Enrollment rejected");
      setSelected(null); setCapture(null); reload();
    } catch (reason) { toast.error(reason instanceof ApiError ? reason.message : "Could not update enrollment"); }
    finally { setBusy(false); }
  }

  return <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><ScanFace className="size-5 text-primary" /> Face enrollment</CardTitle></CardHeader><CardContent>
    <p className="mb-4 text-sm text-muted-foreground">Review each employee&apos;s first camera capture in person before allowing attendance. The profile photo is only a visual aid.</p>
    {error ? <div className="flex items-center justify-between gap-3"><span className="text-sm text-destructive">{error}</span><Button variant="outline" onClick={reload}>Try again</Button></div> : loading ? <p className="text-sm text-muted-foreground">Loading enrollments…</p> : !data?.enrollments.length ? <p className="text-sm text-muted-foreground">No face enrollments submitted.</p> : <Table><TableHeader className="bg-muted"><TableRow><TableHead>Employee</TableHead><TableHead>Submitted</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader><TableBody>{data.enrollments.map((item) => <TableRow key={item.employee?._id ?? item.submittedAt}><TableCell><span className="font-medium">{item.employee ? `${item.employee.firstName} ${item.employee.lastName}`.trim() : "Removed employee"}</span><span className="block text-xs text-muted-foreground">{item.employee?.employeeId}</span></TableCell><TableCell>{new Date(item.submittedAt).toLocaleDateString("en-IN")}</TableCell><TableCell><Badge variant="outline">{item.status}</Badge></TableCell><TableCell className="text-right"><Button size="sm" variant="outline" disabled={!item.employee} onClick={() => open(item)}>Review</Button></TableCell></TableRow>)}</TableBody></Table>}
    <Dialog open={!!selected} onOpenChange={(value) => { if (!value && !busy) { setSelected(null); setCapture(null); } }}><DialogContent className="sm:max-w-xl"><DialogHeader><DialogTitle>Face enrollment review</DialogTitle><DialogDescription>Confirm the employee&apos;s identity in person. Approval alone does not perform a face match; attendance also requires the configured verification service.</DialogDescription></DialogHeader><div className="grid grid-cols-2 gap-4"><div><p className="mb-2 text-sm font-medium">Enrollment capture</p>{capture ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={capture} alt="Enrollment capture" className="aspect-square w-full rounded-lg border object-cover" /> : <div className="aspect-square animate-pulse rounded-lg bg-muted" />}</div><div><p className="mb-2 text-sm font-medium">Profile photo</p>{selected?.employee?.photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={selected.employee.photoUrl} alt="Profile photo" className="aspect-square w-full rounded-lg border object-cover" /> : <div className="flex aspect-square items-center justify-center rounded-lg border text-sm text-muted-foreground">No profile photo</div>}</div></div>{selected?.status === "pending" && <div><label htmlFor="enrollment-note" className="mb-2 block text-sm font-medium">Review note</label><textarea id="enrollment-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} className="w-full rounded-lg border bg-background p-3" /></div>}<DialogFooter><Button variant="outline" onClick={() => act("reset")} disabled={busy || !capture}>Reset</Button>{selected?.status === "pending" && <><Button variant="outline" onClick={() => act("rejected")} disabled={busy || !capture}>Reject</Button><Button onClick={() => act("approved")} disabled={busy || !capture}>{busy && <Loader2 className="size-4 animate-spin" />} Approve in person</Button></>}</DialogFooter></DialogContent></Dialog>
  </CardContent></Card>;
}
