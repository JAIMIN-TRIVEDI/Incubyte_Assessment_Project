import prisma from "../config/database.js";
import { verifyWebhookSignature } from "../utils/razorpayWebhookVerification.js";

export async function handleRazorpayWebhook(req, res) {
    const signature = req.headers["x-razorpay-signature"];
    const eventId = req.headers["x-razorpay-event-id"];

    // Always verify the original raw body.
    try {
        if (!verifyWebhookSignature(req.body, signature)) {
            return res.status(400).json({
                success: false,
                message: "Invalid webhook signature.",
            });
        }
    } catch (error) {
        console.error("Webhook signature configuration error:", error);
        return res.status(500).json({ success: false });
    }

    if (
        typeof eventId !== "string" ||
        eventId.length === 0 ||
        eventId.length > 100
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid webhook event ID.",
        });
    }

    let event;

    try {
        event = JSON.parse(req.body.toString("utf8"));
    } catch {
        return res.status(400).json({
            success: false,
            message: "Invalid webhook JSON.",
        });
    }

    if (typeof event.event !== "string") {
        return res.status(400).json({
            success: false,
            message: "Invalid webhook event type.",
        });
    }

    try {
        const paymentEntity = event.payload?.payment?.entity;

        await prisma.webhookEvent.create({
            data: {
                eventId,
                eventType: event.event,
                status: "RECEIVED",

                gatewayOrderId:
                    typeof paymentEntity?.order_id === "string"
                        ? paymentEntity.order_id
                        : null,

                gatewayPaymentId:
                    typeof paymentEntity?.id === "string"
                        ? paymentEntity.id
                        : null,
            },
        });

        return res.status(200).json({
            success: true,
            message: "Webhook received.",
        });
    } catch (error) {
        if (error.code === "P2002") {
            return res.status(200).json({
                success: true,
                message: "Duplicate webhook ignored.",
            });
        }

        console.error("Webhook persistence failed:", error);

        // Non-2xx tells Razorpay that it should retry delivery.
        return res.status(503).json({ success: false });
    }
}