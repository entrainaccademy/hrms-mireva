import { Router } from "express";
import healthRoutes from "./health.routes";
import authRoutes from "./auth.routes";
import designationRoutes from "./designation.routes";
import departmentRoutes from "./department.routes";
import employeeRoutes from "./employee.routes";
import employeeInviteRoutes from "./employee-invite.routes";
import dashboardRoutes from "./dashboard.routes";
import leaveRoutes from "./leave.routes";
import shiftRoutes from "./shift.routes";
import payslipRoutes from "./payslip.routes";
import payrollRoutes from "./payroll.routes";
import attendanceRoutes from "./attendance.routes";
import accessRoleRoutes from "./access-role.routes";
import notificationRoutes from "./notification.routes";
import reportRoutes from "./report.routes";
import auditLogRoutes from "./audit-log.routes";

const router = Router();

router.use(healthRoutes);
router.use("/auth", authRoutes);
router.use("/designations", designationRoutes);
router.use("/departments", departmentRoutes);
router.use("/employees", employeeRoutes);
router.use("/employee-invites", employeeInviteRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/leave", leaveRoutes);
router.use("/shifts", shiftRoutes);
router.use("/payslips", payslipRoutes);
router.use("/payroll", payrollRoutes);
router.use("/attendance", attendanceRoutes);
router.use("/roles", accessRoleRoutes);
router.use("/notifications", notificationRoutes);
router.use("/reports", reportRoutes);
router.use("/audit-logs", auditLogRoutes);

export default router;
