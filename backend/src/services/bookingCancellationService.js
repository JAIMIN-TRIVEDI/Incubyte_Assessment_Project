import prisma from "../config/database.js";
import AppError from "../utils/AppError.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Cancel an unpaid PENDING booking owned by the requesting user,
 * restoring reserved ticket inventory atomically.
 */
export async function cancelUserBooking(bookingId, userId) {
  if (!bookingId || typeof bookingId !== "string" || !UUID_REGEX.test(bookingId)) {
    throw new AppError("Invalid booking ID.", 400);
  }

  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        select: {
          id: true,
          userId: true,
          bookingReference: true,
          status: true,
          expiresAt: true,
          items: {
            select: {
              id: true,
              ticketTypeId: true,
              quantity: true,
              status: true,
              event: {
                select: {
                  id: true,
                  startDatetime: true,
                },
              },
            },
          },
        },
      });

      if (!booking) {
        throw new AppError("Booking not found.", 404);
      }

      if (booking.userId !== userId) {
        throw new AppError("You are not authorized to cancel this booking.", 403);
      }

      if (booking.status === "CANCELLED") {
        throw new AppError("This booking is already cancelled.", 409);
      }

      if (booking.status === "EXPIRED") {
        throw new AppError("This booking has already expired.", 409);
      }

      if (booking.status === "CONFIRMED") {
        throw new AppError(
          "Paid bookings cannot be cancelled online because automated refunds are not supported.",
          409
        );
      }

      if (booking.status !== "PENDING") {
        throw new AppError("This booking cannot be cancelled.", 409);
      }

      if (booking.expiresAt && booking.expiresAt <= now) {
        throw new AppError("This booking has already expired.", 409);
      }

      const paidPayment = await tx.payment.findFirst({
        where: {
          bookingId: booking.id,
          status: { in: ["CAPTURED", "AUTHORIZED"] },
        },
        select: { id: true, status: true },
      });

      if (paidPayment) {
        throw new AppError(
          "Paid bookings cannot be cancelled online because automated refunds are not supported.",
          409
        );
      }

      const hasStartedEvent = booking.items.some(
        (item) => item.event?.startDatetime && item.event.startDatetime <= now
      );

      if (hasStartedEvent) {
        throw new AppError(
          "Bookings cannot be cancelled after the event has started.",
          409
        );
      }

      // Atomically claim the PENDING booking so concurrent requests
      // cannot restore inventory more than once.
      const claimed = await tx.booking.updateMany({
        where: {
          id: booking.id,
          userId,
          status: "PENDING",
        },
        data: {
          status: "CANCELLED",
        },
      });

      if (claimed.count !== 1) {
        throw new AppError(
          "Booking cancellation could not be completed. Please refresh and try again.",
          409
        );
      }

      const pendingItems = booking.items.filter((item) => item.status === "PENDING");

      for (const item of pendingItems) {
        const released = await tx.ticketType.updateMany({
          where: {
            id: item.ticketTypeId,
            reservedQuantity: { gte: item.quantity },
          },
          data: {
            reservedQuantity: { decrement: item.quantity },
          },
        });

        if (released.count !== 1) {
          throw new AppError(
            `Inventory release failed for ticket type ${item.ticketTypeId}.`,
            409
          );
        }
      }

      if (pendingItems.length > 0) {
        await tx.bookingItem.updateMany({
          where: {
            bookingId: booking.id,
            status: "PENDING",
          },
          data: {
            status: "CANCELLED",
            cancelledAt: now,
            cancellationReason: "Cancelled by customer.",
          },
        });
      }

      return {
        id: booking.id,
        bookingReference: booking.bookingReference,
        status: "CANCELLED",
        restoredItemCount: pendingItems.length,
      };
    },
    {
      isolationLevel: "Serializable",
      maxWait: 5000,
      timeout: 15000,
    }
  );
}
