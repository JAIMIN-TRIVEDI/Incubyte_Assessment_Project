import prisma from "../config/database.js";
import { razorpay } from "../config/razorpay.js";
import AppError from "../utils/AppError.js";
import { verifyRazorpaySignature } from "../utils/razorpayVerification.js";



async function findRazorpayOrderForPayment(payment, booking) {
  const response = await razorpay.orders.all({
    receipt: payment.id,
    count: 10,
  });

  const matchingOrders = (response.items || []).filter((order) => {
    return (
      order.receipt === payment.id &&
      order.amount === Number(payment.amountPaise) &&
      order.currency === "INR" &&
      order.notes?.paymentId === payment.id &&
      order.notes?.bookingId === booking.id &&
      order.notes?.bookingReference === booking.bookingReference
    );
  });

  if (matchingOrders.length > 1) {
    throw new AppError(
      "Multiple Razorpay orders were found for this payment. Manual verification is required.",
      409
    );
  }

  return matchingOrders[0] || null;
}


export async function createRazorpayOrder(bookingId, userId) {
  const booking = await prisma.booking.findFirst({
    where: {
      id: bookingId,
      userId,
    },
    select: {
      id: true,
      bookingReference: true,
      status: true,
      totalAmountPaise: true,
      currency: true,
      expiresAt: true,
    },
  });

  if (!booking) {
    throw new AppError("Booking not found.", 404);
  }

  if (booking.status !== "PENDING") {
    throw new AppError("This booking is not awaiting payment.", 409);
  }

  if (!booking.expiresAt || booking.expiresAt <= new Date()) {
    throw new AppError("This booking has expired.", 409);
  }

  if (booking.currency !== "INR") {
    throw new AppError("Only INR payments are supported.", 400);
  }

  const amount = Number(booking.totalAmountPaise);

  if (!Number.isSafeInteger(amount) || amount < 100) {
    throw new AppError(
      "Booking amount must be at least INR 1 and within the supported amount range.",
      400
    );
  }

  // Look for any active local payment attempt, including one
  // whose Razorpay order is still being initialized.
  const existingPayment = await prisma.payment.findFirst({
    where: {
      bookingId: booking.id,
      gateway: "RAZORPAY",
      status: { in: ["CREATED", "PENDING"] },
    },
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      gatewayOrderId: true,
      amountPaise: true,
      currency: true,
      status: true,
    },
  });

  if (existingPayment) {
    // Another request may have created the local payment record
    // but may still be initializing its Razorpay order.
    if (!existingPayment.gatewayOrderId) {
      let recoveredOrder;

      try {
        recoveredOrder = await findRazorpayOrderForPayment(
          existingPayment,
          booking
        );
      } catch (error) {
        console.error("Razorpay order recovery lookup failed:", error);

        throw new AppError(
          "Unable to verify the payment order right now. Please try again shortly.",
          502
        );
      }

      if (!recoveredOrder) {
        throw new AppError(
          "The payment order is still being verified. Please try again shortly.",
          409
        );
      }

      try {
        await prisma.payment.update({
          where: { id: existingPayment.id },
          data: { gatewayOrderId: recoveredOrder.id },
        });

        existingPayment.gatewayOrderId = recoveredOrder.id;
      } catch (error) {
        console.error("Failed to save recovered Razorpay order ID:", error);

        throw new AppError(
          "The payment order was found but could not be saved. Please try again shortly.",
          502
        );
      }
    }

    // Do not create another order if the existing gateway order cannot
    // be checked. This avoids accidentally creating duplicate orders.
    let gatewayOrder;

    try {
      gatewayOrder = await razorpay.orders.fetch(
        existingPayment.gatewayOrderId
      );
    } catch (error) {
      console.error("Could not verify existing Razorpay order:", error);
      throw new AppError(
        "Unable to verify your existing payment order. Please try again shortly.",
        502
      );
    }

    if (gatewayOrder.status === "paid") {
      throw new AppError(
        "This payment order is already paid. Payment reconciliation is required.",
        409
      );
    }

    const orderMatches =
      gatewayOrder.id === existingPayment.gatewayOrderId &&
      gatewayOrder.amount === amount &&
      gatewayOrder.currency === "INR" &&
      (
        gatewayOrder.receipt === existingPayment.id ||
        gatewayOrder.receipt === booking.bookingReference
      ) &&
      gatewayOrder.notes?.bookingId === booking.id &&
      gatewayOrder.notes?.bookingReference === booking.bookingReference &&
      existingPayment.amountPaise === booking.totalAmountPaise &&
      existingPayment.currency === "INR";

    if (!orderMatches) {
      throw new AppError(
        "The existing payment order does not match this booking. Please contact support.",
        409
      );
    }

    if (["created", "attempted"].includes(gatewayOrder.status)) {
      return {
        payment: {
          ...existingPayment,
          amountPaise: existingPayment.amountPaise.toString(),
        },
        razorpayOrder: {
          id: gatewayOrder.id,
          amount: gatewayOrder.amount,
          currency: gatewayOrder.currency,
        },
      };
    }

    // The gateway order is no longer usable. Mark this local attempt
    // failed before creating a replacement attempt.
    await prisma.payment.update({
      where: { id: existingPayment.id },
      data: { status: "FAILED" },
    });
  }

  // No reusable order exists. Create a new local payment attempt.
  // The database unique index protects against concurrent requests.
  let payment;

  try {
    payment = await prisma.payment.create({
      data: {
        bookingId: booking.id,
        gateway: "RAZORPAY",
        status: "CREATED",
        amountPaise: booking.totalAmountPaise,
        currency: "INR",
      },
    });
  } catch (error) {
    // Prisma P2002 indicates a unique-constraint conflict.
    if (error.code === "P2002") {
      const activePayment = await prisma.payment.findFirst({
        where: {
          bookingId: booking.id,
          gateway: "RAZORPAY",
          status: { in: ["CREATED", "PENDING"] },
        },
        select: {
          id: true,
        },
      });

      // Another request won the race and created the active attempt.
      if (activePayment) {
        throw new AppError(
          "A payment order is currently being initialized. Please try again shortly.",
          409
        );
      }
    }

    // Preserve unrelated database errors.
    throw error;
  }

  let order;

  try {
    order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: payment.id,
      partial_payment: false,
      notes: {
        bookingId: booking.id,
        bookingReference: booking.bookingReference,
        paymentId: payment.id,
      },
    });
  } catch (error) {
    console.error("Razorpay order creation failed:", error);

    try {
      order = await findRazorpayOrderForPayment(payment, booking);
    } catch (recoveryError) {
      console.error("Razorpay order recovery lookup failed:", recoveryError);
    }

    if (!order) {
      throw new AppError(
        "Unable to initiate payment. Please try again.",
        502
      );
    }
  }

  let updatedPayment;

  try {
    updatedPayment = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        gatewayOrderId: order.id,
      },
      select: {
        id: true,
        gatewayOrderId: true,
        amountPaise: true,
        currency: true,
        status: true,
      },
    });
  } catch (error) {
    console.error("Failed to save Razorpay order ID:", error);

    throw new AppError(
      "The payment order was created but could not be saved. Please try again shortly.",
      502
    );
  }

  return {
    payment: {
      ...updatedPayment,
      amountPaise: updatedPayment.amountPaise.toString(),
    },
    razorpayOrder: {
      id: order.id,
      amount: order.amount,
      currency: order.currency,
    },
  };
}
export async function verifyAndConfirmPayment({
  bookingId,
  userId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  const payment = await prisma.payment.findFirst({
    where: {
      bookingId,
      gatewayOrderId: razorpayOrderId,
      booking: {
        userId,
      },
    },
    include: {
      booking: {
        include: {
          items: true,
        },
      },
    },
  });

  if (!payment) {
    throw new AppError("Payment order not found.", 404);
  }

  if (payment.status === "SUCCESS") {
    if (payment.gatewayPaymentId === razorpayPaymentId) {
      return {
        alreadyConfirmed: true,
        bookingId: payment.bookingId,
      };
    }

    throw new AppError("This payment order has already been used.", 409);
  }

  if (payment.status !== "CREATED" && payment.status !== "PENDING") {
    throw new AppError("This payment attempt cannot be verified.", 409);
  }

  const isValid = verifyRazorpaySignature({
    orderId: payment.gatewayOrderId,
    paymentId: razorpayPaymentId,
    signature: razorpaySignature,
  });

  if (!isValid) {
    throw new AppError("Invalid payment signature.", 400);
  }

  // Fetch payment details from Razorpay rather than trusting the browser.
  const gatewayPayment = await razorpay.payments.fetch(razorpayPaymentId);

  if (
    gatewayPayment.order_id !== payment.gatewayOrderId ||
    gatewayPayment.status !== "captured" ||
    gatewayPayment.currency !== "INR" ||
    BigInt(gatewayPayment.amount) !== payment.amountPaise
  ) {
    throw new AppError(
      "Payment details could not be verified with Razorpay.",
      400
    );
  }

  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const currentPayment = await tx.payment.findUnique({
        where: { id: payment.id },
      });

      if (!currentPayment) {
        throw new AppError("Payment record not found.", 404);
      }

      if (currentPayment.status === "SUCCESS") {
        if (currentPayment.gatewayPaymentId === razorpayPaymentId) {
          return {
            alreadyConfirmed: true,
            bookingId: payment.bookingId,
          };
        }

        throw new AppError("Another payment has already succeeded.", 409);
      }

      const currentBooking = await tx.booking.findUnique({
        where: { id: payment.bookingId },
        include: { items: true },
      });

      if (
        !currentBooking ||
        currentBooking.status !== "PENDING" ||
        !currentBooking.expiresAt ||
        currentBooking.expiresAt <= now
      ) {
        throw new AppError(
          "Booking has expired or is no longer awaiting payment. Payment reconciliation is required.",
          409
        );
      }

      // Claim the booking so two payment attempts cannot both confirm it.
      const claimedBooking = await tx.booking.updateMany({
        where: {
          id: currentBooking.id,
          status: "PENDING",
          expiresAt: { gt: now },
        },
        data: {
          status: "CONFIRMED",
          confirmedAt: now,
          expiresAt: null,
        },
      });

      if (claimedBooking.count !== 1) {
        throw new AppError("Booking could not be confirmed.", 409);
      }

      for (const item of currentBooking.items) {
        if (item.status !== "PENDING") {
          throw new AppError("Booking item is not awaiting confirmation.", 409);
        }

        const inventoryUpdated = await tx.ticketType.updateMany({
          where: {
            id: item.ticketTypeId,
            reservedQuantity: { gte: item.quantity },
          },
          data: {
            reservedQuantity: { decrement: item.quantity },
            soldQuantity: { increment: item.quantity },
          },
        });

        if (inventoryUpdated.count !== 1) {
          throw new AppError("Ticket inventory could not be confirmed.", 409);
        }
      }

      await tx.bookingItem.updateMany({
        where: {
          bookingId: currentBooking.id,
          status: "PENDING",
        },
        data: {
          status: "CONFIRMED",
        },
      });

      const successfulPayment = await tx.payment.updateMany({
        where: {
          id: payment.id,
          status: { in: ["CREATED", "PENDING"] },
        },
        data: {
          status: "SUCCESS",
          gatewayPaymentId: razorpayPaymentId,
          gatewaySignature: razorpaySignature,
          paidAt: now,
        },
      });

      if (successfulPayment.count !== 1) {
        throw new AppError("Payment status could not be updated.", 409);
      }

      return {
        alreadyConfirmed: false,
        bookingId: currentBooking.id,
        bookingReference: currentBooking.bookingReference,
      };
    },
    {
      isolationLevel: "Serializable",
      maxWait: 5000,
      timeout: 15000,
    }
  );
}

export async function confirmPaymentFromWebhook({
  razorpayOrderId,
  razorpayPaymentId,
}) {
  const payment = await prisma.payment.findFirst({
    where: {
      gatewayOrderId: razorpayOrderId,
    },
    include: {
      booking: {
        include: {
          items: true,
        },
      },
    },
  });

  if (!payment) {
    throw new Error("No local payment found for this Razorpay order.");
  }

  // Confirm the payment directly with Razorpay.
  const gatewayPayment = await razorpay.payments.fetch(razorpayPaymentId);

  if (
    gatewayPayment.order_id !== payment.gatewayOrderId ||
    gatewayPayment.id !== razorpayPaymentId ||
    gatewayPayment.status !== "captured" ||
    gatewayPayment.currency !== "INR" ||
    BigInt(gatewayPayment.amount) !== payment.amountPaise
  ) {
    throw new Error("Razorpay payment details do not match the local payment.");
  }

  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const currentPayment = await tx.payment.findUnique({
        where: { id: payment.id },
      });

      if (!currentPayment) {
        throw new Error("Local payment record no longer exists.");
      }

      // Idempotency: the same successful payment must not be applied twice.
      if (currentPayment.status === "SUCCESS") {
        if (currentPayment.gatewayPaymentId === razorpayPaymentId) {
          return { alreadyConfirmed: true };
        }

        throw new Error("A different payment has already succeeded.");
      }

      if (!["CREATED", "PENDING"].includes(currentPayment.status)) {
        throw new Error("This payment attempt cannot be confirmed.");
      }

      const booking = await tx.booking.findUnique({
        where: { id: payment.bookingId },
        include: { items: true },
      });

      if (
        !booking ||
        booking.status !== "PENDING" ||
        !booking.expiresAt ||
        booking.expiresAt <= now
      ) {
        throw new Error(
          "Booking expired or is no longer pending. Manual payment reconciliation is required."
        );
      }

      const claimed = await tx.booking.updateMany({
        where: {
          id: booking.id,
          status: "PENDING",
          expiresAt: { gt: now },
        },
        data: {
          status: "CONFIRMED",
          confirmedAt: now,
          expiresAt: null,
        },
      });

      if (claimed.count !== 1) {
        throw new Error("Could not claim booking for confirmation.");
      }

      for (const item of booking.items) {
        if (item.status !== "PENDING") {
          throw new Error("A booking item is not pending.");
        }

        const inventory = await tx.ticketType.updateMany({
          where: {
            id: item.ticketTypeId,
            reservedQuantity: { gte: item.quantity },
          },
          data: {
            reservedQuantity: { decrement: item.quantity },
            soldQuantity: { increment: item.quantity },
          },
        });

        if (inventory.count !== 1) {
          throw new Error("Could not update ticket inventory.");
        }
      }

      await tx.bookingItem.updateMany({
        where: {
          bookingId: booking.id,
          status: "PENDING",
        },
        data: {
          status: "CONFIRMED",
        },
      });

      const paymentUpdated = await tx.payment.updateMany({
        where: {
          id# Final Git Preparation Audit — Incubyte Event Booking Platform

Project:
`D:\Jaimin_Files\Sem3\Incubyte_Assessment_Project`

We are preparing to create the first meaningful commits in this newly initialized Git repository.

The following work has been completed since the original audit:
- Booking cancellation service and tests.
- Booking cancellation API endpoint.
- Booking cancellation UI.
- Root `README.md` created as canonical documentation.

## Strict restrictions
- READ ONLY.
- Do not stage, commit, reset, amend, or alter Git history.
- Do not modify any files.
- Do not install packages.
- Do not expose secrets or `.env` values.
- Do not invent historical development dates or claim reconstructed commits are historical.

## Tasks

### 1. Inspect current Git state
Report:
- Current branch.
- Whether commits exist.
- Exact `git status --short` output.
- All tracked and untracked files.
- Ignored files that should remain ignored.
- Any accidentally exposed secrets or sensitive files among Git-eligible files. Inspect safely without printing secret values.

### 2. Inspect the new changes
Verify the actual contents and implementation of:
- `bookingCancellationService.js`
- `bookingCancellationService.test.js`
- `bookingController.js`
- `bookingRoutes.js`
- `Bookings.jsx`
- Root `README.md`

Check whether the README accurately documents the cancellation feature, test results, limitations and remaining work.

### 3. Prepare the complete commit plan
Produce a detailed, feature-by-feature commit sequence based on actual file dependencies.

Include:
- Root repository configuration.
- Backend project setup.
- Prisma schema and initial migration.
- Authentication.
- Categories and venues.
- Events and ticket types.
- Booking creation.
- Booking expiry.
- Booking cancellation.
- Razorpay integration.
- Payment recovery and concurrency protection.
- Webhook ingestion.
- Webhook processing and retry scheduling.
- Frontend setup.
- Frontend authentication.
- Frontend event browsing and booking.
- Frontend cancellation.
- Documentation and final verification.

These are possible boundaries, not mandatory separate commits. Adjust them based on the actual code and dependencies.

For every proposed commit include:
1. Commit message.
2. Exact file paths.
3. Dependencies.
4. Reason for grouping.
5. Verification evidence available.

Keep the README updated in the same commit as each related feature whenever appropriate. Avoid a documentation commit that falsely suggests the documentation was written earlier than it was.

### 4. Identify submission requirements
Report whether the repository currently contains:
- Required AI conversation histories in `prompts/`.
- AI co-author trailers (currently impossible to establish without commits).
- Main README and historical handover.
- Assessment-related test evidence.

Identify missing items honestly.

### 5. Ask for information needed before the first commit
Do not guess:
- The exact date on which I received the assessment.
- The AI tool attribution name and email to use in commit trailers, if required by the assessment.

## Final output
Return the complete proposed commit sequence, exact file mapping, Git status, security findings and outstanding decisions.

Do not stage or commit anything. Wait for my approval.: payment.id,
          status: { in: ["CREATED", "PENDING"] },
        },
        data: {
          status: "SUCCESS",
          gatewayPaymentId: razorpayPaymentId,
          paidAt: now,
        },
      });

      if (paymentUpdated.count !== 1) {
        throw new Error("Could not update payment status.");
      }

      return {
        alreadyConfirmed: false,
        bookingReference: booking.bookingReference,
      };
    },
    {
      isolationLevel: "Serializable",
      maxWait: 5000,
      timeout: 15000,
    }
  );
}
