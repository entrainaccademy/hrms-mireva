import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware";
import { dismissNotification, listNotifications, markAllNotificationsRead, markNotificationRead } from "../controllers/notification.controller";

const router = Router();
router.use(authenticate);
router.get("/", listNotifications);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:key/read", markNotificationRead);
router.delete("/:key", dismissNotification);
export default router;
