# NearKart — Project Memory

> Concise source of truth for approved decisions, frozen stack, business rules, blockers, and current phase.  
> **Last Updated:** 2026-12-31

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
  - Backend: **`NK-1` (B1) `Done`** · **`NK-2` (B2) `Done`** · **`NK-3` (B3) `Done`** · `NK-4` (B4) → `NK-8` (B8) `Todo`
  - Frontend: `NK-9` (F1) → `NK-14` (F6) `Backlog`

## Stripe Environment Mode Contract (`STRIPE_LIVE_MODE`)
- Single boolean env var `STRIPE_LIVE_MODE` (strict parsing: accepts only literal `"true"` or `"false"`; reject arbitrary strings at startup).
- `false` → **Stripe TEST mode** (validate `sk_test_` / `pk_test_` prefixes; test webhook secret `whsec_`).
- `true` → **Stripe LIVE mode** (validate `sk_live_` / `pk_live_` prefixes; **MUST FAIL CLOSED** with an explicit configuration error until legal/accounting validation and explicit production authorization complete — never silently fall back from live to test!).
- Never expose `STRIPE_SECRET_KEY` or `STRIPE_WEBHOOK_SECRET` to frontend code.
- Keep live-payment webhook rejection active while unauthorized (do not confirm bookings from live events while blocked).

## Additional v1.2 Architecture Notes
- **Image Upload Limit (`NEW-9`):** Standardized at **`4 MB` (`4,194,304` bytes)** across frontend, BFF proxy (`4.5 MB` Vercel limit), backend Multer, and Cloudinary.
- **CSRF Contract (`NEW-10`):** Mandatory `SameSite=Lax` + strict `Origin`/`Referer` allowlist (`CsrfOriginGuard`); `X-CSRF-Token` NOT required in MVP.
- **BFF Proxy Path (`NEW-3`):** Preview/local Next.js proxy mirrors `/api/v1/:path*` directly so `nk_refresh` `Path=/api/v1/auth` works identically without cookie-path rewriting.
- Development **cannot** begin until a **fresh architecture review** confirms all critical issues are resolved.

## Frozen Technology Stack & Approved Tooling (`ADR-16`)
- **Frontend:** Next.js (App Router) + TypeScript (`strict: true`) + Tailwind CSS + Radix-based UI primitives + TanStack Query → **Vercel** (`fullstack/frontend/`)
- **Backend:** NestJS + TypeScript (`strict: true`) → **Render** (paid always-on in production; free tier dev-only, `ADR-14`) (`fullstack/backend/`)
- **Database:** Neon PostgreSQL (`btree_gist`, `pg_trgm`, `booking_number_seq`) + Prisma ORM
- **Auth:** `15m` access JWT + rotating DB-backed refresh tokens (`RefreshSession`) + `bcrypt` (cost 12) + `AuthToken`
- **Email:** Resend | **Location:** Geoapify (server proxy) | **Images:** Cloudinary (server upload + magic bytes)
- **Payments:** Stripe Checkout + Webhooks (single platform account MVP, Connect deferred)
- **API Docs:** Swagger (`@nestjs/swagger`) | **Repo:** GitHub
- **Future Admin App (Phase 5):** `fullstack/admin/`

## Approved ADR Summary (`docs/ARCHITECTURE_DECISIONS.md`)
- **ADR-01 (Option A — Legal/Accounting Validation Pending):** Single Stripe platform account for MVP; Stripe Connect deferred (architecture kept adaptable).
- **ADR-02 (Option A — Legal/Accounting Validation Pending):** `0%` platform commission in MVP; **do not assume sales tax is zero or settled.**
- **ADR-03 (Option A):** 1 business per owner (`Business.ownerId @unique`).
- **ADR-04 (Option B):** Manual business approval before activation (`DRAFT → PENDING_REVIEW → ACTIVE`).
- **ADR-05 (Option A):** Complete auth lifecycle (forgot/reset/change password + email verification, non-blocking reminder banner).
- **ADR-06 (Option B):** Short-lived access JWT (`15m`) + rotating SHA-256-hashed `RefreshSession` with family reuse detection.
- **ADR-07 (Option A + B):** Custom same-parent domain `HttpOnly; Secure; SameSite=Lax` cookies + CSRF checks in prod; BFF proxy for preview/local as needed.
- **ADR-08 (Option B):** Owner-configurable cancellation presets (`12 | 24 | 48h`, default `24h`, snapshotted on `Booking`); no customer cancel at/after `startAt`.
- **ADR-09 (Option B):** `COMPLETED >= endAt`; `NO_SHOW >= startAt + 15m`; auto-complete `+48h` post-`endAt`.
- **ADR-10 (Option A):** Automatic full refund for late payment after booking expiry/cancellation (`LATE_PAYMENT_CONFLICT`).
- **ADR-11 (Option B):** Business-configurable scheduling params (defaults: `15m` step, `60m` lead, `0m` buffer, `90d` max advance).
- **ADR-12 (Option B):** `BUSINESS_OWNER` may book/review *other* businesses; self-booking strictly blocked (`403`).
- **ADR-13:** Search `nextAvailableSlot` **OUT**; Welcome + Expired/Payment-Failed + Confirmed/Cancelled (customer+owner) emails **IN**; Greater Austin metro **IN**; Tipping **OUT**.
- **ADR-14:** Production = paid always-on Render + 5m orphan-hold sweeper + pre-deploy migrations + graceful shutdown; Dev = free tier OK.
- **ADR-15:** All 6 hardening items approved (64-bit advisory lock, `btree_gist` `EXCLUDE` on `CONFIRMED` [note: Postgres `timestamptz + interval` is `STABLE`, so buffer via advisory lock or optional trigger], two-step webhook persistence, single `checkout.session.completed` confirmation + amount check, atomic cancel + `Refund` table with `metadata.refundId` correlation, configurable webhook PII redaction pending `NEW-6`).
- **ADR-16:** Tailwind CSS + Radix-based UI primitives + TanStack Query.

## Pre-Production Legal & Accounting Blockers (MUST NOT Ignore)
- [ ] **Texas / Austin Sales Tax Validation (`ADR-02`):** Professional confirmation of taxability across beauty/wellness services, local Greater Austin rates, and marketplace facilitator obligations.
- [ ] **Single-Account Payment / Payout Compliance (`ADR-01`):** Professional validation of money-transmission considerations, 1099-K tax reporting, payout terms, and chargeback liability.
- [ ] **Cancellation & Refund T&C Disclosures (`ADR-08`, `ADR-10`):** Review consumer-facing policy wording, DST elapsed-hours clarity, and Stripe fee non-return implications.
- **Hard Gate:** Do **not** enable Stripe live keys (`sk_live_*`) until required validation is completed.

- **Remaining Open / Technical Follow-Ups**
- Implementation-time notes from `REVIEW_REPORT_V1_2.md` §8: cross-tab refresh rotation coordination (`BroadcastChannel` / brief grace), reading `charge.refunds.data[]` on Stripe `charge.refunded`, passing `metadata` on `ADR-10` late-payment refund calls, applying `owner.isActive = true` on `GET /businesses/:slug`, and using `ALLOWED_ORIGINS` consistently in CORS + `CsrfOriginGuard`.
- Confirm `WEBHOOK_PAYLOAD_RETENTION_DAYS` (`90` default) vs. `maxAdvanceDays=90` + 120-day chargeback windows (`NEW-6`).
- Confirm production custom domains (`www.*` / `api.*`) and verified Resend sender domain (`RESEND_FROM_EMAIL`).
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
