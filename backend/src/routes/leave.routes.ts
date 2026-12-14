import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { cancelLeaveRequest, createLeaveRequest, createLeaveType, decideLeaveRequest, deleteLeaveRequest, deleteLeaveType, listLeaveRequests, listLeaveTypes, updateLeaveType } from "../controllers/leave.controller";
import { createLeaveRequestSchema, createLeaveTypeSchema, decideLeaveRequestSchema, updateLeaveTypeSchema } from "../validators/leave.validator";

const router = Router();
router.use(authenticate);
router.get("/types", listLeaveTypes);
router.post("/types", authorize("super_admin", "hr_admin"), validateBody(createLeaveTypeSchema), createLeaveType);
router.patch("/types/:id", authorize("super_admin", "hr_admin"), validateBody(updateLeaveTypeSchema), updateLeaveType);
router.delete("/types/:id", authorize("super_admin", "hr_admin"), deleteLeaveType);
router.get("/requests", listLeaveRequests);
router.post("/requests", validateBody(createLeaveRequestSchema), createLeaveRequest);
router.patch("/requests/:id/decision", authorize("super_admin", "hr_admin"), validateBody(decideLeaveRequestSchema), decideLeaveRequest);
router.patch("/requests/:id/cancel", cancelLeaveRequest);
router.delete("/requests/:id", deleteLeaveRequest);
export default router;
