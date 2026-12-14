import { Router } from "express";
import {
  createDepartment,
  deleteDepartment,
  permanentlyDeleteDepartment,
  getDepartment,
  listDepartments,
  updateDepartment,
} from "../controllers/department.controller";
import { authenticate, authorize } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createDepartmentSchema, updateDepartmentSchema } from "../validators/department.validator";

const router = Router();

router.use(authenticate);

router.get("/", listDepartments);
router.get("/:id", getDepartment);
router.post("/", authorize("super_admin", "hr_admin"), validateBody(createDepartmentSchema), createDepartment);
router.patch("/:id", authorize("super_admin", "hr_admin"), validateBody(updateDepartmentSchema), updateDepartment);
router.delete("/:id", authorize("super_admin", "hr_admin"), deleteDepartment);
router.delete("/:id/permanent", authorize("super_admin", "hr_admin"), permanentlyDeleteDepartment);

export default router;
