# NearKart — Requirements & Backend System Design Review Report

> **Review Date:** 2026-12-31  
> **Review Scope:** `docs/REQUIREMENTS.md`, `docs/backend/SYSTEM_DESIGN.md`  
> **Cross-Checked Against:** `.agent/rules/PROJECT_RULES.md`, `.agent/skills/nearkart/SKILL.md`, `MEMORY.md`, `TASKS.md` (plus spot-checks against `docs/frontend/DESIGN.md` where contracts intersect)  
> **Final Approval Status:** **NOT APPROVED — Changes Required Before Development**  
> **Application Code Status:** None created (documentation-only phase preserved)

---

## 1. Executive Summary

The NearKart documentation foundation is well-structured, cohesive on product positioning (Austin, TX · USD integer cents · `America/Chicago`), and aligned on the frozen technology stack (Next.js, NestJS, Neon PostgreSQL, Prisma, JWT + bcrypt, Resend, Geoapify, Cloudinary, Stripe Checkout + Webhooks, Swagger, Vercel, Render, GitHub).

However, a deep technical, financial, security, and cross-document audit uncovered **5 Critical**, **8 High**, **8 Medium**, and **5 Low** issues that would cause real bugs, financial mismatches, security vulnerabilities, or blocked MVP flows if implementation started as currently written.

| Severity | Count | Key Themes |
| --- | --- | --- |
| **Critical** | 5 | Late-payment vs. expiry/cancel race; orphan `PENDING_PAYMENT` holds & missing sweeper/DB lock hardening; webhook transaction/retry contradictions; `ownerId` cardinality & MVP business activation gap; cross-origin cookie/CSRF vulnerability |
| **High** | 8 | Refund failure/retry & double-cancel races; `America/Chicago` DST & slot-alignment edge cases; missing DTO contracts & checkout resume/idempotency; public endpoint abuse & post-booking edit impacts; completion/no-show timing rules; missing password reset / email verification flows & financial rules; Prisma `onDelete` / search SQL / typing gaps; Render deployment & graceful shutdown |
| **Medium** | 8 | Cross-doc mismatches (wrong section ref, missing service image/reorder endpoints, missing `nextAvailableSlot` API, duplicate cover field); multi-day availability; role escalation/email normalization; slug collisions; unused `PROCESSING` enum; mid-checkout service deactivation; email dedupe; NFR/acceptance criteria gaps |
| **Low** | 5 | Greater Austin metro boundary; text length/HTML escaping; `dayOfWeek` numbering convention; minor doc typos (`COOKIE_DOMAIN=localhost`, `Signed Image Storage`, filter naming); tipping & Stripe min-charge clarifications |

**Decision:** Do **not** begin Phase 2 (Frontend) or Phase 3 (Backend) implementation until all **Critical** items are resolved in design docs, **High** items are addressed or explicitly deferred with sign-off, and the pending business decisions are confirmed.

> **Important Note:** Throughout this report, **Confirmed Requirements** (already established in project docs) are strictly separated from **Proposed Recommendations** and **Decisions Requiring Product Owner Approval**. No existing documents were silently modified.

---

## 2. Requirements Review Findings

### What Is Strong (Confirmed & Consistent)
- Clear positioning, market focus (Austin, TX), currency (`USD` in integer cents), and primary timezone (`America/Chicago`).
- Clear separation of MVP roles (`CUSTOMER`, `BUSINESS_OWNER`) and Phase 5 `ADMIN` deferral.
- Clean 10-category beauty & wellness seed set with unique slugs.
- Well-defined core principle: backend-only pricing, Stripe-hosted Checkout, raw-body webhook verification, idempotent webhook processing, never trusting `success_url`.
- Realistic MVP exclusions (multi-staff, multi-service cart, promo codes, chat, SMS, native apps, recurring bookings, waitlist).

### Gaps, Ambiguities, Conflicts & Missing Requirements
1. **Wrong Cross-Reference (`REQUIREMENTS.md` §10):** States `Automated Stripe Connect payouts (pending decision — see §12 and MEMORY.md)`. Section 12 is *Cancellation & Refund Requirements*, not Stripe Connect / Payments (§13).
2. **Missing MVP Authentication Flows (`REQUIREMENTS.md` §7.1):** Password-based auth lacks **Forgot / Reset Password**, **Change Password** (while signed in), and **Email Verification** endpoints/flows (even though `User.emailVerified` exists in `SYSTEM_DESIGN.md` and `MEMORY.md` lists verification gating as pending).
3. **Unresolved Onboarding-to-Live Gap (`REQUIREMENTS.md` §7.4 & §9):** No requirement specifies what makes a business ready to become `ACTIVE` (minimum fields: address, 1+ active service, hours?) or how a business goes live in MVP **without** the Phase 5 Admin Portal.
4. **Comparison Feature Without Supporting API (`REQUIREMENTS.md` §7.3 FR-BIZ-VIEW-02):** Requires comparing *"next available slots directly across search cards"*, yet no API contract or performance note covers computing next slots across paginated search results.
5. **Ambiguous Completion Timing (`REQUIREMENTS.md` §7.4 FR-OWNER-07):** Says *"mark a confirmed booking as `COMPLETED` (after start/end time)"* — ambiguous whether completion is allowed after `startAt` or only after `endAt`.
6. **Ambiguous Filter & Sort Rules (`REQUIREMENTS.md` §7.2):**
   - `miles/km` left undecided for a US (Austin, TX) market.
   - `relevance` sorting formula undefined.
   - Price filter semantics undefined (*any active service in range* vs. *starting price in range*).
7. **Missing Operational Edge Cases:**
   - Editing business hours, timezone, or blocked times when future `CONFIRMED` bookings exist.
   - Deactivating a service while a `PENDING_PAYMENT` checkout exists.
   - Cancelling a `CONFIRMED` booking *after* `startAt` has passed.
   - Customer double-clicking checkout / wanting to resume an existing `PENDING_PAYMENT` session.
   - Tipping/gratuity (explicitly in or out of MVP scope).
   - Minimum Stripe card charge (`$0.50 USD` / 50 cents).
   - Account deletion / data retention policy.
8. **Optional / Undefined Items:**
   - `FR-AUTH-02` *"complexity enforced via backend validation"* lacks concrete rules.
   - `FR-NOTIF-01` marks Welcome and Expired/Payment Failed emails as *"optional/configurable"* without finalizing MVP scope.
   - `BG-1`..`BG-5` KPI targets remain TBD (properly noted as pending).
   - `NFR` uptime (`≥ 99.5%`) conflicts with free-tier hosting assumptions if free Render/Neon tiers are selected.
9. **Missing Acceptance Criteria (`REQUIREMENTS.md` §15):**
   - Cannot self-register as `ADMIN`.
   - Cross-owner isolation for images, services, hours, and blocked times (not only bookings).
   - Late payment arriving after `EXPIRED` or `CANCELLED_BY_CUSTOMER` (safe auto-refund + alert).
   - Service price/duration edit does not mutate existing booking snapshots.
   - DST transition behavior (`America/Chicago` spring-forward & fall-back).
   - Concurrent double-cancel issues at most one Stripe refund.
   - CSRF & strict CORS enforcement.
   - Bearer vs. cookie auth alignment in Swagger criteria.

---

## 3. Backend Architecture Review Findings

### What Is Strong (Confirmed & Consistent)
- Clean NestJS modular monolith aligned with "no overengineering" rule.
- Good separation of `Controller → Service → Prisma / Integration Client`.
- Sound choice of Neon pooled (`DATABASE_URL`) + direct (`DIRECT_URL`) connections.
- UUID primary keys, UTC timestamps (`TIMESTAMPTZ`), integer cents currency, immutable snapshots on `Booking`, and dedicated `StripeWebhookEvent` & `NotificationLog` audit tables.
- Good catch aligning Stripe Checkout `expires_at` with Stripe's 30-minute minimum.
- Geoapify and Cloudinary credentials kept server-side.

### Critical Checks Summary (Prompt §3)

| Critical Architecture Check | Current Design Status | Verdict |
| --- | --- | --- |
| Simultaneous booking requests | `pg_advisory_xact_lock(hashtext(businessId))` + overlap query in `prisma.$transaction` | **Partial (Needs Hardening)** — 32-bit hash collision risk, no DB exclusion constraint yet, Stripe call outside lock creates orphan holds (CRIT-2) |
| Available time slot calculation | Local `openTime`/`closeTime` → UTC via `date-fns-tz`/Luxon, filters blocks/confirmed/non-expired holds/lead time | **Incomplete** — DST spring-forward/fall-back, overnight hours, slot step size, slot-alignment check on write, max advance window & buffer time unspecified (HIGH-2) |
| Reserving slots during payment | `PENDING_PAYMENT` hold with `expiresAt = now + 30 min` | **Incomplete** — no sweeper job for missed webhooks or crashed Stripe session creation; no resume-checkout flow; double-click locks customer out for 30 min (CRIT-2, HIGH-3) |
| Stripe Checkout expiry or payment failure | Handles `checkout.session.expired` & `payment_intent.payment_failed` | **Critical Gap** — late `checkout.session.completed` after expiry/cancel has no refund reconciliation path (CRIT-1); `payment_intent.succeeded` mentioned in state machine/requirements but missing in dispatcher (CRIT-3) |
| Duplicate webhook events | Unique `StripeWebhookEvent.stripeEventId` insert | **Critical Gap** — transaction rollback hides `FAILED` logs; concurrent in-flight `RECEIVED` vs retryable `FAILED` states unhandled (CRIT-3) |
| Payment success reconciliation | Atomic update of `Payment` + `Booking` on `checkout.session.completed` | **Partial** — missing `amount_total`/`currency` verification against `Payment.amountCents` and out-of-order event monotonicity rules (HIGH-6) |
| Refunds & cancellations | `stripe.refunds.create()` with idempotency key + `charge.refunded` webhook | **Incomplete** — single `stripeRefundId` column, no `refund.failed`/`refund.updated` handling, no concurrent double-cancel guard, no retry workflow on refund API failure (HIGH-1) |
| Cross-business owner isolation | `RolesGuard` + service ownership checks | **Partial** — `Business.ownerId` lacks `@unique` despite singular `/owner/business` routes (CRIT-4); explicit ownership assertions needed on image/service/blocked-time/booking routes (HIGH-5) |
| Server-side amount/price/duration validation | Computed from DB `Service.priceCents` & `durationMinutes`, snapshots stored | **Good Core / Missing Bounds** — lacks min charge (`>= 50` cents for Stripe), duration min/max bounds, slot-boundary check, and webhook amount cross-check (HIGH-3, HIGH-6) |
| Timezone & date handling (`America/Chicago`) | UTC persisted, `America/Chicago` display | **Incomplete** — DST edge cases, `dayOfWeek` convention (`0=Sun` vs `1=Mon`), elapsed-24h vs wall-clock-24h cancellation clarity (HIGH-2, LOW-3) |

---

## 4. Detailed Findings Catalog (Classified by Risk)

### CRITICAL Issues (Blockers — Must Resolve Before Development)

#### CRIT-1: Unhandled Late-Payment Race After Expiry or Cancellation
- **Location:** `SYSTEM_DESIGN.md` §11, §12 (step 4), §13 (step 3); `REQUIREMENTS.md` §11–13
- **Issue:** If a customer initiates card auth right before the 30-minute hold expires, `checkout.session.expired` (or a cleanup job) can mark the booking `EXPIRED` and release the slot for another customer—then `checkout.session.completed` arrives moments later for a **captured charge**. Similarly, when cancelling a `PENDING_PAYMENT` booking (§13 step 3), Stripe session expiration is *"best-effort"*; if it fails, the customer can still pay an already-cancelled booking. Neither the state machine nor webhook dispatcher handles real money captured against an `EXPIRED` or `CANCELLED_BY_CUSTOMER` booking.
- **Risk:** Silent unrefunded customer charges, manual reconciliation failures, or accidental double bookings.
- **Recommended Correction:**
  1. Inside the `checkout.session.completed` handler, lock the business row/advisory lock and inspect the booking state.
  2. If booking is `EXPIRED` or `CANCELLED_BY_CUSTOMER` (and paid), **never** transition it to `CONFIRMED`. Record `Payment.status = SUCCEEDED` + `stripePaymentIntentId` + `paidAt`, record a refund-anomaly flag, **automatically initiate a full Stripe refund** (idempotency key `late-refund-${booking.id}`), and email the customer explaining the auto-refund (plus log an operational alert).
  3. On `POST /bookings/:id/cancel` for `PENDING_PAYMENT`, expire the Stripe Checkout session and handle `already_completed` errors by returning `409 Conflict` telling the user payment already succeeded/is finalizing.

#### CRIT-2: Orphan `PENDING_PAYMENT` Holds, 32-bit Advisory Lock Hash & Missing Sweeper / DB Constraint
- **Location:** `SYSTEM_DESIGN.md` §11 (Double-Booking Prevention Strategy)
- **Issue:**
  1. `Booking` (`PENDING_PAYMENT`) and `Payment` (`PENDING`) are committed *before* calling Stripe Checkout (`step 5`). If the server crashes, times out, or compensating cleanup fails, no `stripeCheckoutSessionId` exists—so Stripe never sends `checkout.session.expired`, and there is **no scheduled sweeper/cron job** specified (only a passing mention of *"TTL cleanup"* in the diagram).
  2. `hashtext(businessId)` produces a **32-bit** integer (birthday-paradox collision risk across businesses).
  3. PostgreSQL `EXCLUDE USING gist` is deferred as *"evaluate later"*, leaving zero database-layer guard against accidental bypasses.
- **Risk:** Slots stuck unavailable, unrecoverable orphan rows, unnecessary lock contention on hash collisions, weaker concurrency safety.
- **Recommended Correction:**
  1. Define a **periodic cleanup job** (e.g., every 5 minutes via NestJS `@Cron` or Render Cron Job) that finds `PENDING_PAYMENT` rows past `expiresAt + grace` (e.g., 5 min grace), checks Stripe session status first (to avoid racing an in-flight payment), and transitions unpaid rows to `EXPIRED`.
  2. Upgrade advisory lock key to 64-bit (`pg_advisory_xact_lock(hashtextextended(businessId, 0))` — Postgres 11+, supported on Neon).
  3. Decide upfront whether to add a PostgreSQL `EXCLUDE USING gist` constraint (`btree_gist` extension) on `(business_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)` filtered to active statuses (`status IN ('CONFIRMED')` or active holds). *(Note: `expiresAt > now()` is non-immutable so `EXCLUDE` directly covers `CONFIRMED` bookings cleanly, while advisory lock handles `PENDING_PAYMENT` holds—documenting this nuance avoids a migration failure!)*

#### CRIT-3: Webhook Idempotency Transaction Contradiction & Missing `FAILED` / `RECEIVED` / `payment_intent.succeeded` Handling
- **Location:** `SYSTEM_DESIGN.md` §11 (Payment State Machine), §12 (step 3–6); `REQUIREMENTS.md` §13 (item 3)
- **Issue:**
  1. Step 3 suggests inserting `StripeWebhookEvent` (`RECEIVED`) *inside the same transaction* as the domain update, yet Step 6 says on error *"mark `FAILED`, store `errorMessage`, increment `retryCount`, return `500`"*. If wrapped in one transaction, the error **rolls back** the `FAILED` log and `retryCount`!
  2. On duplicate `event.id` (`P2002`), step 3 only handles `PROCESSED` or `IGNORED`. It does **not** specify what happens if an existing row is **`FAILED`** (Stripe retrying a previously failed event must re-process!) or **`RECEIVED`** (concurrent duplicate delivery currently in flight—should return `500`/`409` or retry gracefully rather than silently returning `200` and dropping the event if the first worker crashes!).
  3. `REQUIREMENTS.md` §13 and `SYSTEM_DESIGN.md` §11 list `payment_intent.succeeded` as confirming payment, while §12's event dispatcher **omits** it entirely.
  4. Storing raw `payload` JSON retains Stripe customer PII indefinitely with no redaction/retention note.
- **Risk:** Dropped payment confirmations, lost webhook error diagnostics, permanent `FAILED` webhook deadlocks, or double-processing races.
- **Recommended Correction:**
  1. **Two-step persistence:** First commit/claim `StripeWebhookEvent` *outside* the domain transaction:
     - Insert (`RECEIVED`, `retryCount: 0`).
     - On `P2002`, read existing row:
       - If `PROCESSED` or `IGNORED` → return `200 OK` (no-op).
       - If `RECEIVED` and recent (`< 2 min`) → return `409`/`503` (or `200` only if idempotent lock acquired) so Stripe retries safely if the in-flight worker crashes; do not silently drop!
       - If `FAILED` (or stale `RECEIVED`) → atomically claim via `updateMany` (`processingStatus: RECEIVED`, `retryCount: { increment: 1 }`) and re-process.
  2. Execute domain mutation inside its own `prisma.$transaction`, updating `StripeWebhookEvent` to `PROCESSED` on commit.
  3. In the `catch` block (outside the rolled-back transaction), update `StripeWebhookEvent` to `FAILED` with `errorMessage`, then return `500`.
  4. Explicitly decide to confirm payment **solely** on `checkout.session.completed` (for `payment_status === 'paid'`) and ignore `payment_intent.succeeded` for Checkout flows (avoiding dual-event races), OR define strict idempotent handling for both. Update `REQUIREMENTS.md` §13 and `SYSTEM_DESIGN.md` §11–12 to match.
  5. Document redaction/retention policy (e.g., store minimal metadata or prune raw PII payloads after 90 days).

#### CRIT-4: `Business.ownerId` Cardinality Contradiction & Blocked MVP Business Activation
- **Location:** `SYSTEM_DESIGN.md` §5, §6 ER Diagram, §7 (`/owner/*`); `SKILL.md` §2; `MEMORY.md` Pending Decision #4
- **Issue:**
  1. `SKILL.md` §2 states *"Business owners manage **one** business profile"* and `SYSTEM_DESIGN.md` §7 exposes singular `/owner/business` (no `:businessId` param). However, the schema/ER diagram models `User ||--o{ Business : owns` with **no `@unique` constraint on `Business.ownerId`**. Two concurrent `POST /owner/business` requests can create duplicate businesses per owner, breaking every `/owner/*` endpoint ambiguously.
  2. `BusinessStatus` includes `DRAFT`, `PENDING_REVIEW`, `ACTIVE`, `PAUSED`, `SUSPENDED`, yet **no owner publish/pause endpoint exists**, **no default status is specified**, and **no Admin Portal exists in MVP (Phase 5)**. Without an activation decision, new owners cannot make their businesses appear in public search!
- **Risk:** Broken owner routes, duplicate businesses per owner, and completely unlaunchable MVP onboarding flow.
- **Recommended Correction:**
  1. Enforce `@unique` on `Business.ownerId` in MVP (matching singular `/owner/business` routes), or refactor `/owner/*` to include `:businessId` if multi-location owners are desired. *(Decision for product owner.)*
  2. Explicitly specify `Business.status` default (`DRAFT` recommended), minimum checklist required to publish (address geocoded + ≥ 1 active service + operating hours), and MVP activation path (`POST /owner/business/publish` auto-activating in MVP vs. manual DB activation script until Phase 5 Admin).

#### CRIT-5: Cross-Origin Cookie Auth, Browser Blocking & Missing CSRF Protection
- **Location:** `SYSTEM_DESIGN.md` §8, §16, §18; `REQUIREMENTS.md` §14; `DESIGN.md` §10
- **Issue:**
  1. Frontend deploys on **Vercel** (`*.vercel.app` or custom domain) and backend deploys on **Render** (`*.onrender.com` or custom domain). `SYSTEM_DESIGN.md` recommends HTTP-only, Secure, `SameSite` cookies without specifying **`SameSite` value**, **custom shared parent domain** (`app.nearkart.com` + `api.nearkart.com` with `Domain=.nearkart.com`), or **third-party cookie blocking** in Safari/Chrome/Firefox when `vercel.app` calls `onrender.com`.
  2. If `SameSite=None; Secure` is used, **zero CSRF mitigation** (Origin/Referer header check or anti-CSRF token) is specified anywhere in `SYSTEM_DESIGN.md` §16 or `REQUIREMENTS.md` §14.
  3. Dual auth (`Cookie` + `Authorization: Bearer`) lacks a precedence rule, and `POST /auth/logout` cannot revoke stateless Bearer JWTs (missing `tokenVersion` or revocation strategy).
- **Risk:** Auth completely broken in Safari/modern browsers on default Render/Vercel domains, **or** CSRF attacks enabling unauthorized cancellations/mutations on authenticated sessions.
- **Recommended Correction:**
  1. Plan custom domains under the same eTLD+1 (`nearkart.com` → `www.nearkart.com` / `api.nearkart.com`) with `HttpOnly; Secure; SameSite=Lax`, **OR** proxy API requests via Next.js route rewrites/BFF so cookies are strictly first-party.
  2. Add explicit **CSRF protection** for all state-changing cookie-authenticated endpoints (strict `Origin` / `Referer` validation against `FRONTEND_URL`, plus `SameSite=Lax` or double-submit CSRF token).
  3. Define auth header vs. cookie precedence, document `tokenVersion` / short-lived access + HTTP-only refresh cookie strategy, and restrict `Authorization: Bearer` to explicit need (or Swagger dev mode).

---

### HIGH Issues (Major Architecture, Business Logic, Security & Data Gaps)

#### HIGH-1: Refund Failure Handling, Single `stripeRefundId`, Double-Cancel Race & Past-Start Cancellation
- **Location:** `SYSTEM_DESIGN.md` §5, §11, §12, §13; `REQUIREMENTS.md` §12
- **Issue:**
  - `Payment` stores a single `stripeRefundId?`, limiting future partial refunds or retry records.
  - No webhook handling for `refund.failed` / `refund.updated` / `charge.refund.updated` — an async Stripe refund failure can leave `Payment.status = REFUND_PENDING` indefinitely.
  - No explicit handling if `stripe.refunds.create()` throws a network/5xx error (never hold a DB transaction open across the HTTP call, yet cancelling before calling Stripe leaves no automated retry queue/job if Stripe fails).
  - No concurrency guard against two simultaneous `POST /bookings/:id/cancel` requests (Stripe idempotency keys expire after 24h!).
  - State machine allows cancelling a `CONFIRMED` booking *after* `startAt` has passed (even while eligible for a refund if owner clicks cancel!).
- **Recommended Correction:**
  - Perform cancellation state transition using conditional atomic `updateMany` (`where: { id, status: { in: ['CONFIRMED', 'PENDING_PAYMENT'] } }`); return `409 Conflict` if count is `0`.
  - Add refund error tracking (`refundFailureReason`, `refundAttemptCount`) or a lightweight `Refund` table / retry job, and handle `charge.refund.updated` / `refund.failed` webhooks.
  - Explicitly define whether cancellation is blocked once `now >= startAt` (for customers) or `status === COMPLETED` (for owners).
  - Never call `stripe.refunds.create()` inside a long-held PostgreSQL transaction.

#### HIGH-2: `America/Chicago` DST Edge Cases, Overnight Hours, Slot Alignment & Booking Window Limits
- **Location:** `SYSTEM_DESIGN.md` §10; `REQUIREMENTS.md` §7.5, §11
- **Issue:**
  - No rule for **spring-forward nonexistent local times** (e.g., `02:30` on second Sunday in March) or **fall-back ambiguous local times** (e.g., `01:30` occurring twice in November).
  - No validation forbidding `closeTime <= openTime` (overnight hours unsupported unless explicitly modeled).
  - Slot step increment is undecided (*"15 or 30 minutes"*).
  - **`POST /bookings` does not enforce slot-boundary alignment** — a client could send `09:03:00Z` and fragment availability calendars.
  - No **buffer/turnaround time** decision (e.g., 0 min vs. 10–15 min cleanup between clients).
  - No **max advance booking window** (e.g., 60 or 90 days) to prevent far-future abuse or infinite date queries.
  - Elapsed 24h UTC vs. wall-clock 24h on DST transition days should be documented explicitly.
- **Recommended Correction:**
  - Validate `openTime < closeTime` (same-day hours for MVP), standardize DST library behavior (e.g., Luxon or `date-fns-tz` with documented spring-forward skip / fall-back first-occurrence rules).
  - Freeze slot step increment (e.g., `15` or `30` min, or per-business config), enforce `startAt` alignment + `minLeadTimeMinutes` + `maxAdvanceDays` inside `POST /bookings`, and explicitly document buffer time = `0` min for MVP (unless owner wants configurable buffers).

#### HIGH-3: Underspecified API Contracts, Booking Double-Click Lockout & Checkout Resume Gap
- **Location:** `SYSTEM_DESIGN.md` §7, §11, §12
- **Issue:**
  - Endpoint inventory lists routes without exact request/response DTO schemas, field bounds, or pagination shapes (needed before frontend/backend parallel work).
  - No **client idempotency key** on `POST /bookings`: double-clicking or retrying after a network blip causes the second call to hit `409 Conflict` against the customer's *own* `PENDING_PAYMENT` hold, locking them out for 30 minutes!
  - No **resume-payment endpoint** or persisted `stripeCheckoutUrl` (or regenerating session redirect URL for an active `PENDING_PAYMENT` booking).
  - `bookingNumber` (`NK-YYYY-XXXXXX`) generation algorithm unspecified — naive `count() + 1` causes race-condition `P2002` failures under load!
- **Recommended Correction:**
  - Use a PostgreSQL sequence (`CREATE SEQUENCE`) or retryable random CSPRNG alphanumeric suffix for `bookingNumber`.
  - Support an optional `Idempotency-Key` header on `POST /bookings` (or detect same customer + business + service + `startAt` with active `PENDING_PAYMENT` hold and return the existing Checkout URL).
  - Add DTO contracts (types, min/max, pagination meta) to `SYSTEM_DESIGN.md` before Phase 2/3 start.
  - Verify `business.status === 'ACTIVE'`, `service.isActive === true`, `service.businessId === businessId`, and `customer.id !== business.ownerId` (pending dual-role decision) inside `POST /bookings`.

#### HIGH-4: Public Endpoint Abuse, Upload Spoofing & Post-Booking Business Edits
- **Location:** `SYSTEM_DESIGN.md` §7, §14, §16
- **Issue:**
  - `GET /location/autocomplete` proxies paid Geoapify calls publicly with **no dedicated per-IP rate limit, min query length, max length, or caching** — easy quota-drain vector.
  - `GET /businesses/:businessId/availability` uses UUID while sibling routes use `:slug`.
  - `GET /businesses/:slug/reviews` does not specify PII minimization (never return customer email/phone/full surname publicly).
  - Image uploads only mention MIME/size validation — HTTP `Content-Type` headers are easily spoofed; must validate **file magic bytes / image decoding** and cap images per business (e.g., max 15 gallery images) and avatar/service image size.
  - Unspecified impact when an owner edits `Business.timezone`, reduces `BusinessHours`, adds `BusinessBlockedTime`, pauses (`PAUSED`), or gets deactivated (`isActive = false`) while future `CONFIRMED` bookings exist.
- **Recommended Correction:**
  - Add strict throttling (e.g., 20 req/min/IP), `q.length >= 3 && <= 100`, and short-TTL caching on `/location/autocomplete`.
  - Standardize public route parameter (`:slug` vs `:id`) consistently.
  - Explicitly define public `Review` DTO (`firstName`, `lastInitial`, `rating`, `comment`, `createdAt`).
  - Add magic-byte check (`file-type` or sharp/Cloudinary verification) + max gallery image limit.
  - Define rule: editing hours/blocked times **does not** auto-cancel existing `CONFIRMED` bookings; warn owner about conflicting bookings so they cancel manually (triggering full refund).

#### HIGH-5: Booking Transition Guards, Ownership Enumeration Policy & Unreviewed Completed Bookings
- **Location:** `SYSTEM_DESIGN.md` §7, §8, §11; `REQUIREMENTS.md` §7.4 FR-OWNER-07, §7.7
- **Issue:**
  - `COMPLETED` transition says *"post-end/start"* — must pick **one** unambiguous timestamp rule (`>= endAt` or `>= startAt`).
  - `NO_SHOW` needs an explicit grace rule (e.g., `>= startAt + 15 min` or `>= startAt`).
  - `NO_SHOW` vs `COMPLETED` reversal: clarify whether an owner mis-click can be corrected or is strictly final (if final, UI must confirm strongly).
  - If an owner forgets to mark a booking `COMPLETED`, the customer can never leave a review (`FR-REV-01`) — document whether manual-only is acceptable for MVP or add auto-complete option.
  - Clarify consistent `403 Forbidden` vs `404 Not Found` across all ownership checks.

#### HIGH-6: Missing Auth Lifecycle Flows & Unresolved Financial/Legal Design Choices
- **Location:** `SYSTEM_DESIGN.md` §5, §7, §12; `MEMORY.md` Pending Decisions
- **Issue:**
  - **Missing Auth Flows:** Forgot Password / Reset Password, Change Password, and Email Verification endpoints + token model (despite `User.emailVerified` existing in schema!).
  - **Stripe Connect vs. Platform Account** materially changes schema (`stripeAccountId`, `chargesEnabled`, `application_fee_amount`, transfer reversals on refund). Must be resolved **before** writing `schema.prisma`!
  - **Austin/TX Sales Tax & Platform Fee:** `taxCents` / `platformFeeCents` exist in `Booking` with no calculation source, rounding rule, or taxability decision.
  - **Missing Minimum Charge Check:** Stripe card payments require ≥ **$0.50 USD (50 cents)**; `Service.priceCents` has no floor validation.
  - **Missing Webhook Amount/Currency Verification:** `checkout.session.completed` handler must verify `session.amount_total === payment.amountCents` and `session.currency.toLowerCase() === payment.currency.toLowerCase()` before marking `SUCCEEDED`!
  - **Out-of-order Stripe Events:** Define monotonicity guards so an older `payment_intent.payment_failed` cannot overwrite an already `SUCCEEDED` payment!

#### HIGH-7: Prisma Schema, Deletion Integrity, Search SQL & Rating Precision Gaps
- **Location:** `SYSTEM_DESIGN.md` §4, §5, §14
- **Issue:**
  - **Missing `onDelete` rules:** Default/accidental cascading deletes on `User`, `Business`, or `Service` could destroy financial `Booking` and `Payment` records. Must specify `onDelete: Restrict` on financial relations!
  - **Raw SQL requirement hidden:** Haversine distance search requires Prisma `$queryRaw` (needs strict parameterization, accurate `COUNT(*)` pagination parity, and index/bounding-box query plan).
  - **Missing search text index:** Substring search across business name, service name, and description lacks `pg_trgm` / GIN or full-text search plan.
  - **Missing concrete Prisma field types:** `latitude`/`longitude`, `averageRating` (`Decimal(3,2)` vs `Float`), string lengths (`@db.VarChar`), and `@db.Timestamptz(6)` precision.
  - **Rating aggregation atomicity:** Recalculate `Business.averageRating` & `reviewCount` inside the same transaction as review insert/visibility update (via DB `aggregate`), preventing drift.
  - **Missing default `Business.status`** and explicit `Service.durationMinutes` / `priceCents` bounds.

#### HIGH-8: Render Deployment, Cold Starts, Migrations & Graceful Shutdown Gaps
- **Location:** `SYSTEM_DESIGN.md` §12, §19
- **Issue:**
  - Free-tier Render services spin down on idle (30–60s cold starts), causing **Stripe webhook timeouts** and slow checkout UX — MVP production needs an always-on instance tier documented.
  - `prisma migrate deploy` must run in Render's **Pre-Deploy / Release step**, never inside `npm start`, to avoid concurrent migration races when scaling.
  - Missing **`app.enableShutdownHooks()`** for graceful shutdown on Render deploys (protecting in-flight DB/Stripe calls).
  - Missing **scheduled job strategy** for stale hold expiry (see CRIT-2).
  - Missing explicit **`rawBody` middleware size limit** and verification that `express.json()` does not consume the stream before `webhooks.controller.ts`.
  - `/api/v1/health` must be `@SkipThrottle()` so platform health checks never trigger `429`.

---

### MEDIUM Issues (Cross-Document Inconsistencies & Missing Secondary Specs)

| ID | Issue | Location | Recommended Fix |
| --- | --- | --- | --- |
| **MED-1** | Wrong cross-reference to `§12` instead of `§13` for Stripe Connect pending note | `REQUIREMENTS.md` §10 | Update ref to `§13` & `MEMORY.md` |
| **MED-2** | Missing owner endpoints in `SYSTEM_DESIGN.md`: `PATCH /owner/services/reorder`, `POST /owner/services/:serviceId/image`, `DELETE /owner/services/:serviceId/image`, and `nextAvailableSlot` search support (or remove from `FR-BIZ-VIEW-02` for MVP) | `SYSTEM_DESIGN.md` §7 vs `REQUIREMENTS.md` §7.3–7.4 | Add missing endpoints or explicitly trim scope |
| **MED-3** | Duplicate cover-image source of truth (`Business.coverImageUrl` + `coverImagePublicId` **and** `BusinessImage.isCover`) | `SYSTEM_DESIGN.md` §5 | Use `BusinessImage.isCover` (partial unique index) as single source of truth, or define atomic sync rule + promotion on delete |
| **MED-4** | `POST /auth/register` must explicitly whitelist `[CUSTOMER, BUSINESS_OWNER]` (never `ADMIN`), normalize `email` (`.trim().toLowerCase()`), and define generic login error message & lockout/throttling | `SYSTEM_DESIGN.md` §7, §8 | Document DTO validation & normalization explicitly |
| **MED-5** | Missing `Business.slug` collision handling (two businesses with same name) & rename policy (keep slug immutable for SEO) | `SYSTEM_DESIGN.md` §4–5 | Append short suffix on collision; keep slug immutable after publish (or store redirects) |
| **MED-6** | Unused `PaymentStatus.PROCESSING` enum value never referenced in state machine or webhook flow | `SYSTEM_DESIGN.md` §5, §11, §12 | Remove for card-only Checkout MVP, or document exact transitions |
| **MED-7** | Unspecified behavior if an owner deactivates a service (`isActive=false`) while a customer is mid-checkout (`PENDING_PAYMENT`) | `SYSTEM_DESIGN.md` §12 | Confirm existing snapshot-backed booking honors payment if still within hold window |
| **MED-8** | `NotificationLog` lacks email deduplication key `(bookingId, eventType, recipient)` / Resend idempotency key; `FR-NOTIF-01` leaves Welcome & Expired emails as *"optional/configurable"* | `SYSTEM_DESIGN.md` §14, `REQUIREMENTS.md` §7.8 | Finalize email list for MVP and add idempotency/dedupe constraint |

---

### LOW Issues (Conventions, Hygiene & Minor Polish)

| ID | Issue | Location | Recommended Fix |
| --- | --- | --- | --- |
| **LOW-1** | Geographic boundary wording: Austin city limits only vs. Greater Austin metro (Round Rock, Cedar Park, Pflugerville, etc.) | `REQUIREMENTS.md` §1, `SYSTEM_DESIGN.md` §14 | Clarify bounding box / accepted `state=TX`, `country=US` rule |
| **LOW-2** | Missing character caps (`customerNotes`, `comment`, `description`) and plain-text/HTML escaping rule for Resend email templates | `SYSTEM_DESIGN.md` §14–15 | Enforce DTO `@MaxLength` and HTML-escape all user content in email templates |
| **LOW-3** | `BusinessHours.dayOfWeek` (`0–6`) lacks explicit convention (`0=Sunday` vs `0=Monday`) | `SYSTEM_DESIGN.md` §5 | Explicitly document `0 = Sunday … 6 = Saturday` (JS convention) |
| **LOW-4** | Minor doc inconsistencies: `COOKIE_DOMAIN=localhost` (can break cookies in Chrome — omit locally); *"Signed Image Storage"* on mermaid diagram vs server-side multipart upload; `PrismaExceptionFilter` appears in folder tree (§20) but not in §15 text; `STRIPE_SUCCESS_URL` mixes custom `{BOOKING_ID}` with Stripe `{CHECKOUT_SESSION_ID}`; `REQUIREMENTS.md` §15 says Swagger *"Bearer auth"* without noting cookie auth | `SYSTEM_DESIGN.md` §1, §15, §18, §20; `REQUIREMENTS.md` §15 | Align wording across all docs |
| **LOW-5** | Tipping/gratuities not explicitly marked out-of-scope for MVP; minimum Stripe charge (`50` cents) and rounding rule unstated | `REQUIREMENTS.md` §10, §13 | State tipping out-of-scope for MVP; enforce `priceCents >= 50` and half-up integer rounding |

---

## 5. Cross-Document Consistency Check

| Check | Status | Notes |
| --- | --- | --- |
| Product positioning, market, currency, timezone | **Pass** | Identical across all 6 documents |
| Frozen technology stack | **Pass** | Identical across all 6 documents |
| Folder structure & Phase 5 Admin deferral | **Pass** | Consistent across all docs |
| `PROJECT_RULES.md` & `SKILL.md` alignment | **Pass** | Rules match architecture; update `SKILL.md` after Critical fixes (e.g., 64-bit lock, late-payment refund, webhook two-step persistence) |
| `MEMORY.md` pending decisions vs `SYSTEM_DESIGN.md` | **Needs Sync** | `SYSTEM_DESIGN.md` assumes single-owner business (`ownerId`), `JWT_EXPIRES_IN=1d`, and single-account Stripe while `MEMORY.md` lists them pending/ambiguous |
| `REQUIREMENTS.md` vs `SYSTEM_DESIGN.md` API/features | **Needs Sync** | See MED-1, MED-2, CRIT-3 (`payment_intent.succeeded`), and HIGH-6 (auth flows) |
| `TASKS.md` statuses | **Pass** | Properly keeps Phase 1 items unchecked (`In Progress` / `Pending`) pending this review & approval |

---

## 6. Decisions Required From Product Owner (Before Architecture Revision)

Please confirm each item below so `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `DESIGN.md`, `MEMORY.md`, and `SKILL.md` can be updated **without guessing**:

1. **Stripe Payout Model:** Single platform Stripe account for MVP (manual business payouts) **or** Stripe Connect from day 1?
2. **Tax & Platform Fee:** `$0` tax / tax-inclusive & `0%` commission for MVP **or** specific Austin/TX sales tax + platform fee % (or Stripe Tax)?
3. **Business Ownership Cardinality:** Strictly **1 business per `BUSINESS_OWNER`** in MVP (`ownerId @unique`), or multi-location?
4. **Business Activation (Pre-Phase 5 Admin):** Owner self-publishes (`DRAFT → ACTIVE` once checklist complete) **or** manual DB approval?
5. **Auth Flows & Session Strategy:**
   - Include **Forgot/Reset Password** and **Change Password** in MVP?
   - Require **Email Verification** before first booking?
   - Single HTTP-only JWT cookie vs. Access + Refresh token pair?
   - Will custom same-eTLD+1 domains be used for Vercel + Render (`app.*` + `api.*`)?
6. **Cancellation & Completion Policy:**
   - Fixed 24h platform default vs. owner-configurable `cancellationHours`?
   - Block customer cancellation once `now >= startAt`?
   - Allow `COMPLETED` only after `endAt` (or after `startAt`)? Allow `NO_SHOW` after `startAt + 15 min`?
   - Handle late payment after expiry/cancellation via **automatic full refund** (recommended)?
7. **Scheduling Parameters:**
   - Slot step increment: `15` min or `30` min?
   - Default min lead time (`60` min?), buffer time (`0` min?), max advance window (`60` or `90` days?)?
8. **Dual-Role Usage:** Can a `BUSINESS_OWNER` also book services at *other* businesses with the same account? (And strictly block booking their *own* business?)
9. **MVP Scope Confirmations:**
   - Search cards: drop *"next available slot"* from MVP or keep it (with performance budget)?
   - Emails: Welcome email & Expired/Payment Failed email — IN or OUT for MVP?
   - Geography: Austin city limits or Greater Austin metro area?
   - Tipping/gratuities: explicitly OUT of scope for MVP?
10. **Hosting Tier:** Confirm always-on Render instance for MVP production to avoid Stripe webhook cold-start timeouts.

---

## 7. Prioritized Action Plan (Before Starting Development)

1. **Resolve Product Decisions** (§6 above) and record them in `MEMORY.md`.
2. **Revise `docs/backend/SYSTEM_DESIGN.md`** to fix CRIT-1 through CRIT-5 and HIGH-1 through HIGH-8 (late-payment auto-refund, 64-bit advisory lock + optional `EXCLUDE` for `CONFIRMED`, orphan sweeper cron, two-step webhook state machine, `ownerId @unique`, CSRF + cookie architecture, refund failure/retry + concurrency guard, DST rules, `bookingNumber` sequence, DTO schemas, `onDelete: Restrict`, exact Prisma types, missing endpoints, Render pre-deploy migrations & graceful shutdown).
3. **Revise `docs/REQUIREMENTS.md`** to fix cross-reference, clarify onboarding/completion/filter/cancellation rules, add missing auth flows (if approved), and expand MVP Acceptance Criteria (§15).
4. **Sync `docs/frontend/DESIGN.md`, `.agent/skills/nearkart/SKILL.md`, and `MEMORY.md`** with finalized decisions (especially auth cookie/CSRF, checkout resume, and slot-increment rules).
5. **Re-verify** consistency across all docs and update `TASKS.md` Phase 1 status to **Approved** only after sign-off.

---

## 8. Final Approval Status

> **Status: NOT APPROVED — Changes Required**
>
> **Reason:** 5 **Critical** issues (CRIT-1 to CRIT-5), 8 **High** issues (HIGH-1 to HIGH-8), and 10 unresolved product/architecture decisions remain open.
>
> **Gate:** Phase 2 (Frontend Development) and Phase 3 (Backend Development) must **not** begin until Critical issues are resolved in the documentation, pending decisions are confirmed, and explicit approval is recorded in `TASKS.md` and `MEMORY.md`.
