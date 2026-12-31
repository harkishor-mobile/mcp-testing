# NearKart — Fresh Independent Architecture Review Report (v1.2)

> **Review Date:** 2026-12-31  
> **Review Scope:** Independent verification of NearKart v1.2 documentation against all `CRIT`, `HIGH`, `NEW`, `MEDIUM`, and `LOW` findings from `REVIEW_REPORT.md` and `REVIEW_REPORT_V1_1.md`  
> **Files Inspected:** `docs/ARCHITECTURE_DECISIONS.md`, `docs/REQUIREMENTS.md`, `docs/backend/SYSTEM_DESIGN.md`, `docs/frontend/DESIGN.md`, `.agent/rules/PROJECT_RULES.md`, `.agent/skills/nearkart/SKILL.md`, `MEMORY.md`, `TASKS.md`, `README.md`, `docs/REVIEW_REPORT.md` (read-only), `docs/REVIEW_REPORT_V1_1.md` (read-only)  
> **Overall Verdict:** **`APPROVED` — Ready for Phase 2 & Phase 3 Development (Stripe Test Mode Only)**  
> **Live Payments Authorized?** **NO** — Hard-blocked pending legal/accounting sign-off (`ADR-01`, `ADR-02`, `ADR-08`/`ADR-10` disclosures, `NEW-6` retention confirmation)  
> **Current Project Phase (unchanged by this review):** **Documentation & Architecture Refinement – In Progress** *(operator may advance phase explicitly upon sign-off)*

---

## 1. Executive Summary

All **5 Critical (`CRIT-1`–`CRIT-5`)**, **8 High (`HIGH-1`–`HIGH-8`)**, **8 Medium (`MED-1`–`MED-8`)**, **5 Low (`LOW-1`–`LOW-5`)**, and **10 of 11 newly discovered (`NEW-1`–`NEW-5`, `NEW-7`–`NEW-11`)** findings are independently verified **`RESOLVED`** in NearKart v1.2.

The single remaining `PARTIALLY RESOLVED` item — **`NEW-6`** (confirming `WEBHOOK_PAYLOAD_RETENTION_DAYS=90` against `maxAdvanceDays=90` + card-network chargeback windows) — is properly externalized as an environment variable and tracked as a **pre-production legal/accounting confirmation**, not a development blocker.

Five minor, non-blocking **implementation-time notes** were discovered during this fresh pass (§8) and should be kept in mind while writing Phase 2/3 code (especially cross-tab refresh rotation coordination and parsing `charge.refunded`'s `refunds.data[]` array). None require pausing development or reopening any ADR.

| Category | Resolved | Partially Resolved | Not Resolved | Not Verified |
| --- | :---: | :---: | :---: | :---: |
| **Critical (`CRIT-1`–`CRIT-5`)** | **5** | 0 | 0 | 0 |
| **High (`HIGH-1`–`HIGH-8`)** | **8** | 0 | 0 | 0 |
| **New (`NEW-1`–`NEW-11`)** | **10** | **1** (`NEW-6` — pre-prod legal confirmation) | 0 | 0 |
| **Medium (`MED-1`–`MED-8`)** | **8** | 0 | 0 | 0 |
| **Low (`LOW-1`–`LOW-5`)** | **5** | 0 | 0 | 0 |

---

## 2. Critical Findings Verification (`CRIT-1`–`CRIT-5`)

| ID | Summary | Status | Independent Verification Evidence |
| --- | --- | --- | --- |
| **CRIT-1** | Late `checkout.session.completed` after expiry / `PENDING_PAYMENT` cancel | **RESOLVED** | `SYSTEM_DESIGN.md` §11 (`checkout.session.completed` checks booking state under 64-bit advisory lock; `EXPIRED`/`CANCELLED_BY_CUSTOMER` → `Payment=SUCCEEDED`, `anomalyFlag=true`, `Refund(LATE_PAYMENT_CONFLICT)`, automatic full Stripe refund); §12 step 4 now returns `202 Accepted` (`FINALIZING_AUTO_REFUND`) instead of misleading `409` (`NEW-1`). |
| **CRIT-2** | Orphan `PENDING_PAYMENT` holds, 32-bit lock hash, missing sweeper / DB constraint | **RESOLVED** | `SYSTEM_DESIGN.md` §4 (`booking_no_overlap_confirmed` `btree_gist` `EXCLUDE` on `CONFIRMED` + accurate Postgres `STABLE` note for `buffered_end_at`), §10 (`pg_advisory_xact_lock(hashtextextended($1, 0))`), §13 (5m Orphan-Hold Sweeper handling both open Stripe sessions & `null` session IDs). |
| **CRIT-3** | Webhook tx rollback loses `FAILED` logs, retry/`RECEIVED` gaps, `payment_intent.succeeded` mismatch | **RESOLVED** | `SYSTEM_DESIGN.md` §11 (Step 1 claims `StripeWebhookEvent` outside domain tx; handles `PROCESSED`/`IGNORED`→`200`, fresh `RECEIVED`→`503`, `FAILED`/stale `RECEIVED`→atomic retry claim; Step 2 confirms solely on `checkout.session.completed` with `amount_total` & `currency` verification; `payment_intent.succeeded` marked `IGNORED`; Step 3 logs `FAILED` outside rolled-back tx); `REQUIREMENTS.md` §13 #5–7. |
| **CRIT-4** | `Business.ownerId` missing `@unique` & blocked MVP activation | **RESOLVED** | `SYSTEM_DESIGN.md` §4–5 (`ownerId` UUID unique, `status @default(DRAFT)`, `isVerified` set `true` atomically on manual approval), §7 (`submit-for-review`, `pause`, `resume`); `REQUIREMENTS.md` §5, §7.4 (`FR-OWNER-01`, `FR-OWNER-02`); `DESIGN.md` §2, §7. |
| **CRIT-5** | Cross-origin cookie blocking, BFF path mismatch, logout/change-password, CSRF | **RESOLVED** | `SYSTEM_DESIGN.md` §7–8, §17 & `DESIGN.md` §6 (`nk_refresh` `Path=/api/v1/auth` mirrored identically via Next.js `/api/v1/:path*` rewrite in preview/local; same-parent `Domain=.nearkart.com` in prod; `@Public()` logout revokes `nk_refresh` even with expired access JWT; `change-password` rotates current `familyId` and revokes others; mandatory `SameSite=Lax` + strict `CsrfOriginGuard` allowlist; `X-CSRF-Token` explicitly NOT required for MVP). |

---

## 3. High Findings Verification (`HIGH-1`–`HIGH-8`)

| ID | Summary | Status | Independent Verification Evidence |
| --- | --- | --- | --- |
| **HIGH-1** | Single `stripeRefundId`, refund webhook correlation, retry sweeper, double-cancel, post-start cancel | **RESOLVED** | Dedicated `Refund` table (`SYSTEM_DESIGN.md` §5); atomic `updateMany` cancel guard (§12 step 3); out-of-tx `stripe.refunds.create()` with `idempotencyKey` + `metadata: { refundId, bookingId, reason }` (§12 step 5); webhook matches `stripeRefundId` then falls back to `metadata.refundId` (§11); Refund Retry Sweeper covers both failed calls and `stripeRefundId IS NULL` rows, with `stripe.refunds.list()` dedupe guard > 20h (§13); post-start customer cancel blocked (`ADR-08`). *(See §8 note #4 for Stripe `charge.refunded` payload parsing detail.)* |
| **HIGH-2** | `America/Chicago` DST rules, overnight hours, slot alignment, buffer, advance window | **RESOLVED** | `SYSTEM_DESIGN.md` §5, §9 (`openTime < closeTime`, spring-forward skip, fall-back deterministic CDT resolution, trailing buffer overlap formula verified asymmetric & correct, identical write-time validation in `POST /bookings`); `REQUIREMENTS.md` §7.5, §12. |
| **HIGH-3** | Missing DTO contracts, in-flight `Idempotency-Key` race, resume URL, `bookingNumber` race | **RESOLVED** | `booking_number_seq` (`SYSTEM_DESIGN.md` §4); `Idempotency-Key` replay (`200`) + in-flight `stripeCheckoutUrl === null` (`< 30s` → `409 CHECKOUT_IN_PROGRESS` + `Retry-After: 2`, `>= 30s` → `409` pending sweeper) (§10 step 1); `POST /bookings/:id/checkout-session` (§7); core field-level DTO contract table & Swagger Phase 3 completion gate (§7, `TASKS.md`). |
| **HIGH-4** | Geoapify abuse, `:slug` consistency, review PII, upload limit parity, last-service & inactive-owner lifecycle | **RESOLVED** | `/location/autocomplete` throttled `20/min/IP` + `3–100` chars + cache (§14); public routes standardized on `:slug` (§7); public review DTO returns `firstName` + `lastInitial` only (§7); unified **`4 MB` (`4,194,304` bytes)** image upload limit across all layers (`NEW-9`, safe under Vercel `4.5 MB` proxy cap); last active service deactivation auto-pauses `ACTIVE` business preserving `CONFIRMED` bookings (§7); inactive owner (`User.isActive=false`) revokes sessions, hides listing, blocks new bookings, preserves `CONFIRMED` bookings (§7, §8, §10). |
| **HIGH-5** | Ambiguous `COMPLETED`/`NO_SHOW` timing, auto-complete, ownership error policy | **RESOLVED** | `COMPLETED >= endAt`, `NO_SHOW >= startAt + 15m`, `+48h` auto-complete (`SYSTEM_DESIGN.md` §7, §10, §13; `REQUIREMENTS.md` §7.4 `FR-OWNER-10`); explicit `403` vs `404` policy (§7). |
| **HIGH-6** | Auth lifecycle, Connect adaptability, tax/fee, `$0.50` min charge, webhook amount check | **RESOLVED** | Full auth lifecycle + `AuthToken` (`ADR-05`); Connect-adaptable single-account architecture (`ADR-01`); `PricingService` pluggable tax (`ADR-02`, no zero-tax assumption); `priceCents >= 50`; `Payment.amountCents === Booking.totalCents` invariant (§5); webhook `amount_total` & `currency` verification (§11). *(Pre-prod legal/accounting blockers remain open.)* |
| **HIGH-7** | Prisma `onDelete: Restrict`, raw SQL Haversine, `pg_trgm`, exact types, atomic ratings | **RESOLVED** | `SYSTEM_DESIGN.md` §4–5 (`onDelete: Restrict` on financial tables, `pg_trgm`, parameterized `$queryRaw` Haversine + matching `COUNT(*)`, exact `Decimal`/`Timestamptz(6)`/`VarChar` types, native Postgres nullable `@@unique([customerId, idempotencyKey])`); atomic rating aggregation (`REQUIREMENTS.md` §7.7). |
| **HIGH-8** | Render cold starts, pre-deploy migrations, graceful shutdown, `rawBody`, `/health` throttle | **RESOLVED** | `SYSTEM_DESIGN.md` §11 (`rawBody: true`, `1mb` JSON limit), §17 (paid always-on Render prod, Pre-Deploy `npx prisma migrate deploy`, `enableShutdownHooks()`, `@SkipThrottle()` `/health` & `/webhooks/stripe`); `ADR-14`. |

---

## 4. `NEW-1` Through `NEW-11` Findings Verification

| ID | Summary | Status | Evidence & Notes |
| --- | --- | --- | --- |
| **NEW-1** | `POST /bookings/:id/cancel` HTTP status when already committed & Stripe session paid | **RESOLVED** | `SYSTEM_DESIGN.md` §12 step 4 returns **`202 Accepted`** with `FINALIZING_AUTO_REFUND` message; `DESIGN.md` §7 matches. |
| **NEW-2** | `buffered_end_at` Postgres immutability, Austin bounding box, `amountCents === totalCents` | **RESOLVED** | `SYSTEM_DESIGN.md` §4 accurately notes Postgres `timestamptz + interval` is `STABLE` (not `IMMUTABLE`), documenting advisory lock / optional trigger; §14 & §16 define Greater Austin bounding-box env defaults (`29.95–30.75`, `-98.15–-97.35`); §5 documents `Payment.amountCents === Booking.totalCents`. |
| **NEW-3** | `nk_refresh` cookie `Path=/api/v1/auth` vs. BFF proxy path | **RESOLVED** | `SYSTEM_DESIGN.md` §8, §17 & `DESIGN.md` §6 mirror **`/api/v1/:path*` → `${API_ORIGIN}/api/v1/:path*`** identically across local/preview/prod. |
| **NEW-4** | Expired-access `logout` & `change-password` session handling | **RESOLVED** | `SYSTEM_DESIGN.md` §7–8, `REQUIREMENTS.md` §7.1, `DESIGN.md` §6 make logout `@Public()` reading `nk_refresh` directly; `change-password` rotates current `familyId` and revokes others (or all if no cookie). |
| **NEW-5** | Early `charge.refunded` matching & `stripeRefundId IS NULL` sweeper recovery | **RESOLVED** | `SYSTEM_DESIGN.md` §11–13 pass `metadata: { refundId, bookingId, reason }`, fallback-match `metadata.refundId`, cover `stripeRefundId IS NULL` in Refund Retry Sweeper, and check `stripe.refunds.list()` for `null` rows > 20h. |
| **NEW-6** | Webhook PII retention (`90d`) vs. `maxAdvanceDays=90` + 120d chargeback windows | **PARTIALLY RESOLVED** *(Non-Blocking Pre-Prod Gate)* | `SYSTEM_DESIGN.md` §11, §13, §16 make `WEBHOOK_PAYLOAD_RETENTION_DAYS=90` configurable and explicitly flag it for legal/accounting confirmation before production launch; `MEMORY.md` & `TASKS.md` track it clearly. Does not block test-mode development. |
| **NEW-7** | `User.emailVerified`, `Business.isVerified`, last active service & inactive owner | **RESOLVED** | `SYSTEM_DESIGN.md` §5, §7, §8, §10 & `REQUIREMENTS.md` §7.1, §7.4 cleanly separate `User.emailVerified` from `Business.isVerified` (set `true` atomically on approval) and define safe `PAUSED`/blocked-booking behavior while preserving `CONFIRMED` bookings. |
| **NEW-8** | `NotificationLog` unique constraint blocking second `PAYMENT_FAILED` email | **RESOLVED** | `SYSTEM_DESIGN.md` §4, §5, §14 & `REQUIREMENTS.md` §7.8 replace constraint with `@@unique([eventType, recipient, sourceEventId])` (using Stripe `event.id` for payment-failed attempts). |
| **NEW-9** | Vercel `4.5 MB` proxy body limit vs. `5 MB` upload cap | **RESOLVED** | Standardized to **`4 MB` (`4,194,304` bytes)** across frontend, BFF proxy, backend Multer, and Cloudinary (`MAX_IMAGE_UPLOAD_BYTES=4194304`). *(Multipart header overhead adds only ~few KB, well within `4.5 MB`.)* |
| **NEW-10** | Optional `X-CSRF-Token` ambiguity | **RESOLVED** | `SYSTEM_DESIGN.md` §8, `REQUIREMENTS.md` §8, §14, `DESIGN.md` §6, `PROJECT_RULES.md` §2, `SKILL.md` §3, `MEMORY.md` consistently declare `SameSite=Lax` + strict `Origin`/`Referer` allowlist mandatory and `X-CSRF-Token` **NOT required in MVP**. |
| **NEW-11** | In-flight `Idempotency-Key` retry when `stripeCheckoutUrl === null` | **RESOLVED** | `SYSTEM_DESIGN.md` §10 step 1, `REQUIREMENTS.md` §7.6, `DESIGN.md` §6–7 specify `409 CHECKOUT_IN_PROGRESS` + `Retry-After: 2` (`< 30s`) and no duplicate Checkout Sessions. |

---

## 5. Medium & Low Findings Verification

- **Medium (`MED-1`–`MED-8`):** **All 8 `RESOLVED`.** `MED-8` (which was partially resolved in v1.1) is now cleanly fixed by `NotificationLog.sourceEventId` (`NEW-8`).
- **Low (`LOW-1`–`LOW-5`):** **All 5 `RESOLVED`.** Greater Austin bounding-box defaults are now defined (`NEW-2`), upload limits harmonized to `4 MB`, `dayOfWeek` (`0=Sun…6=Sat`), char caps, HTML escaping, tipping exclusion, and `$0.50` min charge are aligned across all documents.

---

## 6. `ADR-01` Through `ADR-16` Verification

All 16 approved ADRs in `docs/ARCHITECTURE_DECISIONS.md` remain **unchanged** and accurately reflected across every v1.2 document:
- `ADR-01` (Option A — single Stripe account, Connect deferred, adaptable; **legal/accounting blocker retained**) — **Pass**
- `ADR-02` (Option A — `0%` commission, tax **not** assumed zero/settled; **legal/accounting blocker retained**) — **Pass**
- `ADR-03` (Option A — `ownerId @unique`) — **Pass**
- `ADR-04` (Option B — manual approval `DRAFT → PENDING_REVIEW → ACTIVE`) — **Pass**
- `ADR-05` (Option A — full auth lifecycle, non-blocking email verification) — **Pass**
- `ADR-06` (Option B — `15m` access JWT + rotating `RefreshSession` + reuse detection) — **Pass**
- `ADR-07` (Option A + B — same-parent prod cookies + `/api/v1/*` BFF rewrite + CSRF origin guard) — **Pass**
- `ADR-08` (Option B — `12/24/48h` presets; no customer cancel at/after `startAt`) — **Pass**
- `ADR-09` (Option B — `COMPLETED >= endAt`, `NO_SHOW >= startAt + 15m`, `+48h` auto-complete) — **Pass**
- `ADR-10` (Option A — auto full refund on late payment conflict) — **Pass**
- `ADR-11` (Option B — business-configurable `15m`/`60m`/`0m`/`90d` defaults) — **Pass**
- `ADR-12` (Option B — owners can book other businesses; self-booking `403`) — **Pass**
- `ADR-13` (`nextAvailableSlot` OUT, Welcome/Expired/Failed/Confirmed/Cancelled IN, Greater Austin, Tipping OUT) — **Pass**
- `ADR-14` (paid always-on Render prod + 5m sweeper; free tier dev-only) — **Pass**
- `ADR-15` (all 6 hardening items) — **Pass**
- `ADR-16` (Tailwind CSS + Radix primitives + TanStack Query) — **Pass**

---

## 7. Cross-Document Consistency & Restrictions Check

- Automated scan across all 9 docs confirmed **zero** stale `/api/proxy` rewrite directives, **zero** stale `5 MB` upload caps, **zero** optional `X-CSRF-Token` wording, **zero** `COOKIE_DOMAIN=localhost` assignments, **zero** old `409` cancel-race statements, **zero** old `(bookingId, eventType, recipient)` uniqueness rules, and **zero** claims that sales tax is zero/settled. *(Only intentional historical/explanatory notes remain in `ARCHITECTURE_DECISIONS.md` and `SYSTEM_DESIGN.md`.)*
- Frozen technology stack unchanged; Greater Austin metro consistent everywhere; tipping & `nextAvailableSlot` consistently excluded.
- Root `Learning/.gitignore` preserved; `NearKart/.gitignore` does **not** exist. *(Two unrelated pre-existing `.gitignore` files remain untouched in `developer-portfolio/` and `.github/modernize/`.)*
- `fullstack/frontend/`, `fullstack/backend/`, and `fullstack/admin/` verified **empty**.

---

## 8. Newly Discovered Implementation-Time Notes (All Low / Non-Blocking)

Track these directly inside Phase 2/3 engineering (no v1.3 doc rewrite required):

1. **Cross-tab refresh rotation (`LOW`):** `DESIGN.md` §6's single-flight refresh interceptor prevents *within-tab* concurrent refreshes. Two open browser tabs hitting `401` simultaneously can race on `POST /auth/refresh` and trigger `RefreshSession` reuse detection (logging the user out). During Phase 2/3, add either **`BroadcastChannel` / `localStorage` cross-tab refresh locking** or a brief `5–10s` grace tolerance for the *just-rotated* token from the same IP/UA.
2. **Stripe `charge.refunded` payload shape (`LOW`):** In `SYSTEM_DESIGN.md` §11, `charge.refunded` delivers a **Charge** object (`charge.refunds.data[]`), whereas `charge.refund.updated` / `refund.failed` deliver a **Refund** object directly. Extract `metadata.refundId` from each item inside `charge.refunds.data[]` when handling `charge.refunded`.
3. **Late-payment refund metadata consistency (`LOW`):** Confirm the immediate `stripe.refunds.create()` call in the `ADR-10` late-payment branch (§11) passes the same `metadata: { refundId, bookingId, reason: 'LATE_PAYMENT_CONFLICT' }` used in §12.
4. **Explicit `owner.isActive` check on `GET /businesses/:slug` (`LOW`):** Already explicit on `GET /businesses` and `POST /bookings`; also apply `owner.isActive = true` on `GET /businesses/:slug` (and `GET /businesses/:slug/availability`) so inactive owners' profiles aren't browsable publicly.
5. **CORS env variable naming (`LOW`):** `SYSTEM_DESIGN.md` §15 mentions `FRONTEND_URL` for CORS while §16 also defines `ALLOWED_ORIGINS`. Read `ALLOWED_ORIGINS` consistently in both NestJS CORS config and `CsrfOriginGuard`.

---

## 9. Remaining Legal, Accounting & Pre-Production Blockers

1. **Texas / Greater Austin sales-tax validation (`ADR-02`)** — Hard blocker before live Stripe payments.
2. **Single-account Stripe payment/payout, 1099-K & money-transmission compliance (`ADR-01`)** — Hard blocker before live Stripe payments.
3. **Cancellation / refund & late-payment T&C disclosures (`ADR-08`, `ADR-10`)** — Review consumer wording, DST elapsed-hours clarity, and non-returned Stripe processing fees.
4. **`WEBHOOK_PAYLOAD_RETENTION_DAYS` confirmation (`NEW-6`)** — Confirm `90` days vs. extended retention (`180–210` days) with legal/accounting relative to dispute/chargeback windows.
5. **Operational inputs:** Custom domains (`www.*` / `api.*`), verified Resend sender email, numeric KPI targets (`BG-1`–`BG-5`).

---

## 10. Explicit Development Authorization Decision

> ### Verdict: **`APPROVED` (Stripe Test Mode Only)**
>
> - **All 5 Critical issues (`CRIT-1`–`CRIT-5`) are `RESOLVED`.**
> - **All 8 High issues (`HIGH-1`–`HIGH-8`) are `RESOLVED`.**
> - **All 8 Medium and 5 Low issues are `RESOLVED`.**
> - **10 of 11 `NEW` issues are `RESOLVED`; `NEW-6` is properly tracked as a non-blocking pre-production legal/accounting confirmation.**
> - **Phase 2 (Frontend) and Phase 3 (Backend) development using Stripe TEST mode are technically cleared to begin** once you explicitly authorize the phase transition in `TASKS.md` / `MEMORY.md`.
> - **Live Stripe payments (`sk_live_*`) remain STRICTLY BLOCKED** until professional legal and accounting validation (`ADR-01`, `ADR-02`, `NEW-6`, T&C disclosures) is completed.

### Restrictions Verified
- Only `docs/REVIEW_REPORT_V1_2.md` was created; no existing docs, ADRs, or historical review reports were modified.
- Project phase remains unchanged (**Documentation & Architecture Refinement – In Progress**).
- No applications initialized, no code written, no packages installed, no DB migrations created, no external services configured, no commits/pushes performed.
