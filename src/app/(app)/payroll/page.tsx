"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import type { SalaryComponent, SalaryComponentCategory } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export default function PayrollPage() {
  const { employee } = useAuth();
  const canManage = !!employee?.permissions?.includes("MANAGE_PAYROLL");
  const { data, loading, error, reload } = useApi<{ salaryComponents: SalaryComponent[] }>("/payroll/components");
  const components = data?.salaryComponents ?? [];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SalaryComponent | null>(null);
  const [form, setForm] = useState({ name: "", category: "earning" as SalaryComponentCategory });
  const [deleteTarget, setDeleteTarget] = useState<SalaryComponent | null>(null);
  const [busy, setBusy] = useState(false);
  const failure = (err: unknown, fallback: string) => toast.error(err instanceof ApiError ? err.message : fallback);

  function openDialog(component?: SalaryComponent) {
    setEditing(component ?? null);
    setForm(component ? { name: component.name, category: component.category } : { name: "", category: "earning" });
    setOpen(true);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiFetch(editing ? `/payroll/components/${editing._id}` : "/payroll/components", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(form),
      });
      toast.success(editing ? "Salary component updated" : "Salary component added");
      setOpen(false);
      reload();
    } catch (err) {
      failure(err, "Could not save salary component");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(component: SalaryComponent) {
    try {
      await apiFetch(`/payroll/components/${component._id}`, { method: "PATCH", body: JSON.stringify({ isActive: !component.isActive }) });
      toast.success("Salary component updated");
      reload();
    } catch (err) {
      failure(err, "Could not update salary component");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/payroll/components/${deleteTarget._id}`, { method: "DELETE" });
      toast.success("Salary component deleted");
      setDeleteTarget(null);
      reload();
    } catch (err) {
      failure(err, "Could not delete salary component");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Payroll</h1>
        {canManage && <Button onClick={() => openDialog()}><Plus /> Add salary component</Button>}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="border-b px-5 py-3">
          <p className="text-sm text-muted-foreground">Define the earning and deduction components available on an employee&apos;s salary structure. Loss of Pay is calculated automatically from unpaid leave and doesn&apos;t need a component here.</p>
        </div>
        <Table className="min-w-[620px]">
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-5">Name</TableHead>
              <TableHead>Category</TableHead>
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
              <TableRow><TableCell colSpan={4} className="p-0"><EmptyState icon={Wallet} title="Could not load salary components" description={error} action={<Button variant="outline" onClick={reload}>Try again</Button>} /></TableCell></TableRow>
            ) : components.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="p-0"><EmptyState icon={Wallet} title="No salary components" /></TableCell></TableRow>
            ) : (
              components.map((component) => (
                <TableRow key={component._id} className="h-16 even:bg-muted/20">
                  <TableCell className="pl-5 font-medium">{component.name}</TableCell>
                  <TableCell className="capitalize">{component.category}</TableCell>
                  <TableCell><Badge variant="outline">{component.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                  <TableCell className="pr-5 text-right">
                    {canManage && <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => openDialog(component)}>Edit</Button>
                      <Button size="sm" variant="outline" onClick={() => toggleActive(component)}>{component.isActive ? "Deactivate" : "Activate"}</Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Delete ${component.name}`} onClick={() => setDeleteTarget(component)}><Trash2 className="size-4 text-destructive" /></Button>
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
          <DialogHeader><DialogTitle>{editing ? "Edit salary component" : "Add salary component"}</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="componentName">Name</Label>
              <Input id="componentName" required maxLength={80} value={form.name} onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="componentCategory">Category</Label>
              <select id="componentCategory" value={form.category} onChange={(event) => setForm((f) => ({ ...f, category: event.target.value as SalaryComponentCategory }))} className="h-10 w-full max-w-md rounded-lg border border-input bg-background px-3 text-base">
                <option value="earning">Earning</option>
                <option value="deduction">Deduction</option>
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save component</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open && !busy) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete salary component</DialogTitle>
            <DialogDescription>Delete &quot;{deleteTarget?.name}&quot; permanently? Components in use on an employee&apos;s salary structure must be deactivated instead.</DialogDescription>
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
