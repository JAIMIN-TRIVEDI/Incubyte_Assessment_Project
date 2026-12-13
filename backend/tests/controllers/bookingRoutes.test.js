import http from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const txMock = {
  ticketType: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  booking: {
    create: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  bookingItem: {
    updateMany: vi.fn(),
  },
  payment: {
    findFirst: vi.fn(),
  },
  paymentRefund: {
    findFirst: vi.fn(),
    create: vi.fn(),
  },
};

vi.mock("../../src/config/database.js", () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    booking: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
    ticketType: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(async (arg) =>
      Array.isArray(arg) ? Promise.all(arg) : arg(txMock)
    ),
  },
}));

vi.mock("../../src/utils/jwt.js", () => ({
  verifyToken: vi.fn(),
  signToken: vi.fn(),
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
import { verifyToken } from "../../src/utils/jwt.js";
import app from "../../src/app.js";

describe("Booking Routes HTTP Integration (POST /api/bookings & DELETE /api/bookings/:bookingId)", () => {
  let server;
  let baseUrl;

  const userId = "22222222-2222-4222-8222-222222222222";
  const otherUserId = "33333333-3333-4333-8333-333333333333";
  const validBookingId = "11111111-1111-4111-8111-111111111111";
  const ticketTypeId1 = "44444444-4444-4444-8444-444444444444";
  const ticketTypeId2 = "55555555-5555-4555-8555-555555555555";
  const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const futureExpiry = new Date(Date.now() + 10 * 60 * 1000);

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.$transaction.mockImplementation(async (arg) =>
      Array.isArray(arg) ? Promise.all(arg) : arg(txMock)
    );

    verifyToken.mockReturnValue({ id: userId });
    prisma.user.findUnique.mockResolvedValue({
      id: userId,
      email: "customer@example.com",
      name: "Test Customer",
      role: "CUSTOMER",
      status: "ACTIVE",
    });
  });

  async function request(method, path, { body, auth = true } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (auth) {
      headers.Cookie = "token=valid-test-token";
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  describe("POST /api/bookings", () => {
    it("rejects unauthenticated requests with 401", async () => {
      const res = await request("POST", "/api/bookings", {
        auth: false,
        body: { items: [{ ticketTypeId: ticketTypeId1, quantity: 1 }] },
      });
      expect(res.status).toBe(401);
      expect(res.data.success).toBe(false);
    });

    it("rejects invalid or missing ticket quantities with 400", async () => {
      const res = await request("POST", "/api/bookings", {
        body: { items: [{ ticketTypeId: ticketTypeId1, quantity: 0 }] },
      });
      expect(res.status).toBe(400);
      expect(res.data.success).toBe(false);
    });

    it("rejects nonexistent ticket type with 404", async () => {
      txMock.ticketType.findUnique.mockResolvedValue(null);

      const res = await request("POST", "/api/bookings", {
        body: { items: [{ ticketTypeId: ticketTypeId1, quantity: 1 }] },
      });
      expect(res.status).toBe(404);
    });

    it("rejects booking when event has already started with 400", async () => {
      txMock.ticketType.findUnique.mockResolvedValue({
        id: ticketTypeId1,
        name: "VIP",
        pricePaise: 50000n,
        totalQuantity: 100,
        soldQuantity: 0,
        reservedQuantity: 0,
        isActive: true,
        event: {
          id: "event-1",
          title: "Past Event",
          status: "PUBLISHED",
          startAt: new Date(Date.now() - 60 * 1000),
        },
      });

      const res = await request("POST", "/api/bookings", {
        body: { items: [{ ticketTypeId: ticketTypeId1, quantity: 1 }] },
      });
      expect(res.status).toBe(400);
    });

    it("rejects booking when availability is insufficient with 409", async () => {
      txMock.ticketType.findUnique.mockResolvedValue({
        id: ticketTypeId1,
        name: "VIP",
        pricePaise: 50000n,
        totalQuantity: 10,
        soldQuantity: 8,
        reservedQuantity: 1,
        isActive: true,
        event: {
          id: "event-1",
          title: "Live Event",
          status: "PUBLISHED",
          startAt: futureDate,
        },
      });
      txMock.ticketType.updateMany.mockResolvedValue({ count: 0 });

      const res = await request("POST", "/api/bookings", {
        body: { items: [{ ticketTypeId: ticketTypeId1, quantity: 2 }] },
      });
      expect(res.status).toBe(409);
      expect(txMock.booking.create).not.toHaveBeenCalled();
    });

    it("creates a valid authenticated booking with multiple ticket items", async () => {
      txMock.ticketType.findUnique
        .mockResolvedValueOnce({
          id: ticketTypeId1,
          name: "VIP",
          pricePaise: 50000n,
          totalQuantity: 100,
          soldQuantity: 0,
          reservedQuantity: 0,
          isActive: true,
          event: {
            id: "event-1",
            title: "Concert A",
            status: "PUBLISHED",
            startDatetime: futureDate,
          },
        })
        .mockResolvedValueOnce({
          id: ticketTypeId2,
          name: "GA",
          pricePaise: 20000n,
          totalQuantity: 100,
          soldQuantity: 0,
          reservedQuantity: 0,
          isActive: true,
          event: {
            id: "event-2",
            title: "Concert B",
            status: "PUBLISHED",
            startDatetime: futureDate,
          },
        });

      txMock.ticketType.updateMany.mockResolvedValue({ count: 1 });
      txMock.booking.create.mockResolvedValue({
        id: validBookingId,
        bookingReference: "EVT-TEST-001",
        status: "PENDING",
        totalAmountPaise: 120000n,
        currency: "INR",
        expiresAt: futureExpiry,
        items: [
          {
            id: "item-1",
            eventId: "event-1",
            ticketTypeId: ticketTypeId1,
            quantity: 2,
            unitPricePaise: 50000n,
            subtotalPaise: 100000n,
          },
          {
            id: "item-2",
            eventId: "event-2",
            ticketTypeId: ticketTypeId2,
            quantity: 1,
            unitPricePaise: 20000n,
            subtotalPaise: 20000n,
          },
        ],
      });

      const res = await request("POST", "/api/bookings", {
        body: {
          items: [
            { ticketTypeId: ticketTypeId1, quantity: 2 },
            { ticketTypeId: ticketTypeId2, quantity: 1 },
          ],
        },
      });

      expect(res.status).toBe(201);
      expect(res.data.success).toBe(true);
      expect(res.data.data.booking.id).toBe(validBookingId);
      expect(res.data.data.booking.totalAmountPaise).toBe("120000");
      expect(txMock.ticketType.updateMany).toHaveBeenCalledTimes(2);
    });
  });

  describe("DELETE /api/bookings/:bookingId", () => {
    it("rejects unauthenticated requests with 401", async () => {
      const res = await request("DELETE", `/api/bookings/${validBookingId}`, {
        auth: false,
      });
      expect(res.status).toBe(401);
    });

    it("rejects invalid UUID with 400", async () => {
      const res = await request("DELETE", "/api/bookings/not-a-uuid");
      expect(res.status).toBe(400);
    });

    it("rejects nonexistent booking with 404", async () => {
      txMock.booking.findUnique.mockResolvedValue(null);

      const res = await request("DELETE", `/api/bookings/${validBookingId}`);
      expect(res.status).toBe(404);
    });

    it("rejects another user attempting cancellation with 403", async () => {
      txMock.booking.findUnique.mockResolvedValue({
        id: validBookingId,
        userId: otherUserId,
        bookingReference: "EVT-TEST-001",
        status: "PENDING",
        expiresAt: futureExpiry,
        items: [],
      });

      const res = await request("DELETE", `/api/bookings/${validBookingId}`);
      expect(res.status).toBe(403);
      expect(txMock.ticketType.updateMany).not.toHaveBeenCalled();
    });

    it("cancels a CONFIRMED booking before event start and records PENDING refund", async () => {
      txMock.booking.findUnique.mockResolvedValue({
        id: validBookingId,
        userId,
        bookingReference: "EVT-TEST-001",
        status: "CONFIRMED",
        expiresAt: null,
        items: [
          {
            id: "item-1",
            ticketTypeId: ticketTypeId1,
            quantity: 2,
            status: "CONFIRMED",
            event: { id: "event-1", startAt: futureDate },
          },
        ],
      });
      txMock.payment.findFirst.mockResolvedValue({
        id: "payment-1",
        status: "SUCCESS",
        amountPaise: 100000n,
      });
      txMock.paymentRefund.findFirst.mockResolvedValue(null);
      txMock.paymentRefund.create.mockResolvedValue({ id: "refund-1", status: "PENDING" });
      txMock.booking.updateMany.mockResolvedValue({ count: 1 });
      txMock.ticketType.updateMany.mockResolvedValue({ count: 1 });
      txMock.bookingItem.updateMany.mockResolvedValue({ count: 1 });

      const res = await request("DELETE", `/api/bookings/${validBookingId}`);
      expect(res.status).toBe(200);
      expect(res.data.data.booking.status).toBe("CANCELLED");
      expect(res.data.data.booking.refundStatus).toBe("PENDING");
    });

    it("cancels an eligible pending booking and restores inventory", async () => {
      txMock.booking.findUnique.mockResolvedValue({
        id: validBookingId,
        userId,
        bookingReference: "EVT-TEST-001",
        status: "PENDING",
        expiresAt: futureExpiry,
        items: [
          {
            id: "item-1",
            ticketTypeId: ticketTypeId1,
            quantity: 2,
            status: "PENDING",
            event: { id: "event-1", startDatetime: futureDate },
          },
        ],
      });
      txMock.payment.findFirst.mockResolvedValue(null);
      txMock.booking.updateMany.mockResolvedValue({ count: 1 });
      txMock.ticketType.updateMany.mockResolvedValue({ count: 1 });
      txMock.bookingItem.updateMany.mockResolvedValue({ count: 1 });

      const res = await request("DELETE", `/api/bookings/${validBookingId}`);

      expect(res.status).toBe(200);
      expect(res.data.success).toBe(true);
      expect(res.data.data.booking.status).toBe("CANCELLED");
      expect(txMock.ticketType.updateMany).toHaveBeenCalledTimes(1);
    });

    it("supports GET /api/bookings/me and POST /api/bookings/:id/cancel", async () => {
      prisma.booking.findMany.mockResolvedValue([]);
      prisma.booking.count.mockResolvedValue(0);
      const meRes = await request("GET", "/api/bookings/me");
      expect(meRes.status).toBe(200);

      txMock.booking.findUnique.mockResolvedValue({
        id: validBookingId,
        userId,
        bookingReference: "EVT-TEST-001",
        status: "PENDING",
        expiresAt: futureExpiry,
        items: [],
      });
      txMock.booking.updateMany.mockResolvedValue({ count: 1 });
      const cancelRes = await request("POST", `/api/bookings/${validBookingId}/cancel`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.data.data.booking.status).toBe("CANCELLED");
    });

    it("supports POST /api/events/:id/book with { tickets }", async () => {
      prisma.ticketType.findMany.mockResolvedValue([{ id: ticketTypeId1 }]);
      txMock.ticketType.findUnique.mockResolvedValue({
        id: ticketTypeId1,
        name: "VIP",
        pricePaise: 50000n,
        totalQuantity: 100,
        soldQuantity: 0,
        reservedQuantity: 0,
        isActive: true,
        event: {
          id: "event-1",
          title: "Concert A",
          status: "PUBLISHED",
          startAt: futureDate,
        },
      });
      txMock.ticketType.updateMany.mockResolvedValue({ count: 1 });
      txMock.booking.create.mockResolvedValue({
        id: validBookingId,
        bookingReference: "EVT-TEST-001",
        status: "PENDING",
        totalAmountPaise: 100000n,
        currency: "INR",
        expiresAt: futureExpiry,
        items: [],
      });

      const res = await request("POST", "/api/events/event-1/book", {
        body: { tickets: 2 },
      });
      expect(res.status).toBe(201);
      expect(res.data.data.booking.id).toBe(validBookingId);
    });
  });
});
