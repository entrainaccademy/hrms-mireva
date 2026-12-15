import { Router } from "express";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { deletePayslip, generatePayslip, getPayslip, getPayslipPdf, listPayslips, publishPayslip } from "../controllers/payslip.controller";
import { generatePayslipSchema } from "../validators/payslip.validator";

const router = Router();
router.use(authenticate);

router.get("/", listPayslips);
router.get("/:id", getPayslip);
router.get("/:id/pdf", getPayslipPdf);
router.post("/generate", authorizePermission("MANAGE_PAYSLIPS"), validateBody(generatePayslipSchema), generatePayslip);
router.patch("/:id/publish", authorizePermission("MANAGE_PAYSLIPS"), publishPayslip);
router.delete("/:id", authorizePermission("MANAGE_PAYSLIPS"), deletePayslip);

export default router;
