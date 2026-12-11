import express from "express";

import {
  createEvent,
  getEvents,
  publishEvent,
  getEventById,
  getAdminEvents,
  updateEvent,
  cancelEvent,
} from "../controllers/eventController.js";

import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";

const router = express.Router();

// Public routes
router.get("/", getEvents);
router.get("/:eventId", getEventById);

// Admin routes
router.get(
  "/admin/all",
  authenticate,
  authorize("ADMIN"),
  getAdminEvents
);

router.post("/", authenticate, authorize("ADMIN"), createEvent);

router.patch(
  "/:eventId/publish",
  authenticate,
  authorize("ADMIN"),
  publishEvent
);

router.patch(
  "/:eventId",
  authenticate,
  authorize("ADMIN"),
  updateEvent
);

router.patch(
  "/:eventId/cancel",
  authenticate,
  authorize("ADMIN"),
  cancelEvent
);

export default router;