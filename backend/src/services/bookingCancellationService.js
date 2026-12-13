import prisma from "../config/database.js";
import AppError from "../utils/AppError.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Cancel an eligible PENDING or CONFIRMED booking owned by the requesting user,
 * restoring reserved or sold ticket inventory atomically.
 * For CONFIRMED bookings with a succeeded payment, records a PENDING refund
 * without initiating an automated Razorpay refund call.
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
              ticketType: {
                select: {
                  event: {
                    select: {
                      id: true,
                      startAt: true,
                    },
                  },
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

      if (booking.status !== "PENDING" && booking.status !== "CONFIRMED") {
        throw new AppError("This booking cannot be cancelled.", 409);
      }

      const isConfirmed = booking.status === "CONFIRMED";

      if (!isConfirmed && booking.expiresAt && booking.expiresAt <= now) {
        throw new AppError("This booking has already expired.", 409);
      }

      if (!isConfirmed) {
        const paidPayment = await tx.payment.findFirst({
          where: {
            bookingId: booking.id,
            status: { in: ["SUCCESS"] },
          },
          select: { id: true, status: true },
        });

        if (paidPayment) {
          throw new AppError(
            "Paid bookings cannot be cancelled online because automated refunds are not supported.",
            409
          );
        }
      }

      const hasStartedEvent = booking.items.some((item) => {
        const eventStart =
          item.ticketType?.event?.startAt ||
          item.event?.startAt ||
          item.event?.startDatetime;
        return eventStart && eventStart <= now;
      });

      if (hasStartedEvent) {
        throw new AppError(
          "Bookings cannot be cancelled after the event has started.",
          409
        );
      }

      // Atomically claim the booking so concurrent requests
      // cannot restore inventory more than once.
      const claimed = await tx.booking.updateMany({
        where: {
          id: booking.id,
          userId,
          status: booking.status,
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

      const targetItemStatus = isConfirmed ? "CONFIRMED" : "PENDING";
      const itemsToRestore = booking.items.filter(
        (item) => item.status === targetItemStatus
      );

      for (const item of itemsToRestore) {
        const released = isConfirmed
          ? await tx.ticketType.updateMany({
              where: {
                id: item.ticketTypeId,
                soldQuantity: { gte: item.quantity },
              },
              data: {
                soldQuantity: { decrement: item.quantity },
              },
            })
          : await tx.ticketType.updateMany({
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

      if (itemsToRestore.length > 0) {
        await tx.bookingItem.updateMany({
          where: {
            bookingId: booking.id,
            status: targetItemStatus,
          },
          data: {
            status: "CANCELLED",
            cancelledAt: now,
            cancellationReason: "Cancelled by customer.",
          },
        });
      }

      let refundStatus = null;

      if (isConfirmed) {
        const succeededPayment = await tx.payment.findFirst({
          where: {
            bookingId: booking.id,
            status: "SUCCESS",
          },
          select: {
            id: true,
            amountPaise: true,
          },
        });

        if (succeededPayment) {
          const existingRefund = await tx.paymentRefund.findFirst({
            where: { paymentId: succeededPayment.id },
            select: { id: true, status: true },
          });

          if (!existingRefund) {
            await tx.paymentRefund.create({
              data: {
                paymentId: succeededPayment.id,
                status: "PENDING",
                amountPaise: succeededPayment.amountPaise,
                reason: "Customer cancelled confirmed booking.",
              },
            });
            refundStatus = "PENDING";
          } else {
            refundStatus = existingRefund.status;
          }
        }
      }

      return {
        id: booking.id,
        bookingReference: booking.bookingReference,
        status: "CANCELLED",
        restoredItemCount: itemsToRestore.length,
        refundStatus,
      };
    },
    {
      isolationLevel: "Serializable",
      maxWait: 5000,
      timeout: 15000,
    }
  );
}
