import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/config/database.js", () => ({
  default: {
    booking: {
      findFirst: vi.fn(),
    },
    payment: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("../../src/config/razorpay.js", () => ({
  razorpay: {
    orders: {
      all: vi.fn(),
      fetch: vi.fn(),
      create: vi.fn(),
    },
  },
  keyId: "rzp_test_mock_key",
}));

import prisma from "../../src/config/database.js";
import { razorpay } from "../../src/config/razorpay.js";
import { createRazorpayOrder } from "../../src/services/paymentService.js";

describe("Payment Service - Create Razorpay Order", () => {
  const bookingId = "booking-test-001";
  const userId = "user-test-001";

  const booking = {
    id: bookingId,
    bookingReference: "EVT-TEST-001",
    status: "PENDING",
    totalAmountPaise: 150000n,
    currency: "INR",
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  };

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.booking.findFirst.mockResolvedValue(booking);
    prisma.payment.findFirst.mockResolvedValue(null);

    prisma.payment.create.mockResolvedValue({
      id: "local-payment-001",
      bookingId,
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    prisma.payment.update.mockResolvedValue({
      id: "local-payment-001",
      gatewayOrderId: "order_test_001",
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    razorpay.orders.all.mockResolvedValue({
      items: [],
    });

    razorpay.orders.create.mockResolvedValue({
      id: "order_test_001",
      amount: 150000,
      currency: "INR",
    });
  });

  it("creates a Razorpay order when no existing payment attempt exists", async () => {
    const result = await createRazorpayOrder(bookingId, userId);

    expect(prisma.booking.findFirst).toHaveBeenCalled();
    expect(prisma.payment.create).toHaveBeenCalled();
    expect(razorpay.orders.create).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 150000,
        currency: "INR",
        receipt: "local-payment-001",
        notes: expect.objectContaining({
          paymentId: "local-payment-001",
          bookingId,
          bookingReference: "EVT-TEST-001",
        }),
      })
    );

    expect(result.razorpayOrder).toEqual({
      id: "order_test_001",
      amount: 150000,
      currency: "INR",
    });

    expect(result.payment.amountPaise).toBe("150000");
  });

  it("reuses an existing usable Razorpay order for the same booking", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      id: "local-payment-existing",
      bookingId,
      gateway: "RAZORPAY",
      gatewayOrderId: "order_existing_001",
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    razorpay.orders.fetch.mockResolvedValue({
      id: "order_existing_001",
      amount: 150000,
      currency: "INR",
      receipt: "EVT-TEST-001",
      status: "created",
      notes: {
        bookingId,
        bookingReference: "EVT-TEST-001",
      },
    });

    razorpay.orders.create.mockClear();

    const result = await createRazorpayOrder(bookingId, userId);

    expect(razorpay.orders.create).not.toHaveBeenCalled();
    expect(prisma.payment.create).not.toHaveBeenCalled();
    expect(result.razorpayOrder.id).toBe("order_existing_001");
    expect(result.payment.id).toBe("local-payment-existing");
  });

  it("rejects an existing Razorpay order that is already paid", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      id: "local-payment-existing",
      bookingId,
      gateway: "RAZORPAY",
      gatewayOrderId: "order_existing_001",
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    razorpay.orders.fetch.mockResolvedValue({
      id: "order_existing_001",
      amount: 150000,
      currency: "INR",
      receipt: "EVT-TEST-001",
      status: "paid",
      notes: { bookingId, bookingReference: "EVT-TEST-001" },
    });

    await expect(createRazorpayOrder(bookingId, userId)).rejects.toThrow();
    expect(razorpay.orders.create).not.toHaveBeenCalled();
  });

  it("rejects an existing Razorpay order with mismatched amount", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      id: "local-payment-existing",
      bookingId,
      gateway: "RAZORPAY",
      gatewayOrderId: "order_existing_001",
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    razorpay.orders.fetch.mockResolvedValue({
      id: "order_existing_001",
      amount: 100000,
      currency: "INR",
      receipt: "EVT-TEST-001",
      status: "created",
      notes: { bookingId, bookingReference: "EVT-TEST-001" },
    });

    await expect(createRazorpayOrder(bookingId, userId)).rejects.toThrow();
    expect(razorpay.orders.create).not.toHaveBeenCalled();
  });

  it("does not create another order when fetching an existing order fails", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      id: "local-payment-existing",
      bookingId,
      gateway: "RAZORPAY",
      gatewayOrderId: "order_existing_001",
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    razorpay.orders.fetch.mockRejectedValue(
      new Error("Simulated Razorpay API failure")
    );

    await expect(createRazorpayOrder(bookingId, userId)).rejects.toThrow();
    expect(razorpay.orders.create).not.toHaveBeenCalled();
  });

  it("marks an unusable existing payment attempt as failed before creating a replacement", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      id: "local-payment-existing",
      bookingId,
      gateway: "RAZORPAY",
      gatewayOrderId: "order_existing_001",
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    razorpay.orders.fetch.mockResolvedValue({
      id: "order_existing_001",
      amount: 150000,
      currency: "INR",
      receipt: "EVT-TEST-001",
      status: "cancelled",
      notes: { bookingId, bookingReference: "EVT-TEST-001" },
    });

    await createRazorpayOrder(bookingId, userId);

    expect(prisma.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "local-payment-existing" },
        data: expect.objectContaining({ status: "FAILED" }),
      })
    );

    expect(prisma.payment.create).toHaveBeenCalledTimes(1);
    expect(razorpay.orders.create).toHaveBeenCalledTimes(1);
  });

  it("rejects when an active payment is still being initialized", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      id: "local-payment-initializing",
      bookingId,
      gateway: "RAZORPAY",
      gatewayOrderId: null,
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    await expect(
      createRazorpayOrder(bookingId, userId)
    ).rejects.toThrow(
      "The payment order is still being verified. Please try again shortly."
    );

    expect(prisma.payment.create).not.toHaveBeenCalled();
    expect(razorpay.orders.create).not.toHaveBeenCalled();
  });

  it("handles a concurrent payment creation conflict when another active attempt exists", async () => {
    const uniqueError = Object.assign(
      new Error("Unique constraint failed"),
      { code: "P2002" }
    );

    prisma.payment.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "concurrent-payment-001",
      });

    prisma.payment.create.mockRejectedValue(uniqueError);

    await expect(
      createRazorpayOrder(bookingId, userId)
    ).rejects.toThrow(
      "A payment order is currently being initialized. Please try again shortly."
    );

    expect(prisma.payment.findFirst).toHaveBeenCalledTimes(2);
    expect(razorpay.orders.create).not.toHaveBeenCalled();
  });

  it("rethrows a unique constraint error when no active payment exists", async () => {
    const uniqueError = Object.assign(
      new Error("Unique constraint failed"),
      { code: "P2002" }
    );

    prisma.payment.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    prisma.payment.create.mockRejectedValue(uniqueError);

    await expect(
      createRazorpayOrder(bookingId, userId)
    ).rejects.toThrow("Unique constraint failed");

    expect(prisma.payment.findFirst).toHaveBeenCalledTimes(2);
    expect(razorpay.orders.create).not.toHaveBeenCalled();
  });

  it("recovers an order when an existing active payment has no gatewayOrderId", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      id: "local-payment-initializing",
      bookingId,
      gateway: "RAZORPAY",
      gatewayOrderId: null,
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    razorpay.orders.all.mockResolvedValue({
      items: [
        {
          id: "order_recovered_001",
          amount: 150000,
          currency: "INR",
          receipt: "local-payment-initializing",
          status: "created",
          notes: {
            paymentId: "local-payment-initializing",
            bookingId,
            bookingReference: "EVT-TEST-001",
          },
        },
      ],
    });

    razorpay.orders.fetch.mockResolvedValue({
      id: "order_recovered_001",
      amount: 150000,
      currency: "INR",
      receipt: "local-payment-initializing",
      status: "created",
      notes: {
        paymentId: "local-payment-initializing",
        bookingId,
        bookingReference: "EVT-TEST-001",
      },
    });

    const result = await createRazorpayOrder(bookingId, userId);

    expect(razorpay.orders.all).toHaveBeenCalledWith({
      receipt: "local-payment-initializing",
      count: 10,
    });
    expect(prisma.payment.update).toHaveBeenCalledWith({
      where: { id: "local-payment-initializing" },
      data: { gatewayOrderId: "order_recovered_001" },
    });
    expect(razorpay.orders.create).not.toHaveBeenCalled();
    expect(result.razorpayOrder.id).toBe("order_recovered_001");
    expect(result.payment.gatewayOrderId).toBe("order_recovered_001");
  });

  it("recovers an order via lookup when razorpay.orders.create fails", async () => {
    razorpay.orders.create.mockRejectedValue(new Error("Razorpay timeout"));
    razorpay.orders.all.mockResolvedValue({
      items: [
        {
          id: "order_recovered_after_create_fail",
          amount: 150000,
          currency: "INR",
          receipt: "local-payment-001",
          status: "created",
          notes: {
            paymentId: "local-payment-001",
            bookingId,
            bookingReference: "EVT-TEST-001",
          },
        },
      ],
    });

    prisma.payment.update.mockResolvedValue({
      id: "local-payment-001",
      gatewayOrderId: "order_recovered_after_create_fail",
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    const result = await createRazorpayOrder(bookingId, userId);

    expect(razorpay.orders.all).toHaveBeenCalledWith({
      receipt: "local-payment-001",
      count: 10,
    });
    expect(prisma.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "local-payment-001" },
        data: { gatewayOrderId: "order_recovered_after_create_fail" },
      })
    );
    expect(result.razorpayOrder.id).toBe("order_recovered_after_create_fail");
  });

  it("leaves payment active and does not mark FAILED when order creation fails and recovery finds no order", async () => {
    razorpay.orders.create.mockRejectedValue(new Error("Razorpay create failed"));
    razorpay.orders.all.mockResolvedValue({ items: [] });

    await expect(createRazorpayOrder(bookingId, userId)).rejects.toThrow(
      "Unable to initiate payment. Please try again."
    );

    expect(prisma.payment.update).not.toHaveBeenCalled();
  });

  it("leaves payment active when recovery lookup itself fails", async () => {
    razorpay.orders.create.mockRejectedValue(new Error("Razorpay create failed"));
    razorpay.orders.all.mockRejectedValue(new Error("Razorpay list failed"));

    await expect(createRazorpayOrder(bookingId, userId)).rejects.toThrow(
      "Unable to initiate payment. Please try again."
    );

    expect(prisma.payment.update).not.toHaveBeenCalled();
  });

  it("does not mark payment FAILED when saving a recovered order ID fails", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      id: "local-payment-initializing",
      bookingId,
      gateway: "RAZORPAY",
      gatewayOrderId: null,
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    razorpay.orders.all.mockResolvedValue({
      items: [
        {
          id: "order_recovered_001",
          amount: 150000,
          currency: "INR",
          receipt: "local-payment-initializing",
          status: "created",
          notes: {
            paymentId: "local-payment-initializing",
            bookingId,
            bookingReference: "EVT-TEST-001",
          },
        },
      ],
    });

    prisma.payment.update.mockRejectedValue(new Error("DB write failed"));

    await expect(createRazorpayOrder(bookingId, userId)).rejects.toThrow(
      "The payment order was found but could not be saved. Please try again shortly."
    );

    expect(prisma.payment.update).toHaveBeenCalledTimes(1);
    expect(prisma.payment.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "FAILED" }),
      })
    );
  });

  it("rejects a recovered order with mismatched payment or booking details", async () => {
    prisma.payment.findFirst.mockResolvedValue({
      id: "local-payment-initializing",
      bookingId,
      gateway: "RAZORPAY",
      gatewayOrderId: null,
      amountPaise: 150000n,
      currency: "INR",
      status: "CREATED",
    });

    razorpay.orders.all.mockResolvedValue({
      items: [
        {
          id: "order_mismatched_001",
          amount: 150000,
          currency: "INR",
          receipt: "local-payment-initializing",
          status: "created",
          notes: {
            paymentId: "local-payment-initializing",
            bookingId: "different-booking-id",
            bookingReference: "EVT-TEST-001",
          },
        },
      ],
    });

    await expect(createRazorpayOrder(bookingId, userId)).rejects.toThrow(
      "The payment order is still being verified. Please try again shortly."
    );

    expect(prisma.payment.update).not.toHaveBeenCalled();
  });

});
