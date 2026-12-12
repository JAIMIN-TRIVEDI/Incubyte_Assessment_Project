import { beforeEach, describe, expect, it, vi } from "vitest";

const txMock = {
  booking: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  payment: {
    findFirst: vi.fn(),
  },
  paymentRefund: {
    findFirst: vi.fn(),
    create: vi.fn(),
  },
  bookingItem: {
    findMany: vi.fn(),
    updateMany: vi.fn(),
  },
  ticketType: {
    updateMany: vi.fn(),
  },
};

vi.mock("../../src/config/database.js", () => ({
  default: {
    $transaction: vi.fn(async (callback) => callback(txMock)),
  },
}));

import prisma from "../../src/config/database.js";
import { cancelUserBooking } from "../../src/services/bookingCancellationService.js";

describe("Booking Cancellation Service - cancelUserBooking", () => {
  const validBookingId = "11111111-1111-4111-8111-111111111111";
  const userId = "22222222-2222-4222-8222-222222222222";
  const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const futureExpiry = new Date(Date.now() + 10 * 60 * 1000);

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.$transaction.mockImplementation(async (callback) => callback(txMock));

    txMock.booking.findUnique.mockResolvedValue({
      id: validBookingId,
      userId,
      bookingReference: "EVT-TEST-001",
      status: "PENDING",
      expiresAt: futureExpiry,
      items: [
        {
          id: "item-1",
          ticketTypeId: "ticket-1",
          quantity: 2,
          status: "PENDING",
          event: { id: "event-1", startDatetime: futureDate },
        },
        {
          id: "item-2",
          ticketTypeId: "ticket-2",
          quantity: 1,
          status: "PENDING",
          event: { id: "event-2", startDatetime: futureDate },
        },
      ],
    });

    txMock.payment.findFirst.mockResolvedValue(null);
    txMock.paymentRefund.findFirst.mockResolvedValue(null);
    txMock.paymentRefund.create.mockResolvedValue({ id: "refund-1", status: "PENDING" });
    txMock.booking.updateMany.mockResolvedValue({ count: 1 });
    txMock.ticketType.updateMany.mockResolvedValue({ count: 1 });
    txMock.bookingItem.updateMany.mockResolvedValue({ count: 2 });
  });

  it("cancels an unpaid pending booking and restores inventory for multiple items/events", async () => {
    const result = await cancelUserBooking(validBookingId, userId);

    expect(txMock.booking.updateMany).toHaveBeenCalledWith({
      where: {
        id: validBookingId,
        userId,
        status: "PENDING",
      },
      data: {
        status: "CANCELLED",
      },
    });

    expect(txMock.ticketType.updateMany).toHaveBeenCalledTimes(2);
    expect(txMock.ticketType.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: "ticket-1",
        reservedQuantity: { gte: 2 },
      },
      data: {
        reservedQuantity: { decrement: 2 },
      },
    });
    expect(txMock.ticketType.updateMany).toHaveBeenNthCalledWith(2, {
      where: {
        id: "ticket-2",
        reservedQuantity: { gte: 1 },
      },
      data: {
        reservedQuantity: { decrement: 1 },
      },
    });

    expect(txMock.bookingItem.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { bookingId: validBookingId, status: "PENDING" },
        data: expect.objectContaining({ status: "CANCELLED" }),
      })
    );

    expect(result).toEqual({
      id: validBookingId,
      bookingReference: "EVT-TEST-001",
      status: "CANCELLED",
      restoredItemCount: 2,
      refundStatus: null,
    });
  });

  it("rejects invalid booking IDs with 400", async () => {
    await expect(cancelUserBooking("not-a-uuid", userId)).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("rejects nonexistent bookings with 404", async () => {
    txMock.booking.findUnique.mockResolvedValue(null);

    await expect(cancelUserBooking(validBookingId, userId)).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(txMock.ticketType.updateMany).not.toHaveBeenCalled();
  });

  it("rejects ownership violation with 403", async () => {
    txMock.booking.findUnique.mockResolvedValue({
      id: validBookingId,
      userId: "other-user-id",
      bookingReference: "EVT-TEST-001",
      status: "PENDING",
      expiresAt: futureExpiry,
      items: [],
    });

    await expect(cancelUserBooking(validBookingId, userId)).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(txMock.booking.updateMany).not.toHaveBeenCalled();
    expect(txMock.ticketType.updateMany).not.toHaveBeenCalled();
  });

  it("rejects cancellation after an event has started", async () => {
    const pastDate = new Date(Date.now() - 60 * 1000);
    txMock.booking.findUnique.mockResolvedValue({
      id: validBookingId,
      userId,
      bookingReference: "EVT-TEST-001",
      status: "PENDING",
      expiresAt: futureExpiry,
      items: [
        {
          id: "item-1",
          ticketTypeId: "ticket-1",
          quantity: 1,
          status: "PENDING",
          event: { id: "event-1", startDatetime: pastDate },
        },
      ],
    });

    await expect(cancelUserBooking(validBookingId, userId)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(txMock.booking.updateMany).not.toHaveBeenCalled();
  });

  it("rejects duplicate cancellation of an already-cancelled booking", async () => {
    txMock.booking.findUnique.mockResolvedValue({
      id: validBookingId,
      userId,
      bookingReference: "EVT-TEST-001",
      status: "CANCELLED",
      expiresAt: futureExpiry,
      items: [],
    });

    await expect(cancelUserBooking(validBookingId, userId)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(txMock.ticketType.updateMany).not.toHaveBeenCalled();
  });

  it("rejects cancellation of an expired booking without restoring inventory", async () => {
    txMock.booking.findUnique.mockResolvedValue({
      id: validBookingId,
      userId,
      bookingReference: "EVT-TEST-001",
      status: "EXPIRED",
      expiresAt: new Date(Date.now() - 60 * 1000),
      items: [],
    });

    await expect(cancelUserBooking(validBookingId, userId)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(txMock.ticketType.updateMany).not.toHaveBeenCalled();
  });

  it("cancels a CONFIRMED booking before event start, restores soldQuantity, and records a PENDING refund", async () => {
    txMock.booking.findUnique.mockResolvedValue({
      id: validBookingId,
      userId,
      bookingReference: "EVT-TEST-001",
      status: "CONFIRMED",
      expiresAt: null,
      items: [
        {
          id: "item-1",
          ticketTypeId: "ticket-1",
          quantity: 2,
          status: "CONFIRMED",
          event: { id: "event-1", startDatetime: futureDate, startAt: futureDate },
        },
      ],
    });

    txMock.payment.findFirst.mockResolvedValue({
      id: "payment-1",
      status: "SUCCESS",
      amountPaise: 150000n,
    });

    const result = await cancelUserBooking(validBookingId, userId);

    expect(txMock.booking.updateMany).toHaveBeenCalledWith({
      where: {
        id: validBookingId,
        userId,
        status: "CONFIRMED",
      },
      data: {
        status: "CANCELLED",
      },
    });
    expect(txMock.ticketType.updateMany).toHaveBeenCalledWith({
      where: {
        id: "ticket-1",
        soldQuantity: { gte: 2 },
      },
      data: {
        soldQuantity: { decrement: 2 },
      },
    });
    expect(txMock.paymentRefund.create).toHaveBeenCalledWith({
      data: {
        paymentId: "payment-1",
        status: "PENDING",
        amountPaise: 150000n,
        reason: "Customer cancelled confirmed booking.",
      },
    });
    expect(result).toEqual({
      id: validBookingId,
      bookingReference: "EVT-TEST-001",
      status: "CANCELLED",
      restoredItemCount: 1,
      refundStatus: "PENDING",
    });
  });

  it("safely rejects pending booking when a captured/paid payment record exists", async () => {
    txMock.payment.findFirst.mockResolvedValue({
      id: "payment-1",
      status: "CAPTURED",
    });

    await expect(cancelUserBooking(validBookingId, userId)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(txMock.booking.updateMany).not.toHaveBeenCalled();
    expect(txMock.ticketType.updateMany).not.toHaveBeenCalled();
  });

  it("prevents duplicate inventory restoration on concurrent cancellation", async () => {
    txMock.booking.updateMany.mockResolvedValue({ count: 0 });

    await expect(cancelUserBooking(validBookingId, userId)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(txMock.ticketType.updateMany).not.toHaveBeenCalled();
  });
});
