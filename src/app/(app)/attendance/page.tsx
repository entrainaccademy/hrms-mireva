import { CalendarCheck } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export default function AttendancePage() {
  return (
    <ComingSoon
      icon={CalendarCheck}
      title="Attendance"
      description="Check-ins, GPS/selfie verification and corrections."
    />
  );
}
