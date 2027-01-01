---
name: nearkart
description: Project-specific architecture, approved ADRs (ADR-01–ADR-18; ADR-07 superseded), domain rules, frozen stack, conventions, and workflows for NearKart (Greater Austin, TX beauty & wellness marketplace).
---

# NearKart Agent Skill

Use this skill whenever reviewing, updating docs, or implementing features inside `NearKart/`.

---

## 1. Product Context & Market
- **Name:** NearKart
- **Positioning:** Discover, Compare & Book Local Beauty and Wellness Services
- **Initial Market:** **Greater Austin metro area, Texas, USA** (`ADR-13`)
- **Currency:** `USD` — always integer cents (`priceCents >= 50`) in DB & Stripe; formatted `$XX.XX` in UI. No tipping in MVP (`ADR-13`).
- **Primary Timezone:** `America/Chicago` — persist UTC `TIMESTAMPTZ(6)` in PostgreSQL; evaluate schedules (`dayOfWeek: 0=Sun…6=Sat`, `openTime < closeTime`) in business timezone using DST-safe logic.
- **Roles (MVP):** `CUSTOMER` and `BUSINESS_OWNER` (`ADMIN` reserved for Phase 5; self-registration as `ADMIN` forbidden).
- **Current Phase:** **Development Phase – In Progress** (v1.2 architecture `APPROVED` in `docs/REVIEW_REPORT_V1_2.md`; **Stripe TEST mode only** via `STRIPE_LIVE_MODE=false`)

## 2. Frozen Technology Stack & Approved Tooling (`ADR-16`)
- **Frontend:** Next.js (App Router) + TypeScript (`strict: true`) + **Tailwind CSS + Radix-based UI primitives + TanStack Query** → **Vercel** (`fullstack/frontend/`)
- **Backend:** NestJS + TypeScript (`strict: true`) → **Render (paid always-on in production; free tier dev-only, `ADR-14`)** (`fullstack/backend/`)
- **Database:** **Neon PostgreSQL** (`btree_gist`, `pg_trgm`, `booking_number_seq`) + **Prisma ORM**
- **Auth:** `15m` access JWT + rotating opaque DB-backed refresh tokens (`RefreshSession`, SHA-256) + `bcrypt` (cost 12) + `AuthToken` (SHA-256) — **unified JSON + `Authorization: Bearer` transport (`ADR-18`, no backend cookies)**
- **API Envelope:** Unified JSON `{ success, status, message, data, errors?, timestamp }` with empty `204` (`ADR-17`)
- **Email:** **Gmail SMTP + Nodemailer** (`EMAIL_DELIVERY_ENABLED` gated, STARTTLS `:587`, `ADR-19`) | **Location:** **Geoapify** (server proxy, Greater Austin bounding box env config) | **Media:** **Cloudinary** (server upload, magic-byte check, **≤ `4 MB`** across all layers, `NEW-9`)
- **Payments:** **Stripe Checkout + Webhooks** (single platform account MVP, **Connect deferred**, `ADR-01`)
- **API Docs:** **Swagger** (`@nestjs/swagger`) | **Repo:** **GitHub** (root ignore file: `Learning/.gitignore`)
- **Admin App (Future Phase 5):** `fullstack/admin/`

> **Legal/Accounting Pre-Production Blockers (`ADR-01`, `ADR-02`):** `STRIPE_LIVE_MODE=false` (TEST mode only). Strict boolean parsing (`"true"`/`"false"` only) + key-prefix validation (`sk_test_`/`pk_test_` vs `sk_live_`/`pk_live_`). **`STRIPE_LIVE_MODE=true` must fail closed** until Texas/Austin sales-tax treatment, single-account payout/1099-K compliance, and explicit production authorization complete — never silently fall back from live to test. Do NOT assume sales tax is zero or settled.

## 3. Approved Key Business & Architecture Rules (`ADR-01`–`ADR-15`)
- **Ownership (`ADR-03`):** 1 business per `BUSINESS_OWNER` (`Business.ownerId @unique`).
- **Activation (`ADR-04`, `NEW-7`):** Businesses default to `DRAFT`. After readiness checklist (geocoded address, ≥ 1 active service, weekly hours), owner submits (`PENDING_REVIEW`). Manual NearKart operator approval atomically sets `status = ACTIVE` **and** `isVerified = true` until Phase 5 Admin UI. Owners may pause/resume (`ACTIVE ↔ PAUSED`; resuming requires ≥ 1 active service & active owner). Deactivating the last active service auto-pauses an `ACTIVE` business (preserving `CONFIRMED` bookings). Disabling `User.isActive` hides the business and blocks new bookings while preserving `CONFIRMED` bookings.
- **Dual-Role (`ADR-12`):** `BUSINESS_OWNER` may book/review **other** `ACTIVE` businesses as a customer; strictly blocked from booking/reviewing their own business (`403 Forbidden`).
- **Auth Lifecycle & Storage (`ADR-05`, `ADR-06`, `ADR-18`, `ADR-19`, `NK-21`; `ADR-07` superseded):** Register, login, `15m` access JWT + rotating opaque `RefreshSession` with family reuse detection, `@Public()` logout (`{ refreshToken }`, works with expired `accessToken`), logout-all, change password (rotates current `familyId` when `refreshToken` matches, revokes others), email verify (6-digit CSPRNG OTP, `email-otp:` HMAC-SHA256), and 3-step **password recovery OTP** (`POST /auth/forgot-password` sends 6-digit `password-recovery-otp:` OTP with NO reset link/token → `POST /auth/verify-reset-otp` issues `10m` single-use `resetToken` → `POST /auth/reset-password` revokes all sessions & sends `Password Reset Successful!` email). All OTPs preserve leading zeros, use `OTP_HASH_SECRET`, constant-time compare, `15m` TTL, `60s` cooldown, max `5` attempts, single-use, never static, and are independent from `Business.isVerified`. **Pure JSON + `Authorization: Bearer` API** for Web & Mobile (zero backend cookie fallback). Web holds `accessToken` in JS memory and `refreshToken` in an encrypted `HttpOnly` cookie owned by the Next.js `/api/auth/*` routes (Option W1, approved 2027-01-01; a reload restores the session), and forbids `localStorage`/`sessionStorage`/`IndexedDB`. Mobile uses iOS Keychain / Android Keystore (never `AsyncStorage`). Keep strict `ALLOWED_ORIGINS` CORS; no cookie-CSRF on pure Bearer NestJS routes.
- **Cancellation (`ADR-08`, `NEW-1`):** Owner presets `12 | 24 | 48` hours (default `24`), snapshotted on `Booking`. Customer cancel `< startAt` only (`>= preset` → 100% refund, `< preset` → 0% refund). If cancel races with completed payment, return `202 Accepted` noting auto-refund (`ADR-10`). Owner cancel pre-completion → always 100% refund.
- **Completion & No-Show (`ADR-09`):** `COMPLETED` at/after `endAt`; `NO_SHOW` at/after `startAt + 15m`; auto-complete `+48h` post-`endAt`.
- **Scheduling (`ADR-11`):** Business-configurable on `Business` (defaults: `slotIntervalMinutes=15` [`15|30|60`], `minLeadTimeMinutes=60`, `bufferMinutes=0` applied post-appointment, `maxAdvanceDays=90`). Enforced identically in slot engine and `POST /bookings`.
- **Search & Emails (`ADR-13`, `NEW-8`):** No `nextAvailableSlot` on search cards. MVP emails IN: Welcome, Email Verify, Password Reset, Booking Confirmed (customer+owner), Booking Cancelled (customer+owner), Payment Failed, Booking Expired, Late-Payment Auto-Refund. HTML-escape all user text; dedupe in `NotificationLog` via `(eventType, recipient, sourceEventId)` so distinct declined-card attempts still notify.

## 4. Concurrency, Payment & Webhook Invariants (`ADR-10`, `ADR-14`, `ADR-15`)
1. **64-bit Advisory Lock:** `pg_advisory_xact_lock(hashtextextended(businessId, 0))` in booking creation & late-payment webhooks.
2. **DB Exclusion Constraint (`NEW-2`):** `btree_gist` `EXCLUDE USING gist` preventing overlapping `CONFIRMED` bookings per business *(note: Postgres `timestamptz + interval` is `STABLE`, not `IMMUTABLE`, so buffer enforcement uses 64-bit advisory lock or optional trigger-maintained `buffered_end_at`)*.
3. **Orphan-Hold Sweeper & Auto-Complete:** `@nestjs/schedule` jobs (5m orphan sweeper checking Stripe status first; 15m/hourly 48h auto-complete; 15m refund retry including `stripeRefundId IS NULL`; daily configurable webhook PII redaction pending `NEW-6` legal review).
4. **Booking Double-Click Protection (`NEW-11`):** `Idempotency-Key` / active-hold resume returns existing unexpired `stripeCheckoutUrl`; if `stripeCheckoutUrl === null` (in flight `< 30s`), return `409 CHECKOUT_IN_PROGRESS` with `Retry-After: 2` (never create duplicate Checkout Sessions).
5. **Booking Reference, Invariant & Deletion Safety:** PostgreSQL sequence `booking_number_seq` (`NK-YYYY-XXXXXX`); `Payment.amountCents === Booking.totalCents`; `onDelete: Restrict` on financial relations.
6. **Raw-Body Two-Step Webhooks:** Claim `StripeWebhookEvent` *outside* domain transaction so `FAILED` logs persist on rollback; retry `FAILED` and stale `RECEIVED` rows cleanly.
7. **Single Confirmation Event:** Confirm Checkout bookings strictly on `checkout.session.completed` (`payment_status === 'paid'`), verifying `amount_total === payment.amountCents` and `currency === payment.currency`. Ignore `payment_intent.succeeded` for Checkout flows.
8. **Late Payment Auto-Refund (`ADR-10`):** If `checkout.session.completed` arrives for `EXPIRED` or `CANCELLED_BY_CUSTOMER`, record `Payment = SUCCEEDED` + `anomalyFlag = true`, **do not** confirm booking, create `Refund(LATE_PAYMENT_CONFLICT)`, auto-refund via Stripe, email customer, and log alert.
9. **Atomic Cancel + Out-of-Tx Refund (`NEW-5`):** Conditional `updateMany` first, then `stripe.refunds.create()` outside DB tx with `idempotencyKey` AND `metadata: { refundId, bookingId, reason }`. Match webhooks by `stripeRefundId` then fallback `metadata.refundId`. Handle `charge.refunded`, `charge.refund.updated`, `refund.failed`. Check `stripe.refunds.list()` before retrying `stripeRefundId IS NULL` rows older than 20h.
10. **Cover Image Single Source of Truth:** `BusinessImage.isCover` with partial unique index (no duplicate cover columns on `Business`).

## 5. Mandatory Plane Task Status Workflow (Permanent Rule)
For **every** NearKart task (Plane project `NearKart` / **`NK`**, workspace `mcp-testing-dev`, assignee `harkishor`):
1. **Before starting:** locate task → move `Backlog` → **`In Progress`** → verify transition succeeded → only then implement.
2. **After finishing:**
   - **`Done`:** only when implementation, acceptance criteria, and required checks/tests pass.
   - **`Backlog`:** if unfinished or blocked (document blocker) while still planned, unless actively being worked on.
   - **`Cancelled`:** if no longer required or scope abandoned.
3. Always verify the final Plane status after every transition. Keep `TASKS.md` and `MEMORY.md` synchronized.

## 6. Render Deployment & Testing Checklist
- Render pre-deploy: `npx prisma migrate deploy` (`DIRECT_URL`). App start: `node dist/main` with `app.enableShutdownHooks()`. `@SkipThrottle()` on `/health` and `/webhooks/stripe`.
- Strict TS (`tsc --noEmit`), unit tests (DST spring-forward/fall-back, buffer overlaps, pricing, `STRIPE_LIVE_MODE` strict parser & fail-closed gate, cancellation cutoffs, state transitions), E2E tests (refresh reuse detection, CSRF, cross-owner isolation, self-booking block, concurrent double-booking `409`, raw-body webhook `400`, failed-event retry, late-payment auto-refund, atomic double-cancel).
- Never commit or push unless explicitly instructed.
