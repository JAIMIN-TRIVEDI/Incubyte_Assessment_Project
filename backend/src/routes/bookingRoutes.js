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
router.get("/:bookingId", getBookingById);
router.delete("/:bookingId", cancelBooking);

export default router;