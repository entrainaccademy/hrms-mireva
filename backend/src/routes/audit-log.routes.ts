import { Router } from "express";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { listAuditCategories, listAuditLogs } from "../controllers/audit-log.controller";

const router = Router();
router.use(authenticate);
router.use(authorizePermission("VIEW_AUDIT_LOGS"));
router.get("/", listAuditLogs);
router.get("/categories", listAuditCategories);
export default router;
