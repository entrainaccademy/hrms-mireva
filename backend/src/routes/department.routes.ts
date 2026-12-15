import { Router } from "express";
import {
  createDepartment,
  deleteDepartment,
  permanentlyDeleteDepartment,
  getDepartment,
  listDepartments,
  updateDepartment,
} from "../controllers/department.controller";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createDepartmentSchema, updateDepartmentSchema } from "../validators/department.validator";

const router = Router();

router.use(authenticate);

router.get("/", listDepartments);
router.get("/:id", getDepartment);
router.post("/", authorizePermission("MANAGE_DEPARTMENTS"), validateBody(createDepartmentSchema), createDepartment);
router.patch("/:id", authorizePermission("MANAGE_DEPARTMENTS"), validateBody(updateDepartmentSchema), updateDepartment);
router.delete("/:id", authorizePermission("MANAGE_DEPARTMENTS"), deleteDepartment);
router.delete("/:id/permanent", authorizePermission("MANAGE_DEPARTMENTS"), permanentlyDeleteDepartment);

export default router;
