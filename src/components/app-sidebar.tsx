"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Clock,
  CalendarDays,
  Wallet,
  FileText,
  BarChart3,
  Shield,
  Briefcase,
  Building2,
  ScrollText,
  Settings,
  LogOut,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth-context";
import type { Permission } from "@/lib/types";

const navMain: { href: string; label: string; icon: typeof LayoutDashboard; permission?: Permission }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "VIEW_DASHBOARD" },
  { href: "/employees", label: "Employees", icon: Users, permission: "VIEW_EMPLOYEES" },
  { href: "/designations", label: "Designations", icon: Briefcase },
  { href: "/departments", label: "Departments", icon: Building2 },
  { href: "/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/shifts", label: "Shifts", icon: Clock },
  { href: "/leave", label: "Leave", icon: CalendarDays },
  { href: "/payroll", label: "Payroll", icon: Wallet },
  { href: "/payslips", label: "Payslips", icon: FileText },
];

const reportLinks: { type: string; label: string }[] = [
  { type: "attendance", label: "Daily Punch Report" },
  { type: "shift-wise", label: "Shift Wise Report" },
  { type: "working-hours", label: "Working Hours Report" },
  { type: "leave", label: "Leave Report" },
  { type: "payslips", label: "Payslip Report" },
  { type: "employees", label: "Employee Report" },
];

const navAdmin: { href: string; label: string; icon: typeof Shield; permission?: Permission }[] = [
  { href: "/roles", label: "Roles & Permissions", icon: Shield, permission: "MANAGE_ROLES" },
  { href: "/audit-logs", label: "Audit Logs", icon: ScrollText, permission: "VIEW_AUDIT_LOGS" },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { employee, logout } = useAuth();
  const name = employee ? [employee.firstName, employee.lastName].filter(Boolean).join(" ") : "";
  const initials = employee ? `${employee.firstName?.[0] ?? ""}${employee.lastName?.[0] ?? ""}`.toUpperCase() || "M" : "M";
  const onReports = pathname.startsWith("/reports");
  const [reportsOpen, setReportsOpen] = useState(onReports);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border px-2 py-0">
        <div className="flex min-w-0 items-center gap-2 px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <span className="relative size-8 shrink-0 overflow-hidden">
            <Image src="/logo.png" alt="" width={666} height={912} className="absolute top-0 left-0 h-auto w-full max-w-none dark:brightness-150" />
          </span>
          <span className="truncate whitespace-nowrap text-[1.25rem] font-semibold leading-none tracking-[-0.055em] text-primary group-data-[collapsible=icon]:hidden">mireva hrms</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Operations</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navMain.filter((item) => !item.permission || employee?.permissions?.includes(item.permission) || (item.permission === "VIEW_EMPLOYEES" && (employee?.permissions?.includes("MANAGE_EMPLOYEES") || employee?.permissions?.includes("MANAGE_ROLES")))).map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    render={<Link href={item.href} />}
                    isActive={pathname.startsWith(item.href)}
                    tooltip={item.label}
                    className="[&_svg]:text-primary data-active:[&_svg]:text-sidebar-primary-foreground"
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => setReportsOpen((value) => !value)}
                  isActive={onReports}
                  tooltip="Reports"
                  className="[&_svg]:text-primary data-active:[&_svg]:text-sidebar-primary-foreground"
                >
                  <BarChart3 />
                  <span>Reports</span>
                  {reportsOpen ? <ChevronUp className="ml-auto size-4" /> : <ChevronDown className="ml-auto size-4" />}
                </SidebarMenuButton>
                {reportsOpen && <SidebarMenuSub>
                  {reportLinks.map((item) => (
                    <SidebarMenuSubItem key={item.type}>
                      <SidebarMenuSubButton
                        render={<Link href={`/reports?type=${item.type}`} />}
                        isActive={onReports && pathname === "/reports"}
                      >
                        <span>{item.label}</span>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>}
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {navAdmin.some((item) => !item.permission || employee?.permissions?.includes(item.permission)) && <SidebarGroup>
          <SidebarGroupLabel>Administration</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navAdmin.filter((item) => !item.permission || employee?.permissions?.includes(item.permission)).map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    render={<Link href={item.href} />}
                    isActive={pathname.startsWith(item.href)}
                    tooltip={item.label}
                    className="[&_svg]:text-primary data-active:[&_svg]:text-sidebar-primary-foreground"
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>}
      </SidebarContent>
      <SidebarFooter className="gap-2 p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href="/settings" />}
              isActive={pathname.startsWith("/settings")}
              tooltip="Settings"
              className="[&_svg]:text-primary data-active:[&_svg]:text-sidebar-primary-foreground"
            >
              <Settings />
              <span>Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="pt-1">
          <DropdownMenu>
            <DropdownMenuTrigger render={
              <button
                type="button"
                aria-label="Account menu"
                className="flex w-full min-w-0 items-center gap-3 rounded-lg px-2 py-2 text-left text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{initials}</span>
                <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                  <span className="block truncate text-sm font-semibold">{name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{employee?.email}</span>
                </span>
                <ChevronUp className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
              </button>
            } />
            <DropdownMenuContent side="top" align="start" className="min-w-48">
              <DropdownMenuItem onClick={logout}><LogOut className="size-4" /> Log out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
