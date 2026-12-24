"use client";

import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth-context";
import type { Permission, Role } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type AccessRole = { _id: string; name: string; permissions: Permission[] };
const permissionGroups: { name: string; options: { id: Permission; label: string }[] }[] = [
  { name: "General", options: [{ id: "VIEW_DASHBOARD", label: "View dashboard" }, { id: "VIEW_EMPLOYEES", label: "View employees" }] },
  { name: "Employees", options: [{ id: "MANAGE_EMPLOYEES", label: "Add and edit employees" }, { id: "MANAGE_DESIGNATIONS", label: "Manage designations" }, { id: "MANAGE_DEPARTMENTS", label: "Manage departments" }, { id: "MANAGE_ROLES", label: "Manage roles and permissions" }, { id: "VIEW_AUDIT_LOGS", label: "View audit logs" }] },
  { name: "Daily operations", options: [{ id: "MANAGE_ATTENDANCE", label: "Manage attendance" }, { id: "MANAGE_SHIFTS", label: "Manage shifts" }, { id: "REQUEST_LEAVE", label: "Request leave" }, { id: "MANAGE_LEAVE_TYPES", label: "Manage leave types" }, { id: "APPROVE_LEAVE", label: "Approve or reject leave" }] },
  { name: "Payroll", options: [{ id: "MANAGE_PAYROLL", label: "Manage payroll components" }, { id: "MANAGE_PAYSLIPS", label: "Generate and manage payslips" }] },
];
const permissionLabels = Object.fromEntries(permissionGroups.flatMap((group) => group.options.map((option) => [option.id, option.label]))) as Record<Permission, string>;
const allPermissions = permissionGroups.flatMap((group) => group.options.map((option) => option.id));
const builtInRoles: { id: Role; name: string; permissions: Permission[] }[] = [
  { id: "super_admin", name: "Super Admin", permissions: allPermissions },
  { id: "hr_admin", name: "HR Admin", permissions: allPermissions.filter((permission) => permission !== "MANAGE_ROLES") },
  { id: "manager", name: "Manager", permissions: ["VIEW_DASHBOARD", "VIEW_EMPLOYEES", "REQUEST_LEAVE"] },
  { id: "accountant", name: "Accountant", permissions: ["VIEW_DASHBOARD", "VIEW_EMPLOYEES", "REQUEST_LEAVE", "MANAGE_PAYROLL", "MANAGE_PAYSLIPS"] },
];

function PermissionSummary({ permissions }: { permissions: Permission[] }) {
  if (!permissions.length) return <span className="text-muted-foreground">No permissions</span>;
  const visible = permissions.slice(0, 2).map((permission) => permissionLabels[permission]).filter(Boolean);
  return <span className="text-muted-foreground">{visible.join(", ")}{permissions.length > 2 ? ` +${permissions.length - 2} more` : ""}</span>;
}

export default function RolesPage() {
  const { employee } = useAuth();
  const canManage = !!employee?.permissions?.includes("MANAGE_ROLES");
  const { data, loading, error, reload } = useApi<{ roles: AccessRole[] }>("/roles");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AccessRole | null>(null);
  const [viewing, setViewing] = useState<{ name: string; permissions: Permission[] } | null>(null);
  const [name, setName] = useState("");
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AccessRole | null>(null);

  function startCreate() {
    setEditing(null);
    setName("");
    setPermissions([]);
    setOpen(true);
  }
  function startEdit(role: AccessRole) {
    setEditing(role);
    setName(role.name);
    setPermissions(role.permissions);
    setOpen(true);
  }
  function toggle(permission: Permission) {
    setPermissions((current) => current.includes(permission) ? current.filter((item) => item !== permission) : [...current, permission]);
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiFetch(editing ? `/roles/${editing._id}` : "/roles", { method: editing ? "PATCH" : "POST", body: JSON.stringify({ name: name.trim(), permissions }) });
      toast.success(editing ? "Role updated" : "Role created");
      setOpen(false);
      reload();
    } catch (reason) {
      toast.error(reason instanceof ApiError ? reason.message : "Could not save role");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/roles/${deleteTarget._id}`, { method: "DELETE" });
      toast.success("Role deleted");
      setDeleteTarget(null);
      reload();
    } catch (reason) {
      toast.error(reason instanceof ApiError ? reason.message : "Could not delete role");
    } finally {
      setBusy(false);
    }
  }

  return <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold tracking-tight">Roles & Permissions</h1>
      {canManage && <Button onClick={startCreate}><Plus className="size-4" /> Create role</Button>}
    </div>

    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <Table>
        <TableHeader className="bg-muted/60"><TableRow><TableHead className="pl-5">Role name</TableHead><TableHead>Permissions</TableHead><TableHead className="w-36 pr-5 text-right">Actions</TableHead></TableRow></TableHeader>
        <TableBody>
          {builtInRoles.map((role) => <TableRow key={role.id} className="h-16">
            <TableCell className="pl-5 font-semibold">{role.name}</TableCell>
            <TableCell><PermissionSummary permissions={role.permissions} /></TableCell>
            <TableCell className="pr-5 text-right"><Button variant="ghost" size="sm" onClick={() => setViewing(role)}>View</Button></TableCell>
          </TableRow>)}
          {data?.roles.map((role) => <TableRow key={role._id} className="h-16">
            <TableCell className="pl-5 font-semibold">{role.name}</TableCell>
            <TableCell><PermissionSummary permissions={role.permissions} /></TableCell>
            <TableCell className="pr-5 text-right"><div className="flex justify-end gap-1"><Button variant="ghost" size="sm" onClick={() => setViewing(role)}>View</Button>{canManage && <><Button variant="ghost" size="icon-sm" aria-label={`Edit ${role.name}`} onClick={() => startEdit(role)}><Pencil className="size-4" /></Button><Button variant="ghost" size="icon-sm" aria-label={`Delete ${role.name}`} onClick={() => setDeleteTarget(role)}><Trash2 className="size-4 text-destructive" /></Button></>}</div></TableCell>
          </TableRow>)}
          {loading && <TableRow><TableCell colSpan={3} className="p-5"><Skeleton className="h-10 w-full" /></TableCell></TableRow>}
          {error && <TableRow><TableCell colSpan={3} className="p-5 text-sm text-destructive">{error} <button type="button" onClick={reload} className="underline">Try again</button></TableCell></TableRow>}
        </TableBody>
      </Table>
    </div>

    <Dialog open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{editing ? "Edit role" : "Create role"}</DialogTitle><DialogDescription>Give the role a name and choose what it can do.</DialogDescription></DialogHeader>
        <form onSubmit={save} className="space-y-5">
          <div className="space-y-2"><Label htmlFor="role-name">Role name</Label><Input id="role-name" required minLength={2} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter role name" /></div>
          <div className="space-y-2"><Label>Permissions</Label><div className="max-h-72 space-y-4 overflow-y-auto rounded-lg border p-4">{permissionGroups.map((group) => <div key={group.name}><p className="mb-2 text-sm font-semibold text-primary">{group.name}</p><div className="space-y-2">{group.options.map((option) => <label key={option.id} className="flex cursor-pointer items-center gap-3 text-sm"><input type="checkbox" checked={permissions.includes(option.id)} onChange={() => toggle(option.id)} className="size-4 accent-primary" />{option.label}</label>)}</div></div>)}</div></div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}{editing ? "Save changes" : "Create role"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog open={!!viewing} onOpenChange={(value) => { if (!value) setViewing(null); }}>
      <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{viewing?.name}</DialogTitle><DialogDescription>Permissions for this role</DialogDescription></DialogHeader><ul className="max-h-80 space-y-2 overflow-y-auto text-sm">{viewing?.permissions.length ? viewing.permissions.map((permission) => <li key={permission} className="rounded-md bg-muted px-3 py-2">{permissionLabels[permission]}</li>) : <li className="text-muted-foreground">No permissions</li>}</ul><DialogFooter><Button variant="outline" onClick={() => setViewing(null)}>Close</Button></DialogFooter></DialogContent>
    </Dialog>

    <Dialog open={!!deleteTarget} onOpenChange={(value) => { if (!value && !busy) setDeleteTarget(null); }}>
      <DialogContent><DialogHeader><DialogTitle>Delete role</DialogTitle><DialogDescription>Delete {deleteTarget?.name}? Employees using this role must be reassigned first.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={busy}>Cancel</Button><Button variant="destructive" onClick={remove} disabled={busy}>Delete role</Button></DialogFooter></DialogContent>
    </Dialog>
  </div>;
}
