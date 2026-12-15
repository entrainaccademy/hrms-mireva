import { Router } from "express";
import { getShiftSchedule, updateShiftSchedule } from "../controllers/shift.controller";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createShiftSchema } from "../validators/shift.validator";

const router = Router();
router.use(authenticate);
router.get("/schedule", getShiftSchedule);
router.put("/schedule", authorizePermission("MANAGE_SHIFTS"), validateBody(createShiftSchema), updateShiftSchedule);
export default router;
