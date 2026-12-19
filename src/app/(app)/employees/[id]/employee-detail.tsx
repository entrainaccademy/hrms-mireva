"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Eye, EyeOff, Loader2, Plus, Trash2, UserX } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import type { Department, Designation, Employee, PreviousExperience, SalaryComponent, Shift } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/empty-state";

const statusVariant: Record<Employee["employmentStatus"], "default" | "secondary" | "destructive"> = {
  active: "default",
  inactive: "secondary",
  terminated: "destructive",
  resigned: "secondary",
};

const detailSections = [
  { id: "profile", label: "Profile" },
  { id: "address", label: "Address" },
  { id: "experience", label: "Previous experience" },
  { id: "password", label: "Login password" },
  { id: "bank", label: "Bank details" },
  { id: "emergency", label: "Emergency contact" },
  { id: "salary", label: "Salary structure" },
  { id: "documents", label: "Documents" },
] as const;

type DetailSection = (typeof detailSections)[number]["id"];

const formatShiftTime = (value: string) => new Date(`2000-01-01T${value}:00`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

export function EmployeeDetail({ id }: { id: string }) {
  const router = useRouter();
  const { employee: currentEmployee } = useAuth();
  const { data, loading, reload } = useApi<{ employee: Employee }>(`/employees/${id}`);
  const { data: designationsData } = useApi<{ designations: Designation[] }>("/designations");
  const { data: departmentsData } = useApi<{ departments: Department[] }>("/departments");
  const { data: shiftsData } = useApi<{ shifts: Shift[] }>("/shifts?includeInactive=true");
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activeSection, setActiveSection] = useState<DetailSection>("profile");

  async function handleDeactivate() {
    setDeactivating(true);
    try {
      await apiFetch(`/employees/${id}`, { method: "DELETE" });
      toast.success("Employee deactivated");
      setDeactivateOpen(false);
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to deactivate employee");
    } finally {
      setDeactivating(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await apiFetch(`/employees/${id}/permanent`, { method: "DELETE" });
      toast.success("Employee deleted");
      router.push("/employees");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete employee");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!data?.employee) {
    return <EmptyState icon={UserX} title="Employee not found" />;
  }

  const employee = data.employee;
  const canManage = !!currentEmployee?.permissions?.includes("MANAGE_EMPLOYEES");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/employees")}>
            <ArrowLeft />
          </Button>
          {employee.photoUrl && <Image src={employee.photoUrl} alt={`${employee.firstName} ${employee.lastName}`} width={52} height={52} unoptimized className="size-13 rounded-full object-cover" />}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {employee.firstName} {employee.lastName}
              </h1>
              <Badge variant={statusVariant[employee.employmentStatus]} className="capitalize">
                {employee.employmentStatus}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {employee.employeeId} · {employee.email}
            </p>
          </div>
        </div>
        {canManage && <div className="flex flex-wrap gap-2">
          {employee.employmentStatus === "active" && <Button variant="outline" onClick={() => setDeactivateOpen(true)}><UserX /> Deactivate</Button>}
          {employee._id !== currentEmployee?.id && <Button variant="destructive" onClick={() => setDeleteOpen(true)}><Trash2 /> Delete</Button>}
        </div>}
      </div>

      <div className="grid overflow-hidden rounded-xl border bg-card shadow-sm lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="border-b bg-muted/50 p-5 lg:border-r lg:border-b-0">
          <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Employee details</p>
          <nav aria-label="Employee sections" className="flex flex-wrap gap-2 lg:flex-col">
            {detailSections.filter((section) => section.id === "password" ? canManage : true).map((section) => (
              <button key={section.id} type="button" aria-current={activeSection === section.id ? "page" : undefined} onClick={() => setActiveSection(section.id)} className={`rounded-lg px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground ${activeSection === section.id ? "bg-accent font-medium text-primary" : "text-muted-foreground"}`}>
                {section.label}
              </button>
            ))}
          </nav>
        </aside>
        <div className="min-w-0 p-5 sm:p-8">
          <h2 className="mb-5 text-xl font-semibold">{detailSections.find((section) => section.id === activeSection)?.label}</h2>
          <fieldset disabled={!canManage} className="min-w-0">
          <div hidden={activeSection !== "profile"}>
          <ProfileForm
            employee={employee}
            designations={designationsData?.designations ?? []}
            departments={departmentsData?.departments ?? []}
            shifts={shiftsData?.shifts ?? []}
            onSaved={reload}
          />
          </div>
          <div hidden={activeSection !== "address"}>
          <AddressForm employee={employee} onSaved={reload} />
          </div>
          <div hidden={activeSection !== "experience"}>
          <ExperienceForm employee={employee} onSaved={reload} />
          </div>
          <div hidden={activeSection !== "password"}>
          <PasswordForm employee={employee} />
          </div>
          <div hidden={activeSection !== "bank"}>
          <BankDetailsForm employee={employee} onSaved={reload} />
          </div>
          <div hidden={activeSection !== "emergency"}>
          <EmergencyContactForm employee={employee} onSaved={reload} />
          </div>
          <div hidden={activeSection !== "salary"}>
          <SalaryStructureForm employee={employee} onSaved={reload} />
          </div>
          <div hidden={activeSection !== "documents"}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Documents</CardTitle>
            </CardHeader>
            <CardContent>
              {employee.documents.length === 0 ? (
                <EmptyState
                  icon={UserX}
                  title="No documents yet"
                  description="Document upload isn't built yet — this tab will let you attach and review employee documents once it is."
                />
              ) : (
                <ul className="flex flex-col gap-2">
                  {employee.documents.map((doc) => (
                    <li key={doc.url} className="flex justify-between text-sm">
                      <span>{doc.name}</span>
                      <span className="text-muted-foreground">
                        {new Date(doc.uploadedAt).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          </div>
          </fieldset>
        </div>
      </div>

      <Dialog open={deactivateOpen} onOpenChange={setDeactivateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deactivate employee</DialogTitle>
            <DialogDescription>
              {employee.firstName} {employee.lastName} will be marked inactive and lose portal access.
              This can be reversed later by editing their employment status.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeactivateOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeactivate} disabled={deactivating}>
              {deactivating && <Loader2 className="animate-spin" />}
              Deactivate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={deleteOpen} onOpenChange={(open) => { if (!deleting) setDeleteOpen(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete employee</DialogTitle>
            <DialogDescription>Delete {employee.firstName} {employee.lastName} permanently? This removes their profile and login. Reassign any employees reporting to them first.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>{deleting && <Loader2 className="size-4 animate-spin" />} Delete employee</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SaveBar({ submitting }: { submitting: boolean }) {
  return (
    <div className="flex justify-end">
      <Button type="submit" disabled={submitting}>
        {submitting && <Loader2 className="animate-spin" />}
        Save changes
      </Button>
    </div>
  );
}

function PasswordForm({ employee }: { employee: Employee }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch(`/employees/${employee._id}`, {
        method: "PATCH",
        body: JSON.stringify({ password }),
      });
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      toast.success("Login password updated");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Failed to update password");
    } finally {
      setSubmitting(false);
    }
  }

  return <Card><CardContent className="pt-6"><form onSubmit={handleSubmit} className="flex max-w-md flex-col gap-5">
    <div>
      <Label htmlFor="new-login-password">New password</Label>
      <div className="relative mt-2">
        <Input id="new-login-password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className="pr-12" />
        <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground">
          {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Use at least 8 characters.</p>
    </div>
    <div>
      <Label htmlFor="confirm-login-password">Confirm new password</Label>
      <Input id="confirm-login-password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-2" />
    </div>
    <Button type="submit" disabled={submitting} className="self-start">{submitting && <Loader2 className="size-4 animate-spin" />} Change password</Button>
  </form></CardContent></Card>;
}

function ProfileForm({
  employee,
  designations,
  departments,
  shifts,
  onSaved,
}: {
  employee: Employee;
  designations: Designation[];
  departments: Department[];
  shifts: Shift[];
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    firstName: employee.firstName,
    lastName: employee.lastName,
    email: employee.email,
    phone: employee.phone ?? "",
    joiningDate: employee.joiningDate.slice(0, 10),
    designation: typeof employee.designation === "object" ? employee.designation?._id ?? "" : employee.designation ?? "",
    department: typeof employee.department === "object" ? employee.department?._id ?? "" : employee.department ?? "",
    shift: typeof employee.shift === "object" ? employee.shift?._id ?? "" : employee.shift ?? "",
    employmentStatus: employee.employmentStatus,
    gender: employee.gender ?? "",
    employmentType: employee.employmentType,
  });
  const [submitting, setSubmitting] = useState(false);
  const visibleDesignations = designations.filter((item) => !item.department || !form.department || (typeof item.department === "object" ? item.department._id : item.department) === form.department);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/employees/${employee._id}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...form,
          designation: form.designation || undefined,
          department: form.department || undefined,
          shift: form.shift || undefined,
          gender: form.gender || undefined,
        }),
      });
      toast.success("Profile updated");
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update profile");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="First name">
              <Input
                required
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
              />
            </Field>
            <Field label="Last name">
              <Input
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Email">
              <Input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </Field>
            <Field label="Phone">
              <Input
                required
                type="tel"
                inputMode="numeric"
                pattern="\d{10}"
                title="Phone number must be 10 digits"
                maxLength={10}
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Joining date">
              <Input
                type="date"
                required
                value={form.joiningDate}
                onChange={(e) => setForm((f) => ({ ...f, joiningDate: e.target.value }))}
              />
            </Field>
            <Field label="Employment status">
              <Select value={form.employmentStatus} onValueChange={(v) => v && setForm((f) => ({ ...f, employmentStatus: v as Employee["employmentStatus"] }))}>
                <SelectTrigger><span className="capitalize">{form.employmentStatus}</span></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem><SelectItem value="resigned">Resigned</SelectItem><SelectItem value="terminated">Terminated</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Designation">
              <Select
                value={form.designation}
                onValueChange={(v) => setForm((f) => ({ ...f, designation: !v || v === "none" ? "" : v }))}
              >
                <SelectTrigger><span className="truncate">{visibleDesignations.find((d) => d._id === form.designation)?.title ?? "Unassigned"}</span></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {visibleDesignations.map((d) => (
                    <SelectItem key={d._id} value={d._id}>
                      {d.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Department">
              <Select
                value={form.department}
                onValueChange={(v) => {
                  const next = !v || v === "none" ? "" : v;
                  setForm((f) => {
                    const stillValid = designations.find((d) => d._id === f.designation && (!d.department || (typeof d.department === "object" ? d.department._id : d.department) === next));
                    return { ...f, department: next, designation: stillValid ? f.designation : "" };
                  });
                }}
              >
                <SelectTrigger><span className="truncate">{departments.find((d) => d._id === form.department)?.name ?? "Unassigned"}</span></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d._id} value={d._id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Gender">
              <Select value={form.gender || "unspecified"} onValueChange={(v) => setForm((f) => ({ ...f, gender: !v || v === "unspecified" ? "" : v }))}>
                <SelectTrigger><span className="capitalize">{form.gender || "Not specified"}</span></SelectTrigger>
                <SelectContent>
                  <SelectItem value="unspecified">Not specified</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Employee type">
              <Select value={form.employmentType} onValueChange={(v) => v && setForm((f) => ({ ...f, employmentType: v as Employee["employmentType"] }))}>
                <SelectTrigger><span className="capitalize">{form.employmentType.replace("_", " ")}</span></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full-time</SelectItem>
                  <SelectItem value="part_time">Part-time</SelectItem>
                  <SelectItem value="hybrid">Hybrid</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Shift">
              <Select value={form.shift || "none"} onValueChange={(v) => setForm((f) => ({ ...f, shift: !v || v === "none" ? "" : v }))}>
                <SelectTrigger><span className="truncate">{shifts.find((s) => s._id === form.shift)?.name ?? "Unassigned"}</span></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {shifts.map((s) => (
                    <SelectItem key={s._id} value={s._id}>
                      {s.name} ({formatShiftTime(s.startTime)} – {formatShiftTime(s.endTime)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <SaveBar submitting={submitting} />
        </form>
      </CardContent>
    </Card>
  );
}

function AddressForm({ employee, onSaved }: { employee: Employee; onSaved: () => void }) {
  const [form, setForm] = useState({ address: employee.address ?? "", city: employee.city ?? "", state: employee.state ?? "", pincode: employee.pincode ?? "" });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/employees/${employee._id}`, { method: "PATCH", body: JSON.stringify({ ...form, pincode: form.pincode || undefined }) });
      toast.success("Address updated");
      onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Failed to update address");
    } finally {
      setSubmitting(false);
    }
  }

  return <Card><CardContent className="pt-6"><form onSubmit={handleSubmit} className="flex flex-col gap-5">
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Street address"><Input value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} /></Field>
      <Field label="City"><Input value={form.city} onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))} /></Field>
      <Field label="State"><Input value={form.state} onChange={(event) => setForm((current) => ({ ...current, state: event.target.value }))} /></Field>
      <Field label="PIN code"><Input inputMode="numeric" maxLength={6} pattern="[0-9]{6}" title="Enter a 6-digit PIN code" value={form.pincode} onChange={(event) => setForm((current) => ({ ...current, pincode: event.target.value }))} /></Field>
    </div>
    <SaveBar submitting={submitting} />
  </form></CardContent></Card>;
}

function ExperienceForm({ employee, onSaved }: { employee: Employee; onSaved: () => void }) {
  const [entries, setEntries] = useState<PreviousExperience[]>(employee.previousExperience ?? []);
  const [submitting, setSubmitting] = useState(false);

  function update(index: number, key: keyof PreviousExperience, value: string) {
    setEntries((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, [key]: value } : entry));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/employees/${employee._id}`, { method: "PATCH", body: JSON.stringify({ previousExperience: entries.map((entry) => ({ ...entry, startDate: entry.startDate || undefined, endDate: entry.endDate || undefined, description: entry.description || undefined })) }) });
      toast.success("Previous experience updated");
      onSaved();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Failed to update experience");
    } finally {
      setSubmitting(false);
    }
  }

  return <Card><CardContent className="pt-6"><form onSubmit={handleSubmit} className="flex flex-col gap-5">
    <div className="flex justify-end"><Button type="button" variant="outline" onClick={() => setEntries((current) => [...current, { company: "", jobTitle: "", startDate: "", endDate: "", description: "" }])}><Plus className="size-4" /> Add experience</Button></div>
    {entries.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">No previous experience added.</p>}
    {entries.map((entry, index) => <div key={index} className="rounded-lg border p-4">
      <div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">Experience {index + 1}</h3><Button type="button" size="icon" variant="ghost" aria-label={`Remove experience ${index + 1}`} onClick={() => setEntries((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 className="size-4" /></Button></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company"><Input required value={entry.company} onChange={(event) => update(index, "company", event.target.value)} /></Field>
        <Field label="Job title"><Input required value={entry.jobTitle} onChange={(event) => update(index, "jobTitle", event.target.value)} /></Field>
        <Field label="Start date"><Input type="date" value={entry.startDate?.slice(0, 10) ?? ""} onChange={(event) => update(index, "startDate", event.target.value)} /></Field>
        <Field label="End date"><Input type="date" value={entry.endDate?.slice(0, 10) ?? ""} onChange={(event) => update(index, "endDate", event.target.value)} /></Field>
        <Field label="Description"><Input value={entry.description ?? ""} onChange={(event) => update(index, "description", event.target.value)} /></Field>
      </div>
    </div>)}
    <SaveBar submitting={submitting} />
  </form></CardContent></Card>;
}

function BankDetailsForm({ employee, onSaved }: { employee: Employee; onSaved: () => void }) {
  const [form, setForm] = useState({
    accountHolderName: employee.bankDetails?.accountHolderName ?? "",
    accountNumber: employee.bankDetails?.accountNumber ?? "",
    bankName: employee.bankDetails?.bankName ?? "",
    ifscCode: employee.bankDetails?.ifscCode ?? "",
  });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/employees/${employee._id}`, {
        method: "PATCH",
        body: JSON.stringify({ bankDetails: form }),
      });
      toast.success("Bank details updated");
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update bank details");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Account holder name">
              <Input
                value={form.accountHolderName}
                onChange={(e) => setForm((f) => ({ ...f, accountHolderName: e.target.value }))}
              />
            </Field>
            <Field label="Bank name">
              <Input value={form.bankName} onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Account number">
              <Input
                value={form.accountNumber}
                onChange={(e) => setForm((f) => ({ ...f, accountNumber: e.target.value }))}
              />
            </Field>
            <Field label="IFSC code">
              <Input value={form.ifscCode} onChange={(e) => setForm((f) => ({ ...f, ifscCode: e.target.value }))} />
            </Field>
          </div>
          <SaveBar submitting={submitting} />
        </form>
      </CardContent>
    </Card>
  );
}

function EmergencyContactForm({ employee, onSaved }: { employee: Employee; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: employee.emergencyContact?.name ?? "",
    relationship: employee.emergencyContact?.relationship ?? "",
    phone: employee.emergencyContact?.phone ?? "",
  });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/employees/${employee._id}`, {
        method: "PATCH",
        body: JSON.stringify({ emergencyContact: form }),
      });
      toast.success("Emergency contact updated");
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update emergency contact");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Name">
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </Field>
            <Field label="Relationship">
              <Input
                value={form.relationship}
                onChange={(e) => setForm((f) => ({ ...f, relationship: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Phone">
            <Input
              type="tel"
              inputMode="numeric"
              pattern="\d{10}"
              title="Phone number must be 10 digits"
              maxLength={10}
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
            />
          </Field>
          <SaveBar submitting={submitting} />
        </form>
      </CardContent>
    </Card>
  );
}

function SalaryStructureForm({ employee, onSaved }: { employee: Employee; onSaved: () => void }) {
  const { data: componentsData, loading: componentsLoading } = useApi<{ salaryComponents: SalaryComponent[] }>("/payroll/components");
  const components = (componentsData?.salaryComponents ?? []).filter((item) => item.isActive && item.name.trim().toLowerCase() !== "lop");
  const earningComponents = components.filter((item) => item.category === "earning");
  const deductionComponents = components.filter((item) => item.category === "deduction");

  const initialAmounts = () => {
    const amounts: Record<string, string> = {};
    for (const item of employee.salaryStructure) {
      const componentId = typeof item.component === "string" ? item.component : item.component._id;
      amounts[componentId] = String(item.amount);
    }
    return amounts;
  };
  const [amounts, setAmounts] = useState<Record<string, string>>(initialAmounts);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const salaryStructure = Object.entries(amounts)
        .map(([component, amount]) => ({ component, amount: Number(amount) || 0 }))
        .filter((item) => item.amount > 0);
      await apiFetch(`/employees/${employee._id}`, {
        method: "PATCH",
        body: JSON.stringify({ salaryStructure }),
      });
      toast.success("Salary structure updated");
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update salary structure");
    } finally {
      setSubmitting(false);
    }
  }

  const grossEarnings = earningComponents.reduce((sum, item) => sum + (Number(amounts[item._id]) || 0), 0);

  if (componentsLoading) {
    return <Card><CardContent className="flex flex-col gap-4 pt-6"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></CardContent></Card>;
  }

  if (components.length === 0) {
    return <EmptyState icon={UserX} title="No salary components" description="Add earning and deduction components on the Payroll page before setting an employee's salary." />;
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <p className="mb-3 border-b pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Earnings</p>
            <div className="grid grid-cols-2 gap-4">
              {earningComponents.map((component) => (
                <Field key={component._id} label={component.name}>
                  <Input
                    type="number"
                    min={0}
                    value={amounts[component._id] ?? ""}
                    onChange={(e) => setAmounts((current) => ({ ...current, [component._id]: e.target.value }))}
                  />
                </Field>
              ))}
            </div>
          </div>
          {deductionComponents.length > 0 && (
            <div>
              <p className="mb-3 border-b pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Deductions</p>
              <div className="grid grid-cols-2 gap-4">
                {deductionComponents.map((component) => (
                  <Field key={component._id} label={component.name}>
                    <Input
                      type="number"
                      min={0}
                      value={amounts[component._id] ?? ""}
                      onChange={(e) => setAmounts((current) => ({ ...current, [component._id]: e.target.value }))}
                    />
                  </Field>
                ))}
              </div>
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            Monthly gross earnings: <span className="font-medium text-foreground">₹{grossEarnings.toLocaleString()}</span>
          </p>
          <SaveBar submitting={submitting} />
        </form>
      </CardContent>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
