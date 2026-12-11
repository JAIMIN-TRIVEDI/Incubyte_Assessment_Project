import express from "express";

import {
  createTicketType,
  getEventTicketTypes,
} from "../controllers/ticketTypeController.js";

import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";

const router = express.Router();

router.get("/events/:eventId/ticket-types", getEventTicketTypes);

router.post(
  "/events/:eventId/ticket-types",
  authenticate,
  authorize("ADMIN"),
  createTicketType
);

export default router;