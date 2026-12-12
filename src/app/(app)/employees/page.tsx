"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, Plus, Search } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { apiFetch, ApiError } from "@/lib/api";
import type { Department, Designation, Employee } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmployeeFormDialog } from "./employee-form-dialog";
import { toast } from "sonner";

interface EmployeeListResponse {
  employees: Employee[];
  total: number;
}

const statusVariant: Record<Employee["employmentStatus"], "default" | "secondary" | "destructive"> = {
  active: "default",
  inactive: "secondary",
  terminated: "destructive",
  resigned: "secondary",
};

export default function EmployeesPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  const path = useMemo(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    return `/employees?${params.toString()}`;
  }, [search]);

  const { data, loading, reload } = useApi<EmployeeListResponse>(path, [search]);
  const { data: departmentsData } = useApi<{ departments: Department[] }>("/departments");
  const { data: designationsData } = useApi<{ designations: Designation[] }>("/designations");

  async function handleCreate(payload: Record<string, unknown>) {
    try {
      await apiFetch("/employees", { method: "POST", body: JSON.stringify(payload) });
      toast.success("Employee added");
      setDialogOpen(false);
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to add employee");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Employees</h1>
          <p className="text-sm text-muted-foreground">Manage your team</p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus /> Add employee
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name, email or ID..."
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Designation</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 5 }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-full max-w-32" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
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
                  className="cursor-pointer"
                  onClick={() => router.push(`/employees/${employee._id}`)}
                >
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {employee.firstName} {employee.lastName}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {employee.employeeId} · {employee.email}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {typeof employee.department === "object" ? employee.department?.name : "—"}
                  </TableCell>
                  <TableCell>
                    {typeof employee.designation === "object" ? employee.designation?.title : "—"}
                  </TableCell>
                  <TableCell>{new Date(employee.joiningDate).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[employee.employmentStatus]} className="capitalize">
                      {employee.employmentStatus}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <EmployeeFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        departments={departmentsData?.departments ?? []}
        designations={designationsData?.designations ?? []}
        onSubmit={handleCreate}
      />
    </div>
  );
}
