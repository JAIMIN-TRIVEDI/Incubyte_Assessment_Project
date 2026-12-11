import crypto from "crypto";

export function verifyRazorpaySignature({
  orderId,
  paymentId,
  signature,
}) {
  if (
    !orderId ||
    !paymentId ||
    !signature ||
    typeof orderId !== "string" ||
    typeof paymentId !== "string" ||
    typeof signature !== "string"
  ) {
    return false;
  }

  const secret = process.env.RAZORPAY_KEY_SECRET;

  if (!secret) {
    throw new Error("Razorpay secret is not configured.");
  }

  const generatedSignature = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  // Reject malformed signatures before timing-safe comparison.
  if (
    !/^[a-f0-9]{64}$/i.test(signature) ||
    generatedSignature.length !== signature.length
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(generatedSignature, "hex"),
    Buffer.from(signature, "hex")
  );
}