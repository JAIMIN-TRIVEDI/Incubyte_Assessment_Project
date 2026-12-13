import prisma from "../config/database.js";
import AppError from "../utils/AppError.js";
import { recordAdminAuditLog } from "../services/auditLogService.js";

export async function createTicketType(req, res, next) {
  try {
    const { eventId } = req.params;

    const {
      name,
      description,
      pricePaise,
      totalQuantity,
      salesStartAt,
      salesEndAt,
    } = req.body;

    // 1. Validate required fields
    if (
      !name ||
      typeof name !== "string" ||
      !pricePaise ||
      totalQuantity === undefined
    ) {
      return next(
        new AppError(
          "Name, pricePaise and totalQuantity are required.",
          400
        )
      );
    }

    if (name.trim().length > 120) {
      return next(new AppError("Ticket name cannot exceed 120 characters.", 400));
    }

    // 2. Validate price in paise (sent as an integer string)
    if (
      typeof pricePaise !== "string" ||
      !/^\d+$/.test(pricePaise)
    ) {
      return next(
        new AppError("pricePaise must be a non-negative integer string.", 400)
      );
    }

    const price = BigInt(pricePaise);

    // 3. Validate quantity
    if (
      !Number.isInteger(totalQuantity) ||
      totalQuantity <= 0
    ) {
      return next(
        new AppError("totalQuantity must be a positive integer.", 400)
      );
    }

    // 4. Validate optional sales dates
    let parsedSalesStart = null;
    let parsedSalesEnd = null;

    if (salesStartAt !== undefined && salesStartAt !== null) {
      parsedSalesStart = new Date(salesStartAt);

      if (Number.isNaN(parsedSalesStart.getTime())) {
        return next(new AppError("Invalid salesStartAt date.", 400));
      }
    }

    if (salesEndAt !== undefined && salesEndAt !== null) {
      parsedSalesEnd = new Date(salesEndAt);

      if (Number.isNaN(parsedSalesEnd.getTime())) {
        return next(new AppError("Invalid salesEndAt date.", 400));
      }
    }

    if (
      parsedSalesStart &&
      parsedSalesEnd &&
      parsedSalesEnd <= parsedSalesStart
    ) {
      return next(
        new AppError("salesEndAt must be later than salesStartAt.", 400)
      );
    }

    // 5. Check whether the event exists
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        status: true,
        startAt: true,
      },
    });

    if (!event) {
      return next(new AppError("Event not found.", 404));
    }

    if (event.status !== "DRAFT") {
      return next(
        new AppError("Ticket types can only be added to draft events.", 400)
      );
    }

    // 6. Create ticket type
    const ticketType = await prisma.ticketType.create({
      data: {
        eventId,
        name: name.trim(),
        description: description?.trim() || null,
        pricePaise: price,
        totalQuantity,
        salesStartAt: parsedSalesStart,
        salesEndAt: parsedSalesEnd,
      },
      select: {
        id: true,
        eventId: true,
        name: true,
        description: true,
        pricePaise: true,
        totalQuantity: true,
        reservedQuantity: true,
        soldQuantity: true,
        salesStartAt: true,
        salesEndAt: true,
        isActive: true,
        createdAt: true,
      },
    });

    await recordAdminAuditLog({
      adminId: req.user?.id,
      action: "EVENT_TICKET_TYPE_CREATED",
      entityType: "TicketType",
      entityId: ticketType.id,
      details: {
        eventId,
        name: ticketType.name,
        pricePaise: String(ticketType.pricePaise),
        totalQuantity: ticketType.totalQuantity,
      },
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: "Ticket type created successfully.",
      data: {
        ticketType: {
          ...ticketType,
          pricePaise: ticketType.pricePaise.toString(),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getEventTicketTypes(req, res, next) {
  try {
    const { eventId } = req.params;

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        status: true,
      },
    });

    if (!event || event.status !== "PUBLISHED") {
      return next(new AppError("Published event not found.", 404));
    }

    const ticketTypes = await prisma.ticketType.findMany({
      where: {
        eventId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        description: true,
        pricePaise: true,
        totalQuantity: true,
        reservedQuantity: true,
        soldQuantity: true,
        salesStartAt: true,
        salesEndAt: true,
      },
      orderBy: {
        pricePaise: "asc",
      },
    });

    return res.status(200).json({
      success: true,
      results: ticketTypes.length,
      data: {
        ticketTypes: ticketTypes.map((ticket) => ({
          ...ticket,
          pricePaise: ticket.pricePaise.toString(),
          availableQuantity:
            ticket.totalQuantity -
            ticket.reservedQuantity -
            ticket.soldQuantity,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
}