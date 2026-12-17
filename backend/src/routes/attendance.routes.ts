import { Router } from "express";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { cancelAttendanceRequest, checkIn, checkOut, correctAttendance, createAttendanceRequest, decideAttendanceRequest, getMyAttendance, listAttendance, listAttendanceRequests } from "../controllers/attendance.controller";
import { createWorkplace, deleteWorkplace, listWorkplaces, updateWorkplace } from "../controllers/workplace.controller";
import { correctionSchema, createAttendanceRequestSchema, createWorkplaceSchema, decideAttendanceRequestSchema, punchSchema, updateWorkplaceSchema } from "../validators/attendance.validator";

const router = Router();
router.use(authenticate);

router.get("/workplaces", listWorkplaces);
router.post("/workplaces", authorizePermission("MANAGE_ATTENDANCE"), validateBody(createWorkplaceSchema), createWorkplace);
router.patch("/workplaces/:id", authorizePermission("MANAGE_ATTENDANCE"), validateBody(updateWorkplaceSchema), updateWorkplace);
router.delete("/workplaces/:id", authorizePermission("MANAGE_ATTENDANCE"), deleteWorkplace);

router.post("/check-in", validateBody(punchSchema), checkIn);
router.post("/check-out", validateBody(punchSchema), checkOut);
router.get("/me", getMyAttendance);
router.get("/", authorizePermission("MANAGE_ATTENDANCE"), listAttendance);
router.patch("/:id/correct", authorizePermission("MANAGE_ATTENDANCE"), validateBody(correctionSchema), correctAttendance);

router.get("/requests", listAttendanceRequests);
router.post("/requests", validateBody(createAttendanceRequestSchema), createAttendanceRequest);
router.patch("/requests/:id/decision", authorizePermission("MANAGE_ATTENDANCE"), validateBody(decideAttendanceRequestSchema), decideAttendanceRequest);
router.patch("/requests/:id/cancel", cancelAttendanceRequest);

export default router;
