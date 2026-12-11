import express from "express";

import {
  createPaymentOrder,
  verifyPayment,
} from "../controllers/paymentController.js";

import authenticate from "../middlewares/authenticate.js";

const router = express.Router();

router.use(authenticate);

router.post("/create-order", createPaymentOrder);
router.post("/verify", verifyPayment);

export default router;