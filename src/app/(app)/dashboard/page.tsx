"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowUpRight, Cake, CalendarDays, Clock3, PartyPopper, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./dashboard.module.css";

interface EventItem { employeeId: string; name: string; date: string; years?: number }
interface DashboardSummary {
  totalEmployees: number;
  activeEmployees: number;
  inactiveEmployees: number;
  pendingLeaveRequests: number;
  onLeaveToday: number;
  upcomingBirthdays: EventItem[];
  upcomingAnniversaries: EventItem[];
  upcomingBirthdayCount: number;
  upcomingAnniversaryCount: number;
  hiringTrend: { label: string; count: number }[];
}

function Metric({ label, value, icon: Icon, detail, href, tone = "purple", loading }: {
  label: string; value?: number; icon: LucideIcon; detail?: string; href?: string; tone?: "purple" | "green" | "peach" | "blue"; loading: boolean;
}) {
  const inner = <div className={`group flex min-h-32 flex-col justify-between rounded-2xl border p-5 transition-transform ${styles.metric} ${styles[tone]} ${href ? "hover:-translate-y-0.5 hover:shadow-md" : ""}`}>
    <div className="flex items-start justify-between gap-3"><span className="text-sm font-medium opacity-80">{label}</span><span className={`rounded-lg p-2 ${styles.metricIcon}`}><Icon className="size-5" /></span></div>
    <div className="flex items-end justify-between gap-2"><div>{loading ? <Skeleton className="h-9 w-12" /> : <strong className="text-3xl font-semibold tabular-nums tracking-tight">{value ?? 0}</strong>}{detail && <p className="mt-1 text-xs opacity-75">{detail}</p>}</div>{href && <ArrowUpRight className="size-4 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />}</div>
  </div>;
  return href ? <Link href={href} className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-ring">{inner}</Link> : inner;
}

function WorkforceDonut({ active, inactive }: { active: number; inactive: number }) {
  const total = active + inactive;
  const activePercent = total ? active / total : 0;
  const circumference = 2 * Math.PI * 58;
  return <div className="flex min-h-42 flex-wrap items-center justify-center gap-6 sm:justify-between">
    <svg viewBox="0 0 160 160" role="img" aria-label={`${active} active and ${inactive} inactive employees`} className="size-40 shrink-0">
      <circle cx="80" cy="80" r="58" fill="none" stroke="var(--dash-unassigned)" strokeWidth="16" />
      <circle cx="80" cy="80" r="58" fill="none" stroke="var(--dash-green)" strokeWidth="16" strokeDasharray={`${circumference * activePercent} ${circumference}`} strokeLinecap="round" transform="rotate(-90 80 80)" />
      <text x="80" y="80" textAnchor="middle" className="fill-foreground text-2xl font-semibold">{total ? `${Math.round(activePercent * 100)}%` : "—"}</text>
      <text x="80" y="100" textAnchor="middle" className="fill-muted-foreground text-xs">active</text>
    </svg>
    <div className="min-w-36 flex-1 space-y-3 text-sm">
      <div className="flex items-center gap-2"><span className="size-3 rounded-full" style={{ backgroundColor: "var(--dash-green)" }} /><span className="text-muted-foreground">Active</span><strong className="ml-auto tabular-nums">{active}</strong></div>
      <div className="flex items-center gap-2"><span className="size-3 rounded-full" style={{ backgroundColor: "var(--dash-unassigned)" }} /><span className="text-muted-foreground">Inactive</span><strong className="ml-auto tabular-nums">{inactive}</strong></div>
      <p className="border-t pt-3 text-xs text-muted-foreground">{total} employees in total</p>
    </div>
  </div>;
}

function HiringGraph({ points }: { points: DashboardSummary["hiringTrend"] }) {
  const peak = Math.max(1, ...points.map((point) => point.count));
  const coords = points.map((point, index) => ({ ...point, x: 28 + index * 104, y: 122 - (point.count / peak) * 90 }));
  const line = coords.map((point, index) => `${index ? "L" : "M"}${point.x},${point.y}`).join(" ");
  const area = coords.length ? `${line} L${coords.at(-1)!.x},122 L${coords[0].x},122 Z` : "";
  return <svg viewBox="0 0 580 160" role="img" aria-label={`Employees joined by month: ${points.map((point) => `${point.label} ${point.count}`).join(", ")}`} className="w-full">
    <defs><linearGradient id="hiring-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--dash-blue)" stopOpacity="0.3" /><stop offset="100%" stopColor="var(--dash-blue)" stopOpacity="0" /></linearGradient></defs>
    {[32, 77, 122].map((y) => <line key={y} x1="28" x2="548" y1={y} y2={y} stroke="var(--border)" strokeDasharray="4 5" />)}
    <path d={area} fill="url(#hiring-fill)" /><path d={line} fill="none" stroke="var(--dash-blue)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    {coords.map((point) => <g key={point.label}><circle cx={point.x} cy={point.y} r="4" fill="var(--dash-blue)" /><text x={point.x} y={point.y - 11} textAnchor="middle" className="fill-foreground text-xs font-semibold">{point.count}</text><text x={point.x} y="151" textAnchor="middle" className="fill-muted-foreground text-xs">{point.label}</text></g>)}
  </svg>;
}

function Occasion({ item, icon: Icon }: { item: EventItem; icon: LucideIcon }) {
  return <Link href={`/employees/${item.employeeId}`} className="flex items-center gap-3 rounded-xl border bg-muted/25 p-3 transition-colors hover:bg-accent">
    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"><Icon className="size-4" /></span>
    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.name}</span><span className="block text-xs text-muted-foreground">{item.years ? `${item.years} ${item.years === 1 ? "year" : "years"} · ` : ""}{new Date(item.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" })}</span></span>
    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
  </Link>;
}

export default function DashboardPage() {
  const { data, loading, error, reload } = useApi<DashboardSummary>("/dashboard/summary");

  useEffect(() => {
    window.addEventListener("mireva:attendance-updated", reload);
    window.addEventListener("mireva:leave-updated", reload);
    return () => {
      window.removeEventListener("mireva:attendance-updated", reload);
      window.removeEventListener("mireva:leave-updated", reload);
    };
  }, [reload]);

  const upcoming = (data?.upcomingBirthdayCount ?? 0) + (data?.upcomingAnniversaryCount ?? 0);
  const hasEvents = !!(data?.upcomingBirthdays.length || data?.upcomingAnniversaries.length);

  return <div className={`flex flex-col gap-5 ${styles.dashboard}`}>
    <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
    {error && <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error} <button type="button" onClick={reload} className="ml-2 font-semibold underline">Try again</button></div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Total employees" value={data?.totalEmployees} icon={Users} detail={`${data?.activeEmployees ?? 0} active employees`} href="/employees" tone="purple" loading={loading} />
      <Metric label="On leave today" value={data?.onLeaveToday} icon={Clock3} detail="Approved leave" href="/leave" tone="green" loading={loading} />
      <Metric label="Pending requests" value={data?.pendingLeaveRequests} icon={CalendarDays} detail="Awaiting review" href="/leave" tone="peach" loading={loading} />
      <Metric label="Upcoming occasions" value={upcoming} icon={Cake} detail={`${data?.upcomingBirthdayCount ?? 0} birthdays · ${data?.upcomingAnniversaryCount ?? 0} anniversaries`} tone="blue" loading={loading} />
    </div>

    <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <Card className={`min-w-0 ${styles.chartCard}`}><CardHeader><CardTitle className="text-lg">Workforce</CardTitle></CardHeader><CardContent>{loading ? <Skeleton className="h-40 w-full" /> : <WorkforceDonut active={data?.activeEmployees ?? 0} inactive={data?.inactiveEmployees ?? 0} />}</CardContent></Card>
      <Card className={`min-w-0 ${styles.hiringCard}`}><CardHeader><CardTitle className="text-lg">Hiring trend <span className="ml-1 text-sm font-normal text-muted-foreground">· last 6 months</span></CardTitle></CardHeader><CardContent>{loading ? <Skeleton className="h-40 w-full" /> : <HiringGraph points={data?.hiringTrend ?? []} />}</CardContent></Card>
    </div>

    <div>
      <Card className={`min-w-0 ${styles.datesCard}`}><CardHeader><CardTitle className="flex items-center justify-between gap-2 text-lg"><span className="flex items-center gap-2"><PartyPopper className="size-5" style={{ color: "var(--dash-green)" }} /> Upcoming dates</span><span className="text-xs font-normal text-muted-foreground">Next 30 days</span></CardTitle></CardHeader><CardContent>{loading ? <Skeleton className="h-32 w-full" /> : hasEvents ? <div className="grid gap-4 sm:grid-cols-2"><div><p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Cake className="size-4" style={{ color: "var(--dash-purple)" }} /> Birthdays <span className="text-muted-foreground">{data?.upcomingBirthdayCount}</span></p><div className="space-y-2">{data?.upcomingBirthdays.length ? data.upcomingBirthdays.slice(0, 3).map((item) => <Occasion key={item.employeeId} item={item} icon={Cake} />) : <p className="py-3 text-sm text-muted-foreground">None coming up</p>}</div></div><div><p className="mb-2 flex items-center gap-2 text-sm font-semibold"><PartyPopper className="size-4" style={{ color: "var(--dash-peach)" }} /> Anniversaries <span className="text-muted-foreground">{data?.upcomingAnniversaryCount}</span></p><div className="space-y-2">{data?.upcomingAnniversaries.length ? data.upcomingAnniversaries.slice(0, 3).map((item) => <Occasion key={item.employeeId} item={item} icon={PartyPopper} />) : <p className="py-3 text-sm text-muted-foreground">None coming up</p>}</div></div></div> : <div className="flex min-h-32 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground"><CalendarDays className="size-7" style={{ color: "var(--dash-green)" }} /><p>No birthdays or work anniversaries in the next 30 days.</p></div>}</CardContent></Card>
    </div>
  </div>;
}
