import { Router } from "express";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { checkIn, checkOut, correctAttendance, getMyAttendance, listAttendance } from "../controllers/attendance.controller";
import { createWorkplace, deleteWorkplace, listWorkplaces, updateWorkplace } from "../controllers/workplace.controller";
import { correctionSchema, createWorkplaceSchema, enrollmentSchema, punchSchema, reviewEnrollmentSchema, updateWorkplaceSchema } from "../validators/attendance.validator";
import { enrollmentCapture, listEnrollments, myEnrollment, resetEnrollment, reviewEnrollment, submitEnrollment } from "../controllers/face-enrollment.controller";

const router = Router();
router.use(authenticate);

router.get("/face-enrollment/me", myEnrollment);
router.post("/face-enrollment/me", validateBody(enrollmentSchema), submitEnrollment);
router.get("/face-enrollments", authorizePermission("MANAGE_ATTENDANCE"), listEnrollments);
router.get("/face-enrollments/:id/capture", authorizePermission("MANAGE_ATTENDANCE"), enrollmentCapture);
router.patch("/face-enrollments/:id/review", authorizePermission("MANAGE_ATTENDANCE"), validateBody(reviewEnrollmentSchema), reviewEnrollment);
router.delete("/face-enrollments/:id", authorizePermission("MANAGE_ATTENDANCE"), resetEnrollment);

router.get("/workplaces", listWorkplaces);
router.post("/workplaces", authorizePermission("MANAGE_ATTENDANCE"), validateBody(createWorkplaceSchema), createWorkplace);
router.patch("/workplaces/:id", authorizePermission("MANAGE_ATTENDANCE"), validateBody(updateWorkplaceSchema), updateWorkplace);
router.delete("/workplaces/:id", authorizePermission("MANAGE_ATTENDANCE"), deleteWorkplace);

router.post("/check-in", validateBody(punchSchema), checkIn);
router.post("/check-out", validateBody(punchSchema), checkOut);
router.get("/me", getMyAttendance);
router.get("/", authorizePermission("MANAGE_ATTENDANCE"), listAttendance);
router.patch("/:id/correct", authorizePermission("MANAGE_ATTENDANCE"), validateBody(correctionSchema), correctAttendance);

export default router;
