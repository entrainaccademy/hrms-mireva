"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Eye, EyeOff, Loader2, RotateCw, Send, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { Department, Designation, Employee, EmployeeInvite, SalaryComponent, Shift } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

const statusColor: Record<EmployeeInvite["status"], string> = { pending: "bg-amber-50 text-amber-800", submitted: "bg-blue-50 text-blue-800", completed: "bg-emerald-50 text-emerald-800", cancelled: "bg-muted text-muted-foreground" };
const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const nameOf = (value: { firstName: string; lastName: string } | string | undefined) => typeof value === "object" && value ? `${value.firstName} ${value.lastName}`.trim() : "";
const formatShiftTime = (value: string) => new Date(`2000-01-01T${value}:00`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

export default function EmployeeInvitesPage() {
  const { data, loading, error, reload } = useApi<{ invites: EmployeeInvite[] }>("/employee-invites");
  const invites = data?.invites ?? [];
  const [linkFor, setLinkFor] = useState<EmployeeInvite | null>(null);
  const [cancelTarget, setCancelTarget] = useState<EmployeeInvite | null>(null);
  const [reviewing, setReviewing] = useState<EmployeeInvite | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const failure = (err: unknown, fallback: string) => toast.error(err instanceof ApiError ? err.message : fallback);

  async function resend(invite: EmployeeInvite) {
    setBusyId(invite._id);
    try {
      const result = await apiFetch<{ invite: EmployeeInvite }>(`/employee-invites/${invite._id}/resend`, { method: "POST" });
      toast.success("Invite link renewed");
      setLinkFor(result.invite);
      reload();
    } catch (err) {
      failure(err, "Could not resend the invite");
    } finally {
      setBusyId(null);
    }
  }

  async function cancel() {
    if (!cancelTarget) return;
    setBusyId(cancelTarget._id);
    try {
      await apiFetch(`/employee-invites/${cancelTarget._id}/cancel`, { method: "PATCH" });
      toast.success("Invite cancelled");
      setCancelTarget(null);
      reload();
    } catch (err) {
      failure(err, "Could not cancel the invite");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Onboarding invites</h1>
        <Button nativeButton={false} render={<Link href="/employees/add" />}><Send className="size-4" /> Send a new link</Button>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="border-b px-5 py-3">
          <p className="text-sm text-muted-foreground">Links let a new hire fill in their own details. Review what they submit before their employee record is created.</p>
        </div>
        <Table className="min-w-[880px]">
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-5">Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead className="pr-5 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 3 }).map((_, index) => <TableRow key={index}>{Array.from({ length: 6 }).map((_, cell) => <TableCell key={cell}><Skeleton className="h-5 max-w-32" /></TableCell>)}</TableRow>)
            ) : error ? (
              <TableRow><TableCell colSpan={6} className="p-0"><EmptyState icon={UserPlus} title="Could not load invites" description={error} action={<Button variant="outline" onClick={reload}>Try again</Button>} /></TableCell></TableRow>
            ) : invites.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="p-0"><EmptyState icon={UserPlus} title="No onboarding invites yet" description="Send a new hire a link to fill in their own details." /></TableCell></TableRow>
            ) : (
              invites.map((invite) => (
                <TableRow key={invite._id} className="h-16 even:bg-muted/20">
                  <TableCell className="pl-5 font-medium">{invite.firstName} {invite.lastName}</TableCell>
                  <TableCell className="text-muted-foreground">{invite.email}</TableCell>
                  <TableCell><Badge variant="outline" className={`capitalize ${statusColor[invite.status]}`}>{invite.status}</Badge></TableCell>
                  <TableCell>{dateLabel(invite.createdAt)}</TableCell>
                  <TableCell>{invite.status === "pending" ? dateLabel(invite.expiresAt) : invite.status === "completed" ? <Link href={`/employees/${typeof invite.employee === "object" ? invite.employee?._id : invite.employee}`} className="text-primary hover:underline">{nameOf(invite.employee) || "View employee"}</Link> : "—"}</TableCell>
                  <TableCell className="pr-5 text-right">
                    <div className="flex justify-end gap-2">
                      {invite.status === "pending" && <Button size="sm" variant="outline" onClick={() => setLinkFor(invite)}>Copy link</Button>}
                      {invite.status === "submitted" && <Button size="sm" onClick={() => setReviewing(invite)}>Review</Button>}
                      {(invite.status === "pending") && <Button size="sm" variant="outline" disabled={busyId === invite._id} onClick={() => resend(invite)}>{busyId === invite._id ? <Loader2 className="size-4 animate-spin" /> : <RotateCw className="size-4" />}</Button>}
                      {(invite.status === "pending" || invite.status === "submitted") && <Button size="icon-sm" variant="ghost" aria-label={`Cancel invite for ${invite.firstName}`} onClick={() => setCancelTarget(invite)}><X className="size-4 text-destructive" /></Button>}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!linkFor} onOpenChange={(open) => !open && setLinkFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Onboarding link for {linkFor?.firstName}</DialogTitle><DialogDescription>Share this with them. It expires {linkFor && dateLabel(linkFor.expiresAt)}.</DialogDescription></DialogHeader>
          {linkFor?.token && typeof window !== "undefined" && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 p-3">
              <code className="min-w-0 flex-1 truncate text-sm">{`${window.location.origin}/onboard/${linkFor.token}`}</code>
              <Button type="button" size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/onboard/${linkFor.token}`); toast.success("Link copied"); }}><Copy className="size-4" /> Copy</Button>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setLinkFor(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Cancel invite</DialogTitle><DialogDescription>Cancel the onboarding invite for &quot;{cancelTarget?.firstName} {cancelTarget?.lastName}&quot;? Their link will stop working.</DialogDescription></DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelTarget(null)} disabled={!!busyId}>Back</Button>
            <Button variant="destructive" onClick={cancel} disabled={!!busyId}>{busyId && <Loader2 className="size-4 animate-spin" />} Cancel invite</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {reviewing && <ReviewInviteDialog invite={reviewing} onClose={() => setReviewing(null)} onApproved={() => { setReviewing(null); reload(); }} />}
    </div>
  );
}

function ReviewInviteDialog({ invite, onClose, onApproved }: { invite: EmployeeInvite; onClose: () => void; onApproved: () => void }) {
  const router = useRouter();
  const { data: designationsData } = useApi<{ designations: Designation[] }>("/designations");
  const { data: departmentsData } = useApi<{ departments: Department[] }>("/departments");
  const { data: shiftsData } = useApi<{ shifts: Shift[] }>("/shifts?includeInactive=true");
  const { data: salaryComponentsData } = useApi<{ salaryComponents: SalaryComponent[] }>("/payroll/components");
  const basicPayComponent = salaryComponentsData?.salaryComponents.find((item) => item.category === "earning" && item.name === "Basic Pay");
  const allDesignations = designationsData?.designations ?? [];
  const departments = departmentsData?.departments ?? [];
  const shifts = shiftsData?.shifts ?? [];

  const [form, setForm] = useState({ role: "manager", designation: "", department: "", shift: "", joiningDate: new Date().toLocaleDateString("en-CA"), employmentType: "full_time", password: "", salary: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const designations = allDesignations.filter((item) => !item.department || !form.department || (typeof item.department === "object" ? item.department._id : item.department) === form.department);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const submitted = invite.submittedData;

  async function approve(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const result = await apiFetch<{ employee: Employee }>(`/employee-invites/${invite._id}/approve`, {
        method: "POST",
        body: JSON.stringify({
          role: form.role,
          designation: form.designation || undefined,
          department: form.department || undefined,
          shift: form.shift || undefined,
          joiningDate: form.joiningDate,
          employmentType: form.employmentType,
          password: form.password,
          salaryStructure: form.salary && basicPayComponent ? [{ component: basicPayComponent._id, amount: Number(form.salary) }] : undefined,
        }),
      });
      toast.success("Employee created");
      onApproved();
      router.push(`/employees/${result.employee._id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not create the employee");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !submitting && onClose()}>
      <DialogContent className="gap-6 p-6 sm:max-w-2xl sm:p-8">
        <DialogHeader>
          <DialogTitle>Review {invite.firstName} {invite.lastName}</DialogTitle>
          <DialogDescription>They submitted their own details below. Fill in the rest to create their employee record.</DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border bg-muted/30 p-4 text-sm">
          <p className="mb-2 font-medium">Submitted by {invite.firstName}</p>
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            <div><dt className="inline text-muted-foreground">Email: </dt><dd className="inline">{invite.email}</dd></div>
            <div><dt className="inline text-muted-foreground">Phone: </dt><dd className="inline">{submitted?.phone ?? invite.phone ?? "—"}</dd></div>
            <div><dt className="inline text-muted-foreground">Date of birth: </dt><dd className="inline">{submitted?.dateOfBirth ? dateLabel(submitted.dateOfBirth) : "—"}</dd></div>
            <div><dt className="inline text-muted-foreground">Gender: </dt><dd className="inline capitalize">{submitted?.gender ?? "—"}</dd></div>
            <div className="sm:col-span-2"><dt className="inline text-muted-foreground">Address: </dt><dd className="inline">{[submitted?.address, submitted?.city, submitted?.state, submitted?.pincode].filter(Boolean).join(", ") || "—"}</dd></div>
            <div><dt className="inline text-muted-foreground">Aadhaar: </dt><dd className="inline">{submitted?.aadhaarNumber ?? "—"}</dd></div>
            <div><dt className="inline text-muted-foreground">PAN: </dt><dd className="inline">{submitted?.panNumber ?? "—"}</dd></div>
            <div className="sm:col-span-2"><dt className="inline text-muted-foreground">Bank: </dt><dd className="inline">{submitted?.bankDetails ? `${submitted.bankDetails.bankName} · ${submitted.bankDetails.accountNumber}` : "—"}</dd></div>
            <div className="sm:col-span-2"><dt className="inline text-muted-foreground">Previous experience: </dt><dd className="inline">{submitted?.previousExperience?.length ? `${submitted.previousExperience.length} entr${submitted.previousExperience.length === 1 ? "y" : "ies"}` : "None"}</dd></div>
          </dl>
        </div>

        <form id="approve-invite-form" onSubmit={approve} className="flex flex-col gap-4">
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2"><Label htmlFor="approveJoiningDate">Joining date</Label><Input id="approveJoiningDate" type="date" required value={form.joiningDate} onChange={(event) => update("joiningDate", event.target.value)} /></div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="approveRole">Access role</Label>
              <Select value={form.role} onValueChange={(value) => value && update("role", value)}>
                <SelectTrigger id="approveRole"><span className="capitalize">{form.role.replace("_", " ")}</span></SelectTrigger>
                <SelectContent>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="accountant">Accountant</SelectItem>
                  <SelectItem value="hr_admin">HR Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="approveDesignation">Designation</Label>
              <Select value={form.designation || "none"} onValueChange={(value) => update("designation", !value || value === "none" ? "" : value)}>
                <SelectTrigger id="approveDesignation"><span className="truncate">{designations.find((item) => item._id === form.designation)?.title ?? "Unassigned"}</span></SelectTrigger>
                <SelectContent><SelectItem value="none">Unassigned</SelectItem>{designations.map((item) => <SelectItem key={item._id} value={item._id}>{item.title}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="approveDepartment">Department</Label>
              <Select value={form.department || "none"} onValueChange={(value) => update("department", !value || value === "none" ? "" : value)}>
                <SelectTrigger id="approveDepartment"><span className="truncate">{departments.find((item) => item._id === form.department)?.name ?? "Unassigned"}</span></SelectTrigger>
                <SelectContent><SelectItem value="none">Unassigned</SelectItem>{departments.map((item) => <SelectItem key={item._id} value={item._id}>{item.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="approveShift">Shift</Label>
              <Select value={form.shift || "none"} onValueChange={(value) => update("shift", !value || value === "none" ? "" : value)}>
                <SelectTrigger id="approveShift"><span className="truncate">{shifts.find((item) => item._id === form.shift)?.name ?? "Unassigned"}</span></SelectTrigger>
                <SelectContent><SelectItem value="none">Unassigned</SelectItem>{shifts.map((item) => <SelectItem key={item._id} value={item._id}>{item.name} ({formatShiftTime(item.startTime)} – {formatShiftTime(item.endTime)})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="approveEmploymentType">Employee type</Label>
              <Select value={form.employmentType} onValueChange={(value) => value && update("employmentType", value)}>
                <SelectTrigger id="approveEmploymentType"><span className="capitalize">{form.employmentType.replace("_", " ")}</span></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full-time</SelectItem>
                  <SelectItem value="part_time">Part-time</SelectItem>
                  <SelectItem value="hybrid">Hybrid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2"><Label htmlFor="approveSalary">Monthly basic salary</Label><Input id="approveSalary" type="number" min={0} step="0.01" value={form.salary} onChange={(event) => update("salary", event.target.value)} /></div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="approvePassword">Login password *</Label>
              <div className="relative">
                <Input id="approvePassword" type={showPassword ? "text" : "password"} required minLength={8} autoComplete="new-password" className="pr-12" value={form.password} onChange={(event) => update("password", event.target.value)} />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                  {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
            </div>
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button type="submit" form="approve-invite-form" disabled={submitting}>{submitting && <Loader2 className="size-4 animate-spin" />} Create employee</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
