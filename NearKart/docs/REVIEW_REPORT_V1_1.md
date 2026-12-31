# NearKart — Independent Architecture Re-Review Report (v1.1)

> **Review Date:** 2026-12-31  
> **Review Scope:** Independent re-review of NearKart v1.1 documentation after applying `ADR-01`–`ADR-16`  
> **Files Inspected:** `docs/ARCHITECTURE_DECISIONS.md`, `docs/REQUIREMENTS.md`, `docs/backend/SYSTEM_DESIGN.md`, `docs/frontend/DESIGN.md`, `.agent/rules/PROJECT_RULES.md`, `.agent/skills/nearkart/SKILL.md`, `MEMORY.md`, `TASKS.md`, `README.md`, and historical `docs/REVIEW_REPORT.md` (read-only)  
> **Overall Verdict:** **`CONDITIONALLY APPROVED` — Targeted v1.2 Doc Corrections Required Before Starting Development**  
> **Development Authorized?** **No** (blocked until `CRIT-5` cookie/proxy path details and listed v1.2 doc fixes are resolved; live Stripe payments remain separately blocked pending legal/accounting sign-off on `ADR-01` & `ADR-02`)  
> **Current Project Phase (unchanged):** **Documentation & Architecture Refinement – In Progress**

---

## 1. Executive Summary

Version 1.1 is a dramatic improvement over v1.0. All 16 ADRs (`ADR-01`–`ADR-16`) are cleanly approved, consistently propagated across all 9 documents, and preserve the frozen technology stack and pre-production legal/accounting blockers.

Independent line-by-line verification confirmed:
- **Critical Issues (`CRIT-1`–`CRIT-5`):** **4 `RESOLVED`**, **1 `PARTIALLY RESOLVED`** (`CRIT-5` — BFF proxy cookie `Path` mismatch, expired-access logout handling, optional `X-CSRF-Token` ambiguity).
- **High Issues (`HIGH-1`–`HIGH-8`):** **4 `RESOLVED`**, **4 `PARTIALLY RESOLVED`** (specific, easy-to-fix edge cases discovered in `Refund` webhook correlation, `POST /bookings` retry while Stripe call is in flight, `5 MB` upload vs `4.5 MB` Vercel proxy limit, and `NotificationLog` dedupe on multiple failed card attempts).
- **Medium & Low Issues:** Almost all resolved cleanly; a handful of minor edge cases remain (detailed in §4 & §7).
- **New Architectural Subtlety Found:** **90-day webhook PII redaction vs. `90-day` advance booking + card chargeback windows** (§6 & §7), plus **post-approval `isVerified` flag coupling** and **deactivating a business's last active service**.

None of the remaining items require reopening any approved ADR decision — they are surgical v1.2 specification fixes.

---

## 2. Critical Issue Verification Table (`CRIT-1`–`CRIT-5`)

| ID | Original Issue | Status | Verification Evidence | Remaining Gap / Required Correction |
| --- | --- | --- | --- | --- |
| **CRIT-1** | Late `checkout.session.completed` after expiry / `PENDING_PAYMENT` cancel | **RESOLVED** *(with 1 minor response-code polish)* | `SYSTEM_DESIGN.md` §11 (`checkout.session.completed` → late-payment conflict branch under 64-bit advisory lock, `Payment=SUCCEEDED`, `anomalyFlag=true`, `Refund(LATE_PAYMENT_CONFLICT)`, auto-refund via `late-refund-${booking.id}`); `REQUIREMENTS.md` §12–13; `DESIGN.md` §2 (`Journey A` step 7); `ADR-10`. | **Polish (see NEW-1):** In `SYSTEM_DESIGN.md` §12 step 3–4, `updateMany` already commits `CANCELLED_BY_CUSTOMER` *before* calling `stripe.checkout.sessions.expire()`. If Stripe reports already paid, step 4 says *"abort with `409 Conflict`"* — misleading because cancellation already committed. Change response to `200`/`202` explaining automatic refund is initiated (or verify Stripe session state first). |
| **CRIT-2** | Orphan `PENDING_PAYMENT` holds, 32-bit lock hash, missing sweeper / DB constraint | **RESOLVED** | `SYSTEM_DESIGN.md` §4 (`booking_no_overlap_confirmed` `btree_gist` `EXCLUDE` constraint), §10 (`pg_advisory_xact_lock(hashtextextended($1, 0))` 64-bit lock), §13 (5m **Orphan-Hold Sweeper** checking Stripe session status first & handling `null` session IDs); `ADR-14`, `ADR-15` (#1, #2). | **Defense-in-depth note (NEW-2):** The `EXCLUDE` constraint checks `[start_at, end_at)` without `buffer_minutes_snapshot` (advisory lock enforces buffer normally). Optional: note a generated immutable `buffered_end_at` column if strict DB-level buffer enforcement is desired. |
| **CRIT-3** | Webhook tx rollback loses `FAILED` logs, retry/`RECEIVED` gaps, `payment_intent.succeeded` mismatch | **RESOLVED** | `SYSTEM_DESIGN.md` §11 (Step 1 claims `StripeWebhookEvent` *outside* domain tx; handles `PROCESSED`/`IGNORED`→`200`, fresh `RECEIVED`→`503`, `FAILED`/stale `RECEIVED`→atomic retry claim; Step 2 confirms **only** on `checkout.session.completed` with `amount_total` & `currency` verification; `payment_intent.succeeded` marked `IGNORED`; Step 3 logs `FAILED` outside rolled-back tx); `REQUIREMENTS.md` §13 #5–7; `SKILL.md` §4 #6–7; `ADR-15` (#3, #4, #6). | Note: verify `webhook PII redaction` window against chargeback disputes (**see NEW-6**). |
| **CRIT-4** | `Business.ownerId` missing `@unique` & blocked MVP activation | **RESOLVED** | `SYSTEM_DESIGN.md` §4–5 (`ownerId` UUID **unique**, `Business.status @default(DRAFT)`), §7 (`POST /owner/business/submit-for-review`, `pause`, `resume`; `409` on duplicate business); `REQUIREMENTS.md` §5, §7.4 (`FR-OWNER-01`, `FR-OWNER-02`); `DESIGN.md` §2 (`Journey C`), §7; `ADR-03`, `ADR-04`. | **Minor clarification (NEW-7):** State explicitly whether manual operator activation sets `isVerified = true` alongside `status = ACTIVE`. |
| **CRIT-5** | Cross-origin cookie blocking & missing CSRF protection | **PARTIALLY RESOLVED** | `SYSTEM_DESIGN.md` §8 (`HttpOnly; Secure; SameSite=Lax`, same-parent prod domain, `COOKIE_DOMAIN` omitted locally, `CsrfOriginGuard`, `RefreshSession` SHA-256 + family reuse detection), §16; `DESIGN.md` §6 (single-flight refresh interceptor, `credentials: 'include'`, BFF proxy); `ADR-06`, `ADR-07`. | **3 Concrete Gaps to Fix Before Coding:**<br>1. **BFF proxy cookie `Path` mismatch (NEW-3):** `nk_refresh` is set with `Path=/api/v1/auth` (`SYSTEM_DESIGN.md` §8), which **will NOT be sent** by browsers when Next.js preview/local BFF proxy calls `/api/proxy/auth/refresh` unless the proxy either matches `/api/v1/*` directly or rewrites `Set-Cookie` `Path`!<br>2. **Expired access token on logout (NEW-4):** Clarify `POST /auth/logout` does **not** require a valid `nk_access` JWT (must accept `nk_refresh` cookie directly so expired sessions can still be revoked and cleared). Also clarify `POST /auth/change-password` identifies current `familyId` so it revokes *other* sessions without logging out the active device.<br>3. **`X-CSRF-Token` ambiguity:** Marked *"optional"* in `SYSTEM_DESIGN.md` §8 and *"when configured"* in `DESIGN.md` §6 without specifying any issuing endpoint. Make strict `Origin`/`Referer` allowlist + `SameSite=Lax` the mandatory baseline and explicitly mark `X-CSRF-Token` deferred or define its contract. |

**Critical Summary:** **4 `RESOLVED`**, **1 `PARTIALLY RESOLVED` (`CRIT-5`)**.

---

## 3. High Issue Verification Table (`HIGH-1`–`HIGH-8`)

| ID | Original Issue | Status | Verification Evidence | Remaining Gap / Required Correction |
| --- | --- | --- | --- | --- |
| **HIGH-1** | Single `stripeRefundId`, no `refund.failed`, double-cancel race, post-start cancel | **PARTIALLY RESOLVED** | Dedicated `Refund` table (`SYSTEM_DESIGN.md` §5); atomic `updateMany` cancel guard (§12 step 3); out-of-tx `stripe.refunds.create()` with `idempotencyKey`; `charge.refunded` / `charge.refund.updated` / `refund.failed` (§11); `now >= startAt` customer cancel block (`ADR-08`); 15m Refund Retry Sweeper (§13). | **2 Concrete Gaps:**<br>1. **Webhook refund correlation before `stripeRefundId` write (NEW-5):** If `charge.refunded` arrives before the `stripe.refunds.create()` HTTP response persists `stripeRefundId`, matching by `stripeRefundId` fails! Specify passing `metadata: { refundId, bookingId }` to `stripe.refunds.create()` and matching fallback on `metadata.refundId`.<br>2. **Sweeper wording (§13):** Clarify Refund Retry Sweeper picks up **both** failed initial calls *and* rows stuck `PENDING` with `stripeRefundId IS NULL` and `updatedAt < now - 2m` (crash between tx commit & Stripe call). |
| **HIGH-2** | `America/Chicago` DST rules, overnight hours, slot step/alignment, buffer, advance window | **RESOLVED** | `SYSTEM_DESIGN.md` §5 (`Business` config columns: `slotIntervalMinutes`, `minLeadTimeMinutes`, `bufferMinutes`, `maxAdvanceDays`; `openTime < closeTime`), §9 (spring-forward skip, fall-back deterministic CDT resolution, trailing buffer overlap formula verified correct & asymmetric, identical write-time validation in `POST /bookings`); `REQUIREMENTS.md` §7.5, §12 (elapsed UTC hours note); `ADR-11`. | Minor: specify the exact library chosen (`Luxon` or `date-fns-tz`) during Phase 3 setup, and ensure DST fall-back `01:00–01:59` second occurrence doesn't confuse UI labels (e.g., show `1:30 AM CDT` / `1:30 AM CST` or skip duplicate ambiguous wall-clock times). |
| **HIGH-3** | Missing DTO schemas, booking double-click lockout, resume URL, `bookingNumber` race | **PARTIALLY RESOLVED** | PostgreSQL `booking_number_seq` (`SYSTEM_DESIGN.md` §4); `Idempotency-Key` + active-hold resume (§10 step 1); `POST /bookings/:id/checkout-session` (§7); `customer.id !== business.ownerId` check (`ADR-12`); paginated envelope & error envelope (§7). | **2 Gaps:**<br>1. **In-flight double-click window:** If Request #2 arrives with the same `Idempotency-Key` while Request #1 has committed `PENDING_PAYMENT` but not yet received `stripeCheckoutUrl` (`null`), specify returning `409 Conflict` / retry-shortly (do not return `checkoutUrl: null` or create a second booking).<br>2. **Field-level DTO contracts:** §7 still summarizes payloads inline rather than full OpenAPI/DTO request-response field examples (acceptable to finalize during Swagger-first Phase 3 Task #1, noted in `MEMORY.md`). |
| **HIGH-4** | Geoapify abuse, `:slug` consistency, review PII, magic-byte upload check, post-booking edit impacts | **PARTIALLY RESOLVED** | Public routes standardized on `:slug` (§7); `/location/autocomplete` throttled `20/min/IP` + `3–100` chars + short-TTL cache (§14); reviews return `firstName` + `lastInitial` only (§7); magic-byte upload check + `5 MB` + max `15` gallery images (§14); non-destructive hours/block edits with conflict warning (§7). | **2 Gaps:**<br>1. **Vercel BFF proxy `4.5 MB` body limit vs. `5 MB` upload cap:** In preview/local BFF proxy mode (`ADR-07`), Vercel serverless functions reject payloads > `4.5 MB`! Either upload directly to the backend API domain or document lower proxy limit / client-side compression.<br>2. **Deactivating last active service / user `isActive = false`:** Specify what happens when an owner with an `ACTIVE` business deactivates their last active service (warn / auto-pause) or when an owner account is disabled (`isActive = false`) while future `CONFIRMED` bookings exist. |
| **HIGH-5** | Ambiguous `COMPLETED`/`NO_SHOW` timing, stale unreviewed bookings, ownership error policy | **RESOLVED** | `COMPLETED >= booking.endAt`, `NO_SHOW >= booking.startAt + 15m`, auto-complete `+48h` post-`endAt` (`ADR-09`, `SYSTEM_DESIGN.md` §7, §10, §13; `REQUIREMENTS.md` §7.4 `FR-OWNER-10`); explicit `403` vs `404` policy (`SYSTEM_DESIGN.md` §7). | Note: verify `POST /bookings/:id/review` allows reviews for `autoCompleted = true` bookings (implied by `COMPLETED` status — confirmed consistent). |
| **HIGH-6** | Missing auth lifecycle, Connect, tax/fee, `$0.50` min charge, webhook amount check | **RESOLVED** *(code-level design; legal/accounting pre-prod blockers remain open)* | Full auth lifecycle + `AuthToken` model (`ADR-05`, `SYSTEM_DESIGN.md` §5, §7, §8); single Stripe account + Connect-adaptable schema (`ADR-01`); pluggable `PricingService` + `platformFeeCents = 0` + explicit tax-pending warning (`ADR-02`); `priceCents >= 50`; webhook `amount_total` & `currency` verification (`SYSTEM_DESIGN.md` §11). | Legal/accounting blockers (`ADR-01`, `ADR-02`) remain properly **open** before live payments. Also add explicit invariant note: `Payment.amountCents === Booking.totalCents`. |
| **HIGH-7** | Prisma `onDelete: Restrict`, raw SQL Haversine, `pg_trgm`, exact types, atomic ratings | **RESOLVED** | `SYSTEM_DESIGN.md` §4–5 specifies `onDelete: Restrict` on financial relations, `pg_trgm` GIN indexes, parameterized `$queryRaw` Haversine + bounding-box + matching `COUNT(*)`, exact scalar types (`Decimal(9,6)`, `Decimal(3,2)`, `Timestamptz(6)`, `VarChar` lengths), atomic rating recalculation (`REQUIREMENTS.md` §7.7). | Minor note: in PostgreSQL, `Booking` `UNIQUE (customerId, idempotencyKey)` allows multiple `NULL`s natively, so standard Prisma `@@unique` works (note partial index phrasing in §4 applies only if non-standard behavior desired). |
| **HIGH-8** | Render cold starts, pre-deploy migrations, graceful shutdown, `rawBody`, `/health` throttle | **RESOLVED** | `SYSTEM_DESIGN.md` §11 (`rawBody: true`, `1mb` `express.json()` limit), §17 (paid always-on Render in prod, `npx prisma migrate deploy` in Pre-Deploy command, `node dist/main` with `enableShutdownHooks()`, `@SkipThrottle()` on `/health` & `/webhooks/stripe`); `ADR-14`. | Minor: confirm single-instance assumption for `@nestjs/schedule` jobs is guarded by a DB advisory lock per job run (mentioned in §13 footnote — keep in Phase 3 checklist!). |

**High Summary:** **4 `RESOLVED`** (`HIGH-2`, `HIGH-5`, `HIGH-6`, `HIGH-7`, `HIGH-8` — wait, count accurately: **`HIGH-2`, `HIGH-5`, `HIGH-6`, `HIGH-7`, `HIGH-8` = 5 `RESOLVED`**, **`HIGH-1`, `HIGH-3`, `HIGH-4` = 3 `PARTIALLY RESOLVED`**!).

*(Correction check: `HIGH-1` Partially, `HIGH-2` Resolved, `HIGH-3` Partially, `HIGH-4` Partially, `HIGH-5` Resolved, `HIGH-6` Resolved, `HIGH-7` Resolved, `HIGH-8` Resolved → **5 Resolved, 3 Partially Resolved**!)*

---

## 4. Medium & Low Issue Verification (from `REVIEW_REPORT.md`)

| Original ID | Status | Notes / Verification |
| --- | --- | --- |
| **MED-1** (`§12` wrong cross-ref) | **RESOLVED** | `REQUIREMENTS.md` §10 now correctly points to `§13`, `ADR-01`, `MEMORY.md`. |
| **MED-2** (missing service reorder/image APIs & `nextAvailableSlot`) | **RESOLVED** | Added `PATCH /owner/services/reorder`, `POST`/`DELETE /owner/services/:serviceId/image`; `nextAvailableSlot` excluded (`ADR-13`). |
| **MED-3** (duplicate cover image field) | **RESOLVED** | `coverImageUrl`/`coverImagePublicId` removed from `Business`; `BusinessImage.isCover` partial unique index is single source of truth. |
| **MED-4** (register role whitelist, email lowercase, generic login error) | **RESOLVED** | Documented in `REQUIREMENTS.md` §7.1 & `SYSTEM_DESIGN.md` §7. |
| **MED-5** (`slug` collision & immutability) | **RESOLVED** | Collision-safe slug generation & immutable post-approval documented (`SYSTEM_DESIGN.md` §5, §7). |
| **MED-6** (unused `PaymentStatus.PROCESSING`) | **RESOLVED** | Removed cleanly from enum and state machine. |
| **MED-7** (service deactivated mid-checkout) | **RESOLVED** | Snapshot-backed `PENDING_PAYMENT` booking honored on payment confirmation (`REQUIREMENTS.md` §11 #6). |
| **MED-8** (`NotificationLog` dedupe & email list finalized) | **PARTIALLY RESOLVED** | MVP email list finalized (`ADR-13`). **Gap (NEW-8):** Unique `(bookingId, eventType, recipient)` constraint on `NotificationLog` **blocks sending a second `PAYMENT_FAILED` email** if a customer retries two declined cards in the same Checkout session! Scope unique dedupe only to single-shot events (or include `stripeEventId` / `providerEventId`!). |
| **LOW-1** (Greater Austin boundary) | **RESOLVED** *(minor config note)* | Greater Austin metro adopted (`ADR-13`). Exact bounding-box coordinates (`minLat/maxLat/minLng/maxLng`) should be recorded in backend config/env. |
| **LOW-2** (char caps & HTML escaping) | **RESOLVED** | `customerNotes` ≤ 500, `comment` ≤ 1000, HTML escaping required across Resend templates. |
| **LOW-3** (`dayOfWeek` numbering) | **RESOLVED** | Explicitly defined as `0 = Sunday … 6 = Saturday` everywhere. |
| **LOW-4** (minor doc contradictions) | **RESOLVED** | `COOKIE_DOMAIN=localhost` removed, `Server-Side Image Upload` diagram label fixed, `PrismaExceptionFilter` aligned, `{BOOKING_ID}`/`{CHECKOUT_SESSION_ID}` clarified, Swagger cookie + Bearer aligned. |
| **LOW-5** (tipping & min charge) | **RESOLVED** | Tipping out-of-scope (`ADR-13`), `priceCents >= 50` enforced, half-up rounding documented. |

---

## 5. ADR-01 Through ADR-16 Consistency Verification

| ADR | Approved Option Matches All Docs? | Legal/Tax Blocker Preserved? | Notes |
| --- | --- | --- | --- |
| **ADR-01** | **Pass** — Single Stripe platform account, Connect deferred, adaptable architecture | **Yes** (`ARCHITECTURE_DECISIONS.md`, `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `PROJECT_RULES.md`, `SKILL.md`, `MEMORY.md`, `TASKS.md`, `README.md`) | Live payments blocked |
| **ADR-02** | **Pass** — `0%` commission; tax **not** assumed zero/settled | **Yes** (same 8 docs) | Live payments blocked |
| **ADR-03** | **Pass** — `Business.ownerId @unique` | N/A | Consistent across ER diagram, schema, routes, UI |
| **ADR-04** | **Pass** — `DRAFT → PENDING_REVIEW → ACTIVE` manual approval | N/A | Consistent (clarify `isVerified` pairing, `NEW-7`) |
| **ADR-05** | **Pass** — Full auth lifecycle, non-blocking email verification | N/A | Consistent across `REQUIREMENTS.md`, `SYSTEM_DESIGN.md`, `DESIGN.md` |
| **ADR-06** | **Pass** — `15m` access JWT + rotating `RefreshSession` + reuse detection | N/A | Fix `logout` / `change-password` cookie notes (`NEW-4`) |
| **ADR-07** | **Pass** — Same-parent domain + CSRF (prod); BFF proxy (preview/local) | N/A | Fix `Path=/api/v1/auth` vs `/api/proxy/*` (`NEW-3`) + `4.5 MB` upload note |
| **ADR-08** | **Pass** — `12/24/48h` presets; no customer cancel at/after `startAt` | Yes (T&C tracked in `MEMORY.md`, `TASKS.md`) | Consistent |
| **ADR-09** | **Pass** — `COMPLETED >= endAt`, `NO_SHOW >= startAt + 15m`, `+48h` auto-complete | N/A | Consistent |
| **ADR-10** | **Pass** — Auto full refund on late payment conflict | Yes (tracked) | Consistent (minor `NEW-1` HTTP status polish) |
| **ADR-11** | **Pass** — Business-configurable (`15m`, `60m`, `0m`, `90d` defaults) | N/A | Consistent |
| **ADR-12** | **Pass** — Owners book other businesses; self-booking `403` | N/A | Consistent |
| **ADR-13** | **Pass** — `nextAvailableSlot` OUT; Welcome/Expired/Failed/Confirmed/Cancelled IN; Greater Austin; Tipping OUT | N/A | Consistent |
| **ADR-14** | **Pass** — Paid always-on Render (prod) + 5m sweeper; free tier dev-only | N/A | Consistent |
| **ADR-15** | **Pass** — All 6 hardening items reflected | N/A | Review 90d PII retention vs dispute window (`NEW-6`) |
| **ADR-16** | **Pass** — Tailwind CSS + Radix primitives + TanStack Query | N/A | Consistent across `DESIGN.md`, `PROJECT_RULES.md`, `SKILL.md`, `MEMORY.md`, `TASKS.md`, `README.md` |

---

## 6. Additional Mandatory Consistency Checks (Prompt §4)

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | All 16 ADRs approved with exact selected options | **PASS** | Verified in `ARCHITECTURE_DECISIONS.md` and synced docs |
| 2 | `ADR-01` & `ADR-02` retain legal/accounting pre-production blockers | **PASS** | Explicitly called out across all core docs |
| 3 | No doc implies Texas/Austin service tax is zero without validation | **PASS** | Explicitly states *do not assume tax is zero or settled* |
| 4 | Stripe Connect deferred & architecture adaptable | **PASS** | `StripeService`/`PaymentsService` isolation, decoupled `Payment`/`Refund` |
| 5 | No frontend redirect trusted as proof of payment | **PASS** | Verified in `REQUIREMENTS.md` §13, `SYSTEM_DESIGN.md` §11, `DESIGN.md` §2 |
| 6 | No live Stripe payments before legal/accounting validation | **PASS** | Explicit hard gate in `MEMORY.md`, `TASKS.md`, `PROJECT_RULES.md`, `SYSTEM_DESIGN.md` |
| 7 | Frozen technology stack unchanged | **PASS** | Identical across all docs (`ADR-16` adds approved frontend tooling) |
| 8 | Greater Austin remains initial market | **PASS** | Consistent across all docs |
| 9 | MVP exclusions consistent (incl. tipping & `nextAvailableSlot`) | **PASS** | Consistent across all docs |
| 10 | Root `Learning/.gitignore` kept; no `NearKart/.gitignore` | **PASS** | Verified on disk: `NearKart/.gitignore` absent; `Learning/.gitignore` present. *(Unrelated pre-existing `.gitignore` files remain untouched in `developer-portfolio/` and `.github/modernize/` as previously noted.)* |
| 11 | No contradictory/obsolete references across docs | **PASS WITH MINOR NOTES** | Automated scan confirmed no stale `COOKIE_DOMAIN=localhost`, `hashtext(`, `coverImageUrl`, or `PROCESSING` references. Minor newly found spec gaps listed in §7 (`NEW-1`–`NEW-8`). |
| 12 | 90-day webhook PII-redaction policy vs. audit & accounting retention | **FLAGGED (`NEW-6`)** | Financial records (`Booking`, `Payment`, `Refund`) remain permanent (`onDelete: Restrict`), and webhook audit metadata (`stripeEventId`, `eventType`, `processingStatus`, timestamps) is retained. **However**, since `maxAdvanceDays = 90` + card chargeback windows typically run **up to 120 days post-service**, redacting dispute-relevant payload fields at 90 days post-*event* may precede a chargeback window. Recommend verifying with legal/accounting whether to align retention to **180–210 days** or rely on Stripe as system-of-record for chargeback evidence. |

---

## 7. Newly Discovered Technical Issues & Exact Sections Requiring Correction (v1.2)

| ID | Severity | Issue | Exact Section to Update |
| --- | --- | --- | --- |
| **NEW-3** | **High** | `nk_refresh` cookie `Path=/api/v1/auth` breaks Next.js BFF proxy `/api/proxy/auth/refresh` unless rewritten or aligned | `SYSTEM_DESIGN.md` §8 & `DESIGN.md` §6 |
| **NEW-4** | **High** | `POST /auth/logout` must work when `nk_access` (`15m`) is expired (read `nk_refresh` directly); `POST /auth/change-password` must preserve current `familyId` | `SYSTEM_DESIGN.md` §7 & §8 |
| **NEW-5** | **High** | `charge.refunded` webhook matching fails if it arrives before `stripe.refunds.create()` writes `stripeRefundId` (pass `metadata: { refundId, bookingId }` to Stripe + fallback match); Refund Retry Sweeper must also catch `stripeRefundId IS NULL` stuck rows | `SYSTEM_DESIGN.md` §11, §12, §13 |
| **NEW-1** | **Medium** | `POST /bookings/:id/cancel` step 4 returns `409 Conflict` after step 3 already committed `CANCELLED_BY_CUSTOMER` if Stripe session already paid | `SYSTEM_DESIGN.md` §12 (step 3–4) |
| **NEW-8** | **Medium** | `NotificationLog` unique `(bookingId, eventType, recipient)` blocks sending a second `PAYMENT_FAILED` email when customer tries two declined cards | `SYSTEM_DESIGN.md` §4 & §5 (`NotificationLog`) |
| **NEW-6** | **Medium** | 90-day webhook PII redaction vs. `maxAdvanceDays=90` + 120-day chargeback window — confirm retention period with legal/accounting | `SYSTEM_DESIGN.md` §11, §13 & `MEMORY.md` |
| **NEW-9** | **Medium** | Vercel preview BFF proxy **4.5 MB** serverless body limit vs. **5 MB** image upload cap | `DESIGN.md` §6–7 & `SYSTEM_DESIGN.md` §14 |
| **NEW-10** | **Medium** | Clarify `X-CSRF-Token` (mandatory vs. deferred) & remove vague *"optional"* wording | `SYSTEM_DESIGN.md` §8 & `DESIGN.md` §6 |
| **NEW-11** | **Medium** | Clarify in-flight `Idempotency-Key` retry when `stripeCheckoutUrl` is still `null` (1–2s window) | `SYSTEM_DESIGN.md` §10 (step 1) |
| **NEW-7** | **Low** | Clarify whether manual approval sets `isVerified = true` alongside `status = ACTIVE`, and handling when owner disables last active service or account `isActive = false` | `SYSTEM_DESIGN.md` §5, §7 & `REQUIREMENTS.md` §7.4 |
| **NEW-2** | **Low** | Optional `buffered_end_at` generated column for `EXCLUDE USING gist`, exact Greater Austin metro bounding box coordinates, and `Payment.amountCents === Booking.totalCents` invariant note | `SYSTEM_DESIGN.md` §4, §5, §14 |

---

## 8. Remaining Legal, Accounting & Product Blockers

1. **Texas / Greater Austin Sales Tax (`ADR-02`)** — Pre-production blocker before live payments.
2. **Single-Account Stripe Payout, 1099-K & Money-Transmission Compliance (`ADR-01`)** — Pre-production blocker before live payments.
3. **Cancellation / Refund & Late-Payment T&C Disclosures (`ADR-08`, `ADR-10`)** — Review policy wording, DST elapsed-hours clarity, and non-returned Stripe processing fees.
4. **Webhook PII Retention Period (`NEW-6`)** — Confirm 90 days vs. 180–210 days relative to chargeback windows.
5. **Product Operational Details:** Production custom domains (`www.*` / `api.*`), verified Resend sender email, numeric KPI targets (`BG-1`–`BG-5`).

---

## 9. Final Verdict & Recommendation

> ### Verdict: **`CONDITIONALLY APPROVED`**
> **May development begin immediately?** **No — hold Phase 2 & Phase 3 start briefly for a quick v1.2 doc patch.**
>
> All strategic architecture decisions are solid and approved, and 4 of 5 Critical issues + 5 of 8 High issues are cleanly resolved. Before initializing Next.js/NestJS, apply the targeted v1.2 specification fixes in §7 — specifically **`CRIT-5` (`NEW-3`, `NEW-4`, `NEW-10`)**, **`NEW-5`**, **`NEW-1`**, **`NEW-8`**, **`NEW-9`**, and **`NEW-11`**.
>
> Once those focused edits are applied and verified (no ADR changes needed), **Phase 2 and Phase 3 development using Stripe test mode can safely begin** — while keeping **live Stripe payments strictly blocked** until legal/accounting validation for `ADR-01` and `ADR-02` is completed.

### Restrictions Verified
- Only `docs/REVIEW_REPORT_V1_1.md` was created; no existing docs (including `docs/REVIEW_REPORT.md`) were modified.
- No applications initialized, no code written, no packages installed, no DB migrations created, no external services configured, no commits/pushes performed.
- Current project phase remains **Documentation & Architecture Refinement – In Progress**.
