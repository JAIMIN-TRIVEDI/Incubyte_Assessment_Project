import prisma from "../config/database.js";
import AppError from "../utils/AppError.js";
import { generateBookingReference } from "../utils/bookingUtils.js";
import { cancelUserBooking } from "../services/bookingCancellationService.js";

const BOOKING_EXPIRY_MINUTES = 10;

export async function createBooking(req, res, next) {
  try {
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return next(
        new AppError("At least one ticket item is required.", 400)
      );
    }

    if (items.length > 20) {
      return next(
        new AppError("A booking cannot contain more than 20 ticket types.", 400)
      );
    }

    const ticketIds = new Set();

    for (const item of items) {
      if (
        !item.ticketTypeId ||
        typeof item.ticketTypeId !== "string" ||
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0 ||
        item.quantity > 10
      ) {
        return next(
          new AppError("Each item requires a valid ticketTypeId and quantity between 1 and 10.", 400)
        );
      }

      if (ticketIds.has(item.ticketTypeId)) {
        return next(
          new AppError("Duplicate ticket types are not allowed. Combine their quantities.", 400)
        );
      }

      ticketIds.add(item.ticketTypeId);
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + BOOKING_EXPIRY_MINUTES * 60 * 1000
    );

    const booking = await prisma.$transaction(
      async (tx) => {
        let totalAmountPaise = 0n;
        const bookingItems = [];

        for (const item of items) {
          const ticket = await tx.ticketType.findUnique({
            where: {
              id: item.ticketTypeId,
            },
            include: {
              event: {
                select: {
                  id: true,
                  title: true,
                  status: true,
                  startAt: true,
                  endAt: true,
                },
              },
            },
          });

          if (!ticket || !ticket.isActive) {
            throw new AppError("A selected ticket type is unavailable.", 404);
          }

          if (ticket.event.status !== "PUBLISHED") {
            throw new AppError(
              `Tickets for ${ticket.event.title} are not available.`,
              400
            );
          }

          if (ticket.event.startAt <= now) {
            throw new AppError(
              `Booking is closed for ${ticket.event.title}.`,
              400
            );
          }

          if (
            ticket.salesStartAt &&
            ticket.salesStartAt > now
          ) {
            throw new AppError("Ticket sales have not started.", 400);
          }

          if (
            ticket.salesEndAt &&
            ticket.salesEndAt <= now
          ) {
            throw new AppError("Ticket sales have ended.", 400);
          }

          const subtotalPaise =
            ticket.pricePaise * BigInt(item.quantity);

          totalAmountPaise += subtotalPaise;

          // Atomic inventory reservation.
          const reservation = await tx.ticketType.updateMany({
            where: {
              id: ticket.id,
              isActive: true,
              totalQuantity: {
                gte: ticket.reservedQuantity + ticket.soldQuantity + item.quantity,
              },
              reservedQuantity: ticket.reservedQuantity,
              soldQuantity: ticket.soldQuantity,
            },
            data: {
              reservedQuantity: {
                increment: item.quantity,
              },
            },
          });

          if (reservation.count !== 1) {
            throw new AppError(
              `Insufficient tickets available for ${ticket.name}.`,
              409
            );
          }

          bookingItems.push({
            ticketTypeId: ticket.id,
            quantity: item.quantity,
            unitPricePaise: ticket.pricePaise,
            subtotalPaise,
          });
        }

        const createdBooking = await tx.booking.create({
          data: {
            bookingReference: generateBookingReference(),
            userId: req.user.id,
            status: "PENDING",
            totalAmountPaise,
            currency: "INR",
            expiresAt,
            items: {
              create: bookingItems,
            },
          },
          include: {
            items: {
              include: {
                ticketType: {
                  select: {
                    id: true,
                    name: true,
                    event: {
                      select: {
                        id: true,
                        title: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        return createdBooking;
      },
      {
        isolationLevel: "Serializable",
        maxWait: 5000,
        timeout: 10000,
      }
    );

    return res.status(201).json({
      success: true,
      message: "Booking created successfully. Complete payment before it expires.",
      data: {
        booking: {
          ...booking,
          totalAmountPaise: booking.totalAmountPaise.toString(),
          items: booking.items.map((item) => ({
            ...item,
            unitPricePaise: item.unitPricePaise.toString(),
            subtotalPaise: item.subtotalPaise.toString(),
          })),
        },
      },
    });
  } catch (error) {
    if (error instanceof AppError) {
      return next(error);
    }

    if (error.code === "P2034") {
      return next(
        new AppError(
          "Booking conflict occurred. Please try again.",
          409
        )
      );
    }

    next(error);
  }
}

export async function getMyBookings(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );

    const where = {
      userId: req.user.id,
    };

    const [bookings, total] = await prisma.$transaction([
      prisma.booking.findMany({
        where,
        include: {
          items: {
            include: {
              ticketType: {
                select: {
                  id: true,
                  name: true,
                  event: {
                    select: {
                      id: true,
                      title: true,
                      startAt: true,
                      status: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.booking.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      results: bookings.length,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      data: {
        bookings: bookings.map((booking) => ({
          ...booking,
          totalAmountPaise: booking.totalAmountPaise.toString(),
          items: booking.items.map((item) => ({
            ...item,
            unitPricePaise: item.unitPricePaise.toString(),
            subtotalPaise: item.subtotalPaise.toString(),
          })),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getBookingById(req, res, next) {
  try {
    const { bookingId } = req.params;

    const booking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        userId: req.user.id,
      },
      include: {
        items: {
          include: {
            ticketType: {
              select: {
                id: true,
                name: true,
                event: {
                  select: {
                    id: true,
                    title: true,
                    startAt: true,
                    endAt: true,
                    venue: {
                      select: {
                        name: true,
                        address: true,
                        city: true,
                      },
                    },
                  },
                },
              },
            },
            refunds: true,
          },
        },
        payments: {
          select: {
            id: true,
            status: true,
            amountPaise: true,
            currency: true,
            gateway: true,
            paidAt: true,
            createdAt: true,
          },
        },
      },
    });

    if (!booking) {
      return next(new AppError("Booking not found.", 404));
    }

    return res.status(200).json({
      success: true,
      data: {
        booking: {
          ...booking,
          totalAmountPaise: booking.totalAmountPaise.toString(),
          items: booking.items.map((item) => ({
            ...item,
            unitPricePaise: item.unitPricePaise.toString(),
            subtotalPaise: item.subtotalPaise.toString(),
            refunds: item.refunds.map((refund) => ({
              ...refund,
              amountPaise: refund.amountPaise.toString(),
            })),
          })),
          payments: booking.payments.map((payment) => ({
            ...payment,
            amountPaise: payment.amountPaise.toString(),
          })),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelBooking(req, res, next) {
  try {
    const { bookingId } = req.params;
    const cancelledBooking = await cancelUserBooking(bookingId, req.user.id);

    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully.",
      data: {
        booking: cancelledBooking,
      },
    });
  } catch (error) {
    next(error);
  }
}