import http from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/config/database.js", () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
    event: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    ticketType: {
      findMany: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    eventCategory: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    venue: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    $transaction: vi.fn(async (arg) =>
      typeof arg === "function" ? arg(prisma) : Promise.all(arg)
    ),
  },
}));

vi.mock("../../src/utils/jwt.js", () => ({
  signToken: vi.fn(),
  verifyToken: vi.fn(),
}));

vi.mock("../../src/config/razorpay.js", () => ({
  razorpay: {
    orders: { all: vi.fn(), fetch: vi.fn(), create: vi.fn() },
    payments: { fetch: vi.fn() },
  },
  keyId: "rzp_test_mock_key",
}));

import prisma from "../../src/config/database.js";
import { verifyToken } from "../../src/utils/jwt.js";
import app from "../../src/app.js";

describe("Event Routes HTTP Integration (/api/events)", () => {
  let server;
  let baseUrl;

  const adminId = "11111111-1111-4111-8111-111111111111";
  const customerId = "22222222-2222-4222-8222-222222222222";
  const eventId = "33333333-3333-4333-8333-333333333333";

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
  });

  async function request(method, path, { body, role } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (role) {
      const id = role === "ADMIN" ? adminId : customerId;
      verifyToken.mockReturnValue({ id });
      prisma.user.findUnique.mockResolvedValue({
        id,
        name: role,
        email: `${role.toLowerCase()}@example.com`,
        role,
        status: "ACTIVE",
      });
      headers.Cookie = "token=valid-jwt-token";
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  it("lists published events publicly on GET /api/events", async () => {
    prisma.event.findMany.mockResolvedValue([
      { id: eventId, title: "Rock Night", status: "PUBLISHED", ticketTypes: [] },
    ]);
    prisma.event.count.mockResolvedValue(1);

    const res = await request("GET", "/api/events?search=Rock");

    expect(res.status).toBe(200);
    expect(res.data.success).toBe(true);
    expect(res.data.data.events).toHaveLength(1);
  });

  it("returns 404 when event details are not found on GET /api/events/:eventId", async () => {
    prisma.event.findFirst.mockResolvedValue(null);

    const res = await request("GET", `/api/events/${eventId}`);

    expect(res.status).toBe(404);
  });

  it("rejects event creation for unauthenticated (401) and non-admin (403) users", async () => {
    const unauth = await request("POST", "/api/events", {
      body: { title: "Test Event" },
    });
    expect(unauth.status).toBe(401);

    const forbidden = await request("POST", "/api/events", {
      role: "CUSTOMER",
      body: { title: "Test Event" },
    });
    expect(forbidden.status).toBe(403);
  });

  it("allows ADMIN to create an event on POST /api/events", async () => {
    const startAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const endAt = new Date(Date.now() + 52 * 60 * 60 * 1000).toISOString();

    prisma.eventCategory.findUnique.mockResolvedValue({ id: "cat-1", isActive: true });
    prisma.eventCategory.findFirst.mockResolvedValue({ id: "cat-1", isActive: true });
    prisma.venue.findUnique.mockResolvedValue({ id: "venue-1", isActive: true });
    prisma.venue.findFirst.mockResolvedValue({ id: "venue-1", isActive: true });
    prisma.event.create.mockResolvedValue({
      id: eventId,
      title: "Tech Summit",
      status: "DRAFT",
    });

    const res = await request("POST", "/api/events", {
      role: "ADMIN",
      body: {
        title: "Tech Summit",
        description: "Annual conference",
        categoryId: "cat-1",
        venueId: "venue-1",
        startAt,
        endAt,
      },
    });

    expect(res.status).toBe(201);
    expect(res.data.success).toBe(true);
    expect(res.data.data.event.id).toBe(eventId);
  });

  it("rejects non-admin event update with 403", async () => {
    const res = await request("PATCH", `/api/events/${eventId}`, {
      role: "CUSTOMER",
      body: { title: "Updated" },
    });

    expect(res.status).toBe(403);
  });

  it("retrieves published event details on GET /api/events/:eventId", async () => {
    prisma.event.findFirst.mockResolvedValue({
      id: eventId,
      title: "Rock Night",
      status: "PUBLISHED",
      ticketTypes: [],
    });

    const res = await request("GET", `/api/events/${eventId}`);

    expect(res.status).toBe(200);
    expect(res.data.success).toBe(true);
    expect(res.data.data.event.id).toBe(eventId);
  });

  it("allows ADMIN to update an event on PATCH /api/events/:eventId and returns 404 if missing", async () => {
    prisma.event.findUnique.mockResolvedValueOnce(null);
    const missing = await request("PATCH", `/api/events/${eventId}`, {
      role: "ADMIN",
      body: { title: "Updated Title" },
    });
    expect(missing.status).toBe(404);

    prisma.event.findUnique.mockResolvedValueOnce({
      id: eventId,
      title: "Old Title",
      status: "DRAFT",
      startAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      endAt: new Date(Date.now() + 52 * 60 * 60 * 1000),
    });
    prisma.event.update.mockResolvedValue({
      id: eventId,
      title: "Updated Title",
      status: "DRAFT",
    });

    const updated = await request("PATCH", `/api/events/${eventId}`, {
      role: "ADMIN",
      body: { title: "Updated Title" },
    });
    expect(updated.status).toBe(200);
    expect(updated.data.data.event.title).toBe("Updated Title");
  });

  it("allows ADMIN to publish an event on PATCH /api/events/:eventId/publish", async () => {
    const forbidden = await request("PATCH", `/api/events/${eventId}/publish`, {
      role: "CUSTOMER",
    });
    expect(forbidden.status).toBe(403);

    prisma.event.findUnique.mockResolvedValue({
      id: eventId,
      status: "DRAFT",
      startAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      endAt: new Date(Date.now() + 52 * 60 * 60 * 1000),
      ticketTypes: [{ id: "tt-1", isActive: true, totalQuantity: 100 }],
    });
    prisma.event.update.mockResolvedValue({
      id: eventId,
      status: "PUBLISHED",
      ticketTypes: [],
    });

    const res = await request("PATCH", `/api/events/${eventId}/publish`, {
      role: "ADMIN",
    });
    expect(res.status).toBe(200);
    expect(res.data.data.event.status).toBe("PUBLISHED");
  });

  it("allows ADMIN to cancel an event on PATCH /api/events/:eventId/cancel", async () => {
    const forbidden = await request("PATCH", `/api/events/${eventId}/cancel`, {
      role: "CUSTOMER",
    });
    expect(forbidden.status).toBe(403);

    prisma.event.findUnique.mockResolvedValue({
      id: eventId,
      status: "PUBLISHED",
    });
    prisma.event.update.mockResolvedValue({
      id: eventId,
      status: "CANCELLED",
    });

    const res = await request("PATCH", `/api/events/${eventId}/cancel`, {
      role: "ADMIN",
    });
    expect(res.status).toBe(200);
    expect(res.data.data.event.status).toBe("CANCELLED");
  });

  it("allows ADMIN to list all events on GET /api/events/admin/all and rejects non-admin", async () => {
    const forbidden = await request("GET", "/api/events/admin/all", {
      role: "CUSTOMER",
    });
    expect(forbidden.status).toBe(403);

    prisma.event.findMany.mockResolvedValue([{ id: eventId, status: "DRAFT" }]);
    prisma.event.count.mockResolvedValue(1);

    const res = await request("GET", "/api/events/admin/all", {
      role: "ADMIN",
    });
    expect(res.status).toBe(200);
    expect(res.data.data.events).toHaveLength(1);
  });

  it("supports date and price filters on GET /api/events and rejects invalid values", async () => {
    const invalidDate = await request("GET", "/api/events?startDate=not-a-date");
    expect(invalidDate.status).toBe(400);

    const invalidPrice = await request("GET", "/api/events?minPrice=-10");
    expect(invalidPrice.status).toBe(400);

    prisma.event.findMany.mockResolvedValue([]);
    prisma.event.count.mockResolvedValue(0);

    const res = await request(
      "GET",
      "/api/events?startDate=2026-12-01&endDate=2026-12-31&minPrice=100&maxPrice=500"
    );
    expect(res.status).toBe(200);
    expect(prisma.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          startAt: {
            gte: expect.any(Date),
            lte: expect.any(Date),
          },
          ticketTypes: {
            some: {
              isActive: true,
              pricePaise: {
                gte: 10000n,
                lte: 50000n,
              },
            },
          },
        }),
      })
    );
  });

  it("handles DELETE /api/events/:eventId with auth, validation, conflict, and safe deletion", async () => {
    const unauth = await request("DELETE", `/api/events/${eventId}`);
    expect(unauth.status).toBe(401);

    const forbidden = await request("DELETE", `/api/events/${eventId}`, {
      role: "CUSTOMER",
    });
    expect(forbidden.status).toBe(403);

    const invalidId = await request("DELETE", "/api/events/not-a-uuid", {
      role: "ADMIN",
    });
    expect(invalidId.status).toBe(400);

    prisma.event.findUnique.mockResolvedValueOnce(null);
    const missing = await request("DELETE", `/api/events/${eventId}`, {
      role: "ADMIN",
    });
    expect(missing.status).toBe(404);

    prisma.event.findUnique.mockResolvedValueOnce({
      id: eventId,
      _count: { bookingItems: 2 },
    });
    const conflict = await request("DELETE", `/api/events/${eventId}`, {
      role: "ADMIN",
    });
    expect(conflict.status).toBe(409);

    prisma.event.findUnique.mockResolvedValueOnce({
      id: eventId,
      _count: { bookingItems: 0 },
    });
    prisma.ticketType.deleteMany.mockResolvedValue({ count: 1 });
    prisma.event.delete.mockResolvedValue({ id: eventId });

    const deleted = await request("DELETE", `/api/events/${eventId}`, {
      role: "ADMIN",
    });
    expect(deleted.status).toBe(200);
    expect(deleted.data.success).toBe(true);
  });

  it("includes the entire day (23:59:59.999Z) when endDate is a YYYY-MM-DD string", async () => {
    prisma.event.findMany.mockResolvedValue([]);
    prisma.event.count.mockResolvedValue(0);

    const res = await request("GET", "/api/events?endDate=2026-12-31");

    expect(res.status).toBe(200);
    expect(prisma.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          startAt: {
            lte: new Date("2026-12-31T23:59:59.999Z"),
          },
        }),
      })
    );
  });

  it("rejects startDate > endDate with 400 without querying the database", async () => {
    const res = await request(
      "GET",
      "/api/events?startDate=2026-12-31&endDate=2026-12-01"
    );

    expect(res.status).toBe(400);
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });

  it("rejects minPrice > maxPrice with 400 without querying the database", async () => {
    const res = await request("GET", "/api/events?minPrice=500&maxPrice=100");

    expect(res.status).toBe(400);
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });

  it("supports GET /api/events/search and PUT /api/events/:id", async () => {
    prisma.event.findMany.mockResolvedValue([
      { id: eventId, title: "Rock Night", ticketTypes: [] },
    ]);
    prisma.event.count.mockResolvedValue(1);

    const searchRes = await request("GET", "/api/events/search?search=Rock");
    expect(searchRes.status).toBe(200);
    expect(searchRes.data.data.events).toHaveLength(1);

    prisma.event.findUnique.mockResolvedValue({
      id: eventId,
      title: "Old",
      status: "DRAFT",
      startAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      endAt: new Date(Date.now() + 52 * 60 * 60 * 1000),
    });
    prisma.event.update.mockResolvedValue({ id: eventId, title: "PUT Updated" });

    const putRes = await request("PUT", `/api/events/${eventId}`, {
      role: "ADMIN",
      body: { title: "PUT Updated" },
    });
    expect(putRes.status).toBe(200);
    expect(putRes.data.data.event.title).toBe("PUT Updated");
  });

  it("supports POST /api/events/:id/add-seats for ADMIN and rejects non-admin/invalid", async () => {
    const forbidden = await request("POST", `/api/events/${eventId}/add-seats`, {
      role: "CUSTOMER",
      body: { seats: 50 },
    });
    expect(forbidden.status).toBe(403);

    const invalid = await request("POST", `/api/events/${eventId}/add-seats`, {
      role: "ADMIN",
      body: { seats: 0 },
    });
    expect(invalid.status).toBe(400);

    prisma.ticketType.findMany.mockResolvedValue([{ id: "tt-1", totalQuantity: 100 }]);
    prisma.ticketType.update.mockResolvedValue({ id: "tt-1", totalQuantity: 150 });

    const res = await request("POST", `/api/events/${eventId}/add-seats`, {
      role: "ADMIN",
      body: { seats: 50 },
    });
    expect(res.status).toBe(200);
    expect(res.data.data.ticketType.totalQuantity).toBe(150);
  });
});
