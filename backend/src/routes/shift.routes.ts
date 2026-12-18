import { Router } from "express";
import {
  createShift,
  deactivateShift,
  permanentlyDeleteShift,
  getShift,
  listShifts,
  updateShift,
} from "../controllers/shift.controller";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createShiftSchema, updateShiftSchema } from "../validators/shift.validator";

const router = Router();

router.use(authenticate);

router.get("/", listShifts);
router.get("/:id", getShift);
router.post("/", authorizePermission("MANAGE_SHIFTS"), validateBody(createShiftSchema), createShift);
router.patch("/:id", authorizePermission("MANAGE_SHIFTS"), validateBody(updateShiftSchema), updateShift);
router.delete("/:id", authorizePermission("MANAGE_SHIFTS"), deactivateShift);
router.delete("/:id/permanent", authorizePermission("MANAGE_SHIFTS"), permanentlyDeleteShift);

export default router;
