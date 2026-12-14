import { Router } from "express";
import { getShiftSchedule, updateShiftSchedule } from "../controllers/shift.controller";
import { authenticate, authorize } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { createShiftSchema } from "../validators/shift.validator";

const router = Router();
router.use(authenticate);
router.get("/schedule", getShiftSchedule);
router.put("/schedule", authorize("super_admin", "hr_admin"), validateBody(createShiftSchema), updateShiftSchedule);
export default router;
