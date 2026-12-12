import { beforeEach, describe, expect, it, vi } from "vitest";

const txMock = {
  payment: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  booking: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  ticketType: {
    updateMany: vi.fn(),
  },
  bookingItem: {
    updateMany: vi.fn(),
  },
};

vi.mock("../../src/config/database.js", () => ({
  default: {
    payment: {
      findFirst: vi.fn(),
    },
    $transaction: vi.fn(async (callback) => callback(txMock)),
  },
}));

vi.mock("../../src/config/razorpay.js", () => ({
  razorpay: {
    orders: {
      all: vi.fn(),
      fetch: vi.fn(),
      create: vi.fn(),
    },
    payments: {
      fetch: vi.fn(),
    },
  },
  keyId: "rzp_test_mock_key",
}));

vi.mock("../../src/utils/razorpayVerification.js", () => ({
  verifyRazorpaySignature: vi.fn(),
}));

import prisma from "../../src/config/database.js";
import { razorpay } from "../../src/config/razorpay.js";
import { verifyRazorpaySignature } from "../../src/utils/razorpayVerification.js";
import { verifyAndConfirmPayment } from "../../src/services/paymentService.js";

describe("Payment Verification & Booking Confirmation - verifyAndConfirmPayment", () => {
  const bookingId = "11111111-1111-4111-8111-111111111111";
  const userId = "22222222-2222-4222-8222-222222222222";
  const paymentId = "payment-001";
  const razorpayOrderId = "order_test_001";
  const razorpayPaymentId = "pay_test_001";
  const razorpaySignature = "sig_valid_001";
  const futureExpiry = new Date(Date.now() + 10 * 60 * 1000);

  const basePayment = {
    id: paymentId,
    bookingId,
    gatewayOrderId: razorpayOrderId,
    gatewayPaymentId: null,
    amountPaise: 150000n,
    currency: "INR",
    status: "CREATED",
    booking: {
      id: bookingId,
      userId,
      status: "PENDING",
      expiresAt: futureExpiry,
      items: [
        {
          id: "item-1",
          ticketTypeId: "ticket-1",
          quantity: 2,
          status: "PENDING",
        },
      ],
    },
  };

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.$transaction.mockImplementation(async (callback) => callback(txMock));

    prisma.payment.findFirst.mockResolvedValue(basePayment);
    verifyRazorpaySignature.mockReturnValue(true);
    razorpay.payments.fetch.mockResolvedValue({
      id: razorpayPaymentId,
      order_id: razorpayOrderId,
      status: "captured",
      currency: "INR",
      amount: 150000,
    });

    txMock.payment.findUnique.mockResolvedValue(basePayment);
    txMock.booking.findUnique.mockResolvedValue(basePayment.booking);
    txMock.booking.updateMany.mockResolvedValue({ count: 1 });
    txMock.payment.updateMany.mockResolvedValue({ count: 1 });
    txMock.ticketType.updateMany.mockResolvedValue({ count: 1 });
    txMock.bookingItem.updateMany.mockResolvedValue({ count: 1 });
  });

  it("rejects with 404 when payment order is not found", async () => {
    prisma.payment.findFirst.mockResolvedValue(null);

    await expect(
      verifyAndConfirmPayment({
        bookingId,
        userId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      })
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("returns alreadyConfirmed idempotently when payment already succeeded with same paymentId", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      ...basePayment,
      status: "SUCCESS",
      gatewayPaymentId: razorpayPaymentId,
    });

    const result = await verifyAndConfirmPayment({
      bookingId,
      userId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    expect(result).toEqual({
      alreadyConfirmed: true,
      bookingId,
    });
    expect(verifyRazorpaySignature).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("rejects with 409 when payment order already succeeded with a different paymentId", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      ...basePayment,
      status: "SUCCESS",
      gatewayPaymentId: "pay_other_999",
    });

    await expect(
      verifyAndConfirmPayment({
        bookingId,
        userId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects with 400 when Razorpay signature is invalid", async () => {
    verifyRazorpaySignature.mockReturnValue(false);

    await expect(
      verifyAndConfirmPayment({
        bookingId,
        userId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature: "bad_sig",
      })
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(razorpay.payments.fetch).not.toHaveBeenCalled();
  });

  it("rejects with 400 when fetched Razorpay payment amount or status mismatches", async () => {
    razorpay.payments.fetch.mockResolvedValue({
      id: razorpayPaymentId,
      order_id: razorpayOrderId,
      status: "captured",
      currency: "INR",
      amount: 100000,
    });

    await expect(
      verifyAndConfirmPayment({
        bookingId,
        userId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      })
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("confirms payment, transitions booking to CONFIRMED, and moves reservedQuantity to soldQuantity", async () => {
    const result = await verifyAndConfirmPayment({
      bookingId,
      userId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    expect(verifyRazorpaySignature).toHaveBeenCalledWith({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });
    expect(txMock.booking.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: bookingId, status: "PENDING" }),
        data: expect.objectContaining({ status: "CONFIRMED", expiresAt: null }),
      })
    );
    expect(txMock.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: paymentId, status: { in: ["CREATED", "PENDING"] } },
        data: expect.objectContaining({
          status: "SUCCESS",
          gatewayPaymentId: razorpayPaymentId,
        }),
      })
    );
    expect(txMock.ticketType.updateMany).toHaveBeenCalledWith({
      where: { id: "ticket-1", reservedQuantity: { gte: 2 } },
      data: {
        reservedQuantity: { decrement: 2 },
        soldQuantity: { increment: 2 },
      },
    });
    expect(result).toEqual({
      alreadyConfirmed: false,
      bookingId,
    });
  });

  it("rejects with 409 when booking is expired during confirmation transaction", async () => {
    txMock.booking.findUnique.mockResolvedValue({
      ...basePayment.booking,
      expiresAt: new Date(Date.now() - 60 * 1000),
    });

    await expect(
      verifyAndConfirmPayment({
        bookingId,
        userId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      })
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(txMock.ticketType.updateMany).not.toHaveBeenCalled();
  });
});
