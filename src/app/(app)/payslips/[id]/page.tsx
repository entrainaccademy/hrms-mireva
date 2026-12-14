"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, FileText, Printer } from "lucide-react";
import { useApi } from "@/lib/use-api";
import type { Payslip } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const currency = (value: number) => `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function PayslipDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useApi<{ payslip: Payslip }>(`/payslips/${id}`);
  const payslip = data?.payslip;

  if (loading) {
    return <div className="flex flex-col gap-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-96 w-full" /></div>;
  }

  if (error || !payslip) {
    return <EmptyState icon={FileText} title="Could not load payslip" description={error ?? "Payslip not found"} action={<Button variant="outline" onClick={reload}>Try again</Button>} />;
  }

  const designation = payslip.employee.designation;
  const jobTitle = designation && typeof designation === "object" ? designation.title : undefined;
  const department = payslip.employee.department;
  const departmentName = department && typeof department === "object" ? department.name : undefined;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="outline" render={<Link href="/payslips" />}><ArrowLeft /> Back</Button>
        <Button onClick={() => window.print()}><Printer /> Print / Save as PDF</Button>
      </div>

      <div className="mx-auto w-full max-w-2xl rounded-xl border bg-card p-8 shadow-sm print:border-none print:p-0 print:shadow-none">
        <div className="flex items-center justify-between border-b pb-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Mireva HRMS</h1>
            <p className="text-sm text-muted-foreground">Payslip for {MONTHS[payslip.month - 1]} {payslip.year}</p>
          </div>
          <Badge variant="outline" className={`capitalize ${payslip.status === "published" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{payslip.status}</Badge>
        </div>

        <div className="grid grid-cols-2 gap-4 border-b py-4 text-sm">
          <div><p className="text-muted-foreground">Employee name</p><p className="font-medium">{payslip.employee.firstName} {payslip.employee.lastName}</p></div>
          <div><p className="text-muted-foreground">Employee ID</p><p className="font-medium">{payslip.employee.employeeId}</p></div>
          {jobTitle && <div><p className="text-muted-foreground">Designation</p><p className="font-medium">{jobTitle}</p></div>}
          {departmentName && <div><p className="text-muted-foreground">Department</p><p className="font-medium">{departmentName}</p></div>}
        </div>

        <div className="grid grid-cols-2 gap-8 py-4">
          <div>
            <h2 className="mb-2 font-semibold">Earnings</h2>
            <div className="flex flex-col gap-1.5 text-sm">
              {payslip.earnings.map((item) => (
                <div key={item.name} className="flex justify-between"><span className="text-muted-foreground">{item.name}</span><span>{currency(item.amount)}</span></div>
              ))}
            </div>
            <div className="mt-2 flex justify-between border-t pt-2 text-sm font-semibold"><span>Gross Earnings</span><span>{currency(payslip.grossEarnings)}</span></div>
          </div>
          <div>
            <h2 className="mb-2 font-semibold">Deductions</h2>
            <div className="flex flex-col gap-1.5 text-sm">
              {payslip.deductions.map((item) => (
                <div key={item.name} className="flex justify-between"><span className="text-muted-foreground">{item.name}</span><span>{currency(item.amount)}</span></div>
              ))}
              <div className="flex justify-between"><span className="text-muted-foreground">Loss of Pay ({payslip.lopDays} day{payslip.lopDays === 1 ? "" : "s"})</span><span>{currency(payslip.lopAmount)}</span></div>
            </div>
            <div className="mt-2 flex justify-between border-t pt-2 text-sm font-semibold"><span>Total Deductions</span><span>{currency(payslip.totalDeductions)}</span></div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-secondary p-4">
          <span className="font-semibold">Net Pay</span>
          <span className="text-lg font-semibold">{currency(payslip.netPay)}</span>
        </div>
      </div>
    </div>
  );
}
