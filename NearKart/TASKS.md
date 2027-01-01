# NearKart — Project Tasks Tracker

> **Current Phase:** **Development Phase – In Progress** *(Authorized 2026-12-31 · Stripe TEST mode only)*  
> **Plane Project:** `NearKart` (**`NK`**, workspace: `mcp-testing-dev`, project ID: `80452b24-ca51-45e5-9270-7ae3ae355f93`) · **Assignee:** `harkishor` (`1dd42865-4bf8-4921-a955-403c6d67759e`)  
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

- [x] **Mandatory Plane workflow rule & dev environment templates** (updated `PROJECT_RULES.md`, `SKILL.md`, `MEMORY.md`, `TASKS.md`, `README.md`; created `fullstack/backend/example.env` and `fullstack/frontend/example.env` with safe placeholders only & `STRIPE_LIVE_MODE=false`) — *Status: Completed*
- [x] **Architecture v1.3 (`ADR-17` & `ADR-18`) — Unified JSON API Response & JSON Token Auth** (`NK-15`, docs updated + `docs/REVIEW_REPORT_V1_3.md` — Verdict: `APPROVED`, 0 Critical/High; awaiting explicit approval before code refactor) — *Status: Completed*

### Pre-Production Legal, Accounting & Live-Payment Authorization Gate
- [ ] **Production Live-Payment Authorization Gate (`STRIPE_LIVE_MODE=true` fail-closed)** — keep `STRIPE_LIVE_MODE=true` throwing explicit startup/payment config error (no live Checkout, no live webhook confirmation, no fallback to test) until all blockers below clear and explicit production sign-off is granted — *Status: Pending (Blocked)*
- [ ] **Validate single-account Stripe payment/payout & 1099-K compliance (`ADR-01`)** — *Status: Pending (Blocker before live payments)*
- [ ] **Validate Texas / Greater Austin sales-tax treatment & marketplace obligations (`ADR-02`)** — *Status: Pending (Blocker before live payments)*
- [ ] **Review cancellation, refund & late-payment auto-refund T&C disclosures (`ADR-08`, `ADR-10`)** — *Status: Pending*
- [ ] **Confirm production custom domains (`www.*` / `api.*`) & configure `OTP_HASH_SECRET` / `SMTP_FROM_EMAIL` in production env** — *Status: Pending*
- [ ] **Confirm post-launch KPI targets (`BG-1`–`BG-5`) & `WEBHOOK_PAYLOAD_RETENTION_DAYS` (`90` vs. chargeback window, `NEW-6`)** — *Status: Pending*

---

> **Mandatory Plane Workflow (Permanent Rule):** Before starting any task, find it in Plane → move **`Backlog` → `In Progress`** → verify → implement. After work: **`Done`** only when complete & verified; **`Backlog`** if unfinished/blocked (document blocker); **`Cancelled`** if abandoned. Always verify final Plane status.

---

## Plane Task Sync (Assigned to `harkishor`)

> **Plane statuses below are the last recorded values, not a live reading.** Plane could not be reached from the current development tool on 2026-12-31. Confirm them on the board before relying on them. Notes in brackets describe the code, not Plane.

| Order | Plane ID | Task | Blocked By | Plane Status |
| --- | --- | --- | --- | --- |
| 1 | `NK-1` | B1 – NestJS Scaffold & Runtime Hardening | — | **`Done`** |
| 2 | `NK-2` | B2 – Prisma & Neon PostgreSQL Setup | `NK-1` | **`Done`** |
| 3 | `NK-3` | B3 – Authentication & User Management | `NK-1`, `NK-2` | **`Done`** |
| 4 | `NK-4` | B4 – Cloudinary, Geoapify & Resend Integrations | `NK-1`, `NK-2` | **`Done`** |
| 5 | `NK-5` | B5 – Categories, Business & Service Modules | `NK-2`, `NK-3`, `NK-4` | **`Done`** |
| 6 | `NK-6` | B6 – Availability Engine & Reviews | `NK-5` | **`Done`** |
| 7 | `NK-7` | B7 – Bookings, Pricing & Stripe TEST-Mode Payments | `NK-3`, `NK-4`, `NK-5`, `NK-6` | **`Done`** |
| 8 | `NK-8` | B8 – Scheduled Jobs & Swagger Documentation | `NK-5`, `NK-6`, `NK-7` | **`Done`** |
| 9 | `NK-9` | F1 – Next.js Scaffold & Tooling | `NK-1` | **`Done`** *(pushed `f682547`; minor follow-ups: favicon & `loading.tsx`)* |
| 10 | `NK-10` | F2 – API Client, Authentication & Layout | `NK-9`, `NK-3` | **`Done`** *(pushed `d397296` + `f443f49`; minor follow-ups: request timeout & refresh network error)* |
| 11 | `NK-11` | F3 – Authentication Lifecycle Pages | `NK-10`, `NK-3` | `Backlog` *(revised AC notes deferred email delivery; live auth email tracked in `NK-19`)* |
| 12 | `NK-12` | F4 – Public Discovery & Business Profiles | `NK-10`, `NK-4`, `NK-5`, `NK-6` | `Backlog` *(implemented, 26/26 unit, build, HTTP & live API smoke passed; browser QA pending)* |
| 13 | `NK-13` | F5 – Booking & Checkout UI | `NK-10`, `NK-12`, `NK-6`, `NK-7` | `Todo` |
| 14 | `NK-14` | F6 – Customer & Owner Dashboards | `NK-10`, `NK-11`, `NK-13`, `NK-5`, `NK-6`, `NK-7`, `NK-8` | `Todo` |
| 15 | `NK-15` | ARCH – Unified API Response & JSON Token Auth (`ADR-17`/`ADR-18`) | `NK-3` | **`Done`** |
| 16 | `NK-16` | B3b – Backend v1.3 Refactor (`ADR-17` & `ADR-18`) | `NK-15` | **`Done`** *(pushed `92555a4`; live API, Swagger Chrome & 135 unit / 23 E2E verified)* |
| 17 | `NK-17` | F1 – Firebase Push Notifications (Web + Future Mobile) *(additional feature)* | `NK-1`–`NK-8` | `Backlog` *(High priority; planning only)* |
| 18 | `NK-18` | F2 – Payment Email Notifications via Resend *(additional feature)* | `NK-4`, `NK-7` | `Backlog` *(High priority; planning only)* |
| 19 | `NK-19` | INFRA – Migrate Resend to Gmail SMTP (Nodemailer) & Secure 6-Digit OTP | `NK-4`, `NK-11`, `NK-20` | `Backlog` *(implemented uncommitted; 137 unit / 23 E2E / 28 FE unit / builds & live Gmail SMTP `verify()` + 3 sends passed; pending `OTP_HASH_SECRET` in local `backend/.env` & live API round-trip / browser QA)* |
| 20 | `NK-20` | CHORE – Defer All OTP & Outbound Email Delivery (Backend + Frontend) | `NK-4`, `NK-11` | **`Done`** *(centralized `EMAIL_DELIVERY_ENABLED` + `NEXT_PUBLIC_EMAIL_DELIVERY_ENABLED` gate retained)* |
| 21 | `NK-21` | UI/UX – Premium Email Template System & 7-Template Design Preview | `NK-4`, `NK-19` | **`Done`** *(7 minimal templates, plain selectable OTP, 2-step Recovery OTP, Copy Code fallback, recipient validation, 148 unit / 23 E2E / 29 FE unit / builds & User Manual Email Delivery QA = PASS; uncommitted)* |

---

## Task Records (Last Synced 2026-12-31, at Commit `f443f49`)

> **Acceptance criteria** are kept in each Plane task and could not be read during this sync, so they are not restated here. "Remaining" comes from the roadmap below and from checks of the running app. Plane statuses are in the table above.

### Completed

| Task | Commit |
| --- | --- |
| `NK-1` | `05a4faa` |
| `NK-2` | `90a8b0e` |
| `NK-3` | `74ab631` |
| `NK-4` | `f355c63` |
| `NK-5` | `013b7fe` |
| `NK-6` | `23519da` |
| `NK-7` | `2ae6cc6` |
| `NK-8` | `0bbfbdb` |
| `NK-15` | `92555a4` (v1.3 review report) |

Latest full backend run: typecheck, lint, build and Prisma validate pass; 135/135 unit; 23/23 E2E.

### Implemented, Awaiting Plane Closure

**`NK-16` – Backend v1.3 Refactor** · Commit `92555a4`
- **Completed:** unified response envelope, JSON tokens, Bearer-only access, no cookies.
- **Verified:** live API checks on success and error responses, CORS, refresh rotation and reuse, and role checks; Swagger in Chrome (56 operations).
- **Remaining:** none known. **Blocker:** Plane access.

**`NK-9` – Next.js Scaffold & Tooling** · Commit `f682547`
- **Completed:** app scaffold, design system, light and dark themes.
- **Verified:** typecheck, lint, tests, build and browser check.
- **Remaining:** add a favicon and route loading pages (`loading.tsx`). **Blocker:** Plane access.

**`NK-10` – API Client, Authentication & Layout** · Commit `d397296`, with later fixes in `f443f49`
- **Completed:** API client, in-memory tokens, route guards, headers and dashboard shell. Links to unbuilt pages show "Soon" instead of a 404.
- **Verified:** typecheck, lint, 19/19 frontend tests, build and browser check.
- **Remaining:** add an API request timeout; stop a network failure during token refresh from signing the user out (`executeRefresh` in `api-client.ts` clears the tokens on any error). **Blocker:** Plane access.

**`NK-11` – Authentication Lifecycle Pages** · Commit `f443f49`
- **Completed:** login, register, forgot password, reset password, verify email, change password, and one central text file (`src/config/strings.ts`).
- **Verified:** full Chrome flow against the real backend; five auth pages at 320–1920px in light and dark. The reset link was tested with a token created directly in the development database, not from a received email.
- **Remaining:** confirm that real verification and reset emails arrive.
- **Blockers:** email delivery (on hold; needs a verified Resend sender domain) and Plane access.

### Pending

**`NK-12` – Public Discovery & Business Profiles** · Next after `NK-16`, `NK-9`, `NK-10` and `NK-11` are closed · No commit
- **Completed:** typed client code for categories, business search and location autocomplete. No screens yet.
- **Remaining:** landing page (replaces the design demo), categories, search, business profile, how-it-works and policy pages.
- **Blockers:** Plane status must be `In Progress` and verified first; the development database has no businesses to show.

**`NK-13` – Booking & Checkout UI** · No commit
- **Completed:** backend only (`NK-6`, `NK-7`).
- **Remaining:** booking page, slot picker, Stripe redirect and checkout result page.
- **Blockers:** `NK-12`; `STRIPE_WEBHOOK_SECRET` is still a placeholder, so payments cannot be confirmed; `STRIPE_SUCCESS_URL` and `STRIPE_CANCEL_URL` differ from the `/checkout/result` route in `example.env`.

**`NK-14` – Customer & Owner Dashboards** · No commit
- **Completed:** the two profile pages (built in `NK-11`).
- **Remaining:** customer bookings and reviews; owner onboarding, services, availability and bookings.
- **Blockers:** `NK-13`; the bookings API returns only `customerId`, so owners cannot see who booked, and does not say whether a booking was already reviewed (both need small backend additions).

### Deferred

> Outbound email delivery is intentionally deferred. Email provider integration, OTP delivery, verification emails, password recovery emails and transactional notifications will be implemented in a future tracked task. Existing authentication, authorization and security controls remain enforced.

- **`NK-17`, `NK-18`:** planning only; no work until explicitly authorized. PDF invoices are out of scope.
- **`NK-19` (Gmail SMTP + Nodemailer & Secure 6-Digit OTP):** code, tests, docs, and live Gmail SMTP `verify()` + 3 real sends complete in working tree (uncommitted). Returned to `Backlog` until `OTP_HASH_SECRET` (min 32 chars) is added to local `backend/.env` and full live API signup→inbox OTP→verify→reset round-trip + browser check are verified.

---

## Phase 2 – Frontend Development (`fullstack/frontend/`)

- [x] **Next.js setup (`NK-9` / F1)** (Next.js `16.5.3` App Router, React `19.3.1`, strict TS, Tailwind CSS v4, Radix UI primitives, TanStack Query `5.109.0`, `next-themes`, `sonner`, optional `/api/v1/*` proxy rewrite, `ADR-17`/`ADR-18` in-memory `api-client.ts`, `formatters.ts`, `routes.ts`, `robots.ts`, `sitemap.ts`, `example.env`; `typecheck`/`lint`/`build`/HTTP smoke/security scan/**browser check passed**; minor follow-ups: favicon & `loading.tsx`) — *Status: Completed (`Done` in Plane)*
- [x] **Design system (`NK-9` / F1)** (Light & Dark luxury wellness tokens, `Fraunces` + `Plus Jakarta Sans`, WCAG-minded contrast, CSS keyframes honoring `prefers-reduced-motion`, 15 reusable accessible UI primitives + interactive preview on `/`) — *Status: Completed*
- [ ] **Authentication** (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, single-flight refresh interceptor, unverified-email banner, dual-role nav) — **pages, change password and central `strings.ts` implemented & pushed (`f443f49`); tests, build and Chrome flow pass; real email delivery blocked on verified Resend sender domain** — *Status: Returned to Backlog (email delivery blocked)*
- [ ] **Customer pages (`NK-12` / F4)** (editorial landing `/` replacing design demo, `/categories`, `/how-it-works`, `/policies/cancellation`, `/policies/privacy`, `/policies/terms`, SEO metadata, sitemap synced; `typecheck`/`lint`/`npm test` **26/26**/`build`/HTTP `200` passed — **browser QA pending**) — *Status: Returned to Backlog (pending browser QA)*
- [ ] **Business discovery (`NK-12` / F4)** (`/search`, URL-synced filters, debounced Geoapify proxy autocomplete, radius in miles, price USD, min rating, sort, active chips, mobile filter `Sheet`, pagination, skeletons/empty/error retry — **no `nextAvailableSlot`**, `ADR-13`; live API smoke: 10 categories, empty search, 4 Geoapify results — **browser QA pending**) — *Status: Returned to Backlog (pending browser QA)*
- [ ] **Business profiles (`NK-12` / F4)** (`/businesses/[slug]`, gallery + Radix lightbox, `America/Chicago` hours + Today badge, `12/24/48h` cancellation card, grouped active services with **Book** CTA disabled on owner's own listing via `AppLink`, paginated reviews `firstName` + last initial only, `LocalBusiness` JSON-LD escaping `<`, mobile sticky bar — **browser QA pending**) — *Status: Returned to Backlog (pending browser QA)*
- [ ] **Services** (grouped service catalog + owner `/owner/services` CRUD, reorder, image upload, soft disable) — *Status: Pending*
- [ ] **Owner onboarding & availability** (readiness checklist, `Submit for Review`, `Pause/Resume`, `12/24/48h` preset, scheduling params `15/30/60` step / lead / buffer / advance window, hours, blocked times + conflict warnings) — *Status: Pending*
- [ ] **Booking UI** (`/book/[businessSlug]`, date picker respecting `maxAdvanceDays`, slot grid, notes, self-booking block, `Idempotency-Key`, no tipping) — *Status: Pending*
- [ ] **Checkout UI** (Stripe redirect, `/checkout/result` TanStack Query polling, resume payment CTA, late-payment auto-refund notice) — *Status: Pending*
- [ ] **Customer & owner dashboards** (`/dashboard/**` + `/owner/bookings`, time-gated `Completed`/`No-Show` buttons, cancel modal, review form, change password, logout-all) — *Status: Pending*
- [x] **API integration & Auth/Layout foundation (`NK-10` / F2)** (`token-manager.ts` Option W2 in-memory-only tokens, single-flight `401` refresh `api-client.ts` with `credentials: 'omit'` & `ADR-17` unwrapping, typed `api/{auth,users,discovery}.ts`, `AuthProvider`, `ProtectedRoute`/`GuestOnlyRoute`, `UnverifiedEmailBanner`, `DashboardShell`, dual-role `SiteHeader`, `AppLink` disabled routes & sitemap sync; `typecheck`/`lint`/`npm test` **19/19**/`build`/security scan/live NestJS + Neon integration test/**browser QA passed**; minor follow-ups: request timeout & `executeRefresh` network error) — *Status: Completed (`Done` in Plane)*

---

## Phase 3 – Backend Development (`fullstack/backend/`)

- [x] **NestJS setup (`NK-1` / B1)** (NestJS 12, strict TS, Joi env validation + strict boolean `STRIPE_LIVE_MODE=false` fail-closed gate, Helmet, `ALLOWED_ORIGINS` CORS, `CsrfOriginGuard`, Throttler, `ValidationPipe`, `HttpExceptionFilter`, `enableShutdownHooks`, `1mb` JSON + `rawBody`, `@SkipThrottle()` `/api/v1/health`, Swagger `/api/docs`; `typecheck`/lint/build/26 unit/7 E2E/live smoke verified) — *Status: Completed*
- [x] **Prisma and database (`NK-2` / B2)** (Prisma `7.10.1` + `@prisma/adapter-pg`, `prisma.config.ts` → `DIRECT_URL`, pooled `DATABASE_URL`, full v1.2 schema + migration `20261231093000_init_nearkart_schema` with `btree_gist`/`pg_trgm`/`booking_number_seq`/cover index/`booking_no_overlap_confirmed`/8 `CHECK`s applied to Neon `development` branch; 10-category idempotent seed, `PrismaExceptionFilter`, live `/health` DB ping; constraints, 27 unit, 7 E2E, live health/shutdown verified) — *Status: Completed*
- [x] **Authentication (`NK-3` / B3 — v1.2 baseline)** (committed in `74ab631`: register, login, `15m` access JWT, rotating `RefreshSession` + reuse detection, `@Public()` logout, logout-all, forgot/reset/change password, 6-digit OTP email verify with `AuthToken.attempts` lockout & dev-only `'123456'`, `ADMIN` self-reg blocked, global `JwtAuthGuard` + `RolesGuard`, Resend `AuthMailService`; `typecheck`/lint/build/50 unit/11 E2E verified) — *Status: Completed (v1.3 refactor delivered in `92555a4`, see `NK-16`)*
- [x] **Backend v1.3 refactor (`NK-16` / B3b — `ADR-17` & `ADR-18`)** (cookies/`cookie-parser`/`CsrfOriginGuard` removed; `ResponseEnvelopeInterceptor`, unified filters, `{ field, message }[]` validation errors, empty `204`, Bearer-only `JwtAuthGuard`, JSON token pair responses, `bearerAuth` Swagger, Option W2 docs; `typecheck`/lint/build/live HTTP against Neon/Swagger in Chrome passed; full backend suite now 135 unit/23 E2E) — *Status: Completed (`Done` in Plane)*
- [x] **User module (`NK-3` + `NK-4`)** (`GET/PATCH /users/me`, `POST/DELETE /users/me/avatar` with magic-byte Cloudinary upload, `512×512` `f_auto`/`q_auto`, safe replace + compensating cleanup) — *Status: Completed*
- [x] **Business module (`NK-5` / B5)** (Greater Austin Haversine `$queryRaw` + `pg_trgm` search with explicit Postgres casts, single-business owner CRUD, `submit-for-review`, `pause`/`resume`, gallery max 15 + single `isCover`, `GET /categories`) — *Status: Completed*
- [x] **Service module (`NK-5` / B5)** (CRUD, `priceCents >= 50`, `15–480m`, reorder, image upload/delete, soft deactivate with atomic auto-pause of last active service) — *Status: Completed*
- [x] **Availability module (`NK-6` / B6)** (hours `0=Sun…6=Sat`, `openTime < closeTime`, blocked times + `impactedBookings` conflict warnings without auto-cancel, DST-safe `America/Chicago` `timezone.util.ts` + reusable `computeAvailableSlots`, trailing buffer overlap, `owner.isActive` enforcement; scheduling params remain on `PATCH /owner/business`) — *Status: Completed*
- [x] **Booking & review modules (`NK-6` + `NK-7`)** (**Reviews in `NK-6`**: `POST /bookings/:id/review` non-self/`COMPLETED`/atomic rating recalc, `GET /businesses/:slug/reviews` zero-PII pagination; **Bookings in `NK-7`**: 64-bit advisory lock, `Idempotency-Key` replay & `CHECKOUT_IN_PROGRESS`, hold resume, self-booking `403`, atomic cancel + `202 FINALIZING_AUTO_REFUND`, `COMPLETED >= endAt`, `NO_SHOW >= startAt+15m`) — *Status: Completed*
- [x] **Scheduled jobs — booking/payment cleanup & 90d webhook PII redaction (`NK-7` + `NK-8`)** (`@nestjs/schedule` outside `test`, `America/Chicago`: 5m orphan-hold sweeper, 15m 48h auto-complete, 15m refund retry sweeper incl. >20h `listRefundsForPaymentIntent`, daily `03:00` 90d `WebhookPiiRedactionService` with `pg_try_advisory_xact_lock`, batches of `50`, partial-failure isolation, zero PII in logs) — *Status: Completed*
- [x] **Stripe Checkout & `PricingService` (`NK-7` — TEST mode only)** (`STRIPE_LIVE_MODE=false` supporting `sk_test_`/`rk_test_`, fail-closed live gate, `0%` commission, pluggable tax pending `ADR-02`, 30m aligned expiry, resume endpoint) — *Status: Completed*
- [x] **Stripe webhooks & refunds (`NK-7` — TEST mode only)** (raw-body HMAC verification, two-step `StripeWebhookEvent` persistence, `checkout.session.completed` + `async_payment_succeeded` + amount/currency check, `payment_intent.succeeded` ignored, `ADR-10` late-payment auto-refund, `charge.refunded` parsing `charge.refunds.data[]` + `metadata.refundId` backfill) — *Status: Completed*
- [ ] **Gmail SMTP migration & 6-digit OTP hardening (`NK-19`)** (Resend uninstalled, Nodemailer STARTTLS `:587` + `ADR-19` implemented, `OTP_HASH_SECRET` HMAC-SHA256 + `crypto.randomInt` leading-zero-preserving OTP, `60s` cooldown `429`, static `'123456'` removed, docs updated; 137 unit / 23 E2E / 28 FE unit / builds / live Gmail SMTP `verify()` + 3 real sends / `AuthToken` 64-char hash check passed — **pending `OTP_HASH_SECRET` in local `backend/.env`, full live API round-trip, & browser QA**) — *Status: Returned to Backlog (env prerequisite pending)*
- [x] **Email integration (`NK-4` / B4 — migrated to Gmail SMTP in `NK-19`)** (`NotificationsModule`: Welcome, Verify OTP, Password Reset, Confirmed & Cancelled for customer+owner, Payment Failed, Expired, Late-Payment Refund; HTML-escaped, deduped `NotificationLog`, `AuthMailService` refactored to delegate cleanly) — *Status: Completed*
- [x] **Image integration (`NK-4` / B4)** (Cloudinary `UploadsModule`: magic-byte + MIME + dimension validation, `4 MB` `NEW-9` cap, `f_auto`/`q_auto` profiles for avatar/gallery/thumbnail/service, safe replace + compensating cleanup, ownership prefix check) — *Status: Completed*
- [x] **Location integration (`NK-4` / B4)** (Geoapify `LocationModule`: Greater Austin proxy, `5s` timeout, `20/min/IP` throttling, short-TTL cache, `GET /location/autocomplete` & Bearer `GET /location/geocode`) — *Status: Completed*
- [x] **Swagger & global list standardization (`NK-8`)** (`47` paths / `56` ops / `14` tags audited, `bearerAuth`-only except public webhook, standardized `ADR-17` pagination/search/sorting/filtering across `businesses`, `reviews`, `owner/services`, `owner/availability/blocked-times`, `bookings/me`, `owner/bookings`, self-hosted CSP-safe global search assets served `200 OK`; **User Manual Browser Verification = PASS** — all 7 search checks, Bearer `Authorize`, and `Try it out` `GET /api/v1/health`) — *Status: Completed*
- [ ] **Testing** (unit: DST/buffer/pricing/cancel/state; E2E: auth rotation & reuse, isolation, self-booking block, concurrent double-booking, raw-body webhooks, failed retry, late-payment refund, atomic double-cancel) — *Status: Pending*

---

## Phase 4 – Frontend and Backend Integration & Deployment

- [ ] **API integration** (end-to-end wiring of all public, customer, and owner endpoints) — *Status: Pending*
- [ ] **Authentication testing** (Bearer-only API per `ADR-18` Option W1, encrypted Next.js session cookie, reload keeps the session, refresh rotation & reuse detection) — *Status: Pending*
- [ ] **Booking & scheduling testing** (configurable step/lead/buffer/advance, DST boundaries, concurrent double-booking, orphan hold cleanup, auto-complete) — *Status: Pending*
- [ ] **Payment & webhook testing** (Stripe test mode only until legal/accounting blockers clear; redirect-without-webhook, invalid sig `400`, retry of failed event, late-payment auto-refund, atomic cancel refund) — *Status: Pending*
- [ ] **Error handling & UX verification** (loading, empty, error, conflict, expired, late-payment refund states) — *Status: Pending*
- [ ] **Production readiness** (paid always-on Render instance, pre-deploy migrations, health checks, legal/accounting sign-off gate) — *Status: Pending*

---

## Additional Planned Feature Tasks (Separate from Core MVP Roadmap)

- [ ] **`NK-17` — F1 – Firebase Push Notifications (Web + Future Mobile)** *(Priority: High · Plane Status: `Backlog` · Blocked by: `NK-1`–`NK-8` · Planning only)*
  - Scope: Firebase Cloud Messaging (FCM) + Firebase Admin SDK (backend-only credentials), device token CRUD (`WEB`, `ANDROID`, `IOS`), multi-device per user, invalid-token cleanup, `NotificationLog` + preferences (requires extending `NotificationChannel` enum beyond `EMAIL`), Web permission/service worker/foreground & background/click navigation; preserves `ADR-17` & `ADR-18` Option W2. Events: booking confirmed, new owner booking, cancelled, upcoming reminder, completed, payment successful. React Native UI deferred.
- [ ] **`NK-18` — F2 – Payment Email Notifications via Resend** *(Priority: High · Plane Status: `Backlog` · Blocked by: `NK-4`, `NK-7` · Planning only)*
  - Scope: Verified backend-only payment emails via existing `PaymentsModule`, Stripe webhook verification, `NotificationsModule`, Resend, and `NotificationLog` idempotency (`STRIPE_LIVE_MODE=false`): Payment Successful (booking number, customer, business, service, local date/time, amount paid, `USD`, payment status, transaction reference), Payment Failed, Refund Processed, and payment-related booking cancellation where applicable. Responsive HTML templates; separate provider acceptance vs. delivery status. **Explicitly out of scope:** PDF invoice generation, PDF storage, Cloudinary document upload, invoice management/download UI, and accounting/tax document generation. *Note: live Resend delivery remains blocked until `RESEND_FROM_EMAIL` domain is verified.*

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
