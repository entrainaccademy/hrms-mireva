import { Router } from "express";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createSalaryComponent, deleteSalaryComponent, listSalaryComponents, updateSalaryComponent } from "../controllers/salary-component.controller";
import { createSalaryComponentSchema, updateSalaryComponentSchema } from "../validators/salary-component.validator";

const router = Router();
router.use(authenticate);

router.get("/components", listSalaryComponents);
router.post("/components", authorizePermission("MANAGE_PAYROLL"), validateBody(createSalaryComponentSchema), createSalaryComponent);
router.patch("/components/:id", authorizePermission("MANAGE_PAYROLL"), validateBody(updateSalaryComponentSchema), updateSalaryComponent);
router.delete("/components/:id", authorizePermission("MANAGE_PAYROLL"), deleteSalaryComponent);

export default router;
