import express from "express";

import {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
} from "../controllers/bookingController.js";

import authenticate from "../middlewares/authenticate.js";

const router = express.Router();

router.use(authenticate);

router.post("/", createBooking);
router.get("/my", getMyBookings);
router.get("/me", getMyBookings);
router.get("/:bookingId", getBookingById);
router.delete("/:bookingId", cancelBooking);
router.post("/:bookingId/cancel", cancelBooking);

export default router;