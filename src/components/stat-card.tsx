import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

interface StatCardProps {
  label: string;
  value?: number | string;
  icon: LucideIcon;
  loading?: boolean;
  comingSoon?: boolean;
}

export function StatCard({ label, value, icon: Icon, loading, comingSoon }: StatCardProps) {
  return (
    <Card>
      <CardContent className="flex min-h-28 items-center gap-4 py-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-5" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm text-muted-foreground">{label}</span>
          {loading ? (
            <Skeleton className="mt-1 h-6 w-16" />
          ) : comingSoon ? (
            <Badge variant="secondary" className="mt-1 w-fit text-xs">
              Coming soon
            </Badge>
          ) : (
            <span className="text-2xl font-semibold tabular-nums">{value}</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
