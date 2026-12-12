import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <Building2 className="size-12" aria-hidden />
      <h1 className="text-4xl font-semibold tracking-tight">Mirava HRMS</h1>
      <p className="text-muted-foreground">Human Resource Management System</p>
      <Button>Get started</Button>
    </main>
  );
}
