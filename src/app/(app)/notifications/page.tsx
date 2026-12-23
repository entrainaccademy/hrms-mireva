"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Cake, CalendarDays, CheckCheck, ClipboardList, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface Notification {
  key: string;
  title: string;
  description: string;
  href: string;
  category: "leave" | "attendance" | "occasion";
  date: string;
  read: boolean;
}
interface NotificationResponse { notifications: Notification[]; unreadCount: number }

export default function NotificationsPage() {
  const router = useRouter();
  const { data, loading, error, reload } = useApi<NotificationResponse>("/notifications");
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const notifications = (data?.notifications ?? []).filter((item) => filter === "all" || !item.read);

  useEffect(() => {
    window.addEventListener("mireva:notifications-updated", reload);
    return () => window.removeEventListener("mireva:notifications-updated", reload);
  }, [reload]);

  async function markRead(item: Notification) {
    if (item.read) { router.push(item.href); return; }
    setBusyKey(item.key);
    try {
      await apiFetch(`/notifications/${encodeURIComponent(item.key)}/read`, { method: "PATCH" });
      reload();
      window.dispatchEvent(new Event("mireva:notifications-updated"));
      router.push(item.href);
    } catch (reason) {
      toast.error(reason instanceof ApiError ? reason.message : "Could not mark notification as read");
    } finally { setBusyKey(null); }
  }
  async function markAllRead() {
    setBusyKey("all");
    try {
      await apiFetch("/notifications/read-all", { method: "PATCH" });
      reload();
      window.dispatchEvent(new Event("mireva:notifications-updated"));
      toast.success("All notifications marked as read");
    } catch (reason) {
      toast.error(reason instanceof ApiError ? reason.message : "Could not update notifications");
    } finally { setBusyKey(null); }
  }
  async function dismiss(item: Notification) {
    setBusyKey(item.key);
    try {
      await apiFetch(`/notifications/${encodeURIComponent(item.key)}`, { method: "DELETE" });
      reload();
      window.dispatchEvent(new Event("mireva:notifications-updated"));
    } catch (reason) {
      toast.error(reason instanceof ApiError ? reason.message : "Could not dismiss notification");
    } finally { setBusyKey(null); }
  }

  return <div className="flex max-w-5xl flex-col gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-semibold tracking-tight">Notifications</h1>{!!data?.unreadCount && <Button variant="outline" onClick={markAllRead} disabled={!!busyKey}><CheckCheck className="size-4" /> Mark all as read</Button>}</div>
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex gap-2 border-b p-4">{(["all", "unread"] as const).map((option) => <button key={option} type="button" aria-pressed={filter === option} onClick={() => setFilter(option)} className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${filter === option ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"}`}>{option === "all" ? "All" : `Unread${data?.unreadCount ? ` (${data.unreadCount})` : ""}`}</button>)}</div>
      {loading && <div className="space-y-3 p-5"><Skeleton className="h-18 w-full" /><Skeleton className="h-18 w-full" /><Skeleton className="h-18 w-full" /></div>}
      {error && <div className="p-8 text-center text-sm text-destructive">{error} <button type="button" onClick={reload} className="ml-2 underline">Try again</button></div>}
      {!loading && !error && !notifications.length && <div className="flex min-h-52 flex-col items-center justify-center gap-2 p-6 text-center"><Bell className="size-9 text-muted-foreground/50" /><p className="font-medium">{filter === "unread" ? "You're all caught up" : "No notifications yet"}</p><p className="text-sm text-muted-foreground">{filter === "unread" ? "There are no unread notifications." : "Leave updates and upcoming employee dates will appear here."}</p></div>}
      {!loading && !error && notifications.map((item) => <div key={item.key} className={`flex items-start gap-4 border-b px-5 py-4 last:border-b-0 ${item.read ? "" : "bg-accent/30"}`}>
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${item.category === "leave" || item.category === "attendance" ? "bg-secondary text-primary" : "bg-amber-100 text-amber-800"}`}>{item.category === "leave" ? <CalendarDays className="size-5" /> : item.category === "attendance" ? <ClipboardList className="size-5" /> : <Cake className="size-5" />}</span>
        <button type="button" onClick={() => markRead(item)} disabled={busyKey === item.key} className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-ring"><span className="flex items-center gap-2"><span className="font-semibold">{item.title}</span>{!item.read && <span className="size-2 rounded-full bg-primary" aria-label="Unread" />}</span><span className="mt-1 block text-sm text-muted-foreground">{item.description}</span><span className="mt-2 block text-xs text-muted-foreground">{new Date(item.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span></button>
        <Button variant="ghost" size="icon-sm" aria-label={`Dismiss ${item.title}`} title="Dismiss notification" onClick={() => dismiss(item)} disabled={busyKey === item.key}>{busyKey === item.key ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4 text-muted-foreground" />}</Button>
      </div>)}
    </div>
  </div>;
}
