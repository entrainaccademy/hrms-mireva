import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { deletePayslip, generatePayslip, getPayslip, listPayslips, publishPayslip } from "../controllers/payslip.controller";
import { generatePayslipSchema } from "../validators/payslip.validator";

const router = Router();
router.use(authenticate);

router.get("/", listPayslips);
router.get("/:id", getPayslip);
router.post("/generate", authorize("super_admin", "hr_admin", "accountant"), validateBody(generatePayslipSchema), generatePayslip);
router.patch("/:id/publish", authorize("super_admin", "hr_admin", "accountant"), publishPayslip);
router.delete("/:id", authorize("super_admin", "hr_admin", "accountant"), deletePayslip);

export default router;
