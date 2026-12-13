import express from "express";
import {
  getAdminAuditLogs,
  getAdminOverview,
} from "../controllers/adminController.js";
import {
  getAdminEventAnalytics,
  getAdminEventBookings,
  getAdminEventOverview,
  getAdminEventPayments,
} from "../controllers/adminEventController.js";
import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";

const router = express.Router();

router.use(authenticate, authorize("ADMIN"));

router.get("/overview", getAdminOverview);
router.get("/audit-logs", getAdminAuditLogs);
router.get("/events/:eventId/overview", getAdminEventOverview);
router.get("/events/:eventId/bookings", getAdminEventBookings);
router.get("/events/:eventId/payments", getAdminEventPayments);
router.get("/events/:eventId/analytics", getAdminEventAnalytics);

export default router;
