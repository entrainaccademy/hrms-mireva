"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, Building2 } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import type { Department } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export default function DepartmentsPage() {
  const { employee } = useAuth();
  const canManage = !!employee?.permissions?.includes("MANAGE_DEPARTMENTS");
  const { data, loading, error, reload } = useApi<{ departments: Department[] }>("/departments");
  const departments = data?.departments ?? [];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [name, setName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);
  const [busy, setBusy] = useState(false);
  const failure = (err: unknown, fallback: string) => toast.error(err instanceof ApiError ? err.message : fallback);

  function openDialog(department?: Department) {
    setEditing(department ?? null);
    setName(department?.name ?? "");
    setOpen(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiFetch(editing ? `/departments/${editing._id}` : "/departments", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({ name }),
      });
      toast.success(editing ? "Department updated" : "Department added");
      setOpen(false);
      reload();
    } catch (err) {
      failure(err, "Could not save department");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(department: Department) {
    try {
      await apiFetch(`/departments/${department._id}`, { method: "PATCH", body: JSON.stringify({ isActive: !department.isActive }) });
      toast.success("Department updated");
      reload();
    } catch (err) {
      failure(err, "Could not update department");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/departments/${deleteTarget._id}/permanent`, { method: "DELETE" });
      toast.success("Department deleted");
      setDeleteTarget(null);
      reload();
    } catch (err) {
      failure(err, "Could not delete department");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Departments</h1>
        {canManage && <Button onClick={() => openDialog()}><Plus /> Add department</Button>}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="border-b px-5 py-3">
          <p className="text-sm text-muted-foreground">Departments employees can be assigned to, such as Sales, Kitchen, Front Desk, or Finance.</p>
        </div>
        <Table className="min-w-[520px]">
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-5">Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-5 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <TableRow key={index}>{Array.from({ length: 3 }).map((_, cell) => <TableCell key={cell}><Skeleton className="h-5 max-w-32" /></TableCell>)}</TableRow>
              ))
            ) : error ? (
              <TableRow><TableCell colSpan={3} className="p-0"><EmptyState icon={Building2} title="Could not load departments" description={error} action={<Button variant="outline" onClick={reload}>Try again</Button>} /></TableCell></TableRow>
            ) : departments.length === 0 ? (
              <TableRow><TableCell colSpan={3} className="p-0"><EmptyState icon={Building2} title="No departments yet" description={canManage ? "Add your first department to get started." : undefined} /></TableCell></TableRow>
            ) : (
              departments.map((department) => (
                <TableRow key={department._id} className="h-16 even:bg-muted/20">
                  <TableCell className="pl-5 font-medium">{department.name}</TableCell>
                  <TableCell><Badge variant="outline">{department.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                  <TableCell className="pr-5 text-right">
                    {canManage && <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => openDialog(department)}>Edit</Button>
                      <Button size="sm" variant="outline" onClick={() => toggleActive(department)}>{department.isActive ? "Deactivate" : "Activate"}</Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Delete ${department.name}`} onClick={() => setDeleteTarget(department)}><Trash2 className="size-4 text-destructive" /></Button>
                    </div>}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={(open) => { if (!busy) setOpen(open); }}>
        <DialogContent className="gap-6 p-6 sm:max-w-xl sm:p-8">
          <DialogHeader><DialogTitle>{editing ? "Edit department" : "Add department"}</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="departmentName">Name</Label>
              <Input id="departmentName" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Sales, Kitchen, Front Desk, Finance" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save department</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open && !busy) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete department</DialogTitle>
            <DialogDescription>Delete &quot;{deleteTarget?.name}&quot; permanently? Departments assigned to employees must be removed from them first.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={busy}>Back</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
