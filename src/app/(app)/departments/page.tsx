"use client";

import { useState } from "react";
import { Building2, Loader2, MoreVertical, Plus, Search, Trash2 } from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export default function DepartmentsPage() {
  const { employee } = useAuth();
  const canManage = !!employee?.permissions?.includes("MANAGE_DEPARTMENTS");
  const { data, loading, error, reload } = useApi<{ departments: Department[] }>("/departments");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [departmentToDelete, setDepartmentToDelete] = useState<Department | null>(null);
  const [deleting, setDeleting] = useState(false);
  const departments = (data?.departments ?? []).filter((dept) =>
    dept.name.toLowerCase().includes(search.toLowerCase()),
  );

  function openCreate() {
    setEditing(null);
    setName("");
    setOpen(true);
  }

  function openEdit(dept: Department) {
    setEditing(dept);
    setName(dept.name);
    setOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editing) {
        await apiFetch(`/departments/${editing._id}`, {
          method: "PATCH",
          body: JSON.stringify({ name }),
        });
        toast.success("Department updated");
      } else {
        await apiFetch("/departments", {
          method: "POST",
          body: JSON.stringify({ name }),
        });
        toast.success("Department added");
      }
      setOpen(false);
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save department");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(dept: Department) {
    try {
      if (dept.isActive) {
        await apiFetch(`/departments/${dept._id}`, { method: "DELETE" });
        toast.success("Department deactivated");
      } else {
        await apiFetch(`/departments/${dept._id}`, {
          method: "PATCH",
          body: JSON.stringify({ isActive: true }),
        });
        toast.success("Department reactivated");
      }
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update department");
    }
  }

  async function handleDelete() {
    if (!departmentToDelete) return;
    setDeleting(true);
    try {
      await apiFetch(`/departments/${departmentToDelete._id}/permanent`, { method: "DELETE" });
      toast.success("Department deleted");
      setDepartmentToDelete(null);
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete department");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Departments</h1>
        </div>
        {canManage && <Button onClick={openCreate}>
          <Plus /> Add department
        </Button>}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search departments" placeholder="Search departments..." className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          {!loading && !error && <span className="text-sm text-muted-foreground">{departments.length} department{departments.length === 1 ? "" : "s"}</span>}
        </div>
        <Table className="min-w-[650px]">
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-5">Department</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-5 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? Array.from({ length: 4 }).map((_, index) => (
              <TableRow key={index} className="h-16">
                {Array.from({ length: 3 }).map((_, cell) => <TableCell key={cell}><Skeleton className="h-5 w-full max-w-40" /></TableCell>)}
              </TableRow>
            )) : error ? (
              <TableRow><TableCell colSpan={3} className="p-0"><EmptyState icon={Building2} title="Could not load departments" description={error} action={<Button variant="outline" onClick={reload} className="mt-3">Try again</Button>} /></TableCell></TableRow>
            ) : departments.length === 0 ? (
              <TableRow><TableCell colSpan={3} className="p-0"><EmptyState icon={Building2} title={search ? "No matching departments" : "No departments yet"} description={search ? "Try another search term." : "Create a department to start assigning employees."} /></TableCell></TableRow>
            ) : departments.map((dept) => (
              <TableRow key={dept._id} className="h-16 even:bg-muted/20 hover:bg-accent/60">
                <TableCell className="pl-5 font-medium">{dept.name}</TableCell>
                <TableCell><Badge variant="secondary" className={dept.isActive ? "border border-emerald-200 bg-emerald-50 text-emerald-700" : "border border-amber-200 bg-amber-50 text-amber-700"}>{dept.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                <TableCell className="pr-5 text-right">
                  {canManage && <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${dept.name}`}><MoreVertical /></Button>} />
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(dept)}>Edit</DropdownMenuItem>
                      <DropdownMenuItem variant={dept.isActive ? "destructive" : "default"} onClick={() => handleToggleActive(dept)}>{dept.isActive ? "Deactivate" : "Reactivate"}</DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onClick={() => setDepartmentToDelete(dept)}><Trash2 className="size-4" /> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-6 p-6 sm:max-w-xl sm:p-8">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit department" : "Add department"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="deptName">Name</Label>
              <Input id="deptName" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!departmentToDelete} onOpenChange={(next) => { if (!next && !deleting) setDepartmentToDelete(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete department</DialogTitle>
            <DialogDescription>Delete {departmentToDelete?.name} permanently? Departments with assigned employees or designations must be cleared first.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDepartmentToDelete(null)} disabled={deleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>{deleting && <Loader2 className="size-4 animate-spin" />} Delete department</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
