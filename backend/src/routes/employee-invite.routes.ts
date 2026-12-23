import { Router } from "express";
import {
  approveInvite,
  cancelInvite,
  createInvite,
  getPublicInvite,
  listInvites,
  resendInvite,
  submitPublicInvite,
} from "../controllers/employee-invite.controller";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { approveInviteSchema, createInviteSchema, submitInviteSchema } from "../validators/employee-invite.validator";

const router = Router();

router.get("/public/:token", getPublicInvite);
router.post("/public/:token/submit", validateBody(submitInviteSchema), submitPublicInvite);

router.get("/", authenticate, authorizePermission("MANAGE_EMPLOYEES"), listInvites);
router.post("/", authenticate, authorizePermission("MANAGE_EMPLOYEES"), validateBody(createInviteSchema), createInvite);
router.post("/:id/resend", authenticate, authorizePermission("MANAGE_EMPLOYEES"), resendInvite);
router.patch("/:id/cancel", authenticate, authorizePermission("MANAGE_EMPLOYEES"), cancelInvite);
router.post("/:id/approve", authenticate, authorizePermission("MANAGE_EMPLOYEES"), validateBody(approveInviteSchema), approveInvite);

export default router;
