import { Router } from "express";
import {
  createEmployee,
  deactivateEmployee,
  permanentlyDeleteEmployee,
  getEmployee,
  listEmployees,
  updateEmployee,
} from "../controllers/employee.controller";
import { authenticate, authorize } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createEmployeeSchema, updateEmployeeSchema } from "../validators/employee.validator";

const router = Router();

router.use(authenticate);

router.get("/", listEmployees);
router.get("/:id", getEmployee);
router.post("/", authorize("super_admin", "hr_admin"), validateBody(createEmployeeSchema), createEmployee);
router.patch("/:id", authorize("super_admin", "hr_admin"), validateBody(updateEmployeeSchema), updateEmployee);
router.delete("/:id", authorize("super_admin", "hr_admin"), deactivateEmployee);
router.delete("/:id/permanent", authorize("super_admin", "hr_admin"), permanentlyDeleteEmployee);

export default router;
