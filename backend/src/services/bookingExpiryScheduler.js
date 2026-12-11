import cron from "node-cron";
import { expirePendingBookings } from "./bookingExpiryService.js";

export function startBookingExpiryScheduler() {
  cron.schedule("* * * * *", async () => {
    try {
      const count = await expirePendingBookings();

      if (count > 0) {
        console.log(`[Booking Expiry] Expired ${count} booking(s).`);
      }
    } catch (error) {
      console.error("[Booking Expiry] Cleanup failed:", error);
    }
  });

  console.log("[Booking Expiry] Scheduler started.");
}