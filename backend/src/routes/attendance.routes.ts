import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { checkIn, checkOut, correctAttendance, getMyAttendance, listAttendance } from "../controllers/attendance.controller";
import { createWorkplace, deleteWorkplace, listWorkplaces, updateWorkplace } from "../controllers/workplace.controller";
import { correctionSchema, createWorkplaceSchema, punchSchema, updateWorkplaceSchema } from "../validators/attendance.validator";

const router = Router();
router.use(authenticate);

router.get("/workplaces", listWorkplaces);
router.post("/workplaces", authorize("super_admin", "hr_admin"), validateBody(createWorkplaceSchema), createWorkplace);
router.patch("/workplaces/:id", authorize("super_admin", "hr_admin"), validateBody(updateWorkplaceSchema), updateWorkplace);
router.delete("/workplaces/:id", authorize("super_admin", "hr_admin"), deleteWorkplace);

router.post("/check-in", validateBody(punchSchema), checkIn);
router.post("/check-out", validateBody(punchSchema), checkOut);
router.get("/me", getMyAttendance);
router.get("/", authorize("super_admin", "hr_admin"), listAttendance);
router.patch("/:id/correct", authorize("super_admin", "hr_admin"), validateBody(correctionSchema), correctAttendance);

export default router;
