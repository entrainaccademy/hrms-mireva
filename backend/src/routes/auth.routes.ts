import { Router } from "express";
import { changeMyPassword, deleteMyDocument, login, loginWithPhone, logout, me, refreshAccessToken, updateMyProfile, uploadMyDocument } from "../controllers/auth.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { loginSchema, phoneLoginSchema, refreshTokenSchema } from "../validators/auth.validator";
import { changeMyPasswordSchema, updateMyProfileSchema, uploadMyDocumentSchema } from "../validators/settings.validator";

const router = Router();

router.post("/login", validateBody(loginSchema), login);
router.post("/login-phone", validateBody(phoneLoginSchema), loginWithPhone);
router.post("/refresh", validateBody(refreshTokenSchema), refreshAccessToken);
router.post("/logout", logout);
router.get("/me", authenticate, me);
router.patch("/me", authenticate, validateBody(updateMyProfileSchema), updateMyProfile);
router.patch("/password", authenticate, validateBody(changeMyPasswordSchema), changeMyPassword);
router.post("/me/documents", authenticate, validateBody(uploadMyDocumentSchema), uploadMyDocument);
router.delete("/me/documents/:id", authenticate, deleteMyDocument);

export default router;
