# NearKart — Project Tasks Tracker

> **Current Phase:** **Development Phase – In Progress** *(Authorized 2026-12-31 · Stripe TEST mode only)*  
> **Statuses:** `Pending` · `In Progress` · `Completed`  
> **Rule:** Never mark a task `Completed` without implementation and verification. Live Stripe payments remain strictly blocked.

---

## Phase 1 – Documentation & Architecture Refinement

- [x] **Initial requirements draft** (`docs/REQUIREMENTS.md`) — *Status: Completed (updated to v1.1 with approved ADRs)*
- [x] **Initial frontend design draft** (`docs/frontend/DESIGN.md`) — *Status: Completed (updated to v1.1 with approved ADRs)*
- [x] **Initial backend system design draft** (`docs/backend/SYSTEM_DESIGN.md`) — *Status: Completed (updated to v1.1 with approved ADRs)*
- [x] **Initial requirements & backend review** (`docs/REVIEW_REPORT.md` — 5 Critical, 8 High, 8 Medium, 5 Low identified) — *Status: Completed*
- [x] **Architecture Decision Records (`ADR-01`–`ADR-16`)** (`docs/ARCHITECTURE_DECISIONS.md` created & approved decisions recorded) — *Status: Completed*
- [x] **Consolidate `.gitignore`** (single root `Learning/.gitignore`; removed `NearKart/.gitignore`) — *Status: Completed*
- [x] **Apply approved ADR updates & verify cross-document consistency (v1.1)** — *Status: Completed*
- [x] **Independent v1.1 architecture re-review** (`docs/REVIEW_REPORT_V1_1.md` — Verdict: `CONDITIONALLY APPROVED`) — *Status: Completed*
- [x] **Targeted v1.2 documentation patch** (`CRIT-5`, `HIGH-1`, `HIGH-3`, `HIGH-4`, `NEW-1`–`NEW-11` applied) — *Status: Completed*
- [x] **Fresh independent architecture review (v1.2)** (`docs/REVIEW_REPORT_V1_2.md` — Verdict: `APPROVED`, Stripe test mode only) — *Status: Completed*
- [x] **Final go-ahead approval to start development** (explicitly authorized 2026-12-31 — **TEST mode only**) — *Status: Completed*

### Pre-Production Legal, Accounting & Live-Payment Authorization Gate
- [ ] **Production Live-Payment Authorization Gate (`STRIPE_LIVE_MODE=true` fail-closed)** — keep `STRIPE_LIVE_MODE=true` throwing explicit startup/payment config error (no live Checkout, no live webhook confirmation, no fallback to test) until all blockers below clear and explicit production sign-off is granted — *Status: Pending (Blocked)*
- [ ] **Validate single-account Stripe payment/payout & 1099-K compliance (`ADR-01`)** — *Status: Pending (Blocker before live payments)*
- [ ] **Validate Texas / Greater Austin sales-tax treatment & marketplace obligations (`ADR-02`)** — *Status: Pending (Blocker before live payments)*
- [ ] **Review cancellation, refund & late-payment auto-refund T&C disclosures (`ADR-08`, `ADR-10`)** — *Status: Pending*
- [ ] **Confirm production custom domains (`www.*` / `api.*`) & verified Resend sender domain** — *Status: Pending*
- [ ] **Confirm post-launch KPI targets (`BG-1`–`BG-5`) & `WEBHOOK_PAYLOAD_RETENTION_DAYS` (`90` vs. chargeback window, `NEW-6`)** — *Status: Pending*

---

## Phase 2 – Frontend Development (`fullstack/frontend/`)

- [ ] **Next.js setup** (App Router, TypeScript strict mode, Tailwind CSS, Radix UI primitives, TanStack Query, BFF rewrite proxy config, `.env.example`) — *Status: Pending*
- [ ] **Design system** (tokens, typography, Radix-based accessible primitives, responsive layout shell) — *Status: Pending*
- [ ] **Authentication** (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, single-flight refresh interceptor, unverified-email banner, dual-role nav) — *Status: Pending*
- [ ] **Customer pages** (landing `/`, `/categories`, `/how-it-works`, policies, SEO metadata, JSON-LD) — *Status: Pending*
- [ ] **Business discovery** (`/search`, Geoapify autocomplete debounced, filters, distance in miles, sorting, pagination — no `nextAvailableSlot`) — *Status: Pending*
- [ ] **Business profiles** (`/businesses/[slug]`, gallery, hours `America/Chicago`, cancellation preset, reviews showing `firstName` + last initial) — *Status: Pending*
- [ ] **Services** (grouped service catalog + owner `/owner/services` CRUD, reorder, image upload, soft disable) — *Status: Pending*
- [ ] **Owner onboarding & availability** (readiness checklist, `Submit for Review`, `Pause/Resume`, `12/24/48h` preset, scheduling params `15/30/60` step / lead / buffer / advance window, hours, blocked times + conflict warnings) — *Status: Pending*
- [ ] **Booking UI** (`/book/[businessSlug]`, date picker respecting `maxAdvanceDays`, slot grid, notes, self-booking block, `Idempotency-Key`, no tipping) — *Status: Pending*
- [ ] **Checkout UI** (Stripe redirect, `/checkout/result` TanStack Query polling, resume payment CTA, late-payment auto-refund notice) — *Status: Pending*
- [ ] **Customer & owner dashboards** (`/dashboard/**` + `/owner/bookings`, time-gated `Completed`/`No-Show` buttons, cancel modal, review form, change password, logout-all) — *Status: Pending*
- [ ] **API integration** (typed `api-client.ts` with `credentials: 'include'`, CSRF handling, refresh queue) — *Status: Pending*

---

## Phase 3 – Backend Development (`fullstack/backend/`)

- [ ] **NestJS setup** (strict TS, modular structure, env validation, Helmet, CORS, `CsrfOriginGuard`, Throttler, `ValidationPipe`, exception filters, `enableShutdownHooks`, `@SkipThrottle()` `/health`) — *Status: Pending*
- [ ] **Prisma and database** (Neon PostgreSQL, `schema.prisma` with `ownerId @unique`, `RefreshSession`, `AuthToken`, `Refund`, `onDelete: Restrict`, exact types, `btree_gist` `EXCLUDE`, `pg_trgm`, `booking_number_seq`, 10-category seed) — *Status: Pending*
- [ ] **Authentication** (register, login, `15m` access JWT, rotating `RefreshSession` + reuse detection, logout, logout-all, forgot/reset/change password, email verify, `ADMIN` self-reg blocked) — *Status: Pending*
- [ ] **User module** (profile fetch/update, magic-byte avatar upload) — *Status: Pending*
- [ ] **Business module** (Greater Austin Haversine `$queryRaw` + `pg_trgm` search, single-business owner CRUD, `submit-for-review`, `pause`/`resume`, gallery max 15 + single `isCover`) — *Status: Pending*
- [ ] **Service module** (CRUD, `priceCents >= 50`, `15–480m`, reorder, image upload/delete, soft deactivate) — *Status: Pending*
- [ ] **Availability module** (hours `0=Sun…6=Sat`, `openTime < closeTime`, blocked times + conflict warnings, configurable scheduling params, DST-safe `America/Chicago` engine) — *Status: Pending*
- [ ] **Booking & review modules** (64-bit advisory lock, `Idempotency-Key`/hold resume, self-booking `403`, atomic cancel, `COMPLETED >= endAt`, `NO_SHOW >= startAt+15m`, non-self reviews + atomic rating agg) — *Status: Pending*
- [ ] **Scheduled jobs** (`@nestjs/schedule`: 5m orphan-hold sweeper, 48h auto-complete, refund retry sweeper, daily 90d webhook PII redaction) — *Status: Pending*
- [ ] **Stripe Checkout & `PricingService`** (strict boolean `STRIPE_LIVE_MODE=false` mode switch with prefix validation & fail-closed live gate, single account test mode, `0%` commission, pluggable tax pending `ADR-02`, 30m aligned expiry, resume session endpoint) — *Status: Pending*
- [ ] **Stripe webhooks & refunds** (raw-body verification, two-step `StripeWebhookEvent` persistence, `checkout.session.completed` + amount/currency check, late-payment auto-refund, `charge.refunded`/`refund.failed`) — *Status: Pending*
- [ ] **Email integration** (Resend: Welcome, Verify, Reset, Confirmed & Cancelled for customer+owner, Payment Failed, Expired, Late-Payment Refund; HTML-escaped, deduped `NotificationLog`) — *Status: Pending*
- [ ] **Image integration** (Cloudinary wrapper, MIME + magic-byte validation, destroy on delete) — *Status: Pending*
- [ ] **Location integration** (Geoapify Greater Austin proxy, strict throttling + caching) — *Status: Pending*
- [ ] **Swagger** (`@nestjs/swagger` OpenAPI docs, full field-level DTO classes matching `SYSTEM_DESIGN.md` §7, cookie + dev Bearer schemes — required before Phase 3 completion, `HIGH-3`) — *Status: Pending*
- [ ] **Testing** (unit: DST/buffer/pricing/cancel/state; E2E: auth rotation & reuse, CSRF, isolation, self-booking block, concurrent double-booking, raw-body webhooks, failed retry, late-payment refund, atomic double-cancel) — *Status: Pending*

---

## Phase 4 – Frontend and Backend Integration & Deployment

- [ ] **API integration** (end-to-end wiring of all public, customer, and owner endpoints) — *Status: Pending*
- [ ] **Authentication & CSRF testing** (same-parent cookies in prod, BFF proxy in previews/local, refresh rotation & reuse detection) — *Status: Pending*
- [ ] **Booking & scheduling testing** (configurable step/lead/buffer/advance, DST boundaries, concurrent double-booking, orphan hold cleanup, auto-complete) — *Status: Pending*
- [ ] **Payment & webhook testing** (Stripe test mode only until legal/accounting blockers clear; redirect-without-webhook, invalid sig `400`, retry of failed event, late-payment auto-refund, atomic cancel refund) — *Status: Pending*
- [ ] **Error handling & UX verification** (loading, empty, error, conflict, expired, late-payment refund states) — *Status: Pending*
- [ ] **Production readiness** (paid always-on Render instance, pre-deploy migrations, health checks, legal/accounting sign-off gate) — *Status: Pending*

---

## Phase 5 – Admin (Future — `fullstack/admin/`)

- [ ] **Admin requirements** — *Status: Pending*
- [ ] **Admin system design** — *Status: Pending*
- [ ] **Admin authentication and authorization** — *Status: Pending*
- [ ] **Business verification UI** (replaces MVP manual operator activation) — *Status: Pending*
- [ ] **User management** — *Status: Pending*
- [ ] **Category management** — *Status: Pending*
- [ ] **Booking monitoring** — *Status: Pending*
- [ ] **Payment & refund monitoring** — *Status: Pending*
- [ ] **Platform management** — *Status: Pending*
