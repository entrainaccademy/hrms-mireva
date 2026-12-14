"use client";

import { CalendarDays, Trash2 } from "lucide-react";
import type { LeaveRequest, LeaveStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).replaceAll("/", "-");
const statusColor: Record<LeaveStatus, string> = { pending: "bg-amber-50 text-amber-800", approved: "bg-emerald-50 text-emerald-800", rejected: "bg-red-50 text-red-800", cancelled: "bg-muted text-muted-foreground" };

export function LeaveRequestsTable({ requests, loading, error, admin, myId, onRetry, onAction }: {
  requests: LeaveRequest[];
  loading: boolean;
  error: string | null;
  admin: boolean;
  myId?: string;
  onRetry: () => void;
  onAction: (kind: "approve" | "reject" | "cancel" | "deleteRequest", request: LeaveRequest) => void;
}) {
  return <Table className="min-w-[1000px]">
    <TableHeader className="bg-muted"><TableRow>
      <TableHead className="pl-5">Employee name</TableHead>
      <TableHead>From date</TableHead>
      <TableHead>To date</TableHead>
      <TableHead>Total days</TableHead>
      <TableHead>Leave type</TableHead>
      <TableHead>Description</TableHead>
      <TableHead>Status</TableHead>
      <TableHead className="pr-5 text-right">Actions</TableHead>
    </TableRow></TableHeader>
    <TableBody>
      {loading ? Array.from({ length: 4 }).map((_, index) => <TableRow key={index}>{Array.from({ length: 8 }).map((_, cell) => <TableCell key={cell}><Skeleton className="h-5 max-w-32" /></TableCell>)}</TableRow>) :
        error ? <TableRow><TableCell colSpan={8} className="p-0"><EmptyState icon={CalendarDays} title="Could not load leave requests" description={error} action={<Button variant="outline" onClick={onRetry}>Try again</Button>} /></TableCell></TableRow> :
          requests.length === 0 ? <TableRow><TableCell colSpan={8} className="p-0"><EmptyState icon={CalendarDays} title="No leave requests" /></TableCell></TableRow> :
            requests.map((request) => {
              const designation = request.employee?.designation;
              const jobTitle = designation && typeof designation === "object" ? designation.title : request.employee?.employeeId;
              return <TableRow key={request._id} className="h-17 even:bg-muted/20">
                <TableCell className="pl-5"><span className="font-semibold">{request.employee?.firstName} {request.employee?.lastName}</span><span className="block text-xs text-muted-foreground">{jobTitle}</span></TableCell>
                <TableCell>{dateLabel(request.startDate)}</TableCell>
                <TableCell>{dateLabel(request.endDate)}</TableCell>
                <TableCell>{request.days.toFixed(2)}</TableCell>
                <TableCell>{request.leaveType?.name ?? "—"}{request.leaveType && <span className="text-muted-foreground"> ({request.leaveType.isPaid ? "Paid Leave" : "LOP"})</span>}</TableCell>
                <TableCell className="max-w-60 truncate" title={request.reason}>{request.reason}{request.reviewNote && <span className="block truncate text-xs text-muted-foreground" title={request.reviewNote}>Note: {request.reviewNote}</span>}</TableCell>
                <TableCell><Badge variant="outline" className={`capitalize ${statusColor[request.status]}`}>{request.status === "rejected" ? "Declined" : request.status}</Badge></TableCell>
                <TableCell className="pr-5 text-right"><div className="flex justify-end gap-1">
                  {admin && request.status === "pending" && request.employee?._id !== myId && <><Button size="sm" onClick={() => onAction("approve", request)}>Approve</Button><Button size="sm" variant="outline" onClick={() => onAction("reject", request)}>Decline</Button></>}
                  {!admin && request.status === "pending" && request.employee?._id === myId && <Button size="sm" variant="outline" onClick={() => onAction("cancel", request)}>Cancel</Button>}
                  {(request.status === "cancelled" || request.status === "rejected") && (admin || request.employee?._id === myId) && <Button size="icon-sm" variant="ghost" aria-label="Delete request" onClick={() => onAction("deleteRequest", request)}><Trash2 className="size-4 text-destructive" /></Button>}
                </div></TableCell>
              </TableRow>;
            })}
    </TableBody>
  </Table>;
}
