import prisma from "../config/database.js";
import AppError from "../utils/AppError.js";

export const LOW_AVAILABILITY_THRESHOLD = 20;

export async function getAdminOverview(req, res, next) {
  try {
    const now = new Date();

    const [
      totalEvents,
      publishedEvents,
      draftEvents,
      cancelledEvents,
      totalUsers,
      totalBookings,
      ticketAgg,
      revenueAgg,
      upcomingEvents,
      recentEvents,
      publishedWithTickets,
    ] = await Promise.all([
      prisma.event.count(),
      prisma.event.count({ where: { status: "PUBLISHED" } }),
      prisma.event.count({ where: { status: "DRAFT" } }),
      prisma.event.count({ where: { status: "CANCELLED" } }),
      prisma.user.count(),
      prisma.booking.count(),
      prisma.ticketType.aggregate({
        _sum: { soldQuantity: true },
      }),
      prisma.payment.aggregate({
        where: { status: "SUCCESS" },
        _sum: { amountPaise: true },
      }),
      prisma.event.findMany({
        where: { status: "PUBLISHED", startAt: { gte: now } },
        orderBy: { startAt: "asc" },
        take: 5,
        select: {
          id: true,
          title: true,
          status: true,
          startAt: true,
          venue: { select: { name: true, city: true, state: true } },
        },
      }),
      prisma.event.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          status: true,
          createdAt: true,
          startAt: true,
        },
      }),
      prisma.event.findMany({
        where: { status: "PUBLISHED", startAt: { gte: now } },
        select: {
          id: true,
          title: true,
          startAt: true,
          ticketTypes: {
            where: { isActive: true },
            select: {
              id: true,
              name: true,
              totalQuantity: true,
              reservedQuantity: true,
              soldQuantity: true,
            },
          },
        },
      }),
    ]);

    const lowAvailabilityEvents = publishedWithTickets
      .map((ev) => {
        const remainingTickets = ev.ticketTypes.reduce((sum, tt) => {
          const remaining = Math.max(
            0,
            tt.totalQuantity - tt.reservedQuantity - tt.soldQuantity
          );
          return sum + remaining;
        }, 0);
        return {
          id: ev.id,
          title: ev.title,
          startAt: ev.startAt,
          remainingTickets,
        };
      })
      .filter(
        (ev) =>
          ev.remainingTickets <= LOW_AVAILABILITY_THRESHOLD
      )
      .sort((a, b) => a.remainingTickets - b.remainingTickets)
      .slice(0, 5);

    const totalTicketsSold = Number(ticketAgg?._sum?.soldQuantity ?? 0);
    const totalRevenuePaise = String(revenueAgg?._sum?.amountPaise ?? 0n);

    return res.status(200).json({
      success: true,
      data: {
        kpis: {
          totalEvents,
          publishedEvents,
          draftEvents,
          cancelledEvents,
          totalUsers,
          totalBookings,
          totalTicketsSold,
          totalRevenuePaise,
        },
        lowAvailabilityThreshold: LOW_AVAILABILITY_THRESHOLD,
        upcomingEvents,
        recentEvents,
        lowAvailabilityEvents,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminAuditLogs(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );
    const skip = (page - 1) * limit;

    const where = {};
    if (req.query.action && typeof req.query.action === "string") {
      where.action = req.query.action.trim();
    }
    if (req.query.entityType && typeof req.query.entityType === "string") {
      where.entityType = req.query.entityType.trim();
    }

    if (page < 1 || limit < 1) {
      throw new AppError("Invalid pagination parameters.", 400);
    }

    const [logs, total] = await Promise.all([
      prisma.adminAuditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          adminId: true,
          action: true,
          entityType: true,
          entityId: true,
          details: true,
          createdAt: true,
          admin: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
      prisma.adminAuditLog.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        logs,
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
