import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { dismissNotification, listNotifications, markAllNotificationsRead, markNotificationRead, registerDevice, unregisterDevice } from "../controllers/notification.controller";
import { registerDeviceSchema } from "../validators/notification.validator";

const router = Router();
router.use(authenticate);
router.get("/", listNotifications);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:key/read", markNotificationRead);
router.delete("/:key", dismissNotification);
router.post("/devices", validateBody(registerDeviceSchema), registerDevice);
router.delete("/devices/:token", unregisterDevice);
export default router;
