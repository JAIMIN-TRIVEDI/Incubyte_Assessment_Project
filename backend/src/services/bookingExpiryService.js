import prisma from "../config/database.js";

export async function expirePendingBookings() {
  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const expiredBookings = await tx.booking.findMany({
        where: {
          status: "PENDING",
          expiresAt: {
            lte: now,
          },
        },
        select: {
          id: true,
        },
        take: 100,
      });

      let expiredCount = 0;

      for (const booking of expiredBookings) {
        // Claim the booking so another cleanup process
        // cannot release its inventory a second time.
        const claimed = await tx.booking.updateMany({
          where: {
            id: booking.id,
            status: "PENDING",
            expiresAt: {
              lte: now,
            },
          },
          data: {
            status: "EXPIRED",
          },
        });

        if (claimed.count !== 1) {
          continue;
        }

        const items = await tx.bookingItem.findMany({
          where: {
            bookingId: booking.id,
            status: "PENDING",
          },
          select: {
            id: true,
            ticketTypeId: true,
            quantity: true,
          },
        });

        for (const item of items) {
          const released = await tx.ticketType.updateMany({
            where: {
              id: item.ticketTypeId,
              reservedQuantity: {
                gte: item.quantity,
              },
            },
            data: {
              reservedQuantity: {
                decrement: item.quantity,
              },
            },
          });

          if (released.count !== 1) {
            throw new Error(
              `Inventory release failed for ticket type ${item.ticketTypeId}`
            );
          }
        }

        if (items.length > 0) {
          await tx.bookingItem.updateMany({
            where: {
              bookingId: booking.id,
              status: "PENDING",
            },
            data: {
              status: "CANCELLED",
              cancelledAt: now,
              cancellationReason: "Booking expired before payment confirmation.",
            },
          });
        }

        expiredCount++;
      }

      return expiredCount;
    },
    {
      isolationLevel: "Serializable",
      maxWait: 5000,
      timeout: 15000,
    }
  );
}