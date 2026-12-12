# Incubyte Event Booking Platform — Complete Project Handover

> **Purpose:** This README consolidates the implementation decisions, architecture, database design, backend work, API behaviour, payment/webhook implementation, debugging history, Postman testing status, environment setup, and exact next steps discussed in the ChatGPT conversation.
>
> **Scope note:** This is a detailed handover reconstructed from the conversation and implementation details shared in it. It is not a literal word-for-word export of every ChatGPT message. Code not pasted or inspected in the conversation is described from the available implementation notes, not claimed to have been independently audited.

---

## 1. Project overview

The project is an event-ticket booking platform.

### Core technology choices

| Area | Technology / decision |
|---|---|
| Backend | Node.js + Express.js |
| Language/module system | JavaScript, ES modules (`"type": "module"`) |
| Database | PostgreSQL |
| ORM | Prisma 7 |
| Authentication | JWT stored in an HTTP-only cookie |
| Password hashing | bcrypt |
| Payments | Razorpay, Test Mode only during development |
| Email | Nodemailer + Gmail SMTP (planned/configured as a project choice) |
| Cache / jobs | Redis planned |
| Message broker | RabbitMQ planned |
| Frontend | React + Vite (setup instructed; completion not yet confirmed) |
| API testing | Postman |
| Local webhook exposure | ngrok Free |
| Hosting preference | Free-tier hosting wherever practical |

### Product requirements and decisions

- Event categories: Concerts and music festivals; sports; conferences/workshops; theatre/performing arts; comedy; educational events; other.
- Currency is INR only.
- Users must register or log in before booking.
- The first administrator is created through a secure database seed script.
- Public registration must never permit a caller to choose the `ADMIN` role.
- An event has one start time and one end time.
- Customers and administrators can cancel, subject to event policy.
- No convenience fee.
- One booking can contain ticket items for multiple events.
- Cancellation is supported at booking-item level, allowing partial cancellation.
- Refunds are represented separately.
- Multiple payment attempts may exist for a booking.
- Immediate booking is the initial flow. The implementation currently creates a 10-minute pending checkout expiry; a formal reservation/hold feature can be treated as a later phase.
- Figma screens should be designed/approved before substantial React UI implementation.
- Learning workflow agreed: understand concepts → write tests → use Antigravity for implementation assistance → review code together.
- The user wants to learn and personally understand Jest tests, SQL/database relationships, booking/payment logic, and Postman API testing.
- The user prefers sequential, clear instructions and verification after each stage.

---

## 2. Cost and payment safety requirements

**The user explicitly requires that this project must not incur payments or charges.**

1. Use Razorpay **Test Mode** only.
2. Never switch to Razorpay Live Mode for development/testing.
3. Never use real card, bank, UPI, or other real payment credentials in test instructions.
4. Never ask the user to paste API secrets, webhook secrets, JWT secrets, database passwords, or other credentials into chat.
5. Do not subscribe to paid ngrok features or paid hosting/services.
6. ngrok currently reported the **Free** plan. Keep usage within its free-plan limits.
7. Before recommending any service, feature, deployment, or integration that could incur a charge, explicitly identify the potential cost and obtain informed approval. Prefer a free alternative.
8. Razorpay Test Mode transactions simulate payments; they should not deduct real money. Confirm the dashboard remains in Test Mode before testing.
9. Do not enter live payment credentials or enable live payment collection.

---

## 3. Database architecture and business rules

### 3.1 Initial application tables

The initial database design contained these 12 application tables:

1. `users`
2. `oauth_accounts`
3. `event_categories`
4. `venues`
5. `events`
6. `ticket_types`
7. `bookings`
8. `booking_items`
9. `payments`
10. `payment_refunds`
11. `notifications`
12. `admin_audit_logs`

A later webhook implementation added a thirteenth table: `webhook_events`.

### 3.2 Relationships

- A user can own bookings.
- A user can have OAuth accounts.
- A user can create events.
- A user can receive notifications.
- A user can perform administrative audit actions.
- An event category has many events.
- A venue has many events.
- An event has many ticket types.
- A booking belongs to one user.
- A booking has many booking items.
- A booking has many payment attempts.
- A booking item references a ticket type.
- A payment can have multiple refund records.
- A refund can be associated with a booking item.
- A webhook event is stored independently for asynchronous processing.

### 3.3 Important booking model decision

A booking does **not** contain a direct `event_id`.

A single booking can include tickets for multiple events. The event is derived through:

`Booking → BookingItem → TicketType → Event`

### 3.4 Inventory rules

Ticket inventory uses:
- `total_quantity`
- `reserved_quantity`
- `sold_quantity`

Invariant:

`reserved_quantity + sold_quantity <= total_quantity`

Amounts are stored as integer paise using PostgreSQL `BIGINT`, not floating-point rupees.

### 3.5 Payment rules

- Currency is INR.
- A payment amount is stored in paise.
- A booking may have multiple payment attempts.
- Only one successful payment per booking is allowed through a partial unique index.
- A payment becomes successful only after server-side Razorpay signature verification and server-side confirmation of the payment with Razorpay.
- Webhook processing must be idempotent.
- Booking/inventory state transitions must use database transactions.
- Refund totals must not exceed captured payment amount less refunds already processed.
- Booking total must match the sum of active booking-item subtotals; backend transaction logic is responsible for maintaining this invariant.

### 3.6 Constraints added to the initial migration

The migration was manually supplemented with these database constraints/indexes:

- `venues_capacity_positive`
- `venues_latitude_valid`
- `venues_longitude_valid`
- `events_valid_schedule`
- `events_valid_cancellation_cutoff`
- `events_valid_refund_percentage`
- `ticket_types_price_nonnegative`
- `ticket_types_total_positive`
- `ticket_types_inventory_valid`
- `ticket_types_valid_sales_period`
- `bookings_amount_nonnegative`
- `bookings_currency_inr`
- `booking_items_quantity_positive`
- `booking_items_prices_nonnegative`
- `booking_items_subtotal_correct`
- `payments_amount_positive`
- `payments_currency_inr`
- `payments_one_success_per_booking` (partial unique index)
- `payment_refunds_amount_positive`

Partial unique index:

```sql
CREATE UNIQUE INDEX payments_one_success_per_booking
ON payments(booking_id)
WHERE status = 'SUCCESS';
```

The user previously queried the database and confirmed the application tables, custom constraints, and partial unique index existed after the initial migration.

---

## 4. Local development environment

### 4.1 Project directory

```text
D:\Jaimin_Files\Sem3\Incubyte_Assessment_Project\
├── backend\
└── frontend\
```

At the latest reported point:
- `backend` contains the backend implementation.
- `frontend` existed but was empty before the latest React setup instructions.
- React/Vite setup was then instructed, but the user had not yet reported completing it.

### 4.2 Environment versions

- Windows / PowerShell
- Node.js `v24.18.0`
- PostgreSQL installed and running locally on port `5432`
- Prisma CLI and Prisma Client `7.10.1`
- ngrok `3.39.11-msix-stable`

### 4.3 PostgreSQL database

- Database: `event_booking_db`
- Role: `event_app`
- Local server: `localhost:5432`

The `.env` database URL has this form:

```env
DATABASE_URL="postgresql://event_app:YOUR_PASSWORD@localhost:5432/event_booking_db?schema=public"
```

Do not commit `.env`.

### 4.4 Installed backend packages

The conversation records installation of:

- `prisma@7`
- `@prisma/client@7`
- `@prisma/adapter-pg`
- `pg`
- `dotenv`
- `bcrypt`
- `express`
- `cors`
- `helmet`
- `morgan`
- `nodemon`
- `jsonwebtoken`
- `cookie-parser`
- `node-cron`
- `razorpay`

### 4.5 Prisma 7 configuration

`package.json` uses:

```json
{
  "type": "module"
}
```

The Prisma config file is named `prisma7.config.ts`. It was intentionally kept with this name because it loaded successfully.

Expected configuration:

```ts
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.js",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
```

Prisma schema generator:

```prisma
generator client {
  provider = "prisma-client-js"
}
```

Datasource:

```prisma
datasource db {
  provider = "postgresql"
}
```

### 4.6 Prisma database client

`src/config/database.js`:

```js
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing from environment variables.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

export default prisma;
```

A database connection test script was used earlier through `prisma.$queryRaw`; migrations succeeded, confirming that the database connection worked at that stage.

---

## 5. Migration history

### Initial migration

The first command:

```powershell
npx prisma migrate dev --name init --create-only
```

initially failed with Prisma error `P3014` because `event_app` did not have permission to create a shadow database.

The user ran this SQL using a PostgreSQL administrator account:

```sql
ALTER USER event_app CREATEDB;
```

Then the create-only migration succeeded and generated:

```text
prisma/migrations/20261211091408_init/migration.sql
```

The user inspected the generated SQL and appended the custom constraints listed above.

Then:

```powershell
npx prisma migrate dev
```

succeeded.

### Webhook migration

A `WebhookEventStatus` enum and `WebhookEvent` model were added, followed by:

```powershell
npx prisma migrate dev --name add_webhook_events
```

The user confirmed completion.

Later, the model was extended with:
- `gatewayOrderId`
- `gatewayPaymentId`
- indexes for both identifiers

The user then ran:

```powershell
npx prisma migrate dev --name add_webhook_payment_identifiers
```

and confirmed completion.

---

## 6. Seed data and administrator setup

`prisma/seed.js` was created.

It:
- Seeds seven event categories using `upsert`.
- Creates the initial administrator using bcrypt hash cost 12.
- Does not create a duplicate administrator if the configured email already belongs to an ADMIN.
- Throws if the configured email exists but is not an ADMIN.
- Requires the configured admin password to be at least 12 characters.
- Uses the Prisma PostgreSQL adapter.
- Disconnects Prisma in `finally`.

The `.env` included these variable names:

```env
ADMIN_NAME="Platform Administrator"
ADMIN_EMAIL="admin@example.com"
ADMIN_PASSWORD="YOUR_STRONG_UNIQUE_PASSWORD"
```

The actual password must remain private and must never be pasted into chat.

The first seed attempt created/upserted the seven categories but stopped because the configured password was shorter than 12 characters. The user was instructed to set a strong password of at least 12 characters and rerun the seed. The user later confirmed that this was done and that category/admin verification was completed.

Seed command:

```powershell
npx prisma db seed
```

Public registration always assigns `CUSTOMER`; it must never accept a role from the request body.

---

## 7. Backend structure

The backend source tree shown in the user's VS Code screenshot included:

```text
backend/
├── src/
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── bookingController.js
│   │   ├── categoryController.js
│   │   ├── eventController.js
│   │   ├── paymentController.js
│   │   ├── ticketTypeController.js
│   │   ├── venueController.js
│   │   └── webhookController.js
│   ├── middlewares/
│   │   ├── authenticate.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   └── notFound.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── bookingRoutes.js
│   │   ├── categoryRoutes.js
│   │   ├── eventRoutes.js
│   │   ├── paymentRoutes.js
│   │   ├── ticketTypeRoutes.js
│   │   ├── venueRoutes.js
│   │   └── webhookRoutes.js
│   ├── services/
│   │   ├── bookingExpiryService.js
│   │   ├── bookingExpiryScheduler.js
│   │   ├── paymentService.js
│   │   ├── webhookProcessor.js
│   │   └── webhookScheduler.js
│   ├── utils/
│   │   ├── AppError.js
│   │   ├── bookingUtils.js
│   │   ├── cookieOptions.js
│   │   ├── jwt.js
│   │   ├── razorpayVerification.js
│   │   └── razorpayWebhookVerification.js
│   ├── config/
│   │   ├── database.js
│   │   └── razorpay.js
│   ├── app.js
│   └── server.js
├── prisma/
│   ├── schema.prisma
│   ├── seed.js
│   └── migrations/
├── scripts/
├── prisma7.config.ts
├── package.json
└── .env
```

Some directory names and files may exist beyond those visible in the screenshot. The screenshot also showed `lib`, `models`, and other folders.

---

## 8. Express application and server

### `src/app.js`

The application uses:
- Express
- CORS
- Helmet
- Morgan
- Cookie parser
- Health endpoint
- Auth/category/event/venue/booking/ticket/payment/webhook routes
- Central not-found and error-handling middleware

Known route mounts:

```text
/api/health
/api/auth
/api/categories
/api/events
/api/venues
/api/bookings
/api
/api/payments
/api/webhooks
```

Webhook route must be mounted **before** `express.json()` because Razorpay webhook signature verification requires the original raw request body.

Expected ordering:

```js
app.use("/api/webhooks", webhookRoutes);
app.use(express.json());
```

CORS currently uses:

```js
cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173",
  credentials: true,
})
```

The cookie configuration will need revisiting for a separately deployed frontend/backend, especially if cross-site cookies are required.

### `src/server.js`

The server:
- Loads dotenv.
- Imports Express app and Prisma.
- Connects Prisma before accepting requests.
- Starts booking-expiry and webhook schedulers.
- Listens on the configured port (default 5000).
- Disconnects on startup failure.

Environment includes:

```env
PORT=5000
FRONTEND_URL="http://localhost:5173"
```

Successful startup logs observed:

```text
[Booking Expiry] Scheduler started.
[Webhook Scheduler] Started.
PostgreSQL connected successfully.
Server running at http://localhost:5000
```

The logs showed scheduler-start messages before the database-connected log. The scheduler callbacks execute later, but the cleaner startup order is:

1. `await prisma.$connect()`
2. Log database connection
3. Start schedulers
4. Start `app.listen(...)`

---

## 9. Centralized errors

### `src/utils/AppError.js`

```js
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith("4") ? "fail" : "error";
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export default AppError;
```

### Error middleware

`src/middlewares/errorHandler.js`:
- Returns the configured status code.
- Responds with `{ success: false, status, message }`.
- Hides 500-level error details in production.

`src/middlewares/notFound.js`:

```js
next(new AppError(`Route not found: ${req.originalUrl}`, 404));
```

Route registration must precede not-found and error middleware.

---

## 10. Authentication implementation

### JWT utility

`src/utils/jwt.js`:

```js
import jwt from "jsonwebtoken";

export function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
  });
}

export function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}
```

Environment variable names:

```env
JWT_SECRET="YOUR_PRIVATE_GENERATED_SECRET"
JWT_EXPIRES_IN="1d"
COOKIE_EXPIRES_IN=86400000
```

Do not share the actual JWT secret.

### Cookie options

`src/utils/cookieOptions.js`:

```js
export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: Number(process.env.COOKIE_EXPIRES_IN) || 86400000,
};
```

Logout clears the cookie with matching `httpOnly`, `secure`, and `sameSite` flags. Deployment may require different cookie settings if frontend and backend are on different sites.

### Authentication middleware

`src/middlewares/authenticate.js`:
- Reads `req.cookies?.token`.
- Verifies JWT.
- Loads the user by decoded ID.
- Selects only `id`, `name`, `email`, `role`, and `status`.
- Rejects missing, inactive, or deleted users.
- Attaches the safe user object to `req.user`.
- Maps invalid/expired JWT errors to HTTP 401.

### Authorization middleware

`authorize(...allowedRoles)`:
- Returns 401 if no authenticated user.
- Returns 403 if the user's role is not permitted.

### Auth controller

The user pasted the actual auth routes, controller, and authentication middleware in the conversation.

`src/routes/authRoutes.js`:

```js
import express from "express";

import {
  register,
  login,
  logout,
  getMe,
} from "../controllers/authController.js";

import authenticate from "../middlewares/authenticate.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);

router.get("/me", authenticate, getMe);

export default router;
```

`register`:
- Requires string `name`, `email`, and `password`.
- Trims name and email; lowercases email.
- Name must be 1–120 characters.
- Email must pass a basic regex and be no longer than 255 characters.
- Password length must be 8–72 characters.
- Checks for duplicate email.
- Hashes password using bcrypt cost 12.
- Creates a user with `role: "CUSTOMER"` and `status: "ACTIVE"`.
- Does not accept a role from the request body.
- Selects safe user fields only.
- Signs a JWT and sets an HTTP-only cookie.
- Handles Prisma `P2002` duplicate-email races with HTTP 409.

Potential improvement identified: bcrypt's 72-byte limit is a byte-length concern, while the current validation checks JavaScript string character length. Consider validating UTF-8 byte length as well.

`login`:
- Requires email and password.
- Normalizes email.
- Finds user.
- Rejects unknown user/no password hash using generic `"Invalid email or password."`.
- Compares password with bcrypt.
- Rejects non-active accounts.
- Signs JWT and sets cookie.
- Returns safe user fields.

`logout`:
- Clears token cookie.
- Returns successful logout response.

`getMe`:
- Returns the authenticated `req.user`.

The user was previously asked to test registration, attempted ADMIN role injection, duplicate email, missing password, login/logout, and auth middleware. The user later disclosed that they had falsely said they completed testing steps after each controller. Therefore, do **not** claim all controller tests were performed. The Postman tests described later are the actual tests evidenced in this conversation.

---

## 11. Event category API

`src/controllers/categoryController.js`:
- Lists active categories.
- Selects id/name/slug/description.
- Orders by name ascending.

Mounted at:

```text
GET /api/categories
```

Seven categories were seeded. The user previously said category testing was done, but because the user later disclosed that earlier testing claims were not truthful, treat only directly evidenced tests as confirmed.

---

## 12. Venue API

Venue model fields include:
- `id`
- `name`
- `address`
- `city`
- `state`
- `country` (default India)
- `postalCode`
- `capacity`
- `latitude`
- `longitude`
- timestamps

Constraints:
- Capacity must be positive if supplied.
- Latitude and longitude must be supplied together and be in valid ranges.

Controller behaviour:
- Creates venue after validating required name/address/city/state.
- Validates country, capacity, coordinate pair/ranges, postal code.
- Lists venues with city/search filters and pagination.
- Uses a Prisma transaction for listing/counting.

Routes:

```text
GET  /api/venues
POST /api/venues    (authenticated ADMIN)
```

Example test venue previously discussed: Ahmedabad Convention Centre, Example Road, Ahmedabad, Gujarat, India, postal 380001, capacity 2000, coordinates 23.0225, 72.5714. This was fictional test data, not a claim of an actual venue.

---

## 13. Event management

Event fields include:
- title, slug, description
- status (`DRAFT`, `PUBLISHED`, `CANCELLED`, `COMPLETED`)
- category, venue, creator IDs
- start/end timestamps
- customer cancellation allowed
- cancellation cutoff hours
- refund percentage
- ticket types
- timestamps

Controller functionality:
- Creates slug and ensures uniqueness.
- Admin-only event creation.
- Validates category, venue, dates, and cancellation policy.
- Public event list returns published events only.
- Supports category slug, venue city, title/description search, pagination.
- Serializes BigInt ticket prices as strings.
- Public event details include category, venue, active ticket types, and availability.
- Admin event list supports pagination/status filter.
- Only DRAFT events can be updated.
- Only DRAFT events can be published; publication requires a future start, end after start, and at least one active ticket type.
- Admin can cancel events; already cancelled/completed events cannot be cancelled again.

Routes:

```text
GET   /api/events
GET   /api/events/:eventId
GET   /api/events/admin/all        (ADMIN)
POST  /api/events                  (ADMIN)
PATCH /api/events/:eventId/publish (ADMIN)
PATCH /api/events/:eventId         (ADMIN)
PATCH /api/events/:eventId/cancel  (ADMIN)
```

A slug-generation race is possible; the unique constraint and `P2002` handling are relevant.

---

## 14. Ticket type API

TicketType fields include:
- event ID
- name/description
- price in paise (`BigInt`)
- total/reserved/sold quantity
- optional sales start/end
- active flag
- timestamps

`createTicketType`:
- Admin-only.
- Validates ticket name.
- Validates `pricePaise` as a non-negative digit string.
- Requires positive integer total quantity.
- Validates optional sales dates and end-after-start.
- Requires existing event in DRAFT.
- Creates ticket with reserved/sold quantities at zero.
- Serializes price as string.

`getEventTicketTypes`:
- Public only for published events.
- Lists active ticket types with availability and price string.

Routes:

```text
GET  /api/events/:eventId/ticket-types
POST /api/events/:eventId/ticket-types  (ADMIN)
```

Mounted at `/api`.

---

## 15. Booking implementation

### Booking model

Important fields:
- `id`
- unique `bookingReference`
- `userId`
- status
- `totalAmountPaise`
- currency (INR)
- `expiresAt`
- `confirmedAt`
- cancellation metadata
- timestamps

### BookingItem model

Important fields:
- booking ID
- ticket type ID
- quantity
- status
- unit price paise
- subtotal paise
- cancellation metadata
- refund relations
- timestamps

Unique constraint: one row per booking/ticket type.

### Booking creation

`POST /api/bookings` is authenticated.

Input:

```json
{
  "items": [
    {
      "ticketTypeId": "UUID",
      "quantity": 1
    }
  ]
}
```

Implementation behaviour:
- Maximum 20 distinct ticket types.
- Quantity 1–10.
- Duplicate ticket type entries rejected.
- Uses a 10-minute expiry.
- Runs a Serializable transaction.
- Validates ticket active, event published, event start in future, and sales window.
- Calculates subtotals/totals using BigInt.
- Reserves inventory through conditional `updateMany`, checking available quantity.
- Creates a PENDING booking and nested booking items.
- Returns ticket/event details and serializes BigInts to strings.
- Prisma serialization conflict `P2034` currently maps to HTTP 409 rather than retrying.

### Booking reference utility

```js
import { randomBytes } from "crypto";

export function generateBookingReference() {
  const randomPart = randomBytes(5).toString("hex").toUpperCase();
  return `EVT-${Date.now()}-${randomPart}`;
}
```

### Booking retrieval

Routes:
- `GET /api/bookings/my`
- `GET /api/bookings/:bookingId`

Router-wide authentication is applied.
- List supports pagination.
- Booking details are restricted to the owner.
- Details include ticket/event/venue/refund/payment safe fields.
- BigInts are serialized as strings.

### Booking expiry

`bookingExpiryService.js`:
- Finds up to 100 expired PENDING bookings.
- Claims booking as EXPIRED.
- Releases reserved ticket inventory.
- Marks booking items CANCELLED.
- Uses a Serializable transaction.

`bookingExpiryScheduler.js` runs every minute and logs how many bookings expired.

The expiry behaviour was directly observed in the user's database: a booking became `EXPIRED` before payment verification.

---

## 16. Razorpay integration

### Environment variables

The backend `.env` contains names similar to:

```env
RAZORPAY_KEY_ID="YOUR_RAZORPAY_TEST_KEY_ID"
RAZORPAY_KEY_SECRET="YOUR_RAZORPAY_TEST_KEY_SECRET"
RAZORPAY_WEBHOOK_SECRET="YOUR_UNIQUE_WEBHOOK_SECRET"
```

The actual credentials are private. Never request or expose them.

### Razorpay configuration

`src/config/razorpay.js`:

```js
import Razorpay from "razorpay";

const keyId = process.env.RAZORPAY_KEY_ID;
const keySecret = process.env.RAZORPAY_KEY_SECRET;

if (!keyId || !keySecret) {
  throw new Error("Razorpay API credentials are missing.");
}

const razorpay = new Razorpay({
  key_id: keyId,
  key_secret: keySecret,
});

export { razorpay, keyId };
```

### Create Razorpay order

`createRazorpayOrder(bookingId, userId)`:
- Finds booking by ID and owner.
- Requires booking status PENDING and not expired.
- Requires INR.
- Reads booking amount in paise and checks safe integer/minimum amount.
- Creates a local Payment with status CREATED.
- Calls Razorpay `orders.create` with amount in paise, INR, booking reference as receipt, partial payment false, and notes containing booking ID/reference.
- Stores the returned gateway order ID.
- On gateway error, marks local payment FAILED and throws HTTP 502.

Known potential issue: if Razorpay order creation succeeds but updating the local DB record fails, the local payment may be marked FAILED while the gateway order exists. Reconciliation is a later reliability improvement.

Route:

```text
POST /api/payments/create-order
```

Authenticated.

### Razorpay Checkout signature verification

`src/utils/razorpayVerification.js`:
- Creates HMAC SHA256 of `orderId|paymentId` using `RAZORPAY_KEY_SECRET`.
- Validates signature is 64 hex characters.
- Uses `timingSafeEqual`.

`verifyAndConfirmPayment`:
- Finds local Payment by booking ID, gateway order ID, and booking owner.
- Is idempotent for the same already-successful payment ID.
- Verifies Checkout signature.
- Fetches payment from Razorpay.
- Checks order ID, payment ID, captured status, INR currency, and exact amount.
- Runs a Serializable transaction.
- Requires booking PENDING and unexpired.
- Claims booking CONFIRMED and clears expiry.
- Moves ticket inventory from reserved to sold.
- Marks booking items CONFIRMED.
- Marks Payment SUCCESS, saves payment ID/signature/paidAt.

Request fields expected by `POST /api/payments/verify`:

```json
{
  "bookingId": "BOOKING_UUID",
  "razorpay_order_id": "RAZORPAY_ORDER_ID",
  "razorpay_payment_id": "GENUINE_RAZORPAY_PAYMENT_ID",
  "razorpay_signature": "GENUINE_RAZORPAY_SIGNATURE"
}
```

The payment ID and signature must come from a genuine Razorpay Test Mode Checkout transaction. Do not invent values.

### Payment verification race/edge cases still requiring attention

- Checkout verification and webhook confirmation can race and may encounter Prisma `P2034`; safe retry/handling should be added.
- If a genuine captured payment arrives after booking expiry, current confirmation throws. A reconciliation/refund path is needed; do not silently ignore a captured payment.
- Payment order creation may need reconciliation if the remote order exists but the local update fails.

---

## 17. Razorpay webhook implementation

### Signature verification

`src/utils/razorpayWebhookVerification.js`:
- Reads `RAZORPAY_WEBHOOK_SECRET`.
- Requires a raw Buffer body and string signature.
- Checks 64-character hex signature.
- Computes HMAC SHA256 on raw body.
- Uses timing-safe comparison.

### Webhook model

Enum:

```prisma
enum WebhookEventStatus {
  RECEIVED
  PROCESSING
  PROCESSED
  FAILED
}
```

Model fields include:
- id
- unique `eventId`
- `eventType`
- status
- attempts
- lastError
- `receivedAt`
- `processedAt`
- `gatewayOrderId`
- `gatewayPaymentId`
- indexes on status/receivedAt and gateway IDs

### Webhook route

`src/routes/webhookRoutes.js`:

```js
import express from "express";
import { handleRazorpayWebhook } from "../controllers/webhookController.js";

const router = express.Router();

router.post(
  "/razorpay",
  express.raw({ type: "application/json" }),
  handleRazorpayWebhook
);

export default router;
```

Mounted before `express.json()`:

```js
app.use("/api/webhooks", webhookRoutes);
app.use(express.json());
```

Webhook endpoint does not use normal user authentication; it validates the Razorpay webhook signature.

### Webhook controller

Current described behaviour:
- Verifies signature using raw request body.
- Requires `x-razorpay-event-id`.
- Parses JSON only after signature validation.
- Extracts event type and payment entity.
- Stores event ID/type/status and Razorpay order/payment IDs.
- Does not store the full webhook payload.
- Duplicate event ID (`P2002`) returns HTTP 200 duplicate ignored.
- Database failure returns HTTP 503.
- Does not confirm payment synchronously in the HTTP request.

### Webhook processor

`processWebhookEvent(eventId)`:
- Claims event by updating status from RECEIVED/FAILED to PROCESSING and increments attempts.
- Loads event.
- For `payment.captured`, requires order/payment IDs and calls `confirmPaymentFromWebhook`.
- Marks event PROCESSED after success.
- On error, logs and marks FAILED with truncated error message.
- Returns boolean indicating whether it processed.

`confirmPaymentFromWebhook`:
- Finds local payment by gateway order ID.
- Fetches payment from Razorpay.
- Checks order ID, payment ID, captured status, INR, and amount.
- Uses Serializable transaction.
- Confirms booking and moves reserved inventory to sold.
- Confirms booking items and marks payment SUCCESS.

### Webhook scheduler

`webhookScheduler.js`:
- Runs every 10 seconds.
- Recovers stale PROCESSING events.
- Loads RECEIVED/FAILED events with attempts under 5.
- Processes up to 20 events sequentially.
- Logs worker errors.

**Known reliability issues to fix before production:**
1. Stale processing recovery currently uses `receivedAt`, which is not the time processing began. A long-waiting event can be marked FAILED repeatedly while it is actively processing. Add `processingStartedAt` or a reliable `updatedAt`, and base stale recovery on that.
2. Failed events can be retried every 10 seconds and may exhaust five attempts too quickly. Add retry backoff/`nextAttemptAt`.
3. Multiple application instances require robust claim/lease semantics.
4. Add handling for valid captured payments arriving after booking expiry.
5. Add race-safe idempotency between Checkout verification and webhook processing.

---

## 18. ngrok setup and current tunnel

The user initially said ngrok was not installed. Later, PowerShell showed:

```text
ngrok version 3.39.11-msix-stable
```

ngrok was started and displayed:

```text
Session Status                online
Account                       Jaimin Trivedi (Plan: Free)
Version                       3.39.11-msix-stable
Region                        India (in)
Latency                        41ms
Web Interface                 http://127.0.0.1:4040
Forwarding                    https://sharpener-rice-valuables.ngrok-free.dev -> http://localhost:5000
Connections                   ttl 0
```

This was the tunnel URL used in the Razorpay webhook configuration:

```text
https://sharpener-rice-valuables.ngrok-free.dev/api/webhooks/razorpay
```

The ngrok URL is temporary and can change after restarting the tunnel. If it changes, update the Razorpay Test Mode webhook URL.

The user explicitly insisted on no payments; the account status showed Free. Do not suggest paid ngrok plans.

### Razorpay dashboard webhook setup

The user opened Razorpay Dashboard in Test Mode and the Add New Webhook modal. The webhook URL was entered. A secret was configured. Alert email was filled. At least `payment.failed` was visibly checked in the screenshot; another event was also selected, but the exact second event is not certain from the screenshot. The assistant advised selecting `payment.captured` and `payment.failed`. The user later said “done continue”, but the exact final selected events were not independently confirmed.

Webhook dashboard should include at least:
- `payment.captured`
- `payment.failed`

The secret entered in Razorpay Dashboard must exactly match `RAZORPAY_WEBHOOK_SECRET` in backend `.env`. Do not share it.

---

## 19. Webhook Prisma Client debugging history

The backend started and logged:

```text
[Booking Expiry] Scheduler started.
[Webhook Scheduler] Started.
PostgreSQL connected successfully.
Server running at http://localhost:5000
```

Then every 10 seconds:

```text
[Webhook Scheduler] Worker failed:
TypeError: Cannot read properties of undefined (reading 'updateMany')
```

This indicated `prisma.webhookEvent` was undefined, likely because Prisma Client had not been regenerated after adding the model, or the generated client did not include the model/schema.

A test script was suggested. There was a sequence of path/filename mistakes:
- `node scripts\test-prisma-cleint.js` failed because of misspelling (`cleint`).
- Running `scripts\...` while already inside the `scripts` folder caused a doubled path.
- Running the script from backend root then failed because the import was relative to the script folder but incorrectly used `./src/config/database.js`.
- Node also showed the script file had a `.js.js` suffix in the reported path.

The correct relative import for a file inside `backend/scripts/` is:

```js
import prisma from "../src/config/database.js";
```

The previous assistant instructed creating a test file and checking `typeof prisma.webhookEvent`, then running `npx prisma generate` if undefined. The user subsequently said “done continue” several times, but no explicit final output of the model check is preserved. Do not claim the test output was seen.

If the webhook model undefined error reappears:
1. Stop server.
2. Check schema includes `model WebhookEvent`.
3. Run `npx prisma generate`.
4. Restart backend.
5. Verify the model exists before scheduler starts.
6. Remove any temporary diagnostic test file if the user wants no temporary files.

The user explicitly stated they do not want temporary files. Do not create disposable scripts/pages or ask them to create temporary files. Prefer durable project files or direct commands that leave no artifacts.

---

## 20. Postman collection and actual testing evidence

A Postman Collection v2.1 JSON file was generated in the conversation:

`Incubyte_Event_Booking_Postman_Collection.json`

It was intended to include:
- Health
- Authentication
- Categories
- Venues
- Events
- Ticket types
- Bookings
- Payments
- Webhooks

The collection includes requests that may depend on IDs and auth cookies from earlier requests. It was described as an initial template; request bodies/assertions may need adjustment to actual controller schemas.

An admin login request was added with collection variables:
- `adminEmail` default `admin@example.com`
- `adminPassword` empty by default

The user must set their own local Postman variable for the seeded admin password. Never include the password in the exported collection.

### User's honest testing disclosure

The user explicitly admitted:

> “i don't want anything temporary because i have not done any testings that you asked me to do after each controller implementation. i just lied.”

This is crucial: do not state that all controller tests passed. Earlier “done” responses cannot be treated as proof of all tests. Testing should now be performed systematically, and the README should maintain honest status.

### Postman screenshots/results actually seen

The user showed:
1. Payment verification request returned HTTP 404:
   ```json
   {
     "success": false,
     "status": "fail",
     "message": "Payment order not found."
   }
   ```
2. Invalid webhook signature request returned HTTP 400:
   ```json
   {
     "success": false,
     "message": "Invalid webhook signature."
   }
   ```

The invalid webhook signature result is **expected negative security behaviour**, and can be counted as a passed negative test: invalid signatures are rejected.

The first payment verification 404 was investigated. SQL showed the local payment existed, but its booking had expired.

### First expired payment record

SQL result:

```text
booking_id:          a1f5152e-ac33-4354-982a-47007c9084b8
user_id:             034c4a17-1224-4dfd-9b5b-e6224e9fc293
booking_status:      EXPIRED
payment_id:          d55b4342-aeb9-4ee2-bb9f-459f5b53cfed
gateway_order_id:    order_UAjMKPDuaqT6lJ
payment_status:      CREATED
```

Payment order response:

```json
{
  "success": true,
  "message": "Payment order created successfully.",
  "data": {
    "payment": {
      "id": "d55b4342-aeb9-4ee2-bb9f-459f5b53cfed",
      "gatewayOrderId": "order_UAjMKPDuaqT6lJ",
      "amountPaise": "10000",
      "currency": "INR",
      "status": "CREATED"
    },
    "razorpayOrder": {
      "id": "order_UAjMKPDuaqT6lJ",
      "amount": 10000,
      "currency": "INR"
    },
    "keyId": "TEST_KEY_ID_RETURNED_BY_API"
  }
}
```

The 404 was therefore associated with an expired booking / verification request state; the exact request body was not visible in that screenshot.

### Postman variable issue

The Verify Razorpay payment request body was shown as:

```text
{{paymentVerifyBody}}
```

The Postman side panel showed a variable containing a booking ID. The previous assistant suspected the collection might have captured incorrect identifiers.

A suggested Postman Post-response script for Create Razorpay order was:

```javascript
pm.test("Payment order created successfully", () => {
    pm.response.to.have.status(200);
});

const response = pm.response.json();

const payment = response.data.payment;
const razorpayOrder = response.data.razorpayOrder;

pm.collectionVariables.set("paymentId", payment.id);
pm.collectionVariables.set("razorpayOrderId", razorpayOrder.id);
pm.collectionVariables.set("razorpayKeyId", response.data.keyId);

pm.test("Local payment ID exists", () => {
    pm.expect(payment.id).to.be.a("string");
});

pm.test("Razorpay order ID exists", () => {
    pm.expect(razorpayOrder.id).to.be.a("string");
});

pm.test("Payment status is CREATED", () => {
    pm.expect(payment.status).to.eql("CREATED");
});
```

The user has not explicitly confirmed adding this script.

### Fresh booking/payment order created

The user then created a fresh booking and payment order.

Booking response:

```json
{
  "success": true,
  "message": "Booking created successfully. Complete payment before it expires.",
  "data": {
    "booking": {
      "id": "f42287d8-f6d4-4fcf-ae21-453b0cc4f6b2",
      "bookingReference": "EVT-1796991201188-1A3A37C270",
      "userId": "034c4a17-1224-4dfd-9b5b-e6224e9fc293",
      "status": "PENDING",
      "totalAmountPaise": "10000",
      "currency": "INR",
      "expiresAt": "2026-12-11T12:23:21.073Z",
      "confirmedAt": null,
      "cancelledAt": null,
      "cancelledById": null,
      "cancellationReason": null,
      "createdAt": "2026-12-11T12:13:21.486Z",
      "updatedAt": "2026-12-11T12:13:21.486Z",
      "items": [
        {
          "id": "54650ffb-67fc-441c-b437-7b3d3a677dc1",
          "bookingId": "f42287d8-f6d4-4fcf-ae21-453b0cc4f6b2",
          "ticketTypeId": "ecebc390-8990-4d3e-829a-bf104ea55e0e",
          "quantity": 1,
          "status": "PENDING",
          "unitPricePaise": "10000",
          "subtotalPaise": "10000",
          "cancelledAt": null,
          "cancelledById": null,
          "cancellationReason": null,
          "createdAt": "2026-12-11T12:13:21.486Z",
          "updatedAt": "2026-12-11T12:13:21.486Z",
          "ticketType": {
            "id": "ecebc390-8990-4d3e-829a-bf104ea55e0e",
            "name": "General Admission",
            "event": {
              "id": "00a0ccd4-a635-43fa-9c80-76cae47be099",
              "title": "Postman Test Concert"
            }
          }
        }
      ]
    }
  }
}
```

New payment order response:

```json
{
  "success": true,
  "message": "Payment order created successfully.",
  "data": {
    "payment": {
      "id": "dfeb76b6-9f99-4de7-8697-7cc986cc1395",
      "gatewayOrderId": "order_UAjfTCVBJfcjN3",
      "amountPaise": "10000",
      "currency": "INR",
      "status": "CREATED"
    },
    "razorpayOrder": {
      "id": "order_UAjfTCVBJfcjN3",
      "amount": 10000,
      "currency": "INR"
    },
    "keyId": "TEST_KEY_ID_RETURNED_BY_API"
  }
}
```

The user then ran SQL and confirmed:

```text
booking_id:          f42287d8-f6d4-4fcf-ae21-453b0cc4f6b2
booking_status:      PENDING
payment_id:          dfeb76b6-9f99-4de7-8697-7cc986cc1395
gateway_order_id:    order_UAjfTCVBJfcjN3
payment_status:      CREATED
amount_paise:        10000
```

This is **confirmed evidence** that:
- A new booking was created.
- A Razorpay order was created successfully.
- The payment record is correctly linked to the new pending booking.
- Amount and currency align (₹100 = 10,000 paise; INR).

### Actual payment verification status

**Not yet completed.**

No genuine Razorpay Checkout transaction, captured payment ID, or valid Checkout signature has been shown. The previous HTTP 400 `"Invalid payment signature."` was produced by a request whose body variable was not shown expanded; it must not be counted as a successful payment verification.

The next payment test must use actual Razorpay Test Mode Checkout and the returned `razorpay_payment_id` and `razorpay_signature`.

---

## 21. Frontend status and next implementation step

The user said the `frontend` folder was empty. They explicitly did not want temporary files. Therefore, the plan changed from creating a disposable HTML test page to building the actual React frontend.

The assistant most recently instructed:

Open a **new PowerShell terminal** without stopping backend or ngrok:

```powershell
cd D:\Jaimin_Files\Sem3\Incubyte_Assessment_Project\frontend
```

Then:

```powershell
npm create vite@latest . -- --template react
```

If prompted to proceed, enter `y`.

Then:

```powershell
npm install
npm run dev
```

Expected local URL:

```text
http://localhost:5173/
```

The user had not yet confirmed running these commands or shown a React page screenshot at the end of the conversation. Therefore current frontend status is:

**React/Vite setup instructed; completion not yet confirmed.**

### Planned frontend/payment work

After React setup:
1. Create the actual application frontend, not a disposable test page.
2. Build the payment screen.
3. Connect React to the existing Express backend.
4. Create a booking through the UI.
5. Request a Razorpay order from the backend.
6. Open Razorpay Standard Checkout using the Test Mode Key ID and server-created order ID.
7. Receive Checkout response.
8. Send booking ID, order ID, payment ID, and signature to backend `/api/payments/verify`.
9. Confirm booking status and inventory updates in PostgreSQL.
10. Verify webhook handling separately.

No real payment should occur.

---

## 22. Important implementation risks and follow-up work

### Authentication / cookies
- Validate bcrypt password size in UTF-8 bytes, not only JavaScript characters.
- Revisit `sameSite`, `secure`, and CORS settings for production cross-site frontend/backend deployments.
- Keep HTTP-only cookies and never expose JWT in frontend JavaScript.

### Booking / inventory
- Retry or safely handle Prisma Serializable transaction conflicts (`P2034`).
- Verify expiry releases inventory exactly once.
- Verify successful payment moves reserved inventory to sold exactly once.
- Ensure expired booking with captured payment goes to a reconciliation/refund path.

### Payment
- Handle race between Checkout verification and webhook confirmation.
- Add safe retry on serialization conflict.
- Reconcile gateway order creation if the remote order exists but the local DB update fails.
- Ensure all payment confirmation checks include amount, currency, order ID, payment ID, and captured status.
- Do not trust client-supplied payment status.

### Webhooks
- Add a reliable processing-start timestamp or updatedAt for stale processing recovery.
- Add retry backoff/next-attempt time.
- Make claims safe across multiple backend instances.
- Handle captured payment after booking expiry.
- Keep webhook idempotency.
- Test valid and invalid signatures.

### General tests
- The user disclosed that earlier per-controller testing was not actually completed. Create an honest test checklist and execute tests in sequence.
- Do not claim all tests passed just because an API request returned a response.
- Keep a record of actual HTTP status, response, and relevant DB state.

---

## 23. Confirmed vs unconfirmed implementation status

| Component / capability | Status based on conversation evidence |
|---|---|
| PostgreSQL local setup | Confirmed installed/running |
| Prisma 7 setup | Confirmed |
| Initial migration | Confirmed applied |
| Custom database constraints | Confirmed previously queried |
| Seven event categories seed | User confirmed completion |
| Initial admin seed | User confirmed completion |
| Express server | Confirmed started successfully |
| Central error middleware | Implemented in code shared/summary |
| Authentication routes/controller | Code was pasted and reviewed |
| Auth endpoint comprehensive tests | Not established; user admitted earlier testing claims were false |
| Category API | Implemented; complete test evidence not retained |
| Venue API | Implemented; complete test evidence not retained |
| Event API | Implemented; complete test evidence not retained |
| Ticket type API | Implemented; complete test evidence not retained |
| Booking API | Implemented; booking creation directly demonstrated |
| Booking expiry scheduler | Started; expiry observed in database |
| Razorpay order creation | Directly demonstrated successful |
| Payment row persisted and linked | Directly confirmed with SQL |
| Razorpay Checkout capture | Not yet demonstrated |
| Checkout signature verification | Not yet passed with genuine payment |
| Invalid webhook signature rejection | Directly demonstrated; expected HTTP 400 |
| Webhook valid signature receipt | Not demonstrated |
| Webhook event processor end-to-end | Not demonstrated |
| `prisma.webhookEvent` generated-client check | No final output retained |
| ngrok Free tunnel | Directly shown online |
| Razorpay Dashboard webhook setup | Setup screen shown; user said done, exact final event selection not fully verified |
| Postman collection | Generated/imported; payment verification variable issue remains |
| Frontend React/Vite | Setup instructions given; completion not yet confirmed |
| Actual React Razorpay Checkout UI | Not yet implemented |
| Redis | Planned, not confirmed implemented |
| RabbitMQ | Planned, not confirmed implemented |
| Nodemailer | Chosen/planned; end-to-end email delivery not demonstrated |
| OAuth providers | Planned/discussed; not confirmed implemented |
| Refund processing | Data model/design discussed; end-to-end refund not demonstrated |
| Production deployment | Not the current stage; no verified deployment for this project in this conversation |

---

## 24. Most recent known test data (development only)

The following identifiers are development test data, not secrets.

### Event
- Title: `Postman Test Concert`
- Event ID: `00a0ccd4-a635-43fa-9c80-76cae47be099`

### Ticket type
- Name: `General Admission`
- Ticket Type ID: `ecebc390-8990-4d3e-829a-bf104ea55e0e`

### User
- User ID: `034c4a17-1224-4dfd-9b5b-e6224e9fc293`

### Latest booking
- Booking ID: `f42287d8-f6d4-4fcf-ae21-453b0cc4f6b2`
- Booking reference: `EVT-1796991201188-1A3A37C270`
- Status when returned: `PENDING`
- Amount: `10000` paise (₹100)
- Expiry returned: `2026-12-11T12:23:21.073Z`

**Important:** This expiry timestamp is historical relative to later conversation time. Do not assume this booking is still pending or usable. Check PostgreSQL for current status and create a fresh booking if needed.

### Latest payment
- Local payment ID: `dfeb76b6-9f99-4de7-8697-7cc986cc1395`
- Razorpay order ID: `order_UAjfTCVBJfcjN3`
- Amount: `10000` paise
- Currency: `INR`
- Status: `CREATED`

### Previous expired booking/payment
- Booking ID: `a1f5152e-ac33-4354-982a-47007c9084b8`
- Payment ID: `d55b4342-aeb9-4ee2-bb9f-459f5b53cfed`
- Razorpay order ID: `order_UAjMKPDuaqT6lJ`
- Booking status observed: `EXPIRED`
- Payment status observed: `CREATED`

### Razorpay Test Key ID
A Test Mode Key ID was visible in the user's response. For safety, this README intentionally does not repeat it. Retrieve it from the user's local `.env` or Razorpay Test Mode dashboard when needed. Never include the Key Secret.

---

## 25. How to resume work in a new ChatGPT conversation

Attach this README and say:

> Continue my Incubyte Event Booking Platform from this README. Follow the confirmed/unconfirmed status carefully. Do not assume any unverified tests passed. Give me one clear step at a time, wait for my result, and never recommend anything that could incur a charge. We are currently at the point of initializing the actual React/Vite frontend and then integrating Razorpay Test Mode Checkout. The latest booking/payment identifiers in the README may have expired, so check database status and create a fresh booking when needed. Do not create temporary throwaway files; build the actual project files.

### Immediate next step

The next uncompleted action from the conversation is to initialize the React/Vite application inside the existing `frontend` folder, install dependencies, and run the local development server. After the user confirms the page is running, proceed to implement the real frontend payment flow.

---

## 26. Working rules for future assistance

- Be truthful about implementation and testing status.
- Never claim a test passed without seeing evidence.
- Never fabricate test results, commits, implementation details, or payment success.
- Explain each step clearly and sequentially.
- Do not dump a long list of unrelated commands when one step is sufficient.
- Wait for the user's output before proceeding to the next risky or dependent step.
- Do not ask the user to reveal secrets.
- Do not create temporary/throwaway files; use durable project files.
- Keep frontend and backend responsibilities clear.
- Preserve the database business rules in this README.
- Use Razorpay Test Mode only.
- Do not incur charges; check pricing/free-tier implications before recommending external services.
- Do not treat previous “done” replies as proof when the user has explicitly disclosed that earlier testing was not performed.
