import { Router } from "express";
import { getDashboardSummary } from "../controllers/dashboard.controller";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";

const router = Router();

router.use(authenticate);
router.get("/summary", authorizePermission("VIEW_DASHBOARD"), getDashboardSummary);

export default router;
