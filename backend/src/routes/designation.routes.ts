import { Router } from "express";
import {
  createDesignation,
  deleteDesignation,
  getDesignation,
  listDesignations,
  updateDesignation,
} from "../controllers/designation.controller";
import { authenticate, authorize } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createDesignationSchema, updateDesignationSchema } from "../validators/designation.validator";

const router = Router();

router.use(authenticate);

router.get("/", listDesignations);
router.get("/:id", getDesignation);
router.post("/", authorize("super_admin", "hr_admin"), validateBody(createDesignationSchema), createDesignation);
router.patch("/:id", authorize("super_admin", "hr_admin"), validateBody(updateDesignationSchema), updateDesignation);
router.delete("/:id", authorize("super_admin", "hr_admin"), deleteDesignation);

export default router;
