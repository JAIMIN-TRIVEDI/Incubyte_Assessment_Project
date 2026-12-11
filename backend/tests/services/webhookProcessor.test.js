import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/config/database.js", () => ({
  default: {
    webhookEvent: {
      updateMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    payment: {
      findFirst: vi.fn(),
    },
  },
}));

vi.mock("../../src/services/paymentService.js", () => ({
  confirmPaymentFromWebhook: vi.fn(),
}));

import prisma from "../../src/config/database.js";
import { confirmPaymentFromWebhook } from "../../src/services/paymentService.js";
import { processWebhookEvent } from "../../src/services/webhookProcessor.js";

describe("Webhook Processor", () => {
  const eventId = "test-webhook-event-001";

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.webhookEvent.updateMany.mockResolvedValue({ count: 1 });
    prisma.webhookEvent.update.mockResolvedValue({});
  });

  it("processes payment.failed without marking the local payment as failed", async () => {
    prisma.webhookEvent.findUnique.mockResolvedValue({
      eventId,
      eventType: "payment.failed",
      gatewayOrderId: "order_test_001",
      gatewayPaymentId: "pay_test_001",
      attempts: 1,
    });

    prisma.payment.findFirst.mockResolvedValue({
      id: "local-payment-001",
      status: "CREATED",
    });

    const result = await processWebhookEvent(eventId);

    expect(result).toBe(true);

    expect(prisma.payment.findFirst).toHaveBeenCalledWith({
      where: {
        gatewayOrderId: "order_test_001",
        gateway: "RAZORPAY",
      },
      select: {
        id: true,
        status: true,
      },
    });

    expect(prisma.webhookEvent.update).toHaveBeenLastCalledWith({
      where: { eventId },
      data: expect.objectContaining({
        status: "PROCESSED",
        processedAt: expect.any(Date),
      }),
    });
  });

  it("confirms a captured payment through the payment service", async () => {
    prisma.webhookEvent.findUnique.mockResolvedValue({
      eventId,
      eventType: "payment.captured",
      gatewayOrderId: "order_test_002",
      gatewayPaymentId: "pay_test_002",
      attempts: 1,
    });

    confirmPaymentFromWebhook.mockResolvedValue({
      alreadyConfirmed: false,
    });

    const result = await processWebhookEvent(eventId);

    expect(result).toBe(true);

    expect(confirmPaymentFromWebhook).toHaveBeenCalledWith({
      razorpayOrderId: "order_test_002",
      razorpayPaymentId: "pay_test_002",
    });
  });

  it("does not process an event that another worker has already claimed", async () => {
    prisma.webhookEvent.updateMany.mockResolvedValue({ count: 0 });

    const result = await processWebhookEvent(eventId);

    expect(result).toBe(false);
    expect(prisma.webhookEvent.findUnique).not.toHaveBeenCalled();
    expect(prisma.webhookEvent.update).not.toHaveBeenCalled();
  });

  it("rejects a failed payment event with missing identifiers", async () => {
    prisma.webhookEvent.findUnique.mockResolvedValue({
      eventId,
      eventType: "payment.failed",
      gatewayOrderId: null,
      gatewayPaymentId: "pay_test_003",
      attempts: 1,
    });

    const result = await processWebhookEvent(eventId);

    expect(result).toBe(false);
    expect(prisma.payment.findFirst).not.toHaveBeenCalled();

    expect(prisma.webhookEvent.update).toHaveBeenLastCalledWith({
      where: { eventId },
      data: expect.objectContaining({
        status: "FAILED",
        lastError: "Failed payment identifiers are missing.",
        nextRetryAt: expect.any(Date),
      }),
    });
  });

  it("records failure when no matching local payment exists", async () => {
    prisma.webhookEvent.findUnique.mockResolvedValue({
      eventId,
      eventType: "payment.failed",
      gatewayOrderId: "order_unknown",
      gatewayPaymentId: "pay_unknown",
      attempts: 1,
    });

    prisma.payment.findFirst.mockResolvedValue(null);

    const result = await processWebhookEvent(eventId);

    expect(result).toBe(false);

    expect(prisma.webhookEvent.update).toHaveBeenLastCalledWith({
      where: { eventId },
      data: expect.objectContaining({
        status: "FAILED",
        lastError: "No local payment found for this failed payment event.",
        nextRetryAt: expect.any(Date),
      }),
    });
  });

  it("schedules the first retry after 10 seconds", async () => {
    const fixedTime = new Date("2026-12-11T15:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(fixedTime);

    prisma.webhookEvent.findUnique.mockResolvedValue({
      eventId,
      eventType: "payment.captured",
      gatewayOrderId: null,
      gatewayPaymentId: null,
      attempts: 1,
    });

    const result = await processWebhookEvent(eventId);

    expect(result).toBe(false);

    expect(prisma.webhookEvent.update).toHaveBeenLastCalledWith({
      where: { eventId },
      data: expect.objectContaining({
        status: "FAILED",
        nextRetryAt: new Date(fixedTime.getTime() + 10_000),
      }),
    });

    vi.useRealTimers();
  });

  it("rejects a captured payment event with missing identifiers", async () => {
    prisma.webhookEvent.findUnique.mockResolvedValue({
      eventId,
      eventType: "payment.captured",
      gatewayOrderId: null,
      gatewayPaymentId: "pay_test_004",
      attempts: 1,
    });

    const result = await processWebhookEvent(eventId);

    expect(result).toBe(false);
    expect(confirmPaymentFromWebhook).not.toHaveBeenCalled();

    expect(prisma.webhookEvent.update).toHaveBeenLastCalledWith({
      where: { eventId },
      data: expect.objectContaining({
        status: "FAILED",
        lastError: "Captured payment identifiers are missing.",
        nextRetryAt: expect.any(Date),
      }),
    });
  });
});

