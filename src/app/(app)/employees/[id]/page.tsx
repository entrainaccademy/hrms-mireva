"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Loader2, UserX } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { apiFetch, ApiError } from "@/lib/api";
import type { Department, Designation, Employee, Role } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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

const ROLES: { value: Role; label: string }[] = [
  { value: "super_admin", label: "Super Admin" },
  { value: "hr_admin", label: "HR Admin" },
  { value: "manager", label: "Manager" },
  { value: "accountant", label: "Accountant" },
];

const statusVariant: Record<Employee["employmentStatus"], "default" | "secondary" | "destructive"> = {
  active: "default",
  inactive: "secondary",
  terminated: "destructive",
  resigned: "secondary",
};

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading, reload } = useApi<{ employee: Employee }>(`/employees/${id}`);
  const { data: departmentsData } = useApi<{ departments: Department[] }>("/departments");
  const { data: designationsData } = useApi<{ designations: Designation[] }>("/designations");
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/employees")}>
            <ArrowLeft />
          </Button>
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
        {employee.employmentStatus === "active" && (
          <Button variant="destructive" onClick={() => setDeactivateOpen(true)}>
            <UserX /> Deactivate
          </Button>
        )}
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="bank">Bank details</TabsTrigger>
          <TabsTrigger value="emergency">Emergency contact</TabsTrigger>
          <TabsTrigger value="salary">Salary structure</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <ProfileForm
            employee={employee}
            departments={departmentsData?.departments ?? []}
            designations={designationsData?.designations ?? []}
            onSaved={reload}
          />
        </TabsContent>
        <TabsContent value="bank">
          <BankDetailsForm employee={employee} onSaved={reload} />
        </TabsContent>
        <TabsContent value="emergency">
          <EmergencyContactForm employee={employee} onSaved={reload} />
        </TabsContent>
        <TabsContent value="salary">
          <SalaryStructureForm employee={employee} onSaved={reload} />
        </TabsContent>
        <TabsContent value="documents">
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
        </TabsContent>
      </Tabs>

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

function ProfileForm({
  employee,
  departments,
  designations,
  onSaved,
}: {
  employee: Employee;
  departments: Department[];
  designations: Designation[];
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    firstName: employee.firstName,
    lastName: employee.lastName,
    email: employee.email,
    phone: employee.phone ?? "",
    address: employee.address ?? "",
    joiningDate: employee.joiningDate.slice(0, 10),
    role: employee.role,
    department: typeof employee.department === "object" ? employee.department?._id ?? "" : "",
    designation: typeof employee.designation === "object" ? employee.designation?._id ?? "" : "",
    employmentStatus: employee.employmentStatus,
  });
  const [submitting, setSubmitting] = useState(false);

  const filteredDesignations = designations.filter(
    (d) => typeof d.department === "object" && d.department._id === form.department,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/employees/${employee._id}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...form,
          department: form.department || undefined,
          designation: form.designation || undefined,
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
                required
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
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Address">
            <Input
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Joining date">
              <Input
                type="date"
                required
                value={form.joiningDate}
                onChange={(e) => setForm((f) => ({ ...f, joiningDate: e.target.value }))}
              />
            </Field>
            <Field label="Role">
              <Select value={form.role} onValueChange={(v) => v && setForm((f) => ({ ...f, role: v as Role }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Department">
              <Select
                value={form.department}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, department: !v || v === "none" ? "" : v, designation: "" }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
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
            <Field label="Designation">
              <Select
                value={form.designation}
                onValueChange={(v) => setForm((f) => ({ ...f, designation: !v || v === "none" ? "" : v }))}
                disabled={!form.department}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {filteredDesignations.map((d) => (
                    <SelectItem key={d._id} value={d._id}>
                      {d.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Employment status">
            <Select
              value={form.employmentStatus}
              onValueChange={(v) => v && setForm((f) => ({ ...f, employmentStatus: v as Employee["employmentStatus"] }))}
            >
              <SelectTrigger className="max-w-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="resigned">Resigned</SelectItem>
                <SelectItem value="terminated">Terminated</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <SaveBar submitting={submitting} />
        </form>
      </CardContent>
    </Card>
  );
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
            <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          </Field>
          <SaveBar submitting={submitting} />
        </form>
      </CardContent>
    </Card>
  );
}

function SalaryStructureForm({ employee, onSaved }: { employee: Employee; onSaved: () => void }) {
  const [form, setForm] = useState({
    basic: employee.salaryStructure?.basic ?? 0,
    hra: employee.salaryStructure?.hra ?? 0,
    da: employee.salaryStructure?.da ?? 0,
    otherAllowances: employee.salaryStructure?.otherAllowances ?? 0,
  });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/employees/${employee._id}`, {
        method: "PATCH",
        body: JSON.stringify({ salaryStructure: form }),
      });
      toast.success("Salary structure updated");
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update salary structure");
    } finally {
      setSubmitting(false);
    }
  }

  const total = form.basic + form.hra + form.da + form.otherAllowances;

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Basic">
              <Input
                type="number"
                min={0}
                value={form.basic}
                onChange={(e) => setForm((f) => ({ ...f, basic: Number(e.target.value) }))}
              />
            </Field>
            <Field label="HRA">
              <Input
                type="number"
                min={0}
                value={form.hra}
                onChange={(e) => setForm((f) => ({ ...f, hra: Number(e.target.value) }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="DA">
              <Input
                type="number"
                min={0}
                value={form.da}
                onChange={(e) => setForm((f) => ({ ...f, da: Number(e.target.value) }))}
              />
            </Field>
            <Field label="Other allowances">
              <Input
                type="number"
                min={0}
                value={form.otherAllowances}
                onChange={(e) => setForm((f) => ({ ...f, otherAllowances: Number(e.target.value) }))}
              />
            </Field>
          </div>
          <p className="text-sm text-muted-foreground">
            Monthly gross: <span className="font-medium text-foreground">₹{total.toLocaleString()}</span>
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
