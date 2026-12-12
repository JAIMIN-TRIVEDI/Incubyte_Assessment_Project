# Incubyte Event Ticket Booking Platform

Canonical project documentation for the Event Ticket Booking Platform (`backend/` + `frontend/`).

> **Note:** `Incubyte_Event_Booking_Platform_Complete_Handover_README.md` is preserved as historical handover documentation. This `README.md` is the canonical, up-to-date reference reflecting the actual current codebase.

---

## Tech Stack

- **Backend:** Node.js (ESM), Express 5, Prisma 7, PostgreSQL, Razorpay SDK, Vitest
- **Frontend:** React 19, Vite, React Router, Axios

---

## Project Structure

- `backend/` — Express API, Prisma schema & migrations, background schedulers, `vitest.config.js`, `prisma/seed.js`, and Vitest unit tests
- `frontend/` — React + Vite SPA (`Home`, `EventDetails`, `Login`, `Register`, `Dashboard`, `Bookings`, `BookingConfirmation`) and `eslint.config.js`
- `.gitignore` — Root ignore rules (`.env*`, `node_modules/`, `backend/generated/prisma/`, build/coverage/log outputs, AI-tool skill folders)

---

## Implemented Features & APIs

### Authentication (`/api/auth`)
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` (`authenticate`)
- JWT + HTTP-only cookie authentication with `authenticate` and `authorize("ADMIN")` middlewares

### Event Catalog (`/api/categories`, `/api/venues`, `/api/events`, `/api/events/:eventId/ticket-types`)
- Public browsing for categories, venues, events, and ticket types
- Admin-protected (`ADMIN`) creation and management endpoints

### Bookings & Expiry (`/api/bookings`)
- `POST /api/bookings` — Multi-item, multi-event booking creation with 10-minute reservation expiry
- `GET /api/bookings/my` — List authenticated user's bookings
- `GET /api/bookings/:bookingId` — Get booking details
- **Background Expiry:** `bookingExpiryService.js` + `bookingExpiryScheduler.js` expire unpaid `PENDING` bookings and release `reservedQuantity`

### Booking Cancellation (`DELETE /api/bookings/:bookingId`)
- **Authentication & Ownership:** Protected by `authenticate`; only `booking.userId === req.user.id` may cancel (even `ADMIN` cannot cancel another user's booking via this endpoint).
- **Validation:** Rejects non-UUID `bookingId` (`400`), nonexistent bookings (`404`), already-cancelled (`409`), expired (`409`), and bookings where any item's event has already started (`409`).
- **Paid Booking Safety:** Rejects `CONFIRMED` bookings and `PENDING` bookings with `CAPTURED` or `AUTHORIZED` payments (`409`) because automated refunds are not implemented. Never marks paid bookings `CANCELLED` or `REFUNDED`, and never calls live Razorpay refund APIs.
- **Inventory & Concurrency:** Runs in `prisma.$transaction(..., { isolationLevel: "Serializable" })`, atomically claiming the `PENDING` booking via `tx.booking.updateMany` (`claimed.count === 1`) before decrementing `ticketType.reservedQuantity` (`gte: item.quantity`) across all `PENDING` booking items and marking them `CANCELLED`.
- **Frontend (`frontend/src/pages/bookings/Bookings.jsx`):** Displays a **Cancel Booking** button only for `PENDING` bookings, prompts with `window.confirm`, shows loading (`Cancelling...`) and success/error feedback, and refreshes bookings via `fetchBookings()`.

### Payments & Webhooks (`/api/payments`, `/api/webhooks`)
- `POST /api/payments/create-order` — Creates or reuses Razorpay orders, with order recovery via `findRazorpayOrderForPayment()` when `gatewayOrderId` is missing or `razorpay.orders.create()` fails (leaving active payments recoverable rather than marking them `FAILED`).
- `POST /api/payments/verify` — Verifies Razorpay HMAC signature and confirms booking.
- `POST /api/webhooks/razorpay` — Raw-body webhook signature verification, `WebhookEvent` persistence, async processing (`webhookProcessor.js`), and retry scheduling (`webhookScheduler.js`).

---

## Project Progress Tracker

### Completed
- User authentication & role-based authorization (`authenticate`, `authorize`)
- Categories, venues, events, and ticket types APIs
- Multi-item / multi-event booking creation & background expiry scheduler
- Customer booking cancellation (`DELETE /api/bookings/:bookingId`) with atomic inventory restoration and frontend UI
- Razorpay order creation, order recovery, and signature verification
- Razorpay webhook ingestion, verification, async processing, and retry scheduler
- Frontend SPA pages and production build

### Partially Implemented
- **Automated Testing:** Unit tests cover `bookingCancellationService`, `paymentService`, and `webhookProcessor`, but controller/route integration tests, auth/event/booking-creation tests, and frontend tests are not yet present.
- **Schema-Prepared Modules:** `OAuthAccount`, `PaymentRefund`, `Notification`, and `AdminAuditLog` exist in `backend/prisma/schema.prisma` without active routes/services.

### Not Implemented
- Automated refunds for paid (`CONFIRMED` / `CAPTURED`) bookings
- `prompts/` directory containing unedited AI conversation histories
- Git commit history (repository initialized on `main` with 0 commits)

### Verification Status
- **Backend Unit Tests (`npm test` in `backend/`):**
  - `tests/services/bookingCancellationService.test.js`: 10 passed
  - `tests/services/paymentService.test.js`: 15 passed
  - `tests/services/webhookProcessor.test.js`: 7 passed
  - **Total:** 32 passed, 0 failed, 0 skipped (unit tests with mocked Prisma/Razorpay)
- **Backend Syntax Checks (`node --check`):** Passed on `bookingCancellationService.js`, `bookingController.js`, `bookingRoutes.js`, and `paymentService.js`.
- **Frontend Production Build (`npm run build` in `frontend/`):** Passed (`vite build` exited with code `0`).
- **Configuration & Local Seeding:**
  - `backend/vitest.config.js`: Configures Vitest (`environment: "node"`, `pool: "forks"`, `include: ["tests/**/*.test.js"]`).
  - `frontend/eslint.config.js`: ESLint flat configuration for `**/*.{js,jsx}` (`npm run lint` in `frontend/`: 0 errors, 0 warnings).
  - `backend/prisma/seed.js`: Seeds initial categories locally (`node prisma/seed.js` from `backend/`); requires `DATABASE_URL` in `backend/.env` and an initialized PostgreSQL database (seeding has not been executed in this audit).

### Remaining Work
- Add controller/route integration tests for `DELETE /api/bookings/:bookingId`
- Expand unit/integration test coverage for auth, events, bookings, and frontend components
- Evaluate/implement automated refunds if required
- Add unedited AI conversation histories to `prompts/`
- Create feature-by-feature Git commits
- Perform final assessment requirement verification

---

## Documentation Maintenance Rule

> Whenever a feature, bug fix, API, database migration, test suite, or frontend workflow changes, update this `README.md` in the same change set. Keep implementation status and test results synchronized with the actual codebase.
