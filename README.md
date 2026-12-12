# Incubyte Event Ticket Booking Platform

Canonical project documentation for the Event Ticket Booking Platform (`backend/` + `frontend/`).

> **Note:** `Incubyte_Event_Booking_Platform_Complete_Handover_README.md` is preserved as historical handover documentation. This `README.md` is the canonical, up-to-date reference reflecting the actual current codebase.

---

## Tech Stack

- **Backend:** Node.js (ESM), Express 5, Prisma 7, PostgreSQL, Razorpay SDK, Vitest
- **Frontend:** React 19, Vite, React Router, Axios

---

## Project Structure

- `backend/` — Express API, Prisma schema & migrations, background schedulers, `scripts/test-db.js`, `vitest.config.js`, `prisma/seed.js`, and Vitest unit/HTTP tests
- `frontend/` — React + Vite SPA (`Home`, `EventDetails`, `Login`, `Register`, `Dashboard`, `Bookings`, `BookingConfirmation`, `AdminDashboard`) and `eslint.config.js`
- `.gitignore` — Root ignore rules (`.env*`, `node_modules/`, `backend/generated/prisma/`, build/coverage/log outputs, AI-tool skill folders)

---

## Database Connection Diagnostics

- **Script:** `backend/scripts/test-db.js`
- **Command:** `npm run db:check` (from `backend/`)
- **Behavior:** Verifies the PostgreSQL connection via Prisma (`SELECT current_database() AS database, current_user AS username, NOW() AS server_time`), logs the database name, username, and server time, and disconnects Prisma cleanly in `finally`.
- **Requirement:** Requires `DATABASE_URL` configured in `backend/.env`.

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
- **Paid Booking Safety:** `CONFIRMED` bookings can be cancelled before event start, restoring `soldQuantity` and creating a `PaymentRefund` record with `status: "PENDING"` for manual processing. Never marks payments `REFUNDED` without actual refund confirmation, and never calls live Razorpay refund APIs.
- **Inventory & Concurrency:** Runs in `prisma.$transaction(..., { isolationLevel: "Serializable" })`, atomically claiming the `PENDING` or `CONFIRMED` booking via `tx.booking.updateMany` (`claimed.count === 1`) before decrementing `reservedQuantity` or `soldQuantity` (`gte: item.quantity`) across all matching booking items and marking them `CANCELLED`.
- **Frontend (`frontend/src/pages/bookings/Bookings.jsx`):** Displays a **Cancel Booking** button for eligible `PENDING` and `CONFIRMED` bookings, prompts with `window.confirm`, shows loading (`Cancelling...`) and success/refund-pending/error feedback, and refreshes bookings via `fetchBookings()`.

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
- **Automated Testing:** 111 automated tests pass (81 backend across 8 files + 30 frontend across 10 files, 0 failed, 0 skipped) using mocked Prisma/Razorpay/API; live database and live Razorpay gateway end-to-end tests are not included.
- **Schema-Prepared Modules:** `OAuthAccount`, `PaymentRefund`, `Notification`, and `AdminAuditLog` exist in `backend/prisma/schema.prisma` without active routes/services.

### Not Implemented
- Automated refunds for paid (`CONFIRMED` / `CAPTURED`) bookings

### Verification Status
- **Backend Tests (`npm test` in `backend/`):**
  - `tests/controllers/authRoutes.test.js`: 9 passed (HTTP-level tests for `/api/auth`)
  - `tests/controllers/bookingRoutes.test.js`: 12 passed (HTTP-level tests via `node:http` + `fetch` against `app.js`, `authenticate`, `bookingRoutes`, `bookingController`, and `bookingCancellationService` with mocked Prisma/JWT/Razorpay)
  - `tests/controllers/eventRoutes.test.js`: 15 passed (HTTP-level tests for `/api/events`)
  - `tests/services/bookingCancellationService.test.js`: 10 passed
  - `tests/services/bookingExpiryService.test.js`: 6 passed
  - `tests/services/paymentService.test.js`: 15 passed
  - `tests/services/paymentVerification.test.js`: 7 passed
  - `tests/services/webhookProcessor.test.js`: 7 passed
  - **Total:** 81 passed, 0 failed, 0 skipped (mocked Prisma/Razorpay)
- **Backend Syntax Checks (`node --check`):** Passed on `bookingCancellationService.js`, `bookingController.js`, `bookingRoutes.js`, and `paymentService.js`.
- **Frontend Tests (`npm test` in `frontend/`):** 10 test files, 30 passed, 0 failed, 0 skipped (`AdminRoute.test.jsx`: 3, `AdminDashboard.test.jsx`: 5, `ProtectedRoute.test.jsx`: 3, `Login.test.jsx`: 2, `Register.test.jsx`: 2, `Dashboard.test.jsx`: 1, `Home.test.jsx`: 3, `EventDetails.test.jsx`: 5, `Bookings.test.jsx`: 3, `BookingConfirmation.test.jsx`: 3; Vitest + React Testing Library with mocked API/Auth)
- **Combined Test Total:** 111 tests passed (81 backend + 30 frontend), 0 failed, 0 skipped
- **Frontend Production Build (`npm run build` in `frontend/`):** Passed (`vite build` exited with code `0`).
- **Configuration & Local Seeding:**
  - `backend/vitest.config.js`: Configures Vitest (`environment: "node"`, `pool: "forks"`, `include: ["tests/**/*.test.js"]`).
  - `frontend/eslint.config.js`: ESLint flat configuration for `**/*.{js,jsx}` (`npm run lint` in `frontend/`: 0 errors, 0 warnings).
  - `backend/prisma/seed.js`: Seeds initial categories locally (`node prisma/seed.js` from `backend/`); requires `DATABASE_URL` in `backend/.env` and an initialized PostgreSQL database (seeding has not been executed in this audit).

### Remaining Work
- Evaluate/implement automated refunds if required
- Perform final assessment requirement verification before pushing to `origin`

---

## Documentation Maintenance Rule

> Whenever a feature, bug fix, API, database migration, test suite, or frontend workflow changes, update this `README.md` in the same change set. Keep implementation status and test results synchronized with the actual codebase.

---

## My AI Usage

### AI Tools Used
- **ChatGPT**
- **Antigravity**

### Scope of AI Assistance
- Reviewing application architecture and implementation.
- Assisting with backend service implementation and debugging.
- Assistance with payment recovery and booking cancellation logic.
- Assistance with unit test development and debugging.
- Reviewing frontend authentication and booking functionality.
- Resolving frontend ESLint issues and reviewing React imports/exports.
- Documentation and README improvements.

### Human Responsibility
- The developer reviewed all proposed changes.
- The developer ran commands and reviewed test, build, and lint results.
- The developer remained responsible for all implementation decisions and final verification.

### Verification Evidence Currently Reported
- **Backend tests (`npm test` in `backend/`):** 81 passed across 8 files, 0 failed, 0 skipped (mocked Prisma/Razorpay).
- **Frontend tests (`npm test` in `frontend/`):** 30 passed across 10 files, 0 failed, 0 skipped (mocked API/Auth).
- **Combined test total:** 111 passed across 18 files, 0 failed, 0 skipped.
- **Frontend ESLint (`npm run lint` in `frontend/`):** 0 errors, 0 warnings.
- **Frontend production build (`npm run build` in `frontend/`):** Successful (95 modules transformed).

### Limitations
- These results do not establish that every feature has integration or end-to-end test coverage.
- Not every feature in the repository was developed using TDD.
- AI-assisted code was not independently verified beyond the reported unit test, lint, and build checks.
- One full Antigravity session transcript (`f0aa889e-a642-4516-af40-1b43619df738`) has been preserved in `prompts/antigravity-session-2026-12-12.jsonl` as a redacted copy of the original full JSONL transcript.
- Earlier Antigravity session directories and ChatGPT histories are not included because access to other Antigravity session logs was denied in the sandbox and external ChatGPT exports were not provided.

### Reflection on AI Impact
- AI helped accelerate implementation, debugging, unit test development, and code review, and helped surface issues that might otherwise have taken longer to diagnose.
- AI suggestions still required human review, local verification, and corrections, and did not replace understanding the system architecture or taking responsibility for the final implementation.
