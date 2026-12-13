## Live Demo & Assessment Credentials

**Live Application:** https://evently-sage-theta.vercel.app

**GitHub Repository:** https://github.com/JAIMIN-TRIVEDI/Incubyte_Assessment_Project

The application provides separate Admin and Customer experiences. Reviewers can use the following pre-created demo accounts to explore the platform.

### 1. Admin Account

| Field | Details |
|---|---|
| Role | ADMIN |
| Email | `admin@1234` |
| Password | `admin@12345678` |
| Access | Admin Dashboard |

The Admin dashboard provides access to:
- Global dashboard and platform overview.
- Event creation, editing, and management.
- Event categories and venue management.
- Ticket types and inventory management.
- Booking and customer management.
- Event-level details and reports.

### 2. Customer Demo Accounts

All five accounts have the CUSTOMER role and use the same demo password.

| Name | Email | Password | Role |
|---|---|---|---|
| Aarav | `demo.aarav@evently.test` | `user@1234` | CUSTOMER |
| Priya | `demo.priya@evently.test` | `user@1234` | CUSTOMER |
| Vivaan | `demo.vivaan@evently.test` | `user@1234` | CUSTOMER |
| Ananya | `demo.ananya@evently.test` | `user@1234` | CUSTOMER |
| Rohan | `demo.rohan@evently.test` | `user@1234` | CUSTOMER |

Customer accounts can be used to explore:
- Browse and discover published events.
- View event details and available ticket types.
- Book tickets and view booking details.
- Access booking history.
- Manage eligible bookings and cancellations.
- Complete payment flows using Razorpay Test Mode.

### 3. Important Notes for Reviewers

- These are pre-created demo accounts. No registration is required to access them.
- Use the Admin account to explore administrative functionality.
- Use any Customer account to explore the ticket booking experience.
- Payments are configured in Razorpay Test Mode. Do not use real payment details.
- These credentials are intended exclusively for assessment and demonstration purposes.
- Please avoid changing account credentials or modifying shared demo data during evaluation.

**Recommended starting point:** Open the live application, log in using the Admin account, and then log in using a Customer account to explore both sides of the application.

# Incubyte Event Ticket Booking Platform

Canonical project documentation for the Event Ticket Booking Platform (`backend/` + `frontend/`).

The platform enables **customers** to browse, search, and filter published events (by name, category, venue, date range, and price range), reserve tickets with a 10-minute hold, complete payments via Razorpay Test Mode, view their bookings, and cancel eligible bookings before event start. **Admins** can create, edit, publish, cancel, and delete events, manage ticket types and seat inventory, and view all events from the Admin Dashboard.

> **Note:** `Incubyte_Event_Booking_Platform_Complete_Handover_README.md` is preserved as historical handover documentation. This `README.md` is the canonical, up-to-date reference reflecting the actual current codebase.

---

## Tech Stack

- **Backend:** Node.js (JavaScript ESM), Express 5, PostgreSQL, Prisma 7 (`@prisma/client`, `@prisma/adapter-pg`), Razorpay SDK (Test Mode), Vitest
- **Frontend:** React 19, Vite, React Router, Axios, inline styles, Vitest, React Testing Library

---

## Project Structure

- `backend/` — Express 5 API (`src/app.js`, `src/server.js`), routes, controllers, services, middlewares, `prisma/` (schema, migrations, `seed.js`), `scripts/test-db.js`, `vitest.config.js`, and `tests/` (`controllers/`, `services/`)
- `frontend/` — React 19 + Vite SPA (`src/pages/`: `Home`, `EventDetails`, `Login`, `Register`, `Dashboard`, `Bookings`, `BookingConfirmation`, `AdminDashboard`; `src/components/`, `src/context/`, `src/services/`), `eslint.config.js`, and co-located `*.test.jsx` files
- `prompts/` — Partial AI session transcript archive (contains the accessible Antigravity session; earlier Antigravity sessions and ChatGPT histories are not included)
- `.gitignore` — Root ignore rules (`.env*`, `node_modules/`, `backend/generated/prisma/`, build/coverage/log outputs, AI-tool skill folders)

---

## Setup & Execution

### Prerequisites
- Node.js (v20+ recommended) and npm
- PostgreSQL database instance

### Backend Setup
1. Install dependencies:
   ```powershell
   cd backend
   npm install
   ```
2. Configure environment variables in `backend/.env` (see `backend/.env.example`):
   - `DATABASE_URL` — PostgreSQL connection string
   - `JWT_SECRET` — Secret key for signing JWT auth cookies
   - `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` — Razorpay Test Mode credentials
   - `RAZORPAY_WEBHOOK_SECRET` — Razorpay webhook signature secret
   - `PORT` and `CLIENT_URL` — Server port and allowed CORS origin
3. Run Prisma migrations and generate client:
   ```powershell
   npx prisma migrate deploy
   npx prisma generate
   ```
4. (Optional) Seed initial categories:
   ```powershell
   node prisma/seed.js
   ```
5. Start the backend server:
   ```powershell
   npm run dev   # development (nodemon)
   npm start     # production
   ```

### Frontend Setup
1. Install dependencies:
   ```powershell
   cd frontend
   npm install
   ```
2. Configure environment variables in `frontend/.env` (see `frontend/.env.example`):
   - `VITE_API_URL` — Backend API base URL (e.g., `http://localhost:5000/api`)
3. Start the frontend development server:
   ```powershell
   npm run dev
   ```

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
- Public browsing & search: `GET /api/events` and `GET /api/events/search` (supports `search`, `category`, `venue`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `upcoming`, `page`, `limit`), `GET /api/events/:eventId`
- Admin-protected (`ADMIN`) management: `POST /api/events`, `PATCH /api/events/:eventId`, `PUT /api/events/:id`, `PATCH /api/events/:eventId/publish`, `PATCH /api/events/:eventId/cancel`, `DELETE /api/events/:eventId`, `POST /api/events/:id/add-seats`

### Bookings & Expiry (`/api/bookings`, `/api/events/:id/book`)
- `POST /api/bookings` — Multi-item, multi-event booking creation with 10-minute reservation expiry
- `POST /api/events/:id/book` — Single-event booking compatibility endpoint accepting `{ tickets }`
- `GET /api/bookings/my` and `GET /api/bookings/me` — List authenticated user's bookings
- `GET /api/bookings/:bookingId` — Get booking details
- **Background Expiry:** `bookingExpiryService.js` + `bookingExpiryScheduler.js` expire unpaid `PENDING` bookings and release `reservedQuantity`

### Booking Cancellation (`DELETE /api/bookings/:bookingId`, `POST /api/bookings/:id/cancel`)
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
- **Automated Testing:** 145 automated tests pass (96 backend across 10 files + 49 frontend across 14 files, 0 failed, 0 skipped) using mocked Prisma/Razorpay/API; live database and live Razorpay gateway end-to-end tests are not included.
- **Schema-Prepared Modules:** `OAuthAccount`, `PaymentRefund`, `Notification`, and `AdminAuditLog` exist in `backend/prisma/schema.prisma` without active routes/services.

### Not Implemented
- Automated refunds for paid (`CONFIRMED` / `CAPTURED`) bookings

### Verification Status
- **Backend Tests (`npm test` in `backend/`):**
  - `tests/controllers/authRoutes.test.js`: 9 passed (HTTP-level tests for `/api/auth`)
  - `tests/controllers/bookingRoutes.test.js`: 14 passed (HTTP-level tests via `node:http` + `fetch` against `app.js`, `authenticate`, `bookingRoutes`, `bookingController`, and `bookingCancellationService` with mocked Prisma/JWT/Razorpay)
  - `tests/controllers/eventRoutes.test.js`: 17 passed (HTTP-level tests for `/api/events`)
  - `tests/services/bookingCancellationService.test.js`: 10 passed
  - `tests/services/bookingExpiryService.test.js`: 6 passed
  - `tests/services/paymentService.test.js`: 15 passed
  - `tests/services/paymentVerification.test.js`: 7 passed
  - `tests/services/webhookProcessor.test.js`: 7 passed
  - **Total:** 85 passed, 0 failed, 0 skipped (mocked Prisma/Razorpay)
- **Backend Syntax Checks (`node --check`):** Passed on `bookingCancellationService.js`, `bookingController.js`, `bookingRoutes.js`, and `paymentService.js`.
- **Frontend Tests (`npm test` in `frontend/`):** 14 test files, 49 passed, 0 failed, 0 skipped (`AdminRoute.test.jsx`: 3, `AdminDashboard.test.jsx`: 2, `AdminActivityLog.test.jsx`: 1, `AdminEventDetails.test.jsx`: 2, `ProtectedRoute.test.jsx`: 3, `Login.test.jsx`: 5, `Register.test.jsx`: 5, `Dashboard.test.jsx`: 5, `Home.test.jsx`: 3, `EventDetails.test.jsx`: 7, `Bookings.test.jsx`: 4, `BookingConfirmation.test.jsx`: 4, `indianLocations.test.js`: 3, `csvExport.test.js`: 2; Vitest + React Testing Library with mocked API/Auth)
- **Combined Test Total:** 145 tests passed (96 backend + 49 frontend), 0 failed, 0 skipped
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

### Deployment Status
- **Backend (Vercel):** Deployed at `https://evently-backend-eta.vercel.app` (serverless Express + Prisma 7 + Neon PostgreSQL).
- **Frontend (Vercel):** Deployed on Vercel with same-origin `/api` proxy rewrite to `https://evently-backend-eta.vercel.app` in `frontend/vercel.json`.
- **Production Database:** Neon PostgreSQL migrations deployed (`prisma migrate deploy`) and demo dataset populated via `backend/prisma/seed-demo.js`.

### Demo Data Seeder (`backend/prisma/seed-demo.js`)
- **Purpose:** Idempotently populates demo customers (`demo.aarav@evently.test` .. `demo.rohan@evently.test`), 5 Indian venues, 15 events across all 7 categories, ticket types, and 24 sample bookings (`CONFIRMED`, `PENDING`, `CANCELLED`, `EXPIRED`) without creating fake Razorpay payments.
- **Required Env Vars:** `RUN_DEMO_SEED=true`, `DATABASE_URL`, `DEMO_CUSTOMER_PASSWORD` (≥ 8 chars), and an existing `ADMIN` user (from `prisma/seed.js`).
- **Run Manually:** `RUN_DEMO_SEED=true DEMO_CUSTOMER_PASSWORD=<password> node prisma/seed-demo.js` (from `backend/`).

---

## Application Screenshots

### Public & Authentication
- **Home Page (`/`):**
  ![Evently Home Page](docs/screenshots/home-page.png)
- **Customer Homepage (`/`):**
  ![Customer Homepage](docs/screenshots/customer-homepage.png)
- **Login Page (`/login`):**
  ![Login Page](docs/screenshots/login-page.png)
- **Registration Page (`/register`):**
  ![Registration Page](docs/screenshots/registration-page.png)

### Event Discovery & Booking Flow
- **Event Details & Ticket Selection (`/events/:eventId`):**
  ![Event Details](docs/screenshots/event-details.png)
- **Booking Confirmation (`/booking-confirmation/:bookingId`):**
  ![Booking Confirmation](docs/screenshots/booking-confirmation.png)
- **My Bookings (`/bookings`):**
  ![My Bookings](docs/screenshots/my-bookings.png)

### Admin Panel
- **Admin Dashboard (`/admin`):**
  ![Admin Dashboard](docs/screenshots/admin-dashboard.png)
- **Admin Event Management (`/admin/events`):**
  ![Admin Events](docs/screenshots/admin-events.png)
- **Admin Event Details (`/admin/events/:eventId`):**
  ![Admin Event Details](docs/screenshots/admin-event-details.png)
- **Admin Activity Log (`/admin/activity`):**
  ![Admin Activity Log](docs/screenshots/admin-activity-log.png)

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
- **Backend tests (`npm test` in `backend/`):** 85 passed across 8 files, 0 failed, 0 skipped (mocked Prisma/Razorpay).
- **Frontend tests (`npm test` in `frontend/`):** 30 passed across 10 files, 0 failed, 0 skipped (mocked API/Auth).
- **Combined test total:** 115 passed across 18 files, 0 failed, 0 skipped.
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
