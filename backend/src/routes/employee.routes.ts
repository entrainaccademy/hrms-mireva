import { Router } from "express";
import {
  createEmployee,
  deactivateEmployee,
  permanentlyDeleteEmployee,
  getEmployee,
  listEmployees,
  updateEmployee,
  changeEmployeeRole,
  changeEmployeeAccessRole,
} from "../controllers/employee.controller";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { changeEmployeeAccessRoleSchema, changeEmployeeRoleSchema, createEmployeeSchema, updateEmployeeSchema } from "../validators/employee.validator";

const router = Router();

router.use(authenticate);

router.get("/", authorizePermission("VIEW_EMPLOYEES"), listEmployees);
router.get("/:id", authorizePermission("VIEW_EMPLOYEES"), getEmployee);
router.patch("/:id/role", authorizePermission("MANAGE_ROLES"), validateBody(changeEmployeeRoleSchema), changeEmployeeRole);
router.patch("/:id/access-role", authorizePermission("MANAGE_ROLES"), validateBody(changeEmployeeAccessRoleSchema), changeEmployeeAccessRole);
router.post("/", authorizePermission("MANAGE_EMPLOYEES"), validateBody(createEmployeeSchema), createEmployee);
router.patch("/:id", authorizePermission("MANAGE_EMPLOYEES"), validateBody(updateEmployeeSchema), updateEmployee);
router.delete("/:id", authorizePermission("MANAGE_EMPLOYEES"), deactivateEmployee);
router.delete("/:id/permanent", authorizePermission("MANAGE_EMPLOYEES"), permanentlyDeleteEmployee);

export default router;
