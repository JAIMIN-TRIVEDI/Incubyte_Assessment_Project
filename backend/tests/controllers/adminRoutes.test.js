import http from "node:http";
import jwt from "jsonwebtoken";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: {
      findUnique: vi.fn(),
      count: vi.fn(),
    },
    event: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
    booking: {
      count: vi.fn(),
    },
    ticketType: {
      aggregate: vi.fn(),
    },
    payment: {
      aggregate: vi.fn(),
    },
    adminAuditLog: {
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("../../src/config/database.js", () => ({
  default: mockPrisma,
}));

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-key";
process.env.RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "rzp_test_dummy";
process.env.RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "rzp_test_secret";

const { default: app } = await import("../../src/app.js");

let server;
let baseUrl;

function makeCookie(userId = "admin-1") {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });
  return `token=${token}`;
}

describe("Admin Routes (/api/admin)", () => {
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
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests to GET /api/admin/overview with 401", async () => {
    const res = await fetch(`${baseUrl}/api/admin/overview`);
    expect(res.status).toBe(401);
  });

  it("rejects non-ADMIN users on GET /api/admin/overview with 403", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      role: "CUSTOMER",
      status: "ACTIVE",
    });

    const res = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: makeCookie("user-1") },
    });
    expect(res.status).toBe(403);
  });

  it("returns accurate KPIs, successful-only revenue, and low-availability events for ADMIN", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: "ADMIN",
      status: "ACTIVE",
    });

    mockPrisma.event.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(6)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1);
    mockPrisma.user.count.mockResolvedValue(42);
    mockPrisma.booking.count.mockResolvedValue(18);
    mockPrisma.ticketType.aggregate.mockResolvedValue({
      _sum: { soldQuantity: 55 },
    });
    mockPrisma.payment.aggregate.mockResolvedValue({
      _sum: { amountPaise: 125000n },
    });
    mockPrisma.event.findMany
      .mockResolvedValueOnce([{ id: "e1", title: "Upcoming Show", status: "PUBLISHED", startAt: new Date() }])
      .mockResolvedValueOnce([{ id: "e2", title: "Recent Draft", status: "DRAFT", createdAt: new Date(), startAt: new Date() }])
      .mockResolvedValueOnce([
        {
          id: "e1",
          title: "Upcoming Show",
          startAt: new Date(),
          ticketTypes: [
            { id: "t1", name: "VIP", totalQuantity: 50, reservedQuantity: 10, soldQuantity: 35 },
          ],
        },
        {
          id: "e3",
          title: "Plentiful Show",
          startAt: new Date(),
          ticketTypes: [
            { id: "t2", name: "General", totalQuantity: 100, reservedQuantity: 0, soldQuantity: 10 },
          ],
        },
      ]);

    const res = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: makeCookie("admin-1") },
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.kpis).toEqual({
      totalEvents: 10,
      publishedEvents: 6,
      draftEvents: 3,
      cancelledEvents: 1,
      totalUsers: 42,
      totalBookings: 18,
      totalTicketsSold: 55,
      totalRevenuePaise: "125000",
    });
    expect(mockPrisma.payment.aggregate).toHaveBeenCalledWith({
      where: { status: "SUCCESS" },
      _sum: { amountPaise: true },
    });
    expect(body.data.lowAvailabilityEvents).toHaveLength(1);
    expect(body.data.lowAvailabilityEvents[0]).toMatchObject({
      id: "e1",
      remainingTickets: 5,
    });
  });

  it("handles empty database gracefully on GET /api/admin/overview", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: "ADMIN",
      status: "ACTIVE",
    });

    mockPrisma.event.count.mockResolvedValue(0);
    mockPrisma.user.count.mockResolvedValue(0);
    mockPrisma.booking.count.mockResolvedValue(0);
    mockPrisma.ticketType.aggregate.mockResolvedValue({ _sum: { soldQuantity: null } });
    mockPrisma.payment.aggregate.mockResolvedValue({ _sum: { amountPaise: null } });
    mockPrisma.event.findMany.mockResolvedValue([]);

    const res = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: makeCookie("admin-1") },
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.kpis.totalRevenuePaise).toBe("0");
    expect(body.data.kpis.totalTicketsSold).toBe(0);
    expect(body.data.lowAvailabilityEvents).toEqual([]);
  });

  it("returns paginated and filtered audit logs for ADMIN", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: "ADMIN",
      status: "ACTIVE",
    });
    mockPrisma.adminAuditLog.findMany.mockResolvedValue([
      {
        id: "log-1",
        adminId: "admin-1",
        action: "EVENT_CREATED",
        entityType: "Event",
        entityId: "e1",
        details: { title: "Concert" },
        createdAt: new Date().toISOString(),
        admin: { id: "admin-1", name: "Admin", email: "admin@evently.test" },
      },
    ]);
    mockPrisma.adminAuditLog.count.mockResolvedValue(1);

    const res = await fetch(
      `${baseUrl}/api/admin/audit-logs?page=1&limit=5&action=EVENT_CREATED&entityType=Event`,
      { headers: { Cookie: makeCookie("admin-1") } }
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.logs).toHaveLength(1);
    expect(body.data.pagination).toEqual({
      page: 1,
      limit: 5,
      total: 1,
      totalPages: 1,
    });
  });
});
