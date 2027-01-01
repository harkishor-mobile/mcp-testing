# NearKart — Project Memory

> Concise source of truth for approved decisions, frozen stack, business rules, blockers, and current phase.  
> **Last Updated:** 2027-01-01

---

## Project Overview
- **Name:** NearKart
- **Positioning:** Discover, Compare & Book Local Beauty and Wellness Services
- **Initial Market:** Greater Austin metro area, Texas, USA (`ADR-13`)
- **Currency:** USD (`$`), integer cents (`priceCents >= 50`); no tipping in MVP (`ADR-13`)
- **Primary Timezone:** `America/Chicago` (UTC `TIMESTAMPTZ(6)` in PostgreSQL)
- **Git Ignore Location:** Single root `Learning/.gitignore` (no duplicate in `NearKart/`)

## Current Project Phase
- **Development Phase – In Progress** *(explicitly authorized 2026-12-31 after v1.2 independent architecture review `APPROVED` in `docs/REVIEW_REPORT_V1_2.md`)*
- **Stripe Mode:** **TEST mode only** (`STRIPE_LIVE_MODE=false`). Live payments remain **STRICTLY BLOCKED**.

## Mandatory Plane Task Status Workflow (Permanent Rule)
- **Before starting any task:** locate Plane task → move `Backlog` → **`In Progress`** → verify transition → only then implement.
- **After implementation:** move to **`Done`** only when complete, acceptance criteria pass, and required checks/tests succeed; return unfinished/blocked tasks to **`Backlog`** (documenting blocker); move abandoned scope to **`Cancelled`**.
- Always verify the final Plane status. Applies to every backend and frontend task without exception.

## Plane Project Management
- **Workspace:** `MCP Testing` (`slug`: `mcp-testing-dev`, `id`: `5bb0780b-81b5-4934-931e-3b282ef513b4`)
- **Project:** `NearKart` (`identifier`: **`NK`**, `id`: `80452b24-ca51-45e5-9270-7ae3ae355f93`, timezone: `America/Chicago`)
- **Verified Assignee / Lead:** `Har Kishor` (`harkishor`, `harkishor@cssoftsolutions.com`, ID: `1dd42865-4bf8-4921-a955-403c6d67759e`)
- **Tasks Created (backend-first with `blocked_by` dependencies):**
  - Backend: **`NK-1`–`NK-8` `Done`** · **`NK-15` `Done`** · **`NK-16` `Done`** *(pushed `92555a4`; live API, Swagger Chrome & 135 unit / 23 E2E verified)*
  - Frontend: **`NK-9` (F1) `Done`** *(pushed `f682547`; follow-ups: favicon & `loading.tsx`)* · **`NK-10` (F2) `Done`** *(pushed `d397296` + `f443f49`; follow-ups: request timeout & refresh network error)* · `NK-11` (F3) `Backlog` *(revised AC notes deferred email delivery; live auth email tracked in `NK-19`)* · `NK-12` (F4) `Backlog` *(implemented, 26/26 unit, build, HTTP & live API smoke passed; browser QA pending)* · `NK-13` (F5) → `NK-14` (F6) `Todo`
  - Additional Feature / Infra Tasks (separate from core MVP roadmap, all `Backlog` / `High`):
    - **`NK-17`** (`cbd26b28-7590-4d53-9e6b-e6daf5547155`) — `F1 – Firebase Push Notifications (Web + Future Mobile)` (`blocked_by`: `NK-1`–`NK-8`; FCM Web + backend-ready `WEB`/`ANDROID`/`IOS` tokens, multi-device, invalid-token cleanup, `NotificationLog` + preferences; backend-only Admin credentials; preserves `ADR-17`/`ADR-18` Option W2; no React Native UI now)
    - **`NK-18`** (`0a50f67f-cf6a-4a85-bd9a-e38a5f7e9305`) — `F2 – Payment Email Notifications via Resend` (`blocked_by`: `NK-4`, `NK-7`; verified backend-only Payment Success/Failed/Refund Processed/cancellation emails, responsive HTML, separate provider-acceptance vs. delivery status, `STRIPE_LIVE_MODE=false`; **explicitly excludes** PDF invoices, PDF storage, Cloudinary doc upload, invoice module/UI, tax docs; live delivery blocked until `RESEND_FROM_EMAIL` domain verified)
    - **`NK-19`** (`67d93d2b-f33e-4a9b-aa1c-b221760b23ed`) — `INFRA – Migrate Resend to Gmail SMTP (Nodemailer) & Secure 6-Digit OTP` (`blocked_by`: `NK-4`, `NK-11`, `NK-20`; **implemented in working tree, uncommitted** — Resend removed, Nodemailer Gmail SMTP STARTTLS `:587` + `ADR-19` + CSPRNG HMAC-SHA256 6-digit OTP with `OTP_HASH_SECRET`; 137 unit / 23 E2E / 28 FE unit / builds & live Gmail SMTP `verify()` + 3 sends passed; returned to `Backlog` pending `OTP_HASH_SECRET` in local `backend/.env` & live API round-trip / browser QA)
    - **`NK-20`** (`1577119f-2115-4904-a242-33ceee0615b0`) — `CHORE – Defer All OTP & Outbound Email Delivery (Backend + Frontend)` (`Done`; centralized `EMAIL_DELIVERY_ENABLED` + `NEXT_PUBLIC_EMAIL_DELIVERY_ENABLED` gate retained in `NK-19`)
    - **`NK-21`** (`e0a297e8-fdce-49f6-8f01-20344d0da4b7`) — `UI/UX – Premium Email Template System & 7-Template Design Preview` (`In Progress`; **integrated in working tree, uncommitted** — approved 7-template editorial system wired into `NotificationsService` with multipart HTML + plain-text fallback; 2-step Password Recovery OTP replaces emailed reset link; `Password Reset Successful!` email wired; reusable `<OtpInput />` + 3-step `/forgot-password` recovery UI; **147 unit / 23 E2E / 29 FE unit / builds / live Gmail SMTP 4 real emails delivered / rendered auth screenshots PASS**; awaiting final user inbox visual check + interactive click-through before moving to `Done`; `NK-18` & `NK-19` untouched in `Backlog`)

## Stripe Environment Mode Contract (`STRIPE_LIVE_MODE`)
- Single boolean env var `STRIPE_LIVE_MODE` (strict parsing: accepts only literal `"true"` or `"false"`; reject arbitrary strings at startup).
- `false` → **Stripe TEST mode** (validate `sk_test_` / `pk_test_` prefixes; test webhook secret `whsec_`).
- `true` → **Stripe LIVE mode** (validate `sk_live_` / `pk_live_` prefixes; **MUST FAIL CLOSED** with an explicit configuration error until legal/accounting validation and explicit production authorization complete — never silently fall back from live to test!).
- Never expose `STRIPE_SECRET_KEY` or `STRIPE_WEBHOOK_SECRET` to frontend code.
- Keep live-payment webhook rejection active while unauthorized (do not confirm bookings from live events while blocked).

## Additional v1.2 / v1.3 Architecture Notes
- **Unified JSON API Envelope (`ADR-17`, v1.3 — Implemented in `NK-16`):** All endpoints return `{ success, status, message, data, errors?, timestamp }`, pagination inside `data` (`items`, `page`, `limit`, `total`, `totalPages`), JSON `status` matches HTTP status, and `HTTP 204` has empty body.
- **JSON Token Auth (`ADR-18`, v1.3 — Supersedes `ADR-07`, Implemented in `NK-16`):** Both Web and future Mobile receive `accessToken` (`15m` JWT) and opaque `refreshToken` in JSON and authenticate exclusively via `Authorization: Bearer <accessToken>` (zero backend cookies, zero `cookie-parser`, zero `CsrfOriginGuard`, zero fallback). **Web Option W2 explicitly selected:** both tokens held in JS memory only (no `localStorage`/`sessionStorage`/`IndexedDB`/cookies; hard reload requires login again). Mobile uses iOS Keychain / Android Keystore (never `AsyncStorage`).
- **Image Upload Limit (`NEW-9`):** Standardized at **`4 MB` (`4,194,304` bytes)** across frontend, BFF proxy (`4.5 MB` Vercel limit), backend Multer, and Cloudinary.

## Frozen Technology Stack & Approved Tooling (`ADR-16`)
- **Frontend:** Next.js (App Router) + TypeScript (`strict: true`) + Tailwind CSS + Radix-based UI primitives + TanStack Query → **Vercel** (`fullstack/frontend/`)
- **Backend:** NestJS + TypeScript (`strict: true`) → **Render** (paid always-on in production; free tier dev-only, `ADR-14`) (`fullstack/backend/`)
- **Database:** Neon PostgreSQL (`btree_gist`, `pg_trgm`, `booking_number_seq`) + Prisma ORM
- **Auth:** `15m` access JWT + rotating opaque DB-backed refresh tokens (`RefreshSession`) + `bcrypt` (cost 12) + `AuthToken` (JSON + `Authorization: Bearer` per `ADR-18`; code refactor pending)
- **Email:** **Gmail SMTP + Nodemailer** (`smtp.gmail.com:587`, STARTTLS, `EMAIL_DELIVERY_ENABLED`-gated, `ADR-19`; Resend removed from runtime) | **Location:** Geoapify (server proxy) | **Images:** Cloudinary (server upload + magic bytes)
- **Payments:** Stripe Checkout + Webhooks (single platform account MVP, Connect deferred)
- **API Docs:** Swagger (`@nestjs/swagger`) | **Repo:** GitHub
- **Future Admin App (Phase 5):** `fullstack/admin/`

## Approved ADR Summary (`docs/ARCHITECTURE_DECISIONS.md`)
- **ADR-01 (Option A — Legal/Accounting Validation Pending):** Single Stripe platform account for MVP; Stripe Connect deferred (architecture kept adaptable).
- **ADR-02 (Option A — Legal/Accounting Validation Pending):** `0%` platform commission in MVP; **do not assume sales tax is zero or settled.**
- **ADR-03 (Option A):** 1 business per owner (`Business.ownerId @unique`).
- **ADR-04 (Option B):** Manual business approval before activation (`DRAFT → PENDING_REVIEW → ACTIVE`).
- **ADR-05 (Option A):** Complete auth lifecycle (forgot/reset/change password + email verification, non-blocking reminder banner).
- **ADR-06 (Option B — Updated v1.3):** Short-lived `15m` access JWT + rotating opaque SHA-256-hashed `RefreshSession` with family reuse detection (JSON transport per `ADR-18`).
- **ADR-07 (Superseded by `ADR-18` in v1.3):** Backend HTTP-only cookies replaced by unified JSON tokens + `Authorization: Bearer`.
- **ADR-08 (Option B):** Owner-configurable cancellation presets (`12 | 24 | 48h`, default `24h`, snapshotted on `Booking`); no customer cancel at/after `startAt`.
- **ADR-09 (Option B):** `COMPLETED >= endAt`; `NO_SHOW >= startAt + 15m`; auto-complete `+48h` post-`endAt`.
- **ADR-10 (Option A):** Automatic full refund for late payment after booking expiry/cancellation (`LATE_PAYMENT_CONFLICT`).
- **ADR-11 (Option B):** Business-configurable scheduling params (defaults: `15m` step, `60m` lead, `0m` buffer, `90d` max advance).
- **ADR-12 (Option B):** `BUSINESS_OWNER` may book/review *other* businesses; self-booking strictly blocked (`403`).
- **ADR-13:** Search `nextAvailableSlot` **OUT**; Welcome + Expired/Payment-Failed + Confirmed/Cancelled (customer+owner) emails **IN**; Greater Austin metro **IN**; Tipping **OUT**.
- **ADR-14:** Production = paid always-on Render + 5m orphan-hold sweeper + pre-deploy migrations + graceful shutdown; Dev = free tier OK.
- **ADR-15:** All 6 hardening items approved (64-bit advisory lock, `btree_gist` `EXCLUDE` on `CONFIRMED` [note: Postgres `timestamptz + interval` is `STABLE`, so buffer via advisory lock or optional trigger], two-step webhook persistence, single `checkout.session.completed` confirmation + amount check, atomic cancel + `Refund` table with `metadata.refundId` correlation, configurable webhook PII redaction pending `NEW-6`).
- **ADR-16:** Tailwind CSS + Radix-based UI primitives + TanStack Query.
- **ADR-17 (v1.3 — Pending Code Refactor):** Unified JSON API response envelope (`success`, `status`, `message`, `data`, optional `errors[]`, `timestamp`), `data.items` pagination, empty `204`.
- **ADR-18 (v1.3 — Supersedes `ADR-07`, Implemented in `NK-16`):** Unified JSON token delivery (`accessToken` 15m JWT + opaque `refreshToken`) + strict `Authorization: Bearer` API for both Web & Mobile; no backend cookie fallback; Option W2 in-memory tokens for Web; Keychain/Keystore for Mobile.
- **ADR-19 (NK-19 — Implemented, Uncommitted):** Migrated active email delivery from Resend to **Gmail SMTP + Nodemailer** (`smtp.gmail.com:587`, STARTTLS, `EMAIL_DELIVERY_ENABLED`-gated) and hardened 6-digit OTP security (`crypto.randomInt` preserving leading zeros, HMAC-SHA256 with backend-only `OTP_HASH_SECRET` min 32 chars, `timingSafeEqual`, `15m` TTL, `60s` cooldown `429`, max `5` attempts, single-use, static dev OTP `'123456'` removed).

## Pre-Production Legal & Accounting Blockers (MUST NOT Ignore)
- [ ] **Texas / Austin Sales Tax Validation (`ADR-02`):** Professional confirmation of taxability across beauty/wellness services, local Greater Austin rates, and marketplace facilitator obligations.
- [ ] **Single-Account Payment / Payout Compliance (`ADR-01`):** Professional validation of money-transmission considerations, 1099-K tax reporting, payout terms, and chargeback liability.
- [ ] **Cancellation & Refund T&C Disclosures (`ADR-08`, `ADR-10`):** Review consumer-facing policy wording, DST elapsed-hours clarity, and Stripe fee non-return implications.
- **Hard Gate:** Do **not** enable Stripe live keys (`sk_live_*`) until required validation is completed.

- **Remaining Open / Technical Follow-Ups**
- **Implementation notes:** cross-tab refresh rotation coordination (`BroadcastChannel` / brief grace), reading `charge.refunds.data[]` on Stripe `charge.refunded`, passing `metadata` on `ADR-10` late-payment refund calls, applying `owner.isActive = true` on `GET /businesses/:slug`, and refactoring `NK-1`/`NK-3` (`74ab631`) from v1.2 cookie/error shapes to v1.3 `ADR-17` + `ADR-18` after architecture approval.
- Confirm `WEBHOOK_PAYLOAD_RETENTION_DAYS` (`90` default) vs. `maxAdvanceDays=90` + 120-day chargeback windows (`NEW-6`).
- Confirm production custom domains (`www.*` / `api.*`); add backend-only `OTP_HASH_SECRET` (min 32 chars) and recommended `SMTP_FROM_EMAIL` to local `backend/.env` for `NK-19` live API round-trip.
- Finalize concrete post-launch KPI targets (`BG-1`–`BG-5` in `REQUIREMENTS.md`).
- Complete full Swagger/OpenAPI DTO classes during Phase 3 implementation (`HIGH-3`).
- Optional migration review: trigger-maintained `buffered_end_at` column for `EXCLUDE USING gist` (`NEW-2`).

## Completed Documentation Work
- Initialized documentation foundation, completed initial review (`docs/REVIEW_REPORT.md`), v1.1 re-review (`docs/REVIEW_REPORT_V1_1.md`), and v1.2 independent re-review (`docs/REVIEW_REPORT_V1_2.md` — **APPROVED** for test-mode development).
- Consolidated `.gitignore` to root `Learning/.gitignore` (removed `NearKart/.gitignore`).
- Created and recorded all 16 approved ADRs in `docs/ARCHITECTURE_DECISIONS.md` (frozen).
- Applied v1.2 targeted patch resolving `CRIT-1`–`5`, `HIGH-1`–`8`, `MED-1`–`8`, `LOW-1`–`5`, and `NEW-1`–`11` across project docs.
- Transitioned project phase to **Development Phase – In Progress** (Stripe TEST mode only).
- Created Plane project `NearKart` (`NK`) with 14 dependency-linked `Backlog` tasks (`NK-1`–`NK-8` backend, `NK-9`–`NK-14` frontend) assigned to `harkishor`.
- Added permanent Mandatory Plane Task Status Workflow rule across `.agent/rules/PROJECT_RULES.md`, `.agent/skills/nearkart/SKILL.md`, `MEMORY.md`, `TASKS.md`, and `README.md`.
- Created development environment templates: `NearKart/fullstack/backend/example.env` and `NearKart/fullstack/frontend/example.env` (safe placeholders only, `STRIPE_LIVE_MODE=false`, zero backend secrets in frontend).
- **Completed `NK-1` (B1 – NestJS Scaffold & Runtime Hardening):**
  - NestJS 12.8 (`@nestjs/common`, `core`, `platform-express`), `@nestjs/config@12.1.2`, `@nestjs/swagger@12.2.0`, `@nestjs/throttler@6.8.0`, `class-validator@0.14.1`, `class-transformer@0.5.1`, `joi@18.3.2`, `helmet@9.0.0`, `cookie-parser@1.4.7`, `express@5.3.0`, TypeScript `5.9.3` (`strict: true`), Jest `30.5.2`, `ts-jest@29.4.16`, ESLint `10.17.0`, `typescript-eslint@8.79.0`.
  - Verified: `typecheck` pass, `lint` pass, `build` pass, 26/26 unit tests pass, 7/7 E2E tests pass, live `dist/main.js` startup/health/Swagger/`SIGTERM` and fail-closed env exits verified.
  - Note: NestJS 12 ships ESM; added lightweight `test/esm-cjs.transformer.js` (with `getCacheKey`) so Jest 30 runs cleanly with zero downgrades.
  - Plane task `NK-1` moved `In Progress → Done` with verified completion comment.
- **Completed `NK-2` (B2 – Prisma & Neon PostgreSQL Setup):**
  - Prisma `7.10.1` (`prisma`, `@prisma/client`, `@prisma/adapter-pg`), `pg@^8.23.1`, `@types/pg`, `dotenv@^18.0.10`, `tsx@^4.23.18`.
  - Official Prisma 7 setup (`prisma.config.ts` → `DIRECT_URL`; `PrismaService` via `PrismaPg` → pooled `DATABASE_URL`; no credentials logged).
  - Full v1.2 schema (10 enums, 16 models, `onDelete: Restrict` on financial relations, `ownerId @unique`, `NotificationLog.sourceEventId`) + migration `20261231093000_init_nearkart_schema` (`btree_gist`, `pg_trgm`, `booking_number_seq`, `business_image_single_cover_idx`, `booking_no_overlap_confirmed`, 8 `CHECK` constraints) applied to Neon `development` branch (`neondb`, PostgreSQL 18.7; production untouched).
  - Idempotent `prisma/seed.ts` (10 MVP categories), `PrismaExceptionFilter`, live `SELECT 1` DB ping in `GET /api/v1/health`, `tsconfig.build.json` excluding `prisma/` so `dist/main.js` is preserved.
  - Verified: `prisma validate`/`generate`/`migrate status`, seed x2 (`10` categories), rolled-back constraint tests (`23505`/`23P01`), `typecheck`/`lint`/`build`, 27/27 unit, 7/7 E2E, live Neon health (`database: "up"`), graceful `SIGTERM` disconnect.
  - Plane task `NK-2` moved `In Progress → Done` with verified completion comment.
  - No Bookings, Payments, or Business modules added yet.
- **Completed `NK-3` (B3 – Authentication & User Management):**
  - Packages added: `@nestjs/jwt@12.0.6`, `bcrypt@6.0.0`, `resend@6.51.3`, `@types/bcrypt@6.0.0` (dev).
  - Migration `20261231094600_add_auth_token_attempts` applied to Neon `development` branch (adds `AuthToken.attempts Int @default(0)`).
  - Auth & security: `AuthModule` (11 `/api/v1/auth/*` endpoints: register, login, refresh, `@Public()` logout, logout-all, verify-email OTP, resend-verification, forgot-password, reset-password, change-password, me), `UsersModule` (`GET/PATCH /api/v1/users/me`), global `JwtAuthGuard` + `RolesGuard` (`ThrottlerGuard → CsrfOriginGuard → JwtAuthGuard → RolesGuard`), `@Public()` / `@Roles()` / `@CurrentUser()`.
  - Token/OTP hardening: `JWT_SECRET` required outside `NODE_ENV=test`; `15m` access JWT (`nk_access`); rotating SHA-256 `RefreshSession` (`nk_refresh`, `Path=/api/v1/auth`) with family reuse detection; 6-digit email OTP (`15m` TTL, single-use, max `5` attempts, domain-separated hash `email-otp:<userId>:<otp>`, static `'123456'` **only** in `development`/`test`, CSPRNG in `production`); `AuthMailService` skips safely if `RESEND_API_KEY` is unconfigured without logging raw OTPs/reset tokens.
  - Deferred to `NK-4`: `POST /users/me/avatar` (depends on Cloudinary `UploadsModule`).
  - Verified: `prisma validate`/`generate`/`migrate status`, `typecheck`/`lint`/`build` (`dist/main.js`), 50/50 unit tests, 11/11 E2E tests.
  - Plane task `NK-3` moved `In Progress → Done` with verified completion comment.
- **Implemented `NK-16` (B3b – Backend v1.3 Refactor: `ADR-17` Envelope & `ADR-18` Bearer JSON Auth — uncommitted, Chrome DevTools check blocked by `DevToolsActivePort ENOENT`):**
  - Removed `cookie-parser`, `@types/cookie-parser`, `CsrfOriginGuard`, `@SkipCsrf`, `csrf-origin.guard.spec.ts`, `nk_access`/`nk_refresh`, `Set-Cookie`, `COOKIE_DOMAIN`, and `COOKIE_SECURE` (zero cookie/CSRF code references verified).
  - Added `ResponseEnvelopeInterceptor`, `@ResponseMessage`, `ApiResponseDto` Swagger helpers, field-level `ValidationPipe` `exceptionFactory` (`errors: [{ field, message }]`), updated `HttpExceptionFilter` / `PrismaExceptionFilter`, CORS `credentials: false`, `bearerAuth`-only Swagger.
  - Verified: `typecheck`/lint/build, 41/41 unit, 12/12 E2E, live HTTP smoke test against Neon `development` (Swagger `["bearerAuth"]`, register `201`, login `200`, zero `Set-Cookie`, cookie-only `401`, Bearer `200`, refresh `200` rotated, logout `200`, test rows cleaned up). Pending Chrome DevTools UI check once remote debugging is enabled.
- **Completed `NK-4` (B4 – Cloudinary, Geoapify & Resend Integrations):**
  - Packages added: `cloudinary@2.12.1`, dev `@types/multer@2.3.0`.
  - **`UploadsModule` (Cloudinary):** magic-byte + MIME + pixel dimension (`1–8000px`) validation, strict **`4 MB` (`4,194,304` bytes)** cap per `NEW-9` (note: preserved over prompt's 5 MB mention to respect approved `NEW-9` Vercel BFF alignment), centralized `f_auto`/`q_auto` profiles (`AVATAR` `512×512`, `BUSINESS_GALLERY` `1600×1200`, derived `BUSINESS_THUMBNAIL` `600×450`, `SERVICE_IMAGE` `1200×900`), `replaceImage()` compensating cleanup, ownership prefix check, wired `POST/DELETE /api/v1/users/me/avatar`.
  - **`LocationModule` (Geoapify):** Greater Austin bounding-box proxy (`AUSTIN_BOUNDS_*`), `5s` timeout, `5m` in-memory cache (`max 500`), `20/min/IP` throttle, `GET /api/v1/location/autocomplete` (`@Public`, `q` 3–100) and `GET /api/v1/location/geocode` (Bearer).
  - **`NotificationsModule` (Resend):** 10 HTML-escaped reusable templates (Welcome, Email Verify OTP, Password Reset, Confirmed/Cancelled customer+owner, Payment Failed, Expired, Late-Payment Refund), `NotificationLog` `(eventType, recipient, sourceEventId)` dedupe, non-blocking failure logging; `AuthMailService` refactored to delegate (zero duplication); Welcome email wired on signup.
  - Verified: zero `any`/secrets, `typecheck`/lint/build, 7/7 unit suites (54/54), 3/3 E2E suites (14/14). No DB migrations needed.
- **Completed `NK-5` (B5 – Categories, Business & Service Modules):**
  - No new packages or DB migrations needed (reused `UploadsModule`, `LocationModule`, Prisma schema, `ADR-17` envelopes, `ADR-18` Bearer-only auth).
  - **`CategoriesModule`:** `GET /api/v1/categories`, `GET /api/v1/categories/:slug` (`@Public`, active seeded categories).
  - **`BusinessesModule`:** Public `GET /api/v1/businesses` (parameterized `pg_trgm` + Haversine miles + bounding box + explicit Postgres casts + matching `COUNT(*)` pagination, NO `nextAvailableSlot`, enforces `ACTIVE` + `owner.isActive` + `>= 1` active service), `GET /api/v1/businesses/:slug` (same active/owner/service check). Owner `/api/v1/owner/business`: `GET/POST/PATCH` (`ownerId @unique` `409`, Greater Austin geocode, immutable slug post-approval), `submit-for-review` (checklist), `pause`/`resume`, gallery CRUD (`max 15`, `4 MB`, compensating cleanup, atomic single `isCover`, auto-promote next cover on delete, cross-owner `403`).
  - **`ServicesModule`:** Owner `/api/v1/owner/services`: `GET/POST/PATCH/DELETE`, `PATCH reorder` (declared before `:serviceId`), `POST/DELETE :serviceId/image`, `priceCents >= 50`, `15–480m`, cross-owner `403`, soft-deactivate last active service atomically pauses `ACTIVE` business with warning (confirmed bookings preserved).
  - Real Neon smoke test caught & fixed Postgres `least(1.0, double precision)` type mismatch by adding explicit `::float8` / `::numeric` / `::int` / `::text` casts; all 4 sort modes verified `200 OK` against Neon `development` (`10` seeded categories returned).
  - Verified: `prisma validate`, `migrate status` up to date, `typecheck`/lint/build, 11/11 unit suites (65/65), 4/4 E2E suites (16/16), live Neon smoke tests passed.
- **Completed `NK-6` (B6 – Availability Engine & Reviews):**
  - Zero new packages and zero DB migrations needed (reused existing `BusinessHours`, `BusinessBlockedTime`, `Business` scheduling/rating columns, and `Review` with `bookingId @unique`).
  - **`timezone.util.ts` (zero-dep `Intl.DateTimeFormat`):** `America/Chicago` DST-safe helpers (`resolveLocalDateTimeToUtc` skips spring-forward gaps and picks first/CDT occurrence on fall-back overlaps; calendar-day diffing and local display formatting).
  - **`AvailabilityModule`:** `@Public() GET /api/v1/businesses/:slug/availability` (exports reusable `computeAvailableSlots` for `NK-7`; trailing buffer overlap, `owner.isActive = true`, past/out-of-window `400`, closed day `[]`); owner `/api/v1/owner/availability` (`GET/PUT /hours`, `GET/POST /blocked-times`, `DELETE /blocked-times/:id`) returning `impactedBookings` warnings without auto-cancelling. Scheduling params remain on `PATCH /api/v1/owner/business` (`NK-5`).
  - **`ReviewsModule`:** `POST /api/v1/bookings/:id/review` (`COMPLETED` only, customer owner, non-self `403`, duplicate `409`, atomic `$transaction` recalc of `Business.averageRating`/`reviewCount`); `@Public() GET /api/v1/businesses/:slug/reviews` (paginated, `newest|highest|lowest`, visible only, exposes only `author: { firstName, lastInitial }` — zero private PII).
  - Verified: zero `any`/secrets, `prisma validate`, `migrate status` (`2 migrations`, up to date), `typecheck`/lint/build, 14/14 unit suites (80/80), 5/5 E2E suites (17/17), live Neon `development` smoke test on temp port `4097` passed (all 6 paths / 8 Swagger ops, hours, blocked-time warning, closed/past/out-of-window, `CONFIRMED` `400`, self-review `403`, duplicate `409`, atomic rating persistence, zero PII; all temp rows cleaned up). Note: local `.env` `STRIPE_SECRET_KEY` starts with `rk_test_` instead of `sk_test_`, flagged for `NK-7`.
- **Completed `NK-7` (B7 – Bookings, Pricing & Stripe TEST-Mode Payments):**
  - Packages added: `stripe@23.4.0`, `@nestjs/schedule@12.0.5` (conditional `ScheduleModule.forRoot()` outside `NODE_ENV=test` so Jest never holds cron timers). Zero DB migrations needed (reused `booking_number_seq`, `booking_no_overlap_confirmed`, `Booking`, `Payment`, `Refund`, `StripeWebhookEvent`, `NotificationLog`).
  - **Stripe env validation hardened:** accepts both `sk_test_` and `rk_test_` in TEST mode (`STRIPE_LIVE_MODE=false`), rejects `pk_*` as secret keys, never logs actual key values, keeps `STRIPE_LIVE_MODE=true` fail-closed. All 5 required `rk_test_` permissions verified against Stripe TEST API (`checkout.sessions` read/create/expire, `refunds` list/create).
  - **`PaymentsModule`:** `PricingService` (integer cents, `0%` commission, pluggable tax pending `ADR-02`, floor `>= 50`), `StripeService` (TEST-mode only, fail-closed live gate, raw-body HMAC verification, `metadata.refundId` correlation), `PaymentsWebhookService` (`POST /api/v1/webhooks/stripe`, two-step `StripeWebhookEvent` claim outside domain tx, retry of `FAILED`/stale `RECEIVED`, `checkout.session.completed`/`async_payment_succeeded` + amount/currency check, `payment_intent.succeeded` ignored, monotonicity guards, `ADR-10` late-payment auto-refund, `charge.refunded` parsing `charge.refunds.data[]` with `metadata.refundId` fallback backfill), `PaymentsCleanupService` (`expireStaleHolds`, `autoCompleteBookings` +48h, `retryPendingRefunds` incl. >20h `listRefundsForPaymentIntent`).
  - **`BookingsModule`:** 64-bit advisory lock (`hashtextextended`), reuses `NK-6` `computeAvailableSlots`, `Idempotency-Key` replay (`200`) & in-flight `CHECKOUT_IN_PROGRESS` (`409` `Retry-After: 2`), self-booking `403`, inactive owner/business `409`, resume endpoint (`POST /bookings/:id/checkout-session`), customer/owner booking lists/details, atomic cancel (`202 FINALIZING_AUTO_REFUND` on cancel-vs-paid race), `COMPLETED >= endAt`, `NO_SHOW >= startAt + 15m`.
  - Verified: zero `any`/secrets, `prisma validate`, `migrate status` (`2 migrations`, up to date), `typecheck`/lint/build, 19/19 unit suites (128/128), 6/6 E2E suites (20/20), live Neon `development` + Stripe TEST-mode smoke test on temp port `4095` passed (`[201, 409]` concurrent race, real `$95.00 USD` `livemode=false` Stripe Checkout Session, `Idempotency-Key` replay, signed webhook confirm + duplicate no-op, real Stripe session expiration on cancel, `ADR-10` late-payment conflict refund row; `0` leftover temp rows).
- **Completed `NK-8` (B8 – Scheduled Jobs & Swagger Documentation):**
  - **Scheduled Jobs (`America/Chicago`, `@nestjs/schedule` disabled in `NODE_ENV=test`):**
    - `expireStaleHolds` (`*/5 * * * *`, in-flight `Set` guard + atomic `updateMany`)
    - `autoCompleteBookings` (`*/15 * * * *`, `pg_try_advisory_xact_lock`, 48h post-`endAt`)
    - `retryPendingRefunds` (`*/15 * * * *`, in-flight `Set` guard, >20h `listRefundsForPaymentIntent`)
    - `WebhookPiiRedactionService` (`0 3 * * *`, daily, `pg_try_advisory_xact_lock`, batches of `50`, default `90` days `WEBHOOK_PAYLOAD_RETENTION_DAYS`, recursive PII redaction preserving audit metadata & rows, per-row partial-failure isolation, zero PII in logs)
  - **Standardized List APIs (`ADR-17` `data: { items, page, limit, total, totalPages }`, `max limit = 100`, allowlisted `sortBy`/`sortOrder`, deterministic `id` tie-breaker):**
    - `GET /categories` kept unpaginated (fixed 10 config rows)
    - `GET /businesses` (`q`/`search`, `city`, `addressLine1`, `name`/`createdAt` sorts, `sortBy`/`sortOrder`)
    - `GET /businesses/:slug/reviews` (`search` comment-only zero-PII, `minRating`)
    - `GET /owner/services` & `GET /owner/availability/blocked-times` upgraded to `PaginatedData` with `search`, filters, allowlisted sorting
    - `GET /bookings/me` & `GET /owner/bookings` (`search`, `serviceId`, allowlisted `sortBy`/`sortOrder`)
  - **Swagger Audit & Self-Hosted Global Search Plugin:** `47 paths / 56 ops / 14 tags`, zero duplicate/missing `operationId`, public webhook excludes `bearerAuth`, same-origin CSP-safe `/api/docs/swagger-global-search.js` & `.css` searching tag/path/method/summary/description across the loaded OpenAPI doc (syntax checked via `vm.Script`).
  - Verified: zero `any`/secrets, `prisma validate`, `migrate status` (`2 migrations`, up to date), `typecheck`/lint/build, 20/20 unit suites (133/133), 7/7 E2E suites (23/23), live Neon smoke test passed (`0` leftover temp rows). **User Manual Browser Verification = PASS** (2026-12-31: user personally verified all 7 Swagger Global Search checks, Bearer `Authorize`, and `Try it out` with `GET /api/v1/health`). Automated Chrome DevTools MCP was unavailable (`DevToolsActivePort ENOENT`).
- **Implemented `NK-9` (F1 – Next.js Scaffold & Tooling — returned to `Backlog` pending browser checks):**
  - Stack: `next@16.5.3` (App Router, Turbopack), `react@19.3.1`, `tailwindcss@4.3.5`, `@tanstack/react-query@5.109.0`, `next-themes@0.4.6`, `sonner@2.0.7`, `lucide-react`, `cva`/`clsx`/`tailwind-merge`, Radix UI (`dialog`, `alert-dialog`, `dropdown-menu`, `tabs`, `select`, `tooltip`, `label`, `slot`), TypeScript `5.9.3` (`strict: true`, `noUncheckedIndexedAccess: true`). Zero vulnerabilities (`423` packages).
  - Design system & animations (`src/styles/globals.css`): Light (`#FAF9F7` / `#1F4E46` / `#C88A5B`) & Dark (`#0F1211` / `#4DA395` / `#DCA070`) tokens, `Fraunces` + `Plus Jakarta Sans`, 60fps CSS keyframes (`prefers-reduced-motion` safe), responsive `SiteHeader`/`SiteFooter` + `ThemeToggle` (`useSyncExternalStore`).
  - Reusable UI primitives (`src/components/ui/`): `Button`, `Card`, `Badge`, `Alert`, `Input`, `Label`, `Skeleton`/`Spinner`, `EmptyState`, `Dialog`, `Sheet`, `ConfirmDialog`, `DropdownMenu`, `Tabs`, `Select`, `Tooltip` + `DesignSystemPreview` on `/`.
  - Foundation (`src/lib/`): `api-client.ts` (`ADR-17` envelope unwrapper + strict `ADR-18` Option W2 in-memory-only Bearer token store, `credentials: 'omit'`, zero Web Storage/cookies), `formatters.ts`, `routes.ts`, `cn.ts`, `hooks/use-debounced-value.ts`, `config/site.ts`, `robots.ts`, `sitemap.ts`, `error.tsx`, `not-found.tsx`.
  - Verified: `typecheck` pass, `lint` pass, `next build` pass (5 static routes), HTTP smoke (`/` `200`, `/robots.txt` `200`, `/sitemap.xml` `200`, `/does-not-exist-nk9` `404`, `x-powered-by=null`), security scan clean (zero `any`, zero forbidden storage/cookies/secrets). Note: frontend `.env` has `STRIPE_PUBLISHABLE_KEY` without `NEXT_PUBLIC_` prefix (flagged for `NK-13`). **Blocked:** automated browser visual/theme/responsive check (`DevToolsActivePort ENOENT`).
- **Implemented `NK-10` (F2 – API Client, Authentication & Layout — returned to `Backlog` pending browser QA):**
  - Followed frozen v1.3 **`ADR-17`** (unified JSON envelope) and **`ADR-18` Option W2** (strictly in-memory JS tokens, `credentials: 'omit'`, zero `localStorage`/`sessionStorage`/`IndexedDB`/cookies); ignored stale v1.2 cookie text in Plane description.
  - Added `src/lib/token-manager.ts`, upgraded `src/lib/api-client.ts` (typed methods, `ADR-17` envelope unwrapping, HTTP `204`, malformed JSON/network errors, `AbortSignal`, single-flight `401` refresh queue rotating both tokens atomically and skipping `NO_REFRESH_PATHS`/`403`/`5xx`), `src/types/auth.ts`, `src/types/discovery.ts`, `src/lib/api/{auth,users,discovery}.ts`.
  - Added `src/contexts/auth-context.tsx` (`AuthProvider` + `useAuth()`), `src/components/auth/route-guard.tsx` (`ProtectedRoute` with `allowedRoles`, `GuestOnlyRoute`), `src/components/layout/unverified-email-banner.tsx`, `src/components/layout/dashboard-shell.tsx`, upgraded dual-role `src/components/layout/site-header.tsx` (`My Bookings` + `Owner Portal`, avatar menu, Sign Out / Sign Out All confirm dialogs), wired `app-providers.tsx` & `layout.tsx`.
  - Installed `tsx` devDependency (`npm test`: `tsx --test tests/*.test.ts`); added `tests/token-manager.test.ts` (2) and `tests/api-client.test.ts` (9).
  - Verified: `typecheck` pass, `lint` pass, `npm test` **11/11 PASS (2 suites)**, `npm run build` pass (5 static routes), security scan clean (zero `any`, zero forbidden storage/cookies/`credentials: 'include'`/secrets), **live NestJS + Neon `development` integration test PASS** (`register -> getMe -> users/me -> refresh rotation -> categories (10) -> logout -> revoked refresh rejected`, `remaining temp users=0`). Plane comment `901bb257-d970-4bb3-92a6-bb8dd5f6079b`. **Blocked:** automated browser check (`DevToolsActivePort ENOENT`).
- **Implemented `NK-19` (INFRA – Resend → Gmail SMTP + Nodemailer & Secure 6-Digit OTP — uncommitted, returned to `Backlog` pending local `.env` `OTP_HASH_SECRET` & live API round-trip):**
  - Uninstalled `resend`; installed `nodemailer` + `@types/nodemailer` (zero active `resend`/`RESEND_API_KEY`/`RESEND_FROM_EMAIL`/`DEV_STATIC_EMAIL_OTP` in runtime code, tests, or `example.env`).
  - Added strict Joi env validation for `EMAIL_DELIVERY_ENABLED`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_SECURE`, `SMTP_FROM_EMAIL` (defaults to `SMTP_USER`), `OTP_HASH_SECRET` (required min 32 chars when enabled outside `test`), `EMAIL_OTP_COOLDOWN_SECONDS` (default `60`).
  - Implemented reusable Nodemailer STARTTLS `:587` transporter in `NotificationsService` (`onModuleInit` non-blocking `verifyConnection()`, safe `describeSmtpError()`, zero secrets/OTPs/tokens logged, `NotificationLog` dedupe preserved); `AuthToken` schema reused (zero migrations needed).
  - Hardened OTP (`auth.crypto.ts`, `auth.service.ts`): `crypto.randomInt(0, 1_000_000).toString().padStart(6, '0')` preserving leading zeros, HMAC-SHA256 with `OTP_HASH_SECRET`, `timingSafeEqual`, `15m` expiry, `60s` cooldown (`429`), max `5` attempts, single-use, invalidates prior OTPs, non-enumerating errors, static `'123456'` removed.
  - Restored frontend auth email flows (`NEXT_PUBLIC_EMAIL_DELIVERY_ENABLED` UI toggle only), numeric-only 6-digit leading-zero-preserving OTP input, `redirectUnverifiedToVerify`, Gmail SMTP privacy copy (`strings.ts`), and `codeSent` toast gating.
  - Updated `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `ARCHITECTURE_DECISIONS.md` (`ADR-19`), `PROJECT_RULES.md`, `SKILL.md`, `backend/example.env`, `frontend/example.env`.
  - Verified: backend `typecheck`/lint/`build`, **20/20 unit (137/137)**, **7/7 E2E (23/23)**; frontend `typecheck`/lint/`build` (18 routes), **8/8 unit (28/28)**; **live Gmail SMTP `verify()` PASSED + 3 real emails sent (`OTP`, `Reset`, `Welcome`, `outcome=sent`, `hasMessageId=true`) + Neon `AuthToken` non-64-char hashes = `0`**.
  - **Open prerequisite (keeps `NK-19` out of `Done`):** `OTP_HASH_SECRET` is missing from local `backend/.env` (`SMTP_FROM_EMAIL` also absent, optional default `SMTP_USER`), so `node dist/main` boot fails closed until added, and full live API signup→inbox OTP→verify→reset round-trip + automated browser check remain pending.
- **Frontend 404 fix (`NK-10`):** links to pages that are not built yet render as disabled "Soon" items through `AppLink`; add each new page to `implementedRoutes` in `src/lib/route-availability.ts` (enforced by a test).
- **Implemented `NK-11` (F3 – Authentication Lifecycle Pages; Plane not updated, no Plane access in the session):**
  - Pages: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, and change password on `/dashboard/profile` and `/owner/profile` (`NK-14` extends these with profile editing). Shared `use-form`, `FormField`, `validation.ts`, `form-errors.ts`.
  - `post-auth-path.ts` picks the page after sign-in: safe same-site `?next=`, then the role home, then `/` while the dashboards do not exist.
  - **All user-facing frontend text lives in `src/config/strings.ts`** (project convention). `react/jsx-no-literals` enforces it for components; the temporary `design-system-preview.tsx` is exempt until `NK-12` replaces it.
  - Backend fix: `POST /auth/resend-verification` failed with `409` and cancelled the working code when the new OTP matched an old one (always true with the static development OTP). The old identical row is now removed first.
  - Verified in Chrome against the live development backend. **On hold by user decision:** real OTP and reset email delivery (Resend sender domain not verified).
