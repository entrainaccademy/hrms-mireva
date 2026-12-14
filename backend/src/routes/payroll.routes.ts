import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createSalaryComponent, deleteSalaryComponent, listSalaryComponents, updateSalaryComponent } from "../controllers/salary-component.controller";
import { createSalaryComponentSchema, updateSalaryComponentSchema } from "../validators/salary-component.validator";

const router = Router();
router.use(authenticate);

router.get("/components", listSalaryComponents);
router.post("/components", authorize("super_admin", "hr_admin", "accountant"), validateBody(createSalaryComponentSchema), createSalaryComponent);
router.patch("/components/:id", authorize("super_admin", "hr_admin", "accountant"), validateBody(updateSalaryComponentSchema), updateSalaryComponent);
router.delete("/components/:id", authorize("super_admin", "hr_admin", "accountant"), deleteSalaryComponent);

export default router;
