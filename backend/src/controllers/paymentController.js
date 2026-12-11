import { createRazorpayOrder,
    verifyAndConfirmPayment,
 } from "../services/paymentService.js";

export async function createPaymentOrder(req, res, next) {
  try {
    const { bookingId } = req.body;

    if (
      typeof bookingId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid booking ID is required.",
      });
    }

    const result = await createRazorpayOrder(bookingId, req.user.id);

    return res.status(201).json({
      success: true,
      message: "Payment order created successfully.",
      data: {
        ...result,
        keyId: process.env.RAZORPAY_KEY_ID,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyPayment(req, res, next) {
  try {
    const {
      bookingId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    if (
      typeof bookingId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId) ||
      typeof razorpay_order_id !== "string" ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid payment verification details are required.",
      });
    }

    const result = await verifyAndConfirmPayment({
      bookingId,
      userId: req.user.id,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    return res.status(200).json({
      success: true,
      message: result.alreadyConfirmed
        ? "Payment was already verified."
        : "Payment verified and booking confirmed.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}