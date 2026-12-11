import { randomBytes } from "crypto";

export function generateBookingReference() {
  const randomPart = randomBytes(5).toString("hex").toUpperCase();

  return `EVT-${Date.now()}-${randomPart}`;
}