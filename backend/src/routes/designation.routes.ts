import { Router } from "express";
import {
  createDesignation,
  deleteDesignation,
  permanentlyDeleteDesignation,
  getDesignation,
  listDesignations,
  updateDesignation,
} from "../controllers/designation.controller";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createDesignationSchema, updateDesignationSchema } from "../validators/designation.validator";

const router = Router();

router.use(authenticate);

router.get("/", listDesignations);
router.get("/:id", getDesignation);
router.post("/", authorizePermission("MANAGE_DESIGNATIONS"), validateBody(createDesignationSchema), createDesignation);
router.patch("/:id", authorizePermission("MANAGE_DESIGNATIONS"), validateBody(updateDesignationSchema), updateDesignation);
router.delete("/:id", authorizePermission("MANAGE_DESIGNATIONS"), deleteDesignation);
router.delete("/:id/permanent", authorizePermission("MANAGE_DESIGNATIONS"), permanentlyDeleteDesignation);

export default router;
