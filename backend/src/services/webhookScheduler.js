
import cron from "node-cron";
import prisma from "../config/database.js";
import { processWebhookEvent } from "./webhookProcessor.js";

export function startWebhookScheduler() {
  cron.schedule("*/10 * * * * *", async () => {
    try {
      // Recover events interrupted for more than 5 minutes.
      await prisma.webhookEvent.updateMany({
        where: {
          status: "PROCESSING",
          processingStartedAt: {
            lt: new Date(Date.now() - 5 * 60 * 1000),
          },
        },
        data: {
          status: "FAILED",
          processingStartedAt: null,
          nextRetryAt: new Date(Date.now() + 30 * 1000),
          lastError: "Recovered after an interrupted processing attempt.",
        },
      });

      const events = await prisma.webhookEvent.findMany({
        where: {
          status: { in: ["RECEIVED", "FAILED"] },
          attempts: { lt: 5 },
          OR: [
            { nextRetryAt: null },
            { nextRetryAt: { lte: new Date() } },
          ],
        },
        select: { eventId: true },
        orderBy: { receivedAt: "asc" },
        take: 20,
      });

      for (const event of events) {
        await processWebhookEvent(event.eventId);
      }
    } catch (error) {
      console.error("[Webhook Scheduler] Worker failed:", error);
    }
  });

  console.log("[Webhook Scheduler] Started.");
}
