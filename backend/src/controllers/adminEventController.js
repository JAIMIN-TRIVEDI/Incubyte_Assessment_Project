import prisma from "../config/database.js";
import AppError from "../utils/AppError.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const COLLECTED_PAYMENT_STATUSES = ["SUCCESS", "PARTIALLY_REFUNDED", "REFUNDED"];
const VALID_BOOKING_STATUSES = ["CONFIRMED", "PENDING", "CANCELLED", "EXPIRED"];

function validateEventId(eventId) {
  if (!eventId || !UUID_REGEX.test(eventId)) {
    throw new AppError("Invalid event ID format.", 400);
  }
}

async function ensureEventExists(eventId) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      status: true,
      startAt: true,
      endAt: true,
      createdAt: true,
      updatedAt: true,
      venue: {
        select: {
          id: true,
          name: true,
          address: true,
          city: true,
          state: true,
          country: true,
          postalCode: true,
        },
      },
      category: {
        select: { id: true, name: true, slug: true },
      },
      ticketTypes: {
        select: {
          id: true,
          name: true,
          description: true,
          pricePaise: true,
          totalQuantity: true,
          reservedQuantity: true,
          soldQuantity: true,
          isActive: true,
        },
      },
    },
  });

  if (!event) {
    throw new AppError("Event not found.", 404);
  }

  return event;
}

export async function getAdminEventOverview(req, res, next) {
  try {
    const { eventId } = req.params;
    validateEventId(eventId);

    const event = await ensureEventExists(eventId);

    const bookingFilter = {
      items: { some: { ticketType: { eventId } } },
    };

    const [
      totalBookings,
      confirmedBookings,
      pendingBookings,
      cancelledBookings,
      expiredBookings,
      grossBookingAgg,
      collectedPaymentAgg,
      pendingPaymentAgg,
      refundAgg,
    ] = await Promise.all([
      prisma.booking.count({ where: bookingFilter }),
      prisma.booking.count({ where: { ...bookingFilter, status: "CONFIRMED" } }),
      prisma.booking.count({ where: { ...bookingFilter, status: "PENDING" } }),
      prisma.booking.count({ where: { ...bookingFilter, status: "CANCELLED" } }),
      prisma.booking.count({ where: { ...bookingFilter, status: "EXPIRED" } }),
      prisma.booking.aggregate({
        where: { ...bookingFilter, status: { in: ["CONFIRMED", "PENDING"] } },
        _sum: { totalAmountPaise: true },
      }),
      prisma.payment.aggregate({
        where: {
          booking: bookingFilter,
          status: { in: COLLECTED_PAYMENT_STATUSES },
        },
        _sum: { amountPaise: true },
      }),
      prisma.payment.aggregate({
        where: {
          booking: bookingFilter,
          status: { in: ["CREATED", "PENDING"] },
        },
        _sum: { amountPaise: true },
      }),
      prisma.paymentRefund.aggregate({
        where: {
          status: "SUCCESS",
          payment: { booking: bookingFilter },
        },
        _sum: { amountPaise: true },
      }),
    ]);

    const ticketCapacity = event.ticketTypes.reduce(
      (sum, t) => sum + t.totalQuantity,
      0
    );
    const soldTickets = event.ticketTypes.reduce(
      (sum, t) => sum + t.soldQuantity,
      0
    );
    const reservedTickets = event.ticketTypes.reduce(
      (sum, t) => sum + t.reservedQuantity,
      0
    );
    const remainingTickets = Math.max(
      0,
      ticketCapacity - soldTickets - reservedTickets
    );

    const grossBookingValuePaise = BigInt(
      grossBookingAgg?._sum?.totalAmountPaise ?? 0n
    );
    const successfulCollectedRevenuePaise = BigInt(
      collectedPaymentAgg?._sum?.amountPaise ?? 0n
    );
    const pendingPaymentValuePaise = BigInt(
      pendingPaymentAgg?._sum?.amountPaise ?? 0n
    );
    const refundedAmountPaise = BigInt(refundAgg?._sum?.amountPaise ?? 0n);
    const netCollectedRevenuePaise =
      successfulCollectedRevenuePaise - refundedAmountPaise;

    return res.status(200).json({
      success: true,
      data: {
        event: {
          ...event,
          ticketTypes: event.ticketTypes.map((t) => ({
            ...t,
            pricePaise: String(t.pricePaise),
          })),
        },
        inventory: {
          ticketCapacity,
          soldTickets,
          reservedTickets,
          remainingTickets,
        },
        bookings: {
          totalBookings,
          confirmedBookings,
          pendingBookings,
          cancelledBookings,
          expiredBookings,
        },
        financials: {
          grossBookingValuePaise: String(grossBookingValuePaise),
          successfulCollectedRevenuePaise: String(
            successfulCollectedRevenuePaise
          ),
          pendingPaymentValuePaise: String(pendingPaymentValuePaise),
          refundedAmountPaise: String(refundedAmountPaise),
          netCollectedRevenuePaise: String(
            netCollectedRevenuePaise < 0n ? 0n : netCollectedRevenuePaise
          ),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminEventBookings(req, res, next) {
  try {
    const { eventId } = req.params;
    validateEventId(eventId);
    await ensureEventExists(eventId);

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );
    const skip = (page - 1) * limit;

    const { search, status, sort = "desc" } = req.query;

    if (status && !VALID_BOOKING_STATUSES.includes(status)) {
      throw new AppError("Invalid booking status filter.", 400);
    }

    const where = {
      items: { some: { ticketType: { eventId } } },
    };

    if (status) {
      where.status = status;
    }

    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      where.OR = [
        { bookingReference: { contains: q, mode: "insensitive" } },
        { user: { name: { contains: q, mode: "insensitive" } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
      ];
    }

    const orderDirection = sort === "asc" ? "asc" : "desc";

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        orderBy: { createdAt: orderDirection },
        skip,
        take: limit,
        select: {
          id: true,
          bookingReference: true,
          status: true,
          totalAmountPaise: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          items: {
            where: { ticketType: { eventId } },
            select: {
              id: true,
              quantity: true,
              unitPricePaise: true,
              subtotalPaise: true,
              ticketType: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          payments: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              id: true,
              status: true,
              amountPaise: true,
            },
          },
        },
      }),
      prisma.booking.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        bookings: bookings.map((b) => ({
          id: b.id,
          bookingReference: b.bookingReference,
          status: b.status,
          totalAmountPaise: String(b.totalAmountPaise),
          createdAt: b.createdAt,
          customer: b.user,
          items: b.items.map((item) => ({
            id: item.id,
            ticketTypeId: item.ticketType.id,
            ticketTypeName: item.ticketType.name,
            quantity: item.quantity,
            unitPricePaise: String(item.unitPricePaise),
            subtotalPaise: String(item.subtotalPaise),
          })),
          paymentStatus: b.payments[0]?.status || null,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminEventPayments(req, res, next) {
  try {
    const { eventId } = req.params;
    validateEventId(eventId);
    await ensureEventExists(eventId);

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );
    const skip = (page - 1) * limit;

    const bookingFilter = {
      items: { some: { ticketType: { eventId } } },
    };

    const where = { booking: bookingFilter };

    const [payments, total, collectedAgg, refundAgg] = await Promise.all([
      prisma.payment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          status: true,
          amountPaise: true,
          gateway: true,
          gatewayOrderId: true,
          gatewayPaymentId: true,
          paidAt: true,
          createdAt: true,
          updatedAt: true,
          booking: {
            select: {
              id: true,
              bookingReference: true,
            },
          },
          refunds: {
            select: {
              id: true,
              status: true,
              amountPaise: true,
              createdAt: true,
            },
          },
        },
      }),
      prisma.payment.count({ where }),
      prisma.payment.aggregate({
        where: { ...where, status: { in: COLLECTED_PAYMENT_STATUSES } },
        _sum: { amountPaise: true },
      }),
      prisma.paymentRefund.aggregate({
        where: { status: "SUCCESS", payment: where },
        _sum: { amountPaise: true },
      }),
    ]);

    const grossCollectedPaise = BigInt(collectedAgg?._sum?.amountPaise ?? 0n);
    const refundedPaise = BigInt(refundAgg?._sum?.amountPaise ?? 0n);
    const netCollectedPaise = grossCollectedPaise - refundedPaise;

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          grossCollectedPaise: String(grossCollectedPaise),
          refundedPaise: String(refundedPaise),
          netCollectedPaise: String(
            netCollectedPaise < 0n ? 0n : netCollectedPaise
          ),
        },
        payments: payments.map((p) => ({
          id: p.id,
          bookingReference: p.booking.bookingReference,
          status: p.status,
          amountPaise: String(p.amountPaise),
          gateway: p.gateway,
          gatewayOrderId: p.gatewayOrderId,
          gatewayPaymentId: p.gatewayPaymentId,
          paidAt: p.paidAt,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
          refunds: p.refunds.map((r) => ({
            id: r.id,
            status: r.status,
            amountPaise: String(r.amountPaise),
            createdAt: r.createdAt,
          })),
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminEventAnalytics(req, res, next) {
  try {
    const { eventId } = req.params;
    validateEventId(eventId);
    const event = await ensureEventExists(eventId);

    const { startDate, endDate, granularity = "daily" } = req.query;
    if (!["daily", "weekly", "monthly"].includes(granularity)) {
      throw new AppError("Invalid granularity. Use daily, weekly, or monthly.", 400);
    }

    const dateFilter = {};
    if (startDate) {
      const parsedStart = new Date(startDate);
      if (Number.isNaN(parsedStart.getTime())) {
        throw new AppError("Invalid startDate parameter.", 400);
      }
      dateFilter.gte = parsedStart;
    }
    if (endDate) {
      const parsedEnd = new Date(endDate);
      if (Number.isNaN(parsedEnd.getTime())) {
        throw new AppError("Invalid endDate parameter.", 400);
      }
      dateFilter.lte = parsedEnd;
    }

    const getBucketKey = (dateValue) => {
      const d = new Date(dateValue);
      if (granularity === "monthly") {
        return d.toISOString().slice(0, 7);
      }
      if (granularity === "weekly") {
        const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
        const dayNum = utc.getUTCDay() || 7;
        utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
        const weekNo = Math.ceil(((utc - yearStart) / 86400000 + 1) / 7);
        return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
      }
      return d.toISOString().slice(0, 10);
    };

    const bookingWhere = {
      items: { some: { ticketType: { eventId } } },
      ...(Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {}),
    };

    const bookings = await prisma.booking.findMany({
      where: bookingWhere,
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        status: true,
        totalAmountPaise: true,
        createdAt: true,
        items: {
          where: { ticketType: { eventId } },
          select: {
            quantity: true,
            subtotalPaise: true,
            ticketType: { select: { id: true, name: true } },
          },
        },
        payments: {
          where: { status: { in: COLLECTED_PAYMENT_STATUSES } },
          select: { amountPaise: true, createdAt: true, updatedAt: true },
        },
      },
    });

    const dailyMap = new Map();
    const statusDistribution = {
      CONFIRMED: 0,
      PENDING: 0,
      CANCELLED: 0,
      EXPIRED: 0,
    };
    const ticketTypeMap = new Map();

    const ensureBucket = (key) => {
      if (!dailyMap.has(key)) {
        dailyMap.set(key, {
          date: key,
          bookings: 0,
          ticketsSold: 0,
          cancellations: 0,
          revenuePaise: 0n,
        });
      }
      return dailyMap.get(key);
    };

    for (const b of bookings) {
      statusDistribution[b.status] = (statusDistribution[b.status] || 0) + 1;
      const bookingBucket = ensureBucket(getBucketKey(b.createdAt));
      bookingBucket.bookings += 1;
      if (b.status === "CANCELLED") {
        bookingBucket.cancellations += 1;
      }

      const bookingTickets = b.items.reduce((s, i) => s + i.quantity, 0);
      if (b.status === "CONFIRMED") {
        bookingBucket.ticketsSold += bookingTickets;
      }

      for (const p of b.payments) {
        const payBucket = ensureBucket(getBucketKey(p.updatedAt || p.createdAt));
        payBucket.revenuePaise += BigInt(p.amountPaise);
      }

      for (const item of b.items) {
        const ttId = item.ticketType.id;
        if (!ticketTypeMap.has(ttId)) {
          ticketTypeMap.set(ttId, {
            ticketTypeId: ttId,
            name: item.ticketType.name,
            quantityBooked: 0,
            revenuePaise: 0n,
          });
        }
        if (b.status === "CONFIRMED") {
          const ttEntry = ticketTypeMap.get(ttId);
          ttEntry.quantityBooked += item.quantity;
          ttEntry.revenuePaise += BigInt(item.subtotalPaise);
        }
      }
    }

    const totalCapacity = event.ticketTypes.reduce(
      (s, t) => s + t.totalQuantity,
      0
    );
    const totalSold = event.ticketTypes.reduce(
      (s, t) => s + t.soldQuantity,
      0
    );
    const totalReserved = event.ticketTypes.reduce(
      (s, t) => s + t.reservedQuantity,
      0
    );
    const occupancyRatePercent =
      totalCapacity > 0
        ? Number(((totalSold / totalCapacity) * 100).toFixed(2))
        : 0;
    const reservedRatePercent =
      totalCapacity > 0
        ? Number(((totalReserved / totalCapacity) * 100).toFixed(2))
        : 0;

    const trends = Array.from(dailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({
        ...d,
        revenuePaise: String(d.revenuePaise),
      }));

    return res.status(200).json({
      success: true,
      data: {
        granularity,
        occupancyRatePercent,
        reservedRatePercent,
        statusDistribution,
        trends,
        dailyTrends: trends,
        ticketTypePerformance: Array.from(ticketTypeMap.values()).map((t) => ({
          ...t,
          revenuePaise: String(t.revenuePaise),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
}
