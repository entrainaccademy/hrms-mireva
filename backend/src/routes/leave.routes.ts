import { Router } from "express";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { cancelLeaveRequest, createLeaveRequest, createLeaveType, decideLeaveRequest, deleteLeaveRequest, deleteLeaveType, listLeaveRequests, listLeaveTypes, updateLeaveType } from "../controllers/leave.controller";
import { createLeaveRequestSchema, createLeaveTypeSchema, decideLeaveRequestSchema, updateLeaveTypeSchema } from "../validators/leave.validator";

const router = Router();
router.use(authenticate);
router.get("/types", listLeaveTypes);
router.post("/types", authorizePermission("MANAGE_LEAVE_TYPES"), validateBody(createLeaveTypeSchema), createLeaveType);
router.patch("/types/:id", authorizePermission("MANAGE_LEAVE_TYPES"), validateBody(updateLeaveTypeSchema), updateLeaveType);
router.delete("/types/:id", authorizePermission("MANAGE_LEAVE_TYPES"), deleteLeaveType);
router.get("/requests", listLeaveRequests);
router.post("/requests", authorizePermission("REQUEST_LEAVE"), validateBody(createLeaveRequestSchema), createLeaveRequest);
router.patch("/requests/:id/decision", authorizePermission("APPROVE_LEAVE"), validateBody(decideLeaveRequestSchema), decideLeaveRequest);
router.patch("/requests/:id/cancel", cancelLeaveRequest);
router.delete("/requests/:id", deleteLeaveRequest);
export default router;
