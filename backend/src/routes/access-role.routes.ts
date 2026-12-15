import { Router } from "express";
import { authenticate, authorizePermission } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { accessRoleSchema } from "../validators/access-role.validator";
import { createAccessRole, deleteAccessRole, listAccessRoles, updateAccessRole } from "../controllers/access-role.controller";

const router = Router();
router.use(authenticate);
router.get("/", authorizePermission("MANAGE_ROLES"), listAccessRoles);
router.post("/", authorizePermission("MANAGE_ROLES"), validateBody(accessRoleSchema), createAccessRole);
router.patch("/:id", authorizePermission("MANAGE_ROLES"), validateBody(accessRoleSchema), updateAccessRole);
router.delete("/:id", authorizePermission("MANAGE_ROLES"), deleteAccessRole);
export default router;
