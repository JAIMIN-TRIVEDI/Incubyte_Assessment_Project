import { beforeEach, describe, expect, it, vi } from "vitest";

const txMock = {
  booking: {
    findMany: vi.fn(),
    updateMany: vi.fn(),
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
import { expirePendingBookings } from "../../src/services/bookingExpiryService.js";

describe("Booking Expiry Service - expirePendingBookings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    prisma.$transaction.mockImplementation(async (callback) => callback(txMock));

    txMock.booking.findMany.mockResolvedValue([]);
    txMock.booking.updateMany.mockResolvedValue({ count: 1 });
    txMock.bookingItem.findMany.mockResolvedValue([]);
    txMock.ticketType.updateMany.mockResolvedValue({ count: 1 });
    txMock.bookingItem.updateMany.mockResolvedValue({ count: 0 });
  });

  it("queries only PENDING bookings with expiresAt <= now and returns 0 when none are expired", async () => {
    const expiredCount = await expirePendingBookings();

    expect(expiredCount).toBe(0);
    expect(txMock.booking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "PENDING",
          expiresAt: { lte: expect.any(Date) },
        },
        take: 100,
      })
    );
    expect(txMock.booking.updateMany).not.toHaveBeenCalled();
    expect(txMock.ticketType.updateMany).not.toHaveBeenCalled();
  });

  it("expires a pending booking, releases reserved inventory for multiple items, and marks items CANCELLED", async () => {
    txMock.booking.findMany.mockResolvedValue([{ id: "booking-1" }]);
    txMock.bookingItem.findMany.mockResolvedValue([
      { id: "item-1", ticketTypeId: "ticket-1", quantity: 2 },
      { id: "item-2", ticketTypeId: "ticket-2", quantity: 3 },
    ]);

    const expiredCount = await expirePendingBookings();

    expect(expiredCount).toBe(1);
    expect(txMock.booking.updateMany).toHaveBeenCalledWith({
      where: {
        id: "booking-1",
        status: "PENDING",
        expiresAt: { lte: expect.any(Date) },
      },
      data: { status: "EXPIRED" },
    });

    expect(txMock.ticketType.updateMany).toHaveBeenCalledTimes(2);
    expect(txMock.ticketType.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: "ticket-1", reservedQuantity: { gte: 2 } },
      data: { reservedQuantity: { decrement: 2 } },
    });
    expect(txMock.ticketType.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: "ticket-2", reservedQuantity: { gte: 3 } },
      data: { reservedQuantity: { decrement: 3 } },
    });

    expect(txMock.bookingItem.updateMany).toHaveBeenCalledWith({
      where: { bookingId: "booking-1", status: "PENDING" },
      data: {
        status: "CANCELLED",
        cancelledAt: expect.any(Date),
        cancellationReason: "Booking expired before payment confirmation.",
      },
    });
  });

  it("skips inventory release when a booking was already claimed by a concurrent run", async () => {
    txMock.booking.findMany.mockResolvedValue([{ id: "booking-1" }]);
    txMock.booking.updateMany.mockResolvedValue({ count: 0 });

    const expiredCount = await expirePendingBookings();

    expect(expiredCount).toBe(0);
    expect(txMock.bookingItem.findMany).not.toHaveBeenCalled();
    expect(txMock.ticketType.updateMany).not.toHaveBeenCalled();
    expect(txMock.bookingItem.updateMany).not.toHaveBeenCalled();
  });

  it("handles repeated execution without double-releasing inventory", async () => {
    txMock.booking.findMany
      .mockResolvedValueOnce([{ id: "booking-1" }])
      .mockResolvedValueOnce([]);
    txMock.bookingItem.findMany.mockResolvedValue([
      { id: "item-1", ticketTypeId: "ticket-1", quantity: 1 },
    ]);

    const firstRun = await expirePendingBookings();
    const secondRun = await expirePendingBookings();

    expect(firstRun).toBe(1);
    expect(secondRun).toBe(0);
    expect(txMock.ticketType.updateMany).toHaveBeenCalledTimes(1);
  });

  it("throws when inventory release fails so the transaction rolls back", async () => {
    txMock.booking.findMany.mockResolvedValue([{ id: "booking-1" }]);
    txMock.bookingItem.findMany.mockResolvedValue([
      { id: "item-1", ticketTypeId: "ticket-1", quantity: 5 },
    ]);
    txMock.ticketType.updateMany.mockResolvedValue({ count: 0 });

    await expect(expirePendingBookings()).rejects.toThrow(
      "Inventory release failed for ticket type ticket-1"
    );
    expect(txMock.bookingItem.updateMany).not.toHaveBeenCalled();
  });

  it("uses Serializable transaction isolation", async () => {
    await expirePendingBookings();

    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        isolationLevel: "Serializable",
      })
    );
  });
});
