import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export function ComingSoon({ icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <EmptyState icon={icon} title="Module not built yet" description="This section is planned but not implemented yet." />
    </div>
  );
}
