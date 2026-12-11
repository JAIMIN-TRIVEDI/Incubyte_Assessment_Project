
import prisma from "../config/database.js";
import { confirmPaymentFromWebhook } from "./paymentService.js";

const RETRY_DELAYS_MS = [
  10 * 1000,
  30 * 1000,
  2 * 60 * 1000,
  5 * 60 * 1000,
];

export async function processWebhookEvent(eventId) {
  const claimed = await prisma.webhookEvent.updateMany({
    where: {
      eventId,
      status: { in: ["RECEIVED", "FAILED"] },
      attempts: { lt: 5 },
    },
    data: {
      status: "PROCESSING",
      processingStartedAt: new Date(),
      nextRetryAt: null,
      attempts: { increment: 1 },
      lastError: null,
    },
  });

  if (claimed.count !== 1) {
    return false;
  }

  let event;

  try {
    event = await prisma.webhookEvent.findUnique({
      where: { eventId },
    });

    if (!event) {
      throw new Error("Webhook event not found.");
    }

    if (event.eventType === "payment.failed") {
      if (!event.gatewayOrderId || !event.gatewayPaymentId) {
        throw new Error("Failed payment identifiers are missing.");
      }

      const payment = await prisma.payment.findFirst({
        where: {
          gatewayOrderId: event.gatewayOrderId,
          gateway: "RAZORPAY",
        },
        select: {
          id: true,
          status: true,
        },
      });

      if (!payment) {
        throw new Error("No local payment found for this failed payment event.");
      }

      console.log(
        `[Webhook Processor] Payment attempt failed for order ${event.gatewayOrderId}. The order remains eligible for retry.`
      );
    }

    if (event.eventType === "payment.captured") {
      if (!event.gatewayOrderId || !event.gatewayPaymentId) {
        throw new Error("Captured payment identifiers are missing.");
      }

      await confirmPaymentFromWebhook({
        razorpayOrderId: event.gatewayOrderId,
        razorpayPaymentId: event.gatewayPaymentId,
      });
    }

    await prisma.webhookEvent.update({
      where: { eventId },
      data: {
        status: "PROCESSED",
        processingStartedAt: null,
        nextRetryAt: null,
        processedAt: new Date(),
        lastError: null,
      },
    });

    return true;
  } catch (error) {
    console.error(`[Webhook Processor] Event ${eventId} failed:`, error);

    const retryDelay = event
      ? RETRY_DELAYS_MS[event.attempts - 1]
      : null;

    await prisma.webhookEvent.update({
      where: { eventId },
      data: {
        status: "FAILED",
        processingStartedAt: null,
        nextRetryAt: retryDelay
          ? new Date(Date.now() + retryDelay)
          : null,
        lastError: String(error.message).slice(0, 2000),
      },
    });

    return false;
  }
}
