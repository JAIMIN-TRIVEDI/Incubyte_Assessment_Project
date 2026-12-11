-- AlterTable
ALTER TABLE "webhook_events" ADD COLUMN     "next_retry_at" TIMESTAMPTZ(3);
