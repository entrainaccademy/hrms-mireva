"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, Briefcase } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import type { Department, Designation } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export default function DesignationsPage() {
  const { employee } = useAuth();
  const canManage = !!employee?.permissions?.includes("MANAGE_DESIGNATIONS");
  const { data, loading, error, reload } = useApi<{ designations: Designation[] }>("/designations");
  const { data: departmentsData } = useApi<{ departments: Department[] }>("/departments");
  const designations = data?.designations ?? [];
  const departments = departmentsData?.departments ?? [];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Designation | null>(null);
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Designation | null>(null);
  const [busy, setBusy] = useState(false);
  const failure = (err: unknown, fallback: string) => toast.error(err instanceof ApiError ? err.message : fallback);

  function departmentName(designation: Designation) {
    return designation.department && typeof designation.department === "object" ? designation.department.name : null;
  }

  function openDialog(designation?: Designation) {
    setEditing(designation ?? null);
    setTitle(designation?.title ?? "");
    const dept = designation?.department;
    setDepartment(dept ? (typeof dept === "object" ? dept._id : dept) : "");
    setOpen(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiFetch(editing ? `/designations/${editing._id}` : "/designations", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({ title, department: department || null }),
      });
      toast.success(editing ? "Designation updated" : "Designation added");
      setOpen(false);
      reload();
    } catch (err) {
      failure(err, "Could not save designation");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(designation: Designation) {
    try {
      await apiFetch(`/designations/${designation._id}`, { method: "PATCH", body: JSON.stringify({ isActive: !designation.isActive }) });
      toast.success("Designation updated");
      reload();
    } catch (err) {
      failure(err, "Could not update designation");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/designations/${deleteTarget._id}/permanent`, { method: "DELETE" });
      toast.success("Designation deleted");
      setDeleteTarget(null);
      reload();
    } catch (err) {
      failure(err, "Could not delete designation");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Designations</h1>
        {canManage && <Button onClick={() => openDialog()}><Plus /> Add designation</Button>}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="border-b px-5 py-3">
          <p className="text-sm text-muted-foreground">Job titles employees can be assigned, such as Manager, HR, Barista, Staff, or Server. Optionally scope one to a department.</p>
        </div>
        <Table className="min-w-[640px]">
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-5">Title</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-5 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <TableRow key={index}>{Array.from({ length: 4 }).map((_, cell) => <TableCell key={cell}><Skeleton className="h-5 max-w-32" /></TableCell>)}</TableRow>
              ))
            ) : error ? (
              <TableRow><TableCell colSpan={4} className="p-0"><EmptyState icon={Briefcase} title="Could not load designations" description={error} action={<Button variant="outline" onClick={reload}>Try again</Button>} /></TableCell></TableRow>
            ) : designations.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="p-0"><EmptyState icon={Briefcase} title="No designations yet" description={canManage ? "Add your first designation to get started." : undefined} /></TableCell></TableRow>
            ) : (
              designations.map((designation) => (
                <TableRow key={designation._id} className="h-16 even:bg-muted/20">
                  <TableCell className="pl-5 font-medium">{designation.title}</TableCell>
                  <TableCell>{departmentName(designation) ?? <span className="text-muted-foreground">All departments</span>}</TableCell>
                  <TableCell><Badge variant="outline">{designation.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                  <TableCell className="pr-5 text-right">
                    {canManage && <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => openDialog(designation)}>Edit</Button>
                      <Button size="sm" variant="outline" onClick={() => toggleActive(designation)}>{designation.isActive ? "Deactivate" : "Activate"}</Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Delete ${designation.title}`} onClick={() => setDeleteTarget(designation)}><Trash2 className="size-4 text-destructive" /></Button>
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
          <DialogHeader><DialogTitle>{editing ? "Edit designation" : "Add designation"}</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="designationTitle">Title</Label>
              <Input id="designationTitle" required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Manager, HR, Barista, Staff, Server" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="designationDepartment">Department</Label>
              <Select value={department || "none"} onValueChange={(value) => setDepartment(!value || value === "none" ? "" : value)}>
                <SelectTrigger id="designationDepartment"><span className="truncate">{departments.find((item) => item._id === department)?.name ?? "All departments"}</span></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">All departments</SelectItem>
                  {departments.map((item) => <SelectItem key={item._id} value={item._id}>{item.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Optional. Scope this designation to one department, or leave it open to all.</p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save designation</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open && !busy) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete designation</DialogTitle>
            <DialogDescription>Delete &quot;{deleteTarget?.title}&quot; permanently? Designations assigned to employees must be removed from them first.</DialogDescription>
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
