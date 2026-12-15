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
router.post("/", authorizePermission("MANAGE_DEPARTMENTS"), validateBody(createDesignationSchema), createDesignation);
router.patch("/:id", authorizePermission("MANAGE_DEPARTMENTS"), validateBody(updateDesignationSchema), updateDesignation);
router.delete("/:id", authorizePermission("MANAGE_DEPARTMENTS"), deleteDesignation);
router.delete("/:id/permanent", authorizePermission("MANAGE_DEPARTMENTS"), permanentlyDeleteDesignation);

export default router;
