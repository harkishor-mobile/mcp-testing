# NearKart — Architecture Decision Records (ADRs)

> **Document Status:** **Updated v1.3 — 18 ADRs (`ADR-17` & `ADR-18` Pending Approval Before Code Refactor)** — *`ADR-01` & `ADR-02` remain subject to pre-production legal/accounting validation*  
> **Last Updated:** 2026-12-31  
> **Source Reviews:** [REVIEW_REPORT.md](./REVIEW_REPORT.md) (§4 & §6) · [REVIEW_REPORT_V1_2.md](./REVIEW_REPORT_V1_2.md) · [REVIEW_REPORT_V1_3.md](./REVIEW_REPORT_V1_3.md)  
> **Cross-Checked Against:** `docs/REQUIREMENTS.md`, `docs/frontend/DESIGN.md`, `docs/backend/SYSTEM_DESIGN.md`, `.agent/rules/PROJECT_RULES.md`, `.agent/skills/nearkart/SKILL.md`, `MEMORY.md`, `TASKS.md`  
> **Project Phase:** **Development Phase – In Progress** *(Architecture v1.3 documentation update awaiting explicit approval before refactoring `NK-3` transport/envelope)*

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
| **ADR-06** | Session Token Strategy | Technical | **Option B (Updated v1.3)** — Short-lived `15m` access JWT + rotating opaque DB-backed refresh token (JSON transport per `ADR-18`) | No | Approved (Updated v1.3) |
| **ADR-07** | Web Authentication Transport & CSRF | Technical | **Superseded by `ADR-18`** — Backend HTTP-only cookies replaced by unified JSON tokens + `Authorization: Bearer` | No | Superseded by ADR-18 |
| **ADR-08** | Cancellation Policy & Post-Start Cutoff | Business Decision | **Option B** — Owner presets `12 / 24 / 48h` (default `24h`); no customer cancel after `startAt` | **Yes** (T&C disclosure) | Approved |
| **ADR-09** | Booking Completion & No-Show Timing | Business Decision | **Option B** — `COMPLETED >= endAt`; `NO_SHOW >= startAt + 15m`; auto-complete `+48h` after `endAt` | No | Approved |
| **ADR-10** | Late-Payment Reconciliation | Hybrid | **Option A** — Automatic full refund for late payment after expiry/cancel | **Yes** (refund disclosure) | Approved |
| **ADR-11** | Scheduling Parameters | Business Decision | **Option B** — Business-configurable (defaults: `15m` step, `60m` lead, `0m` buffer, `90d` advance) | No | Approved |
| **ADR-12** | Dual-Role Account Usage | Business Decision | **Option B** — Owners can book other businesses; self-booking strictly blocked | No | Approved |
| **ADR-13** | MVP Scope Confirmations | Business Decision | Individual confirmations applied (see below) | No | Approved |
| **ADR-14** | Production Hosting & Hold Sweeper | Technical | **Option A** (prod: paid always-on Render + sweeper); **Option B** (dev only) | No | Approved |
| **ADR-15** | Concurrency & Webhook Hardening | Technical | All **6 hardening items** approved | No | Approved |
| **ADR-16** | Frontend Tooling | Technical | **Tailwind CSS + Radix-based UI primitives + TanStack Query** | No | Approved |
| **ADR-17** | Unified JSON API Response Format | Technical | **Unified Envelope** — `{ success, status, message, data, timestamp }` + optional `errors[]` + `data.items` pagination + empty `204` | No | Approved (v1.3 — Pending Code Refactor) |
| **ADR-18** | JSON Token Authentication for Web & Mobile | Technical | **Pure JSON + Bearer API** — `accessToken` (15m JWT) + opaque `refreshToken` in JSON for both Web & Mobile; no backend cookie fallback; W1 BFF encrypted cookie recommended for Web reload persistence | No | Approved (v1.3 — Pending Code Refactor) |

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
- **Frontend Impact:** Add `/forgot-password` (3-step 6-digit recovery OTP → new password, `NK-21`), `/verify-email` (6-digit `<OtpInput />` with copy/paste & keyboard nav), `/reset-password` (redirect/info pointing to OTP recovery), Change Password form in profile settings, and unverified-email reminder banner with resend button.
- **Backend Impact:** Add `/auth/forgot-password` (sends 6-digit recovery OTP, no link/token emailed), `/auth/verify-reset-otp` (validates purpose-separated recovery OTP and issues 10m single-use reset authorization), `/auth/reset-password` (consumes reset authorization, revokes all `RefreshSession` rows, sends `Password Reset Successful!` email), `/auth/change-password`, `/auth/verify-email`, `/auth/resend-verification` endpoints.
- **Database Impact:** Add `AuthToken` model (`id`, `userId`, `type`, `tokenHash` unique, `expiresAt`, `usedAt`, `createdAt`) and `passwordChangedAt` on `User`.
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved`

---

### ADR-06 — Session Token Strategy *(Updated in v1.3)*
- **Decision ID:** `ADR-06`
- **Type:** Technical Recommendation
- **Problem & Reason Needed:** Resolves stateless JWT revocation and defines token lifetime, hashing, rotation, and reuse detection for both Web and future Mobile clients (`CRIT-5`, `ADR-18`).
- **Available Options:**
  - **Option A — Single JWT + `tokenVersion`**
  - **Option B — Short-Lived Access JWT + Rotating DB-Backed Opaque Refresh Token** *(Selected)*
- **Advantages & Disadvantages:** Minimizes blast radius of compromised access tokens (`15m` TTL), enables true server-side revocation, multi-device logout, and refresh-token reuse detection; requires careful client refresh queuing and rotation logic.
- **Approved Decision:** **Option B (Updated v1.3)** — Short-lived access JWT (`HS256`, **`15m` / `900s`** TTL) + rotating cryptographically random **opaque** refresh token (32 bytes, `base64url`, NOT a JWT; default `14d`, env-configurable `1–90d`) stored solely as SHA-256 hash in `RefreshSession` with token-family reuse detection. Detecting reuse of a previously rotated or revoked refresh token immediately revokes the entire `familyId`. **Transport updated in v1.3:** per `ADR-18`, both tokens are returned in **JSON response bodies** for Web and Mobile rather than backend HTTP-only cookies.
- **Frontend / Mobile Impact:** Single-flight `401` refresh interceptor sending `{ refreshToken }` to `POST /api/v1/auth/refresh` and updating in-memory `accessToken` + client-appropriate refresh persistence (`ADR-18`). Explicit logout calls `POST /api/v1/auth/logout` with `{ refreshToken }` and clears local tokens.
- **Backend Impact:** `POST /auth/refresh` (rotation + reuse detection), `@Public() POST /auth/logout` (revoke current family), `POST /auth/logout-all` (revoke all user sessions), `POST /auth/reset-password` (revoke all sessions), `POST /auth/change-password` (rotate current family when `refreshToken` matches, revoke all others; else revoke all). **Zero** backend auth cookies.
- **Database Impact:** `RefreshSession` model (`id`, `userId`, `familyId`, `tokenHash` unique, `replacedBySessionId?`, `expiresAt`, `revokedAt?`, `revokedReason?`, `userAgent?`, `ipAddress?`, `createdAt`) — **no migration required** for v1.3!
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved (Updated v1.3)`

---

### ADR-07 — Web Authentication Transport & CSRF Protection *(Superseded by ADR-18 in v1.3)*
- **Decision ID:** `ADR-07`
- **Type:** Technical Recommendation
- **Historical Context (v1.0–v1.2):** Originally selected Option A + B — backend-issued `HttpOnly; Secure; SameSite=Lax` cookies (`nk_access`, `nk_refresh` `Path=/api/v1/auth`) on custom same-parent domain (`www.*` + `api.*`) in production, plus Next.js `/api/v1/*` BFF rewrite proxy for previews/local, guarded by `CsrfOriginGuard` (`Origin`/`Referer` allowlist).
- **Superseded Decision (v1.3):** **Superseded by `ADR-18`.** To provide a single unified authentication contract for **both Web and Mobile (future React Native)**, the NestJS backend no longer sets or reads `nk_access` / `nk_refresh` auth cookies and no longer relies on cookie-based CSRF guards. All backend authentication uses **JSON token delivery + `Authorization: Bearer <accessToken>`**.
- **Residual Note:** If the Next.js Web app implements **Option W1** (recommended in `ADR-18` — storing the JSON refresh token inside a Next.js-only encrypted `HttpOnly` BFF session cookie so browser JS never persists refresh tokens in `localStorage`/`sessionStorage`), **that BFF layer alone** carries `SameSite=Lax` + `Origin`/`Referer` CSRF protection on its internal Next.js routes. The NestJS backend remains 100% pure Bearer/JSON with **no undocumented cookie fallback**.
- **Final Status:** `Superseded by ADR-18`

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

### ADR-17 — Unified JSON API Response Format *(Added v1.3)*
- **Decision ID:** `ADR-17`
- **Type:** Technical Recommendation
- **Problem & Reason Needed:** Standardizes every API response across all backend modules, Web, and future Mobile clients, replacing inconsistent raw payloads, legacy `{ data, meta }` pagination envelopes, and `{ statusCode, error, message, requestId, path }` error shapes.
- **Approved Decision:** All NearKart API endpoints (except `HTTP 204 No Content`) MUST return the following unified JSON envelopes:
  - **Success (`200`, `201`, `202`):**
    ```json
    {
      "success": true,
      "message": "Request successful.",
      "status": 200,
      "data": {},
      "timestamp": "2026-12-31T10:00:00.000Z"
    }
    ```
  - **Error (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `503`):**
    ```json
    {
      "success": false,
      "status": 400,
      "message": "Invalid request.",
      "timestamp": "2026-12-31T10:00:00.000Z"
    }
    ```
  - **Validation Error (`400` / `422` when appropriate):** Adds an optional `errors` array:
    ```json
    {
      "success": false,
      "status": 400,
      "message": "Validation failed.",
      "errors": [
        { "field": "email", "message": "Please provide a valid email address." },
        { "field": "password", "message": "Password is required." }
      ],
      "timestamp": "2026-12-31T10:00:00.000Z"
    }
    ```
  - **Pagination Structure (strictly inside `data`):**
    ```json
    {
      "items": [],
      "page": 1,
      "limit": 20,
      "total": 0,
      "totalPages": 0
    }
    ```
- **HTTP Status Code Rules:**
  - Supported codes: `200`, `201`, `202`, `204`, `400`, `401`, `403`, `404`, `409`, `422` (only when appropriate), `429`, `500`, `503`.
  - JSON `status` **must always match** the actual HTTP status code. Never return HTTP `200` for failed requests.
  - **`HTTP 204 No Content`** MUST return an **empty body** (never wrapped in JSON).
  - Never include internal stack traces, secrets, `passwordHash`, `tokenHash`, or raw SQL details in JSON responses (keep `X-Request-Id` in HTTP response headers and server logs only, avoiding unnecessary JSON envelope fields).
  - `timestamp` is always ISO 8601 UTC (`new Date().toISOString()`).
- **Webhook Note:** `POST /api/v1/webhooks/stripe` verifies the raw unparsed **request** body; its HTTP response uses `200` with the unified envelope (or `400`/`500` unified error envelope on invalid signature / processing failure).
- **Swagger / OpenAPI Impact:** Document reusable generic envelope schema wrappers (`ApiSuccessResponseDto<T>`, `ApiPaginatedResponseDto<T>`, `ApiErrorResponseDto`, `ApiValidationErrorResponseDto`) so Swagger displays exact success, validation, and error envelopes consistently.
- **Frontend & Mobile Impact:** Single typed API client parser unwraps `envelope.data`, checks `envelope.success`, reads `envelope.errors[]` for inline form errors, and uses identical types on Web and Mobile.
- **Backend Impact (Refactoring Task Required Post-Approval):** Add global `ResponseEnvelopeInterceptor` (skipping `204`), update `HttpExceptionFilter` and `PrismaExceptionFilter` to emit `{ success: false, status, message, errors?, timestamp }`, normalize `class-validator` `ValidationPipe` errors into `{ field, message }[]`, and update Swagger helpers & tests.
- **Database Impact:** None.
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved (v1.3 — Pending Code Refactor)`

---

### ADR-18 — JSON Token Authentication for Web and Mobile *(Added v1.3; Supersedes ADR-07)*
- **Decision ID:** `ADR-18`
- **Type:** Technical Recommendation
- **Problem & Reason Needed:** NearKart requires a single, identical authentication API contract supporting **both Web (Next.js) and future Mobile (React Native)** without maintaining separate cookie vs. Bearer backend response shapes.
- **Approved Decision:**
  1. **Unified JSON Token Delivery (Web & Mobile):**
     - `POST /auth/login` (`200`) and `POST /auth/register` (`201`) return inside the `ADR-17` `data` object:
       ```json
       {
         "accessToken": "JWT_ACCESS_TOKEN",
         "refreshToken": "OPAQUE_REFRESH_TOKEN",
         "tokenType": "Bearer",
         "expiresIn": 900,
         "user": { "id": "...", "email": "...", "firstName": "...", "lastName": "...", "role": "CUSTOMER" }
       }
       ```
     - `POST /auth/refresh` (`200`, request body `{ refreshToken }`) rotates the token and returns `{ accessToken, refreshToken, tokenType: "Bearer", expiresIn: 900 }` inside `data`.
  2. **Access & Refresh Tokens (`ADR-06` preserved):**
     - Access token: short-lived JWT (`HS256`, **`15m` / `900s`** TTL). Sent exclusively as `Authorization: Bearer <accessToken>`.
     - Refresh token: opaque 32-byte CSPRNG string (NOT a JWT), stored strictly as SHA-256 hash in `RefreshSession`, rotated on every refresh, with family reuse detection revoking the entire `familyId`. Never expose hashes or session internals.
  3. **Strict Bearer-Only Backend Guard (No Cookie Fallback):**
     - `JwtAuthGuard` accepts **only** `Authorization: Bearer <accessToken>`. It validates JWT signature, expiration, `user.isActive`, and `passwordChangedAt`.
     - Backend auth cookies (`nk_access`, `nk_refresh`) and undocumented cookie fallbacks are **removed**.
  4. **Logout & Password Session Rules:**
     - `POST /auth/logout` (`@Public()`) accepts `{ refreshToken }` in JSON body, revokes that token's `familyId` if found (succeeding idempotently even if `accessToken` is expired), and clients clear local tokens.
     - `POST /auth/logout-all` (Bearer auth) revokes all active sessions for the user.
     - `POST /auth/reset-password` revokes all active sessions and sets `passwordChangedAt`.
     - `POST /auth/change-password` accepts optional `refreshToken` in body: if it matches an active session belonging to the user, revokes **all other** families and rotates/returns new `{ accessToken, refreshToken, tokenType: "Bearer", expiresIn: 900 }`; otherwise revokes all sessions and requires fresh sign-in.
  5. **Browser (Web) Token Storage Security & XSS Evaluation:**
     - **Forbidden:** Never store `refreshToken` in `localStorage`, `sessionStorage`, or `IndexedDB` (all are JavaScript-accessible and allow persistent theft under XSS).
     - **Access Token (Web):** Held strictly **in JavaScript memory** (React state/closure); never persisted in Web Storage. Sent explicitly as `Authorization: Bearer <accessToken>`.
     - **Refresh Token Persistence (Web — changed from W2 to W1 on 2027-01-01 with user approval):**
       - **Option W1 — SELECTED (Next.js BFF Encrypted Session Cookie):** The browser calls Next.js route handlers (`/api/auth/login`, `register`, `refresh`, `logout`, `logout-all`, `change-password`, `reset-password`). They call the NestJS API, remove `refreshToken` from the reply, and keep it in an AES-256-GCM encrypted `HttpOnly; Secure; SameSite=Lax; Path=/api/auth` cookie (`nk_session`, key from the server-only `SESSION_COOKIE_SECRET`; `Secure` in production). The NestJS contract is unchanged: JSON + Bearer, no cookies. A page reload, a new tab, or a return from Stripe restores the session through `/api/auth/session`. The Next.js server remembers, in memory only, the access token issued with the current refresh token and returns it while it is valid, so a page load does not use up the single-use token. Otherwise, or on another server instance, it does a normal refresh. **Reason for the change:** under W2 every page refresh signed customers and business owners out.
         - Refresh tokens stay strictly single-use. Tabs share the cookie, so session calls run one at a time (Web Locks), and overlapping requests with the same token share the one rotation in progress. There is no grace period: a used token is still treated as reuse and ends the family. **Accepted limit:** if the reply to an actual rotation is lost (for example, a reload in the same moment), the user has to sign in again.
         - The session is kept on network errors, `429` and `5xx`; only `400`/`401` from `/auth/refresh` ends it. Sign-in and sign-out are announced to the other tabs.
         - API rate limits and session records use the client IP. Set the backend's `TRUST_PROXY_HOPS` in production so users behind the Next.js server do not share one limit.
       - **Option W2 — Replaced (Pure In-Memory SPA; selected until 2027-01-01):** Both tokens in JavaScript memory only, with no cookies. Every hard reload or new tab required signing in again.
       - **Option W3 — `localStorage` / `sessionStorage` / `IndexedDB`:** **REJECTED** for refresh tokens due to persistent XSS exfiltration risk.
     - **Explicit Security Trade-Off:** Any JavaScript-accessible token (`accessToken` in memory) **does not have the same XSS protection as an `HttpOnly` cookie**. Mitigate with strict CSP, React auto-escaping, short `15m` access TTL, rotating opaque refresh tokens with family reuse detection, and zero Web Storage persistence.
  6. **Mobile (Future React Native) Token Storage Security:**
     - Store `refreshToken` (and optionally `accessToken`, or memory-only `accessToken`) in **iOS Keychain / Android Keystore** backed secure storage (`expo-secure-store` / `react-native-keychain`).
     - **Never** store tokens in ordinary unencrypted `AsyncStorage`.
     - Send `Authorization: Bearer <accessToken>`, rotate refresh tokens via `POST /api/v1/auth/refresh`, and wipe secure storage on logout.
  7. **CORS & CSRF Implications:**
     - Because the NestJS backend accepts **only** `Authorization: Bearer` headers (no auth cookies), browsers do not auto-attach credentials on cross-site requests; **cookie-based CSRF does not apply to the NestJS backend**. Remove backend `CsrfOriginGuard` cookie-CSRF assumptions.
     - Retain strict **`ALLOWED_ORIGINS` CORS** (explicit origins, no `*` wildcard, `Authorization` allowed header), `Helmet`, and strict rate limiting on `/auth/*`.
     - CSRF defense for the Option W1 cookie (`SameSite=Lax` + `Origin`/`Referer` check) lives strictly on the Next.js `/api/auth/*` routes.
- **Frontend Impact:** Update `api-client.ts` to attach `Authorization: Bearer <accessToken>`, hold `accessToken` in memory only, implement single-flight refresh, and clear client state on logout.
- **Backend Impact (Refactoring Task Required Post-Approval):** Remove `cookie-parser` auth cookie handling and `CsrfOriginGuard` from NestJS auth flow; update `AuthController`/`AuthService`/`AuthDto` to return/accept JSON tokens; restrict `JwtAuthGuard` strictly to `Authorization: Bearer`; update Swagger `@ApiBearerAuth('bearerAuth')`; update unit & E2E tests.
- **Database Impact:** None (`RefreshSession` schema already supports SHA-256 opaque refresh tokens and family reuse detection!).
- **Legal / Accounting Validation Required:** No.
- **Final Status:** `Approved (v1.3 — Pending Code Refactor)`

---

### ADR-19 — Gmail SMTP (Nodemailer) Email Provider & Secure 6-Digit OTP (`NK-19`)

- **Problem & Reason:** Resend rejected development emails due to unverified sender domain (`403`/`422`). NearKart migrated active transactional email delivery to Gmail SMTP via Nodemailer and hardened 6-digit OTP security across all environments (removing the static dev OTP `'123456'`).
- **Approved Decision:**
  1. **Provider:** **Gmail SMTP + Nodemailer** (`smtp.gmail.com:587`, STARTTLS, `SMTP_SECURE=false`, reusable transporter, explicit connection/greeting/socket timeouts). Active `resend` SDK dependency, `RESEND_API_KEY`, and `RESEND_FROM_EMAIL` are removed from runtime code, validation, and `example.env`. Historical review/ADR records are preserved.
  2. **Delivery Gate:** Controlled strictly by backend `EMAIL_DELIVERY_ENABLED` (`"true"` | `"false"`, default `"false"`). When `false`, no SMTP transporter is instantiated, zero outbound requests occur, and auth endpoints return honest `503` responses without fake success. Frontend `NEXT_PUBLIC_EMAIL_DELIVERY_ENABLED` toggles UI only — backend remains authoritative.
  3. **Secure 6-Digit OTP:** Always generated with `crypto.randomInt(0, 1_000_000).toString().padStart(6, '0')` preserving leading zeros (e.g. `004291`). Never uses `Math.random()` or static codes. Hashed with **HMAC-SHA256** using dedicated backend-only **`OTP_HASH_SECRET`** (min 32 chars) and domain separation (`email-otp:<userId>:<otp>`). Compared in constant time (`timingSafeEqual`). Stored only as a 64-char hex hash in `AuthToken` (no Prisma migration needed).
  4. **Lifecycle Limits:** `15m` expiry, single-use (`usedAt`), invalidates prior active OTPs on regeneration, `60s` resend cooldown (`EMAIL_OTP_COOLDOWN_SECONDS`, `429`), max `5` verification attempts, non-enumerating errors, never auto-verifies `User.emailVerified`.
  5. **Password Recovery OTP & Premium Templates (`NK-21`):** Password recovery emails send a **6-digit CSPRNG OTP** (`password-recovery-otp:` HMAC-SHA256 domain prefix, `15m` expiry, max `5` attempts, single-use, silent cooldown) with **NO reset link or token emailed**. `POST /auth/verify-reset-otp` validates the code and issues a short-lived (`10m`), single-use server-backed reset authorization consumed by `POST /auth/reset-password`, which revokes all sessions and sends the **Password Reset Successful!** confirmation. All outbound emails render through the reusable editorial table-based template system (`src/modules/notifications/templates/`) with multipart HTML + plain-text fallbacks.
  6. **Security & Error Handling:** Backend-only credentials (`SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`, `OTP_HASH_SECRET`); never exposed to frontend or logs. Categorized safe error logging + `NotificationLog` persistence without throwing on caller transactions.
- **Final Status:** `Approved & Implemented (NK-19 + NK-21 — Premium templates & 2-step Password Recovery OTP integrated)`

---

## Traceability Matrix (`CRIT-1`–`5` & `HIGH-1`–`8`)

| Review ID | Summary | Resolved By | Doc Updated |
| --- | --- | --- | --- |
| **CRIT-1** | Late `checkout.session.completed` after expiry / cancel | `ADR-10` + cancel-vs-complete race guard | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **CRIT-2** | Orphan `PENDING_PAYMENT` holds, 32-bit lock, missing sweeper / DB constraint | `ADR-14` + `ADR-15` (#1, #2) | `SYSTEM_DESIGN.md` |
| **CRIT-3** | Webhook tx rollback, retry/`RECEIVED` gaps, `payment_intent.succeeded` mismatch | `ADR-15` (#3, #4, #6) | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md` |
| **CRIT-4** | `Business.ownerId` missing `@unique` & blocked MVP activation | `ADR-03` + `ADR-04` | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **CRIT-5** | Auth revocation, cross-origin transport & CSRF | `ADR-06` + `ADR-18` *(supersedes `ADR-07` in v1.3)* | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **HIGH-1** | Single `stripeRefundId`, no `refund.failed`, double-cancel race, post-start cancel | `ADR-08` + `ADR-15` (#5) + `Refund` table | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md` |
| **HIGH-2** | `America/Chicago` DST rules, overnight hours, slot alignment, buffer, advance window | `ADR-11` + DST/validation spec | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md` |
| **HIGH-3** | Missing DTO schemas, booking double-click lockout, resume URL, `bookingNumber` race | `ADR-12` + PG sequence + `Idempotency-Key` + resume endpoint + DTO contracts | `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **HIGH-4** | Geoapify abuse, `:slug` consistency, review PII, magic-byte upload check, post-booking edit rules | Technical corrections applied | `SYSTEM_DESIGN.md`, `REQUIREMENTS.md` |
| **HIGH-5** | Ambiguous `COMPLETED`/`NO_SHOW` timing, stale unreviewed bookings, ownership errors | `ADR-09` + consistent `403`/`404` policy | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md` |
| **HIGH-6** | Missing auth lifecycle, Connect, tax/fee, `$0.50` min charge, webhook amount check | `ADR-01`, `ADR-02`, `ADR-05`, `ADR-15` (#4) + min charge validation | `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **HIGH-7** | Prisma `onDelete: Restrict`, raw SQL Haversine, `pg_trgm`, exact types, atomic ratings | Technical corrections applied | `SYSTEM_DESIGN.md` |
| **HIGH-8** | Render cold starts, pre-deploy migrations, graceful shutdown, `rawBody`, `/health` throttle | `ADR-14` + technical corrections | `SYSTEM_DESIGN.md` |
