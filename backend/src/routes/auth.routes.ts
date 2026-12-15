import { Router } from "express";
import { changeMyPassword, login, me, updateMyProfile } from "../controllers/auth.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { loginSchema } from "../validators/auth.validator";
import { changeMyPasswordSchema, updateMyProfileSchema } from "../validators/settings.validator";

const router = Router();

router.post("/login", validateBody(loginSchema), login);
router.get("/me", authenticate, me);
router.patch("/me", authenticate, validateBody(updateMyProfileSchema), updateMyProfile);
router.patch("/password", authenticate, validateBody(changeMyPasswordSchema), changeMyPassword);

export default router;
