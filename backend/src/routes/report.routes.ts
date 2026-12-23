import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware";
import { getReport, getReportPdf } from "../controllers/report.controller";

const router = Router();
router.use(authenticate);
router.get("/", getReport);
router.get("/pdf", getReportPdf);
export default router;
