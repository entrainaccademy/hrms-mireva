"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2, LockKeyhole, UserRound } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth-context";
import type { Employee } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsPage() {
  const { data, loading, error, reload } = useApi<{ employee: Employee }>("/auth/me");
  const { employee } = useAuth();
  const roleNames: Record<string, string> = { super_admin: "Super Admin", hr_admin: "HR Admin", manager: "Manager", accountant: "Accountant" };
  const roleName = (employee?.accessRole && typeof employee.accessRole === "object" ? employee.accessRole.name : null) ?? roleNames[employee?.role ?? ""] ?? "Employee";

  return <div className="flex max-w-4xl flex-col gap-5">
    <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
    {error && <div className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive">{error} <button type="button" onClick={reload} className="ml-2 underline">Try again</button></div>}
    {loading ? <><Skeleton className="h-72 w-full" /><Skeleton className="h-72 w-full" /></> : data?.employee && <ProfileSettings key={data.employee._id} employee={data.employee} roleName={roleName} />}
    <PasswordSettings />
  </div>;
}

function ProfileSettings({ employee, roleName }: { employee: Employee; roleName: string }) {
  const { refresh } = useAuth();
  const [form, setForm] = useState({ firstName: employee.firstName, lastName: employee.lastName, email: employee.email, phone: employee.phone ?? "" });
  const [saving, setSaving] = useState(false);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/auth/me", { method: "PATCH", body: JSON.stringify(form) });
      await refresh();
      toast.success("Account details updated");
    } catch (reason) {
      toast.error(reason instanceof ApiError ? reason.message : "Could not update account");
    } finally {
      setSaving(false);
    }
  }
  return <Card><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><UserRound className="size-5 text-primary" /> Account details</CardTitle></CardHeader><CardContent><form onSubmit={save} className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="settings-first-name">First name</Label><Input id="settings-first-name" required maxLength={80} value={form.firstName} onChange={(event) => setForm((current) => ({ ...current, firstName: event.target.value }))} /></div>
      <div className="space-y-2"><Label htmlFor="settings-last-name">Last name</Label><Input id="settings-last-name" maxLength={80} value={form.lastName} onChange={(event) => setForm((current) => ({ ...current, lastName: event.target.value }))} /></div>
      <div className="space-y-2"><Label htmlFor="settings-email">Email</Label><Input id="settings-email" type="email" required value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} /></div>
      <div className="space-y-2"><Label htmlFor="settings-phone">Phone</Label><Input id="settings-phone" type="tel" maxLength={30} value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} /></div>
    </div>
    <div className="flex flex-wrap items-end justify-between gap-3 border-t pt-4"><div className="text-sm text-muted-foreground">Employee ID: <span className="font-medium text-foreground">{employee.employeeId}</span><span className="mx-2">·</span>Role: <span className="font-medium text-foreground">{roleName}</span></div><Button type="submit" disabled={saving}>{saving && <Loader2 className="size-4 animate-spin" />} Save changes</Button></div>
  </form></CardContent></Card>;
}

function PasswordSettings() {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.newPassword !== form.confirmPassword) { toast.error("New passwords do not match"); return; }
    setSaving(true);
    try {
      await apiFetch("/auth/password", { method: "PATCH", body: JSON.stringify({ currentPassword: form.currentPassword, newPassword: form.newPassword }) });
      setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setShowPasswords(false);
      toast.success("Password changed");
    } catch (reason) {
      toast.error(reason instanceof ApiError ? reason.message : "Could not change password");
    } finally {
      setSaving(false);
    }
  }
  return <Card><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><LockKeyhole className="size-5 text-primary" /> Change password</CardTitle></CardHeader><CardContent><form onSubmit={save} className="flex max-w-md flex-col gap-4">
    <div className="space-y-2"><Label htmlFor="current-password">Current password</Label><Input id="current-password" type={showPasswords ? "text" : "password"} autoComplete="current-password" required value={form.currentPassword} onChange={(event) => setForm((current) => ({ ...current, currentPassword: event.target.value }))} /></div>
    <div className="space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" type={showPasswords ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={128} value={form.newPassword} onChange={(event) => setForm((current) => ({ ...current, newPassword: event.target.value }))} /></div>
    <div className="space-y-2"><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type={showPasswords ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={128} value={form.confirmPassword} onChange={(event) => setForm((current) => ({ ...current, confirmPassword: event.target.value }))} /></div>
    <div className="flex items-center justify-between gap-3"><Button type="button" variant="ghost" onClick={() => setShowPasswords((current) => !current)}>{showPasswords ? <EyeOff className="size-4" /> : <Eye className="size-4" />}{showPasswords ? "Hide passwords" : "Show passwords"}</Button><Button type="submit" disabled={saving}>{saving && <Loader2 className="size-4 animate-spin" />} Update password</Button></div>
  </form></CardContent></Card>;
}
