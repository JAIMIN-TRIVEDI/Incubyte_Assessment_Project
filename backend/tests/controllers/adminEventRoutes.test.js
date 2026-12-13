import http from "node:http";
import jwt from "jsonwebtoken";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn() },
    event: { findUnique: vi.fn() },
    booking: {
      count: vi.fn(),
      aggregate: vi.fn(),
      findMany: vi.fn(),
    },
    payment: {
      aggregate: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    paymentRefund: {
      aggregate: vi.fn(),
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

const VALID_EVENT_ID = "33333333-3333-4333-8333-333333333333";

let server;
let baseUrl;

function makeCookie(userId = "admin-1") {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "1h" });
  return `token=${token}`;
}

const sampleEvent = {
  id: VALID_EVENT_ID,
  title: "Tech Conference",
  slug: "tech-conference",
  description: "Annual conference",
  status: "PUBLISHED",
  startAt: new Date("2027-01-10T10:00:00Z"),
  endAt: new Date("2027-01-10T18:00:00Z"),
  createdAt: new Date("2026-12-01T10:00:00Z"),
  updatedAt: new Date("2026-12-02T10:00:00Z"),
  venue: {
    id: "v1",
    name: "Convention Center",
    address: "123 Main Rd",
    city: "Ahmedabad",
    state: "Gujarat",
    country: "India",
    postalCode: "380001",
  },
  category: { id: "c1", name: "Conferences", slug: "conferences" },
  ticketTypes: [
    {
      id: "t1",
      name: "General",
      description: "Standard",
      pricePaise: 100000n,
      totalQuantity: 100,
      reservedQuantity: 5,
      soldQuantity: 25,
      isActive: true,
    },
  ],
};

describe("Admin Event Routes (/api/admin/events/:eventId/*)", () => {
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

  it("rejects non-ADMIN users with 403", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      role: "CUSTOMER",
      status: "ACTIVE",
    });

    const res = await fetch(`${baseUrl}/api/admin/events/${VALID_EVENT_ID}/overview`, {
      headers: { Cookie: makeCookie("user-1") },
    });
    expect(res.status).toBe(403);
  });

  it("returns 400 for invalid eventId UUID and 404 for missing event", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: "ADMIN",
      status: "ACTIVE",
    });

    const badRes = await fetch(`${baseUrl}/api/admin/events/not-a-uuid/overview`, {
      headers: { Cookie: makeCookie() },
    });
    expect(badRes.status).toBe(400);

    mockPrisma.event.findUnique.mockResolvedValue(null);
    const missingRes = await fetch(`${baseUrl}/api/admin/events/${VALID_EVENT_ID}/overview`, {
      headers: { Cookie: makeCookie() },
    });
    expect(missingRes.status).toBe(404);
  });

  it("returns event overview with inventory, booking counts, and net revenue", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: "ADMIN",
      status: "ACTIVE",
    });
    mockPrisma.event.findUnique.mockResolvedValue(sampleEvent);
    mockPrisma.booking.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(6)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1);
    mockPrisma.booking.aggregate.mockResolvedValue({ _sum: { totalAmountPaise: 300000n } });
    mockPrisma.payment.aggregate
      .mockResolvedValueOnce({ _sum: { amountPaise: 250000n } })
      .mockResolvedValueOnce({ _sum: { amountPaise: 50000n } });
    mockPrisma.paymentRefund.aggregate.mockResolvedValue({ _sum: { amountPaise: 50000n } });

    const res = await fetch(`${baseUrl}/api/admin/events/${VALID_EVENT_ID}/overview`, {
      headers: { Cookie: makeCookie() },
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.inventory).toEqual({
      ticketCapacity: 100,
      soldTickets: 25,
      reservedTickets: 5,
      remainingTickets: 70,
    });
    expect(body.data.financials).toEqual({
      grossBookingValuePaise: "300000",
      successfulCollectedRevenuePaise: "250000",
      pendingPaymentValuePaise: "50000",
      refundedAmountPaise: "50000",
      netCollectedRevenuePaise: "200000",
    });
  });

  it("returns paginated event bookings and rejects invalid status filter", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: "ADMIN",
      status: "ACTIVE",
    });
    mockPrisma.event.findUnique.mockResolvedValue(sampleEvent);

    const badStatusRes = await fetch(
      `${baseUrl}/api/admin/events/${VALID_EVENT_ID}/bookings?status=INVALID`,
      { headers: { Cookie: makeCookie() } }
    );
    expect(badStatusRes.status).toBe(400);

    mockPrisma.booking.findMany.mockResolvedValue([
      {
        id: "b1",
        bookingReference: "EVT-123",
        status: "CONFIRMED",
        totalAmountPaise: 100000n,
        createdAt: new Date().toISOString(),
        user: { id: "u1", name: "Alice", email: "alice@example.com" },
        items: [
          {
            id: "bi1",
            quantity: 1,
            unitPricePaise: 100000n,
            subtotalPaise: 100000n,
            ticketType: { id: "t1", name: "General" },
          },
        ],
        payments: [{ id: "p1", status: "SUCCESS", amountPaise: 100000n }],
      },
    ]);
    mockPrisma.booking.count.mockResolvedValue(1);

    const res = await fetch(
      `${baseUrl}/api/admin/events/${VALID_EVENT_ID}/bookings?page=1&limit=10&search=Alice&status=CONFIRMED`,
      { headers: { Cookie: makeCookie() } }
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.bookings).toHaveLength(1);
    expect(body.data.bookings[0].customer).toEqual({
      id: "u1",
      name: "Alice",
      email: "alice@example.com",
    });
  });

  it("returns event payments and refund summary", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: "ADMIN",
      status: "ACTIVE",
    });
    mockPrisma.event.findUnique.mockResolvedValue(sampleEvent);
    mockPrisma.payment.findMany.mockResolvedValue([
      {
        id: "p1",
        status: "SUCCESS",
        amountPaise: 100000n,
        gateway: "RAZORPAY",
        gatewayOrderId: "order_1",
        gatewayPaymentId: "pay_1",
        paidAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        booking: { id: "b1", bookingReference: "EVT-123" },
        refunds: [],
      },
    ]);
    mockPrisma.payment.count.mockResolvedValue(1);
    mockPrisma.payment.aggregate.mockResolvedValue({ _sum: { amountPaise: 100000n } });
    mockPrisma.paymentRefund.aggregate.mockResolvedValue({ _sum: { amountPaise: 0n } });

    const res = await fetch(`${baseUrl}/api/admin/events/${VALID_EVENT_ID}/payments`, {
      headers: { Cookie: makeCookie() },
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.summary).toEqual({
      grossCollectedPaise: "100000",
      refundedPaise: "0",
      netCollectedPaise: "100000",
    });
    expect(body.data.payments).toHaveLength(1);
  });

  it("returns event analytics and rejects invalid date query", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: "ADMIN",
      status: "ACTIVE",
    });
    mockPrisma.event.findUnique.mockResolvedValue(sampleEvent);

    const badDateRes = await fetch(
      `${baseUrl}/api/admin/events/${VALID_EVENT_ID}/analytics?startDate=not-a-date`,
      { headers: { Cookie: makeCookie() } }
    );
    expect(badDateRes.status).toBe(400);

    const badGranularityRes = await fetch(
      `${baseUrl}/api/admin/events/${VALID_EVENT_ID}/analytics?granularity=hourly`,
      { headers: { Cookie: makeCookie() } }
    );
    expect(badGranularityRes.status).toBe(400);

    mockPrisma.booking.findMany.mockResolvedValue([
      {
        id: "b1",
        status: "CONFIRMED",
        totalAmountPaise: 100000n,
        createdAt: new Date("2026-12-10T10:00:00Z"),
        items: [
          {
            quantity: 1,
            subtotalPaise: 100000n,
            ticketType: { id: "t1", name: "General" },
          },
        ],
        payments: [
          {
            amountPaise: 100000n,
            createdAt: new Date("2026-12-11T10:00:00Z"),
            updatedAt: new Date("2026-12-11T10:05:00Z"),
          },
        ],
      },
    ]);

    const res = await fetch(
      `${baseUrl}/api/admin/events/${VALID_EVENT_ID}/analytics?granularity=monthly`,
      { headers: { Cookie: makeCookie() } }
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.granularity).toBe("monthly");
    expect(body.data.occupancyRatePercent).toBe(25);
    expect(body.data.reservedRatePercent).toBe(5);
    expect(body.data.statusDistribution.CONFIRMED).toBe(1);
    expect(body.data.trends).toHaveLength(1);
    expect(body.data.trends[0].date).toBe("2026-12");
    expect(body.data.ticketTypePerformance).toHaveLength(1);
  });
});
