CREATE UNIQUE INDEX "payments_one_active_attempt_per_booking"
ON "payments" ("booking_id")
WHERE "status" IN ('CREATED', 'PENDING');