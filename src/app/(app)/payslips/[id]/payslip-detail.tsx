"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileText, Loader2, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/lib/use-api";
import { apiFetch, ApiError } from "@/lib/api";
import type { Payslip } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import styles from "./payslip-detail.module.css";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const currency = (value: number) => `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function PayslipDetail({ id }: { id: string }) {
  const router = useRouter();
  const { employee: currentEmployee } = useAuth();
  const admin = !!currentEmployee?.permissions?.includes("MANAGE_PAYSLIPS");
  const { data, loading, error, reload } = useApi<{ payslip: Payslip }>(`/payslips/${id}`);
  const payslip = data?.payslip;
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      await apiFetch(`/payslips/${id}`, { method: "DELETE" });
      toast.success("Payslip deleted");
      router.push("/payslips");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete payslip");
      setDeleting(false);
    }
  }

  if (loading) {
    return <div className="flex flex-col gap-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-96 w-full" /></div>;
  }

  if (error || !payslip) {
    return <EmptyState icon={FileText} title="Could not load payslip" description={error ?? "Payslip not found"} action={<Button variant="outline" onClick={reload}>Try again</Button>} />;
  }

  const designation = payslip.employee?.designation;
  const jobTitle = designation && typeof designation === "object" ? designation.title : undefined;
  const canDelete = admin && (payslip.status === "draft" || !payslip.employee);
  const employee = payslip.employee;
  const bank = employee?.bankDetails;
  const paymentMethod = bank?.bankName ? "Bank transfer" : "-";
  const deductionRows = [
    ...payslip.deductions,
    ...(payslip.lopDays > 0 || payslip.lopAmount > 0
      ? [{ name: `Loss of Pay (${payslip.lopDays} day${payslip.lopDays === 1 ? "" : "s"})`, amount: payslip.lopAmount }]
      : []),
  ];

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="outline" nativeButton={false} render={<Link href="/payslips" />}><ArrowLeft /> Back</Button>
        <div className="flex flex-wrap gap-2">
          {canDelete && <Button variant="destructive" onClick={() => setDeleteOpen(true)}><Trash2 /> Delete</Button>}
          <Button onClick={() => window.print()}><Printer /> Print / Save as PDF</Button>
        </div>
      </div>

      <article className={styles.sheet} aria-label={`Payslip for ${MONTHS[payslip.month - 1]} ${payslip.year}`}>
        <div className={styles.document}>
          <header className={styles.documentHeader}>
            <div className={styles.brand}>
              <Image src="/logo.png" alt="Mireva" width={666} height={912} className={styles.logo} />
            </div>
            <div className={styles.payslipTitle}>PAYSLIP</div>
          </header>

          <div className={styles.infoGrid}>
            <div className={styles.employeeInfo}>
              <div className={styles.lightHeading}>EMPLOYEE INFORMATION</div>
              <div className={styles.infoLine}><strong>Name:</strong> {employee ? `${employee.firstName} ${employee.lastName}` : "Deleted employee"}</div>
              <div className={styles.infoLine}><strong>Position:</strong> {jobTitle ?? "-"}</div>
              <div className={styles.infoLine}><strong>Employee ID:</strong> {employee?.employeeId ?? "-"}</div>
              <div className={styles.infoLine}><strong>Email:</strong> {employee?.email ?? "-"}</div>
            </div>
            <div className={styles.payInfo}>
              <div className={styles.payInfoRow}>
                <div><span className={styles.lightHeading}>PAY PERIOD</span><span>{MONTHS[payslip.month - 1]} {payslip.year}</span></div>
                <div><span className={styles.lightHeading}>PAY TYPE</span><span>MONTHLY</span></div>
                <div><span className={styles.lightHeading}>PAYMENT METHOD</span><span>{paymentMethod}</span></div>
              </div>
              <div className={styles.payInfoRow}>
                <div><span className={styles.lightHeading}>PAYROLL #</span><span>{employee?.employeeId ?? "-"}</span></div>
                <div><span className={styles.lightHeading}>ACCOUNT NUMBER</span><span>{bank?.accountNumber ? `**** ${bank.accountNumber.slice(-4)}` : "-"}</span></div>
                <div><span className={styles.lightHeading}>BANK</span><span>{bank?.bankName ?? "-"}</span></div>
              </div>
            </div>
          </div>

          <table className={styles.table}>
            <colgroup><col className={styles.labelColumn} /><col className={styles.hoursColumn} /><col className={styles.rateColumn} /><col className={styles.amountColumn} /></colgroup>
            <thead><tr className={styles.darkRow}><th scope="col">EARNINGS</th><th scope="col">HOURS</th><th scope="col">RATE</th><th scope="col">AMOUNT</th></tr></thead>
            <tbody>
              {payslip.earnings.map((item, index) => <tr key={`${item.name}-${index}`}><th scope="row">{item.name}</th><td>-</td><td>-</td><td className={styles.money}>{currency(item.amount)}</td></tr>)}
              {payslip.earnings.length === 0 && <tr><td colSpan={4} className={styles.empty}>No earnings</td></tr>}
              <tr className={styles.totalRow}><th colSpan={3} scope="row">GROSS PAY</th><td className={styles.money}>{currency(payslip.grossEarnings)}</td></tr>
            </tbody>
          </table>

          <table className={`${styles.table} ${styles.deductionsTable}`}>
            <colgroup><col /><col className={styles.amountColumn} /></colgroup>
            <thead><tr className={styles.darkRow}><th scope="col">DEDUCTIONS</th><th scope="col">AMOUNT</th></tr></thead>
            <tbody>
              {deductionRows.map((item, index) => <tr key={`${item.name}-${index}`}><th scope="row">{item.name}</th><td className={styles.money}>{currency(item.amount)}</td></tr>)}
              {deductionRows.length === 0 && <tr><td colSpan={2} className={styles.empty}>No deductions</td></tr>}
              <tr className={styles.totalRow}><th scope="row">TOTAL DEDUCTIONS</th><td className={styles.money}>{currency(payslip.totalDeductions)}</td></tr>
            </tbody>
          </table>

          <div className={styles.netPay}><span>NET PAY</span><strong>{currency(payslip.netPay)}</strong></div>
          <footer className={styles.footer}>Payslip for {MONTHS[payslip.month - 1]} {payslip.year} - {payslip.status === "draft" ? "Draft" : "Published"}<br />For questions about this payslip, contact your payroll administrator.</footer>
        </div>
      </article>

      <Dialog open={deleteOpen} onOpenChange={(open) => { if (!deleting) setDeleteOpen(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete payslip</DialogTitle>
            <DialogDescription>
              {payslip.employee
                ? "Delete this draft payslip permanently? It can be regenerated later."
                : "This payslip's employee was permanently deleted, so it can never be regenerated or viewed by anyone. Delete this leftover record permanently?"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>{deleting && <Loader2 className="size-4 animate-spin" />} Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
