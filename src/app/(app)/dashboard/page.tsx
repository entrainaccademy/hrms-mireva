"use client";

import {
  Users,
  UserCheck,
  UserX,
  Building2,
  CalendarCheck,
  CalendarDays,
  Wallet,
  Clock,
} from "lucide-react";
import { useApi } from "@/lib/use-api";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";

interface DashboardSummary {
  totalEmployees: number;
  activeEmployees: number;
  inactiveEmployees: number;
  departmentCount: number;
  employeesByDepartment: { department: string; count: number }[];
  pendingLeaveRequests: number;
  onLeaveToday: number;
}

export default function DashboardPage() {
  const { data, loading } = useApi<DashboardSummary>("/dashboard/summary");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total employees" icon={Users} value={data?.totalEmployees} loading={loading} />
        <StatCard label="Active" icon={UserCheck} value={data?.activeEmployees} loading={loading} />
        <StatCard label="Inactive" icon={UserX} value={data?.inactiveEmployees} loading={loading} />
        <StatCard label="Departments" icon={Building2} value={data?.departmentCount} loading={loading} />
        <StatCard label="Today's attendance" icon={CalendarCheck} comingSoon />
        <StatCard label="Pending leave requests" icon={CalendarDays} value={data?.pendingLeaveRequests} loading={loading} />
        <StatCard label="Monthly payroll" icon={Wallet} comingSoon />
        <StatCard label="On leave today" icon={Clock} value={data?.onLeaveToday} loading={loading} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Employees by department</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : !data?.employeesByDepartment.length ? (
            <EmptyState
              icon={Building2}
              title="No department assignments yet"
              description="Assign employees to departments to see a breakdown here."
            />
          ) : (
            <div className="flex flex-col gap-3">
              {data.employeesByDepartment.map((row) => (
                <div key={row.department} className="flex items-center gap-3">
                  <span className="w-40 shrink-0 truncate text-sm">{row.department}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${Math.max(4, (row.count / data.totalEmployees) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
