"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { AppSidebar } from "@/components/app-sidebar";
import { useAuth } from "@/lib/auth-context";
import { Loader2 } from "lucide-react";

function HeaderBreadcrumb() {
  const pathname = usePathname();
  const pageLabel: Record<string, string> = {
    "/dashboard": "Dashboard",
    "/employees": "Employees",
    "/departments": "Departments",
    "/attendance": "Attendance",
    "/shifts": "Shifts",
    "/leave": "Leave",
    "/payroll": "Payroll",
    "/payslips": "Payslips",
    "/reports": "Reports",
    "/roles": "Roles & Permissions",
    "/notifications": "Notifications",
    "/settings": "Settings",
  };

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
      {pathname.startsWith("/employees/") ? (
        <>
          <Link href="/employees" className="text-muted-foreground hover:text-primary">Employees</Link>
          <span aria-hidden="true" className="text-muted-foreground">/</span>
          <span className="truncate font-medium text-foreground">{pathname === "/employees/add" ? "Add employee" : "Employee details"}</span>
        </>
      ) : (
        <span className="truncate font-medium text-foreground">{pageLabel[pathname] ?? "Mireva HRMS"}</span>
      )}
    </nav>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { employee, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !employee) {
      router.replace("/login");
    }
  }, [loading, employee, router]);

  return (
    <>
      {(loading || !employee) && (
        <div className="flex min-h-screen items-center justify-center" role="status" aria-label="Loading application">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      )}
      <div hidden={loading || !employee}>
        <SidebarProvider>
          <div className="print:hidden">
            <Suspense fallback={null}>
              <AppSidebar />
            </Suspense>
          </div>
          <SidebarInset className="bg-background">
            <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-card px-4 print:hidden">
              <SidebarTrigger />
              <Separator orientation="vertical" className="h-4" />
              <Suspense fallback={<span className="text-sm text-muted-foreground">Employees</span>}>
                <HeaderBreadcrumb />
              </Suspense>
            </header>
            <div className="flex flex-1 flex-col gap-6 p-4 sm:p-5 print:gap-0 print:p-0">{children}</div>
          </SidebarInset>
        </SidebarProvider>
      </div>
    </>
  );
}
