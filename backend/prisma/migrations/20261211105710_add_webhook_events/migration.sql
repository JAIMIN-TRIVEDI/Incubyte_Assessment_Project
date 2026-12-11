-- AlterTable
ALTER TABLE "webhook_events" ADD COLUMN     "gateway_order_id" VARCHAR(100),
ADD COLUMN     "gateway_payment_id" VARCHAR(100);

-- CreateIndex
CREATE INDEX "webhook_events_gateway_order_id_idx" ON "webhook_events"("gateway_order_id");
