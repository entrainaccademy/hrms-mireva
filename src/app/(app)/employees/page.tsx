"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users, Plus, Search, ChevronLeft, ChevronRight, SlidersHorizontal, Trash2, Loader2, UserX, Link2 } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, ApiError } from "@/lib/api";
import { toast } from "sonner";
import type { Department, Designation, Employee } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface EmployeeListResponse {
  employees: Employee[];
  total: number;
  page: number;
  pages: number;
}

export default function EmployeesPage() {
  const router = useRouter();
  const { employee: currentEmployee } = useAuth();
  const canManage = !!currentEmployee?.permissions?.includes("MANAGE_EMPLOYEES");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [designationFilter, setDesignationFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [page, setPage] = useState(1);
  const [employeeToDeactivate, setEmployeeToDeactivate] = useState<Employee | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState(false);

  const path = useMemo(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status !== "all") params.set("employmentStatus", status);
    if (designationFilter) params.set("designation", designationFilter);
    if (departmentFilter) params.set("department", departmentFilter);
    params.set("page", String(page));
    return `/employees?${params.toString()}`;
  }, [search, status, designationFilter, departmentFilter, page]);

  const { data, loading, error, reload } = useApi<EmployeeListResponse>(path);
  const { data: designationsData } = useApi<{ designations: Designation[] }>("/designations");
  const { data: departmentsData } = useApi<{ departments: Department[] }>("/departments");

  async function handleDeactivate() {
    if (!employeeToDeactivate) return;
    setDeactivating(true);
    try {
      await apiFetch(`/employees/${employeeToDeactivate._id}`, { method: "DELETE" });
      toast.success("Employee deactivated");
      setEmployeeToDeactivate(null);
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to deactivate employee");
    } finally {
      setDeactivating(false);
    }
  }

  async function handleDelete() {
    if (!employeeToDelete) return;
    setDeleting(true);
    try {
      await apiFetch(`/employees/${employeeToDelete._id}/permanent`, { method: "DELETE" });
      toast.success("Employee deleted");
      setEmployeeToDelete(null);
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete employee");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">All employees</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManage && <Button variant="outline" nativeButton={false} render={<Link href="/employees/invites" />}>
            <Link2 /> Onboarding invites
          </Button>}
          <Button nativeButton={false} render={<Link href="/employees/add" />}>
            <Plus /> Add employee
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="flex items-center gap-1 overflow-x-auto border-b px-5" role="group" aria-label="Filter employees by status">
          {(["all", "active", "inactive"] as const).map((item) => (
            <button key={item} type="button" aria-pressed={status === item} onClick={() => { setStatus(item); setPage(1); }} className={`shrink-0 border-b-2 px-4 py-4 text-sm font-medium capitalize transition-colors ${status === item ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              {item === "all" ? "All employees" : item}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search employees" placeholder="Search name, email or ID..." className="pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            <span className="sr-only">Filter by designation</span>
            <select value={designationFilter} onChange={(event) => { setDesignationFilter(event.target.value); setPage(1); }} className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
              <option value="">All designations</option>
              {(designationsData?.designations ?? []).map((item) => <option key={item._id} value={item._id}>{item.title}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="sr-only">Filter by department</span>
            <select value={departmentFilter} onChange={(event) => { setDepartmentFilter(event.target.value); setPage(1); }} className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring">
              <option value="">All departments</option>
              {(departmentsData?.departments ?? []).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
          </label>
        </div>

        <Table className="min-w-[760px]">
          {!loading && !error && data && (
            <TableCaption className="sr-only">Employee records, page {data.page} of {Math.max(data.pages, 1)}</TableCaption>
          )}
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-5">Employee</TableHead>
              <TableHead>Designation</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="pr-5 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i} className="h-16">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-full max-w-32" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={5} className="p-0">
                  <EmptyState icon={Users} title="Could not load employees" description={error} action={<Button variant="outline" onClick={reload} className="mt-3">Try again</Button>} />
                </TableCell>
              </TableRow>
            ) : !data?.employees.length ? (
              <TableRow>
                <TableCell colSpan={5} className="p-0">
                  <EmptyState
                    icon={Users}
                    title="No employees found"
                    description={
                      search ? "Try a different search term." : "Add your first employee to get started."
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              data.employees.map((employee) => (
                <TableRow
                  key={employee._id}
                  tabIndex={0}
                  aria-label={`Open ${employee.firstName} ${employee.lastName}'s profile`}
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest("a, button")) return;
                    router.push(`/employees/${employee._id}`);
                  }}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      router.push(`/employees/${employee._id}`);
                    }
                  }}
                  className="h-16 cursor-pointer even:bg-muted/20 hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <TableCell className="pl-5">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary" aria-hidden="true">
                        {employee.firstName.charAt(0)}{employee.lastName.charAt(0)}
                      </span>
                      <div className="flex min-w-0 flex-col">
                        <Link href={`/employees/${employee._id}`} className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:underline">
                          {employee.firstName} {employee.lastName}
                        </Link>
                        <span className="max-w-64 truncate text-xs text-muted-foreground">{employee.employeeId} · {employee.email}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {typeof employee.designation === "object" ? employee.designation?.title : "—"}
                  </TableCell>
                  <TableCell>
                    {typeof employee.department === "object" ? employee.department?.name : "—"}
                  </TableCell>
                  <TableCell>{new Date(employee.joiningDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</TableCell>
                  <TableCell className="pr-5 text-right">
                    {canManage && employee.employmentStatus === "active" && (
                      <Button variant="ghost" size="icon-sm" aria-label={`Deactivate ${employee.firstName} ${employee.lastName}`.trim()} title="Deactivate employee" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setEmployeeToDeactivate(employee)}>
                        <UserX className="size-4" />
                      </Button>
                    )}
                    {canManage && employee._id !== currentEmployee?.id && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${employee.firstName} ${employee.lastName}`.trim()} title="Delete employee permanently" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setEmployeeToDelete(employee)}><Trash2 className="size-4" /></Button>}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {!loading && !error && data && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4 text-sm text-muted-foreground">
            <span>Showing {data.total === 0 ? 0 : (data.page - 1) * 20 + 1}–{Math.min(data.page * 20, data.total)} of {data.total} employees</span>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}><ChevronLeft /></Button>
              <span>{data.page} / {Math.max(data.pages, 1)}</span>
              <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={page >= data.pages} onClick={() => setPage((current) => current + 1)}><ChevronRight /></Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={!!employeeToDeactivate} onOpenChange={(open) => { if (!open && !deactivating) setEmployeeToDeactivate(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deactivate employee</DialogTitle>
            <DialogDescription>
              {employeeToDeactivate?.firstName} {employeeToDeactivate?.lastName} will lose portal access. Their record will remain available under All employees and Inactive.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmployeeToDeactivate(null)} disabled={deactivating}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeactivate} disabled={deactivating}>
              {deactivating && <Loader2 className="size-4 animate-spin" />}
              Deactivate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!employeeToDelete} onOpenChange={(open) => { if (!open && !deleting) setEmployeeToDelete(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete employee</DialogTitle>
            <DialogDescription>Delete {employeeToDelete?.firstName} {employeeToDelete?.lastName} permanently? This removes their profile and login. Reassign any employees reporting to them first.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmployeeToDelete(null)} disabled={deleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>{deleting && <Loader2 className="size-4 animate-spin" />} Delete employee</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
