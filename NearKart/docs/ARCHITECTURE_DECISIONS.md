# NearKart — Architecture Decision Records (ADRs)

> **Document Status:** **Approved (All 16 ADRs)** — *ADR-01 & ADR-02 remain subject to pre-production legal/accounting validation*  
> **Approved Date:** 2026-12-31  
> **Source Review:** [REVIEW_REPORT.md](./REVIEW_REPORT.md) (§4 & §6)  
> **Cross-Checked Against:** `docs/REQUIREMENTS.md`, `docs/frontend/DESIGN.md`, `docs/backend/SYSTEM_DESIGN.md`, `.agent/rules/PROJECT_RULES.md`, `.agent/skills/nearkart/SKILL.md`, `MEMORY.md`, `TASKS.md`  
> **Project Phase:** **Documentation & Architecture Refinement – In Progress** (fresh architecture review required before development begins)

---

## Decision Legend

- **Type:**
  - **Business Decision** — Product/owner policy decision.
  - **Technical Recommendation** — Engineering architecture decision.
  - **Hybrid** — Both business/UX implications and architectural impact.
- **Status:**
  - **`Approved`** — Confirmed and applied across project documentation.
  - **`Approved (Pending Legal/Accounting Validation)`** — Direction approved for documentation/architecture, **must not go live with real payments until professional validation completes**.

---

## Quick Decision Index

| ID | Topic | Type | Approved Option | Legal / Accounting? | Status |
| --- | --- | --- | --- | --- | --- |
| **ADR-01** | Stripe Payout Model | Hybrid | **Option A** — Single Stripe platform account (Connect deferred) | **Yes — Blocker before live payments** | Approved (Pending Legal/Accounting Validation) |
| **ADR-02** | Sales Tax & Platform Commission Fee | Business Decision | **Option A** — 0% platform commission in MVP; tax treatment **not assumed** | **Yes — Blocker before live payments** | Approved (Pending Legal/Accounting Validation) |
| **ADR-03** | Business Ownership Cardinality | Business Decision | **Option A** — One business per owner (`ownerId @unique`) | No | Approved |
| **ADR-04** | MVP Business Activation Flow | Business Decision | **Option B** — Manual approval before activation (`DRAFT → PENDING_REVIEW → ACTIVE`) | No | Approved |
| **ADR-05** | Authentication Lifecycle | Hybrid | **Option A** — Complete auth lifecycle (forgot/reset/change password + email verification) | No | Approved |
| **ADR-06** | Session Token Strategy | Technical | **Option B** — Short-lived access JWT + rotating DB-backed refresh token | No | Approved |
| **ADR-07** | Cross-Origin Cookie Topology & CSRF | Technical | **Option A + B** — Same-parent domain + CSRF (prod); BFF proxy (preview/local as needed) | No | Approved |
| **ADR-08** | Cancellation Policy & Post-Start Cutoff | Business Decision | **Option B** — Owner presets `12 / 24 / 48h` (default `24h`); no customer cancel after `startAt` | **Yes** (T&C disclosure) | Approved |
| **ADR-09** | Booking Completion & No-Show Timing | Business Decision | **Option B** — `COMPLETED >= endAt`; `NO_SHOW >= startAt + 15m`; auto-complete `+48h` after `endAt` | No | Approved |
| **ADR-10** | Late-Payment Reconciliation | Hybrid | **Option A** — Automatic full refund for late payment after expiry/cancel | **Yes** (refund disclosure) | Approved |
| **ADR-11** | Scheduling Parameters | Business Decision | **Option B** — Business-configurable (defaults: `15m` step, `60m` lead, `0m` buffer, `90d` advance) | No | Approved |
| **ADR-12** | Dual-Role Account Usage | Business Decision | **Option B** — Owners can book other businesses; self-booking strictly blocked | No | Approved |
| **ADR-13** | MVP Scope Confirmations | Business Decision | Individual confirmations applied (see below) | No | Approved |
| **ADR-14** | Production Hosting & Hold Sweeper | Technical | **Option A** (prod: paid always-on Render + sweeper); **Option B** (dev only) | No | Approved |
| **ADR-15** | Concurrency & Webhook Hardening | Technical | All **6 hardening items** approved | No | Approved |
| **ADR-16** | Frontend Tooling | Technical | **Tailwind CSS + Radix-based UI primitives + TanStack Query** | No | Approved |

---

## Legal & Accounting Pre-Production Guardrails

> [!CAUTION]
> **Live payments must NOT be enabled until professional legal and accounting validation is completed.**
> - Initial payment architecture uses **one NearKart Stripe platform account**; **Stripe Connect is deferred** to a future phase (architecture kept adaptable).
> - **No marketplace commission** is charged in MVP (`platformFeeCents = 0`).
> - Do **not** assume sales tax is zero or that NearKart's tax obligations are settled. Texas/Austin sales-tax treatment (personal/beauty/wellness service taxability, marketplace facilitator obligations) and single-account payout/1099-K/money-transmitter compliance are **explicit pre-production blockers**.

---

## Detailed Decisions

### ADR-01 — Stripe Payout Model
- **Decision ID:** `ADR-01`
- **Type:** Hybrid (Business + Technical)
- **Problem & Reason Needed:** Determines how customer payments flow to local Greater Austin businesses, directly shaping `schema.prisma`, Stripe integration, refund reversals, and compliance (`HIGH-6`).
- **Available Options:**
  - **Option A — Single Platform Stripe Account (MVP) + Manual Business Payouts** *(Selected)*
  - **Option B — Stripe Connect (Express Accounts, Destination Charges)** *(Deferred)*
- **Advantages & Disadvantages:**
  - *Option A:* Faster MVP launch, simpler Checkout/refund flow, no Connect KYC drop-off; requires manual payout tracking and higher compliance/1099-K/money-transmitter scrutiny.
  - *Option B:* Automated payouts and KYC/1099-K handling; higher onboarding and webhook complexity.
- **Approved Decision:** **Option A** — Single Stripe platform account for MVP. Stripe Connect deferred to future. Keep payment module & schema adaptable for future Connect fields (`stripeConnectAccountId`, transfer IDs, `application_fee_amount`).
- **Frontend Impact:** No Connect onboarding UI in MVP; owner portal remains focused on business/service/booking management.
- **Backend Impact:** Single-account Stripe Checkout + Refunds + payout reconciliation export readiness; isolate Stripe calls inside `StripeService` / `PaymentsService` so Connect can be layered later.
- **Database Impact:** `Payment` stays decoupled from business payout rails; `Refund` table supports idempotent full/partial refund history. Future Connect adds nullable Connect columns on `Business` and transfer fields on `Payment`.
- **Legal / Accounting Validation Required:** **Yes — Pre-Production Blocker** (money-transmission considerations, 1099-K reporting, payout terms, chargeback liability).
- **Final Status:** `Approved (Pending Legal/Accounting Validation)`

---

### ADR-02 — Sales Tax & Platform Commission Fee Handling
- **Decision ID:** `ADR-02`
- **Type:** Business Decision
- **Problem & Reason Needed:** Defines how `taxCents` and `platformFeeCents` on `Booking` are calculated and disclosed (`HIGH-6`, `LOW-5`).
- **Available Options:**
  - **Option A — No Platform Commission (`0%`) in MVP; Tax Treatment Pending Professional Validation** *(Selected)*
  - **Option B — Flat Commission + Manual Tax Rate**
  - **Option C — Stripe Tax Integration**
- **Advantages & Disadvantages:**
  - *Option A:* Zero marketplace commission friction during launch and simple MVP math; tax obligations remain unresolved until professionally confirmed.
  - *Option B/C:* Immediate monetization/automated tax, but require finalized commercial rates or per-service tax codes before coding.
- **Approved Decision:** **Option A** — `platformFeeCents = 0` (no marketplace commission in MVP). **Do NOT assume `taxCents = 0` settles NearKart's tax obligations.** Keep `taxCents` modeled as an explicit integer-cent field with a pluggable server-side `PricingService` so validated tax calculation (or Stripe Tax) can be enabled prior to live payments.
- **Frontend Impact:** Display itemized receipt structure (`Subtotal`, `Tax`, `Total`) cleanly; exact tax label/line behavior finalized once accounting validates.
- **Backend Impact:** Dedicated `PricingService` computing `subtotalCents`, `taxCents`, `platformFeeCents`, `totalCents` exclusively from DB `Service.priceCents`. Enforce `priceCents >= 50` (Stripe USD card minimum) and half-up integer rounding.
- **Database Impact:** Existing `subtotalCents`, `taxCents`, `platformFeeCents`, `totalCents` integer-cent fields on `Booking` preserved.
- **Legal / Accounting Validation Required:** **Yes — Pre-Production Blocker** (Texas Comptroller rules for beauty/wellness services, Greater Austin municipal tax rates, marketplace facilitator obligations).
- **Final Status:** `Approved (Pending Legal/Accounting Validation)`

---

### ADR-03 — Business Ownership Cardinality
- **Decision ID:** `ADR-03`
- **Type:** Business Decision
- **Problem & Reason Needed:** Resolves contradiction between singular `/owner/business` routes and missing `@unique` on `Business.ownerId` (`CRIT-4`).
- **Available Options:**
  - **Option A — Strictly 1 Business per `BUSINESS_OWNER` (`ownerId @unique`)** *(Selected)*
  - **Option B — Multi-Business / Multi-Location per `BUSINESS_OWNER`**
- **Advantages & Disadvantages:** Simplifies ownership checks and prevents concurrent duplicate business creation; multi-location salons can be supported in a future phase by relaxing `@unique` and adding `:businessId` scoping.
- **Approved Decision:** **Option A** — One business per owner (`ownerId @unique`).
- **Frontend Impact:** Singular `/owner/business` UX with no business switcher.
- **Backend Impact:** `POST /owner/business` rejects duplicate creation with `409 Conflict`; all `/owner/*` endpoints derive business uniquely from `currentUser.id`.
- **Database Impact:** `@unique` constraint on `Business.ownerId`.
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved`

---

### ADR-04 — Business Activation Flow (Pre-Phase 5 Admin)
- **Decision ID:** `ADR-04`
- **Type:** Business Decision
- **Problem & Reason Needed:** Without the Phase 5 Admin Portal, businesses need a defined path from onboarding to `ACTIVE` (`CRIT-4`).
- **Available Options:**
  - **Option A — Owner Self-Publish (`DRAFT → ACTIVE`)**
  - **Option B — Manual Approval Before Activation (`DRAFT → PENDING_REVIEW → ACTIVE`)** *(Selected)*
- **Advantages & Disadvantages:** Strong quality, trust, and anti-spam control for the Greater Austin launch; adds a lightweight manual activation step until Phase 5 Admin UI exists.
- **Approved Decision:** **Option B** — Manual business approval before activation/publication. Readiness checklist required before submitting for review: geocoded Greater Austin address, ≥ 1 active service, and configured weekly operating hours. NearKart operators approve/activate (`ACTIVE`) via controlled DB/CLI script until Phase 5 Admin Verification UI launches. Owners may pause/resume an already-approved business (`ACTIVE ↔ PAUSED`).
- **Frontend Impact:** Onboarding checklist + `Submit for Review` CTA + `Pending Review` status banner on `/owner/business`, plus `Pause / Resume Listing` toggle once approved.
- **Backend Impact:** Default `Business.status = DRAFT`; add `POST /owner/business/submit-for-review`, `POST /owner/business/pause`, `POST /owner/business/resume`. Only `ACTIVE` businesses appear in public search and accept bookings.
- **Database Impact:** `Business.status` `@default(DRAFT)`, plus `submittedForReviewAt` and `approvedAt` nullable timestamps.
- **Legal / Accounting Validation Required:** No (keep `isVerified` badge strictly accurate once approved).
- **Final Status:** `Approved`

---

### ADR-05 — Authentication Lifecycle
- **Decision ID:** `ADR-05`
- **Type:** Hybrid (Business + Technical)
- **Problem & Reason Needed:** `REQUIREMENTS.md` lacked password reset/change flows and `User.emailVerified` had no token model or endpoints (`HIGH-6`).
- **Available Options:**
  - **Option A — Complete Auth Lifecycle (forgot/reset/change password + email verification)** *(Selected)*
  - **Option B — Require Email Verification Before First Booking**
  - **Option C — Minimal Auth Only**
- **Advantages & Disadvantages:** Production-complete account recovery and verification via Resend without blocking checkout conversion during initial launch.
- **Approved Decision:** **Option A** — Complete auth lifecycle: Forgot Password, Reset Password, Change Password, and Email Verification. Verification email is sent on signup with a clear non-blocking reminder banner for unverified users (booking is not hard-gated unless later elevated to Option B). All tokens are single-use, time-limited, and stored as SHA-256 hashes.
- **Frontend Impact:** Add `/forgot-password`, `/reset-password`, `/verify-email` routes, Change Password form in profile settings, and unverified-email reminder banner with resend link.
- **Backend Impact:** Add `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password`, `/auth/verify-email`, `/auth/resend-verification` endpoints; revoke all `RefreshSession` rows on password reset/change.
- **Database Impact:** Add `AuthToken` model (`id`, `userId`, `type`, `tokenHash` unique, `expiresAt`, `usedAt`, `createdAt`) and `passwordChangedAt` on `User`.
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved`

---

### ADR-06 — Session Token Strategy
- **Decision ID:** `ADR-06`
- **Type:** Technical Recommendation
- **Problem & Reason Needed:** Resolves stateless JWT revocation and aligns `SYSTEM_DESIGN.md` with `MEMORY.md` (`CRIT-5`).
- **Available Options:**
  - **Option A — Single JWT Cookie + `tokenVersion`**
  - **Option B — Short-Lived Access JWT + Rotating DB-Backed Refresh Token** *(Selected)*
- **Advantages & Disadvantages:** Minimizes blast radius of compromised access tokens (`15m` TTL), enables true server-side revocation, multi-device logout, and refresh-token reuse detection; requires careful client refresh queuing and rotation logic.
- **Approved Decision:** **Option B** — Short-lived access JWT (default `15m`) + rotating opaque refresh token (default `7d`–`30d`, env-configurable) stored as SHA-256 hash in `RefreshSession` with token-family reuse detection. Detecting reuse of a previously rotated refresh token revokes the entire token family immediately.
- **Frontend Impact:** Axios/fetch client wrapper with single-flight `401` refresh interceptor + request retry queue; explicit logout calls backend `/auth/logout`.
- **Backend Impact:** Add `POST /auth/refresh` (with rotation + reuse detection), `POST /auth/logout` (revoke current family), `POST /auth/logout-all` (revoke all user sessions). Keep both tokens in HTTP-only cookies.
- **Database Impact:** Add `RefreshSession` model (`id`, `userId`, `familyId`, `tokenHash` unique, `replacedBySessionId?`, `expiresAt`, `revokedAt?`, `revokedReason?`, `userAgent?`, `ipAddress?`, `createdAt`).
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved`

---

### ADR-07 — Cross-Origin Cookie Topology & CSRF Protection
- **Decision ID:** `ADR-07`
- **Type:** Technical Recommendation
- **Problem & Reason Needed:** Prevents third-party cookie blocking across `*.vercel.app` and `*.onrender.com` and eliminates CSRF exposure (`CRIT-5`).
- **Available Options:**
  - **Option A — Custom Same-Parent Domain (`www.*` + `api.*`) + `SameSite=Lax` + CSRF Protection** *(Selected for Production)*
  - **Option B — Next.js BFF Proxy Rewrites** *(Selected for Preview / Local as needed)*
  - **Option C — `SameSite=None; Secure`** *(Rejected)*
  - **Option D — Bearer Token Only in JS Storage** *(Rejected)*
- **Advantages & Disadvantages:** True first-party cookies in all browsers (including Safari ITP), zero JS-accessible token exposure, strong CSRF defense via `SameSite=Lax` + strict `Origin`/`Referer` validation + double-submit CSRF header when appropriate.
- **Approved Decision:** **Option A + B** — Production uses custom same-parent domain (`Domain=.nearkart.example` configurable via env; omitted on `localhost`) with `HttpOnly; Secure; SameSite=Lax` cookies and CSRF protection (strict `Origin`/`Referer` allowlist check + CSRF header protection on state-changing cookie-authenticated routes). Previews and local environments use Next.js BFF proxy rewrites where required so auth cookies stay first-party.
- **Frontend Impact:** `credentials: 'include'`; Next.js rewrite config for preview/local proxy mode; ensure multipart uploads bypass tight proxy limits or use direct same-parent API domain in production.
- **Backend Impact:** Remove `COOKIE_DOMAIN=localhost` pitfall; enforce `Origin`/`Referer` CSRF guard on mutating cookie routes (excluding `/api/v1/webhooks/stripe`); strict CORS allowlist driven by `FRONTEND_URL`.
- **Database Impact:** None.
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved`

---

### ADR-08 — Cancellation Policy Flexibility & Post-Start Cutoff
- **Decision ID:** `ADR-08`
- **Type:** Business Decision
- **Problem & Reason Needed:** Resolves owner flexibility vs. fixed 24h policy and closes the post-start cancellation loophole (`HIGH-1`).
- **Available Options:**
  - **Option A — Fixed 24h Platform Default**
  - **Option B — Owner-Configurable Presets (`12 | 24 | 48` hours) + No Customer Cancel After `startAt`** *(Selected)*
  - **Option C — Multi-Tier Partial Refund Policies**
- **Advantages & Disadvantages:** Gives salons/spas meaningful flexibility without complex partial-refund accounting; blocks abusive post-start cancellations.
- **Approved Decision:** **Option B** — Owner-configurable `cancellationHours` restricted to presets **`12`, `24`, or `48` hours** (default `24`). Customer cancellation `>= cancellationHours` before `startAt` (measured in exact elapsed UTC hours — noted clearly around DST days) receives a **100% refund**; `< cancellationHours` receives **0% refund**. **No customer cancellation allowed once `now >= startAt`.** Owner cancellation prior to `COMPLETED` always issues a **100% refund**.
- **Frontend Impact:** Preset selector (`12h / 24h / 48h`) in `/owner/business`; prominent policy display on profile/booking/cancel modal; hide/disable customer Cancel button at/after `startAt`.
- **Backend Impact:** Validate `cancellationHours` `@IsIn([12, 24, 48])`; enforce `now < booking.startAt` on customer cancel; snapshot `cancellationHoursSnapshot` on `Booking` at booking time so later policy edits cannot retroactively harm customers!
- **Database Impact:** Existing `Business.cancellationHours` (`@default(24)`) + add `cancellationHoursSnapshot` (`Int`) on `Booking`.
- **Legal / Accounting Validation Required:** **Yes** (consumer-facing cancellation & refund disclosure in Terms of Service).
- **Final Status:** `Approved`

---

### ADR-09 — Booking Completion & No-Show Timing Rules
- **Decision ID:** `ADR-09`
- **Type:** Business Decision
- **Problem & Reason Needed:** Eliminates ambiguous *"after start/end time"* wording and prevents stale unreviewed `CONFIRMED` bookings (`HIGH-5`).
- **Available Options:**
  - **Option A — Manual Owner Actions Only**
  - **Option B — Strict Owner Actions + Auto-Complete After 48h** *(Selected)*
- **Advantages & Disadvantages:** Guarantees consistent review eligibility and clean dashboards while protecting the `15 min` grace window for `NO_SHOW`.
- **Approved Decision:** **Option B** —
  - `COMPLETED`: owner may mark at/after `booking.endAt`.
  - `NO_SHOW`: owner may mark at/after `booking.startAt + 15 minutes`.
  - **Auto-Complete:** scheduled job transitions `CONFIRMED` bookings to `COMPLETED` **`48 hours` after `booking.endAt`** unless cancelled or marked `NO_SHOW`.
  - All three (`COMPLETED`, `NO_SHOW`, `CANCELLED_*`) are terminal statuses in MVP.
- **Frontend Impact:** Disable action buttons until server-eligible timestamp; show clear confirmation modal noting irreversibility; indicate auto-completed bookings cleanly.
- **Backend Impact:** Timestamp guards in `BookingsService`; scheduled `@Cron` auto-complete job (runs alongside orphan-hold sweeper).
- **Database Impact:** Add `completedAt?`, `noShowMarkedAt?`, and `autoCompleted Boolean @default(false)` on `Booking`.
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved`

---

### ADR-10 — Late-Payment Reconciliation After Expiry / Cancellation
- **Decision ID:** `ADR-10`
- **Type:** Hybrid (Business + Technical)
- **Problem & Reason Needed:** Resolves `CRIT-1`: real money captured by Stripe after a hold expired or was cancelled.
- **Available Options:**
  - **Option A — Automatic Full Refund** *(Selected)*
  - **Option B — Re-Confirm If Open, Else Refund**
  - **Option C — Manual Review Only**
- **Advantages & Disadvantages:** Completely prevents surprise double-bookings and unrefunded customer charges with deterministic behavior.
- **Approved Decision:** **Option A** — Inside `checkout.session.completed` webhook handler under 64-bit advisory lock, if `Booking` is already `EXPIRED` or `CANCELLED_BY_CUSTOMER`: record `Payment.status = SUCCEEDED` (`paidAt`, `stripePaymentIntentId`), **never** transition booking to `CONFIRMED`, create a `Refund` record with reason `LATE_PAYMENT_CONFLICT`, immediately trigger an automatic full Stripe refund (`idempotencyKey: 'late-refund-' + booking.id`), send explanatory email to customer, and emit a high-severity ops log/alert.
- **Frontend Impact:** `/checkout/result` displays explicit *"Session expired before payment finalized — a full refund has been automatically initiated"* state when detected.
- **Backend Impact:** Dedicated late-payment branch in `PaymentsService` webhook handler + atomic retry-safe refund execution.
- **Database Impact:** `Refund` model with `reason` (`CUSTOMER_CANCEL` | `BUSINESS_CANCEL` | `LATE_PAYMENT_CONFLICT`) + `anomalyFlag` boolean on `Payment`.
- **Legal / Accounting Validation Required:** **Yes** (disclose refund processing timelines and verify Stripe fee non-return implications).
- **Final Status:** `Approved`

---

### ADR-11 — Scheduling Parameters
- **Decision ID:** `ADR-11`
- **Type:** Business Decision
- **Problem & Reason Needed:** Freezes slot increment, lead time, buffer, and advance window and enforces write-time slot alignment (`HIGH-2`).
- **Available Options:**
  - **Option A — Fixed Platform Defaults**
  - **Option B — Business-Configurable Parameters (with Defaults)** *(Selected)*
- **Advantages & Disadvantages:** Supports diverse beauty/wellness providers (15m barber cuts vs. 90m massages with cleanup buffers) while keeping onboarding fast via sensible defaults.
- **Approved Decision:** **Option B** — Business-configurable columns on `Business` with defaults:
  - `slotIntervalMinutes`: default **`15`** (allowed presets: `15 | 30 | 60`)
  - `minLeadTimeMinutes`: default **`60`** (range: `0–10080`)
  - `bufferMinutes`: default **`0`** (range: `0–120`, applied *after* each appointment)
  - `maxAdvanceDays`: default **`90`** (range: `1–365`)
  - Same-day operating hours only (`openTime < closeTime`). Enforced identically in both slot calculation and `POST /bookings` (rejecting misaligned `startAt` with `400`).
- **Frontend Impact:** Scheduling settings section in `/owner/availability`; date picker respects `maxAdvanceDays`.
- **Backend Impact:** Shared scheduling validator used by `AvailabilityService` and `BookingsService`; DST-safe overlap formula accounting for `bufferMinutes` after `endAt`.
- **Database Impact:** Add `slotIntervalMinutes`, `minLeadTimeMinutes`, `bufferMinutes`, `maxAdvanceDays` to `Business`.
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved`

---

### ADR-12 — Dual-Role Account Usage
- **Decision ID:** `ADR-12`
- **Type:** Business Decision
- **Problem & Reason Needed:** Clarifies whether `BUSINESS_OWNER` accounts can also book services at other businesses (`HIGH-3`).
- **Available Options:**
  - **Option A — Strict Role Separation**
  - **Option B — Owners Can Book Other Businesses (Self-Booking Blocked)** *(Selected)*
- **Advantages & Disadvantages:** Real-world marketplace UX with one email per human; requires clear header navigation and strict self-booking guard.
- **Approved Decision:** **Option B** — `BUSINESS_OWNER` accounts may book services and leave reviews as customers at **other** businesses. Backend strictly blocks booking or reviewing one's own business (`customer.id === business.ownerId` → `403 Forbidden`).
- **Frontend Impact:** Owner header displays both `My Bookings` (`/dashboard/bookings`) and `Owner Portal` (`/owner`); hide/disable `Book` CTA with clear note on owner's own business profile.
- **Backend Impact:** Allow `@Roles(UserRole.CUSTOMER, UserRole.BUSINESS_OWNER)` on customer booking/review endpoints + explicit `business.ownerId !== user.id` check.
- **Database Impact:** None (`UserRole` enum unchanged).
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved`

---

### ADR-13 — MVP Scope Confirmations
- **Decision ID:** `ADR-13`
- **Type:** Business Decision
- **Approved Individual Scope Items:**
  - Search result `nextAvailableSlot`: **OUT of MVP** (avoids N+1 slot computation on search pagination).
  - Welcome email: **IN** (via Resend).
  - Expired / payment-failed email: **IN** (via Resend).
  - Booking confirmation & cancellation emails: **IN** for **both customer and business owner**.
  - Geographic coverage: **Greater Austin metro area** (Austin, TX and surrounding metro cities, validated via Geoapify within metro bounding box).
  - Tipping / gratuities: **OUT of MVP**.
- **Frontend / Backend / DB Impact:** Search cards show rating/price/distance/top services (no next slot); Resend templates cover Welcome, Email Verify, Password Reset, Booking Confirmed (customer+owner), Booking Cancelled (customer+owner), Payment Failed, Booking Expired, and Late-Payment Auto-Refund; Geoapify autocomplete biased & validated to Greater Austin metro; checkout excludes tips.
- **Legal / Accounting Validation Required:** No (for these items; future tipping would require tax validation).
- **Final Status:** `Approved`

---

### ADR-14 — Production Hosting Tier & Orphan Hold Sweeper
- **Decision ID:** `ADR-14`
- **Type:** Technical Recommendation
- **Problem & Reason Needed:** Prevents Render cold-start webhook timeouts and cleans up orphaned `PENDING_PAYMENT` holds (`CRIT-2`, `HIGH-8`).
- **Approved Decision:**
  - **Production — Option A:** Paid always-on Render web service instance + scheduled orphan-hold cleanup job (every 5 min via `@nestjs/schedule`, verifying Stripe Checkout session status before expiring stale holds past `expiresAt + 5 min grace`). Run `prisma migrate deploy` in Render's **Pre-Deploy** command (never inside `npm start`). Enable `app.enableShutdownHooks()`. Exclude `/api/v1/health` from rate limiting (`@SkipThrottle()`).
  - **Development — Option B:** Free tier allowed for local/dev testing only (never for live payments).
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved`

---

### ADR-15 — Concurrency & Webhook Reliability Hardening
- **Decision ID:** `ADR-15`
- **Type:** Technical Recommendation
- **Problem & Reason Needed:** Resolves `CRIT-2`, `CRIT-3`, `HIGH-1`, and `HIGH-6` concurrency and payment-consistency flaws.
- **Approved Technical Bundle (All 6 Items Approved):**
  1. **64-Bit Advisory Lock:** `pg_advisory_xact_lock(hashtextextended(businessId, 0))` inside booking creation and late-payment webhook transactions.
  2. **DB Exclusion Constraint (Defense-in-Depth):** Enable `btree_gist` and add `EXCLUDE USING gist (business_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&) WHERE (status = 'CONFIRMED')` in the initial Prisma SQL migration. *(Advisories protect `PENDING_PAYMENT` holds since `expiresAt > now()` is non-immutable.)*
  3. **Two-Step Webhook Processing:** Commit/claim `StripeWebhookEvent` (`RECEIVED`) *outside* the domain transaction so `FAILED`, `errorMessage`, and `retryCount` survive domain rollback; explicitly retry `FAILED` and stale `RECEIVED` rows on redelivery.
  4. **Single Confirmation Event + Amount Verification:** Confirm Checkout bookings strictly on `checkout.session.completed` (`payment_status === 'paid'`), verifying `amount_total === payment.amountCents` and `currency === payment.currency`. Log `payment_intent.succeeded` as `IGNORED` for Checkout flows. Handle `checkout.session.expired`, `payment_intent.payment_failed`, `charge.refunded`, and `charge.refund.updated` / `refund.failed`.
  5. **Atomic Cancellation Guard:** Execute conditional `updateMany` (`where: { id, status: { in: [...] } }`) inside DB transaction before calling `stripe.refunds.create()` outside DB transactions. Track refund attempts/failures in dedicated `Refund` table with retry support.
  6. **Webhook PII Retention:** Redact sensitive billing PII or prune raw `StripeWebhookEvent.payload` JSON after 90 days (keeping audit metadata).
- **Legal / Accounting Validation Required:** No (confirm final retention window if accounting requires longer audit records).
- **Final Status:** `Approved`

---

### ADR-16 — Frontend Tooling & Client Data Fetching
- **Decision ID:** `ADR-16`
- **Type:** Technical Recommendation
- **Approved Decision:** **Tailwind CSS + accessible Radix-based UI primitives + TanStack Query** inside `fullstack/frontend/`. *(No packages installed yet — applied during Phase 2 setup.)*
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved`

---

## Traceability Matrix (`CRIT-1`–`5` & `HIGH-1`–`8`)

| Review ID | Summary | Resolved By | Doc Updated |
| --- | --- | --- | --- |
| **CRIT-1** | Late `checkout.session.completed` after expiry / cancel | `ADR-10` + cancel-vs-complete race guard | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **CRIT-2** | Orphan `PENDING_PAYMENT` holds, 32-bit lock, missing sweeper / DB constraint | `ADR-14` + `ADR-15` (#1, #2) | `SYSTEM_DESIGN.md` |
| **CRIT-3** | Webhook tx rollback, retry/`RECEIVED` gaps, `payment_intent.succeeded` mismatch | `ADR-15` (#3, #4, #6) | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md` |
| **CRIT-4** | `Business.ownerId` missing `@unique` & blocked MVP activation | `ADR-03` + `ADR-04` | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **CRIT-5** | Cross-origin cookie blocking & missing CSRF protection | `ADR-06` + `ADR-07` | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **HIGH-1** | Single `stripeRefundId`, no `refund.failed`, double-cancel race, post-start cancel | `ADR-08` + `ADR-15` (#5) + `Refund` table | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md` |
| **HIGH-2** | `America/Chicago` DST rules, overnight hours, slot alignment, buffer, advance window | `ADR-11` + DST/validation spec | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md` |
| **HIGH-3** | Missing DTO schemas, booking double-click lockout, resume URL, `bookingNumber` race | `ADR-12` + PG sequence + `Idempotency-Key` + resume endpoint + DTO contracts | `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **HIGH-4** | Geoapify abuse, `:slug` consistency, review PII, magic-byte upload check, post-booking edit rules | Technical corrections applied | `SYSTEM_DESIGN.md`, `REQUIREMENTS.md` |
| **HIGH-5** | Ambiguous `COMPLETED`/`NO_SHOW` timing, stale unreviewed bookings, ownership errors | `ADR-09` + consistent `403`/`404` policy | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md` |
| **HIGH-6** | Missing auth lifecycle, Connect, tax/fee, `$0.50` min charge, webhook amount check | `ADR-01`, `ADR-02`, `ADR-05`, `ADR-15` (#4) + min charge validation | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **HIGH-7** | Prisma `onDelete: Restrict`, raw SQL Haversine, `pg_trgm`, exact types, atomic ratings | Technical corrections applied | `SYSTEM_DESIGN.md` |
| **HIGH-8** | Render cold starts, pre-deploy migrations, graceful shutdown, `rawBody`, `/health` throttle | `ADR-14` + technical corrections | `SYSTEM_DESIGN.md` |
