import express from "express";
import {
  createVenue,
  getVenues,
} from "../controllers/venueController.js";

import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";

const router = express.Router();

// Public: list venues
router.get("/", getVenues);

// Admin only: create venue
router.post("/", authenticate, authorize("ADMIN"), createVenue);

export default router;