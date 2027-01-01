# NearKart — Product & Software Requirements Specification

> **Document Status:** Updated v1.3 — Unified JSON API Response (`ADR-17`) & JSON Token Auth (`ADR-18`) · **Pending Code Refactor Approval**  
> **Last Updated:** 2026-12-31  
> **Product Positioning:** Discover, Compare & Book Local Beauty and Wellness Services  
> **Initial Market:** Greater Austin Metro Area, Texas, USA  
> **Currency:** USD (`$`, persisted in integer cents)  
> **Primary Timezone:** `America/Chicago`

> [!CAUTION]
> **Pre-Production Blocker (`ADR-01` & `ADR-02`):** Live payments **must not** be enabled until professional legal and accounting validation confirms Texas/Austin sales-tax obligations and single-account payment/payout/1099-K compliance.

---

## 1. Product Overview

**NearKart** is a local beauty and wellness marketplace connecting customers across the **Greater Austin metro area** (Austin, TX and surrounding metro cities) with salons, barbershops, spas, nail studios, skincare clinics, and holistic wellness practitioners. Customers discover nearby providers, compare services, pricing, ratings, and policies in one place, book appointments online, and pay securely via Stripe Checkout. Business owners list their business (manually reviewed and approved by NearKart before going live), manage services and scheduling rules, accept paid bookings, and manage cancellations/completions.

### Product Pillars
1. **Discover** — Search by service, category, keyword, and Greater Austin location with distance sorting (miles).
2. **Compare** — Side-by-side visibility into prices, durations, ratings, reviews, hours, photos, and cancellation terms.
3. **Book** — Real-time slot availability, instant checkout via Stripe, automated email confirmations, and self-service booking management.

---

## 2. Problem Statement

Booking beauty and wellness services locally remains fragmented and inconvenient:
- **For customers:** Prices, durations, and real-time availability are scattered across Instagram pages, phone calls, outdated websites, and DM threads. Comparing options across neighborhoods requires significant effort, and many providers lack transparent cancellation policies or reliable online payments.
- **For local business owners:** Small studios and independent professionals lose bookings to missed calls and slow DM replies, struggle with no-shows, and lack affordable, unified tools for online discovery, scheduling, and upfront payment collection.

---

## 3. Business Goals

| Goal ID | Goal | Initial Success Metric (MVP Post-Launch Target — TBD) |
| --- | --- | --- |
| BG-1 | Launch a trusted local marketplace in Greater Austin, TX | Onboard initial cohort of manually approved Austin-area businesses |
| BG-2 | Deliver fast, frictionless discovery-to-booking | Search → Checkout initiation in ≤ 4 steps |
| BG-3 | Eliminate double bookings & payment mismatches | 0 confirmed double bookings; 100% webhook-reconciled payment records |
| BG-4 | Reduce no-shows through upfront payment & notifications | 100% of confirmed bookings backed by verified payment & confirmation email |
| BG-5 | Establish a clean foundation for future scale | Architecture cleanly supports Phase 5 Admin Portal, Stripe Connect & future cities |

> *Note: Specific numeric KPI targets (provider count, GMV, conversion rate) remain TBD pending product owner confirmation.*

---

## 4. Target Audience

### Primary — Customers (Greater Austin, TX)
- Working professionals, students, and residents seeking convenient, reliable hair, nail, skincare, grooming, massage, and wellness services with transparent pricing, verified reviews, and instant online booking.

### Secondary — Local Beauty & Wellness Businesses (Greater Austin, TX)
- Independent stylists, barbers, estheticians, massage therapists, and small-to-medium studios/spas operating in Greater Austin seeking online discovery, configurable scheduling, and upfront payment collection.

### Future — Platform Administrators (Phase 5)
- Internal NearKart operations team responsible for business verification UI, category management, moderation, disputes, and monitoring. *(Until Phase 5, manual business approvals are performed by NearKart operators via controlled DB/CLI procedure.)*

---

## 5. User Roles & Permissions

### 5.1 MVP Roles

| Role | Code Enum | Description | Key Capabilities |
| --- | --- | --- | --- |
| **Customer** | `CUSTOMER` | Registered end user booking services | Browse/search; book & pay for services; view/cancel own bookings (before `startAt`); leave reviews on completed bookings; manage profile & password |
| **Business Owner** | `BUSINESS_OWNER` | Owner/operator of **one** local business (`ownerId @unique`, `ADR-03`) | Create/manage own business profile (submit for review, pause/resume once approved), gallery, services, hours, blocked times, scheduling settings & cancellation preset; manage incoming bookings; **also book services & write reviews at OTHER businesses** (never their own business, `ADR-12`) |

> *Guest (Unauthenticated) access:* Guests may browse the homepage, search/filter businesses, view business profiles, services, reviews, and inspect available time slots. Authentication is required to initiate a booking, complete checkout, post reviews, or access dashboards.

### 5.2 Reserved Future Role (Out of MVP Scope)

| Role | Code Enum | Notes |
| --- | --- | --- |
| **Admin** | `ADMIN` | Reserved in database enum for Phase 5. Self-registration as `ADMIN` is strictly forbidden. Admin UI (`fullstack/admin/`) is not built in MVP. |

### 5.3 Role & Ownership Rules
- One `BUSINESS_OWNER` owns **at most one** business in MVP (`ADR-03`).
- A `BUSINESS_OWNER` may only view and mutate their own business, images, services, hours, blocked times, and bookings tied to their business.
- Dual-role rule (`ADR-12`): A `BUSINESS_OWNER` may book and review **other** `ACTIVE` businesses as a customer, but is strictly blocked (`403 Forbidden`) from booking or reviewing their own business.
- A `CUSTOMER` may only view, cancel, or review their own bookings.

---

## 6. Beauty & Wellness Categories (MVP Seed Set)

| # | Category Name | Slug | Examples |
| --- | --- | --- | --- |
| 1 | Hair Salon & Styling | `hair-salon-styling` | Haircuts, blowouts, coloring, balayage, treatments |
| 2 | Barber Shop & Grooming | `barber-shop-grooming` | Classic cuts, fades, beard trims, hot towel shaves |
| 3 | Nail Care & Manicure | `nail-care-manicure` | Manicures, pedicures, gel polish, nail art |
| 4 | Skincare & Facials | `skincare-facials` | Deep cleansing facials, peels, hydrating treatments |
| 5 | Massage & Bodywork | `massage-bodywork` | Swedish, deep tissue, sports, prenatal massage |
| 6 | Spa & Wellness | `spa-wellness` | Day spa packages, body scrubs, saunas, hydrotherapy |
| 7 | Brows & Lashes | `brows-lashes` | Brow shaping/lamination, tinting, lash lifts/extensions |
| 8 | Makeup & Bridal | `makeup-bridal` | Event makeup, bridal trials, glam sessions |
| 9 | Waxing & Hair Removal | `waxing-hair-removal` | Waxing, sugaring, threading |
| 10 | Holistic & Wellness Therapy | `holistic-wellness-therapy` | Aromatherapy, reflexology, sound baths, breathwork |

---

## 7. Functional Requirements

### 7.1 Authentication & User Profile (`FR-AUTH`, aligned with `ADR-05`, `ADR-06`, `ADR-17`, `ADR-18`)
- **FR-AUTH-01:** Users can register as `CUSTOMER` or `BUSINESS_OWNER` (never `ADMIN`) with email (normalized lowercase/trimmed), password, first name, and last name. Registration returns the unified JSON envelope (`ADR-17`) containing `accessToken`, `refreshToken`, `tokenType: "Bearer"`, `expiresIn: 900`, and `user`.
- **FR-AUTH-02:** Passwords require ≥ 8 characters (recommended mix of letters and digits/symbols, max 128 chars) and are hashed with `bcrypt` (cost 12).
- **FR-AUTH-03:** Sign-in returns a short-lived access JWT (`15m` / `900s`) and a rotating opaque DB-backed refresh token in the **unified JSON response body** for both Web and future Mobile clients (`ADR-18`). Clients send `Authorization: Bearer <accessToken>` on protected endpoints (no backend auth cookies).
- **FR-AUTH-04:** Sign-out (`@Public() POST /auth/logout`) accepts `{ refreshToken }` in the JSON body, revokes the current refresh session family even when the `15m` access token is expired, and instructs clients to clear local tokens. Users can also sign out of all sessions (`POST /auth/logout-all`).
- **FR-AUTH-05:** Refresh token rotation (`POST /auth/refresh` with `{ refreshToken }`) detects token replay/reuse and immediately revokes the entire session family.
- **FR-AUTH-06:** **Email Verification** — Single-use 6-digit numeric OTP (`15m` TTL, `60s` resend cooldown, max `5` failed attempts, always CSPRNG `crypto.randomInt` preserving leading zeros, hashed with HMAC-SHA256 + dedicated backend-only `OTP_HASH_SECRET`, constant-time compare) sent via **Gmail SMTP + Nodemailer** (`User.emailVerified`, `ADR-19`). Never store plaintext OTPs or auto-verify accounts. Users can resend verification OTP. Unverified users see a reminder banner (not hard-blocked from booking in MVP per `ADR-05` Option A). `User.emailVerified` is independent from `Business.isVerified` (set `true` upon manual NearKart operator approval of a business, `NEW-7`).
- **FR-AUTH-07:** **Forgot / Reset Password** — Users can request a password reset email and set a new password using a single-use, time-limited (`1h`) hashed token. Resetting invalidates all existing refresh sessions.
- **FR-AUTH-08:** **Change Password** — Authenticated users can change their password after verifying their current password; **all other** refresh session families are revoked while the current device's session is rotated and returned in JSON when a matching `refreshToken` is supplied (otherwise all sessions are revoked).
- **FR-AUTH-09:** Authenticated users can fetch and update their profile (`firstName`, `lastName`, `phone`, Cloudinary avatar).
- **FR-AUTH-10:** Duplicate email registration returns `409 Conflict`. Inactive/disabled accounts (`User.isActive = false`) cannot sign in, refresh tokens, or perform protected actions; if an owner account becomes inactive, their business stops appearing publicly and cannot accept new bookings while existing `CONFIRMED` bookings are preserved intact (`HIGH-4`).

### 7.2 Business Discovery & Search (`FR-DISC`, aligned with `ADR-13`)
- **FR-DISC-01:** Public users browse featured categories and `ACTIVE` Greater Austin businesses on the landing page.
- **FR-DISC-02:** Keyword search matches business name, service name, and description.
- **FR-DISC-03:** Filters: category, price range (matches businesses with at least one active service in `[minPrice, maxPrice]`), minimum rating, and location/radius in **miles** (Geoapify autocomplete biased to Greater Austin metro).
- **FR-DISC-04:** Sort options: relevance (exact name match → service match → rating → review count), distance (when location provided), rating (high to low), starting price (low to high).
- **FR-DISC-05:** Search results are paginated.
- **FR-DISC-06:** Only `ACTIVE` businesses appear in public discovery and search.
- **FR-DISC-07:** Search cards show photo, name, categories, rating, review count, distance (if location set), starting price, and key service highlights. *(Note: `nextAvailableSlot` on search cards is **OUT of MVP** per `ADR-13`.)*

### 7.3 Business Profile & Comparison (`FR-BIZ-VIEW`)
- **FR-BIZ-VIEW-01:** Public business profile displays name, description, categories, address, map preview/coordinates, contact info, photo gallery, weekly operating hours (`America/Chicago`), cancellation preset (`12/24/48h`), grouped active services (name, duration, USD price, optional image), average rating, and customer reviews (displaying `firstName` + last initial only — no email/phone).
- **FR-BIZ-VIEW-02:** Users inspect real-time slots by selecting a service and date on the booking page or profile flow.

### 7.4 Business Owner Management (`FR-OWNER`, aligned with `ADR-03`, `ADR-04`, `ADR-08`, `ADR-09`, `ADR-11`)
- **FR-OWNER-01:** A `BUSINESS_OWNER` creates and edits **one** business profile (`name`, `description`, `categories`, `phone`, `email`, Greater Austin address geocoded via Geoapify). New businesses default to `DRAFT`.
- **FR-OWNER-02:** **Manual Approval Workflow (`ADR-04`, `NEW-7`):** Once the readiness checklist is complete (geocoded Greater Austin address, ≥ 1 active service, weekly operating hours), the owner submits the business (`DRAFT → PENDING_REVIEW`). NearKart operators manually approve and atomically set `status = ACTIVE` **and** `isVerified = true` until Phase 5 Admin UI launches. Approved owners may toggle `ACTIVE ↔ PAUSED` (resuming requires `≥ 1` active service and `owner.isActive = true`).
- **FR-OWNER-03:** Owners upload, reorder, set cover, and delete gallery images (Cloudinary; JPEG/PNG/WebP magic-byte validated, **max `4 MB`** across frontend, BFF proxy, backend, and Cloudinary to stay safely under Vercel's `4.5 MB` serverless limit, max 15 gallery images per business, `NEW-9`).
- **FR-OWNER-04:** Owners create, edit, soft-deactivate, reorder, and manage optional images (max `4 MB`) for services (`priceCents >= 50`, `durationMinutes` between `15` and `480`, USD). Deactivating the **last active service** of an `ACTIVE` business automatically transitions the business to `PAUSED` with a warning while preserving existing `CONFIRMED` bookings (`HIGH-4`).
- **FR-OWNER-05:** Owners configure weekly operating hours per day (`dayOfWeek`: `0 = Sunday … 6 = Saturday`, `openTime < closeTime` same-day in `America/Chicago`, or closed).
- **FR-OWNER-06:** Owners configure **scheduling parameters (`ADR-11`)**:
  - `slotIntervalMinutes` (`15`, `30`, or `60`; default `15`)
  - `minLeadTimeMinutes` (default `60`)
  - `bufferMinutes` (default `0`, applied after each appointment)
  - `maxAdvanceDays` (default `90`)
- **FR-OWNER-07:** Owners select a **cancellation window preset (`ADR-08`)**: `12`, `24`, or `48` hours (default `24`). Changes apply only to **new** bookings.
- **FR-OWNER-08:** Owners create and remove blocked time ranges (holidays, breaks, PTO). Editing hours or adding blocked times **does not** auto-cancel existing `CONFIRMED` bookings — the system warns the owner of conflicting bookings.
- **FR-OWNER-09:** Owners view incoming bookings filtered by status and date range.
- **FR-OWNER-10:** Booking status actions (`ADR-09`):
  - Mark `COMPLETED` only when `now >= booking.endAt`.
  - Mark `NO_SHOW` only when `now >= booking.startAt + 15 minutes`.
  - Cancel any booking prior to `COMPLETED` (always triggers **100% refund**).
  - Unactioned `CONFIRMED` bookings are **auto-completed 48 hours after `booking.endAt`**.

### 7.5 Availability Calculation (`FR-AVAIL`, aligned with `ADR-11`)
- **FR-AVAIL-01:** Backend computes available start slots for an `ACTIVE` business, active `serviceId`, and `date` (`YYYY-MM-DD` in `America/Chicago`) within `[today, today + maxAdvanceDays]`.
- **FR-AVAIL-02:** Slot generation uses the business's `slotIntervalMinutes`, `minLeadTimeMinutes`, `bufferMinutes`, and `maxAdvanceDays`.
- **FR-AVAIL-03:** Excludes closed days, times outside `[openTime, closeTime)`, `BusinessBlockedTime` overlaps, `CONFIRMED` booking overlaps (including `bufferMinutes`), non-expired `PENDING_PAYMENT` hold overlaps (including `bufferMinutes`), and timestamps `< now + minLeadTimeMinutes`.
- **FR-AVAIL-04:** Properly handles `America/Chicago` CST/CDT transitions (skipping nonexistent spring-forward times; resolving fall-back ambiguous times deterministically).
- **FR-AVAIL-05:** `POST /bookings` re-validates slot alignment, lead time, advance window, hours, blocks, and overlaps identically server-side.

### 7.6 Booking & Checkout (`FR-BOOK`, aligned with `ADR-08`, `ADR-10`, `ADR-12`, `ADR-15`)
- **FR-BOOK-01:** Authenticated `CUSTOMER` or `BUSINESS_OWNER` (for *another* business only — never own business) selects a single active service (MVP) and available slot.
- **FR-BOOK-02:** Optional `customerNotes` (max 500 chars, plain-text sanitized/escaped).
- **FR-BOOK-03:** Backend validates availability under a **64-bit per-business PostgreSQL advisory lock**, calculates totals authoritatively from DB records, stores immutable snapshots (`serviceNameSnapshot`, `serviceDurationMinutesSnapshot`, `cancellationHoursSnapshot`, `subtotalCents`, `taxCents`, `platformFeeCents`, `totalCents`, `currency`), creates `Booking` (`PENDING_PAYMENT`, `expiresAt = now + 30 min`) + `Payment` (`PENDING`), and creates a Stripe Checkout Session.
- **FR-BOOK-04:** Supports client `Idempotency-Key` / active-hold resume: completed holds return existing `checkoutUrl`; in-flight requests where `stripeCheckoutUrl` is still `null` return `409 Conflict` (`CHECKOUT_IN_PROGRESS`, `Retry-After: 2`) without creating duplicate Checkout Sessions (`NEW-11`).
- **FR-BOOK-05:** Double booking of overlapping time slots is prevented via advisory lock + PostgreSQL `btree_gist` `EXCLUDE` constraint on `CONFIRMED` bookings.
- **FR-BOOK-06:** Returning to `success_url` displays a verifying screen until the backend confirms payment: from the signed Stripe webhook or, when that is late or missing, by reading the paid Checkout Session from Stripe with the same amount, currency and status checks. Never trusts frontend redirect as confirmation.
- **FR-BOOK-07:** Scheduled orphan-hold cleanup expires stale `PENDING_PAYMENT` bookings past `expiresAt + grace` after checking Stripe session state.
- **FR-BOOK-08:** Bookings receive a unique race-safe reference (`NK-YYYY-XXXXXX` via PostgreSQL sequence) visible in both dashboards.

### 7.7 Reviews & Ratings (`FR-REV`)
- **FR-REV-01:** Only the booking's customer (`customerId !== business.ownerId`) may submit **one** review (1–5 star rating + optional comment ≤ 1000 chars) for a `COMPLETED` booking.
- **FR-REV-02:** `Business.averageRating` (`Decimal(3,2)`) and `Business.reviewCount` are recalculated atomically inside the same transaction as review creation or visibility updates.

### 7.8 Notifications (`FR-NOTIF`, aligned with `ADR-13`)
- **FR-NOTIF-01:** Transactional emails sent via **Gmail SMTP + Nodemailer** (`EMAIL_DELIVERY_ENABLED` gated, `ADR-19`) (**all IN for MVP**):
  - Welcome email on registration
  - Email verification link
  - Password recovery 6-digit OTP (no reset link/token emailed, `15m` TTL, single-use, `NK-21`)
  - Password reset successful confirmation email (`NK-21`)
  - Booking confirmed (to **customer AND business owner**) once webhook succeeds
  - Booking cancelled + refund status/amount (to **customer AND business owner**)
  - Payment failed notification (to customer)
  - Booking expired notification (to customer)
  - Late-payment automatic full-refund notification (to customer + ops log/alert)
- **FR-NOTIF-02:** All attempts logged in `NotificationLog` with unique `(eventType, recipient, sourceEventId)` deduplication so duplicate webhook deliveries never resend the same email while distinct `PAYMENT_FAILED` attempts (different Stripe event IDs) notify appropriately (`NEW-8`). User-supplied text HTML-escaped in templates. Email failure **never** rolls back a booking or payment transition.

---

## 8. Non-Functional Requirements

| Category | Requirement |
| --- | --- |
| **Performance** | Public discovery/search p95 < 500 ms (indexed DB queries, `pg_trgm` text search, bounding-box + Haversine SQL, paginated); Cloudinary CDN transforms |
| **Scalability** | Stateless NestJS API compatible with horizontal scaling on Render; Neon pooled `DATABASE_URL` |
| **Reliability** | Always-on paid Render instance in production (`ADR-14`); two-step idempotent Stripe webhook processing; atomic cancellation/refund guards; scheduled orphan-hold & auto-complete jobs |
| **Availability** | Target ≥ 99.5% uptime in production (requires paid always-on Render tier + Neon production branch; free tiers are dev-only) |
| **Security** | HTTPS; bcrypt (cost 12); `15m` access JWT + rotating opaque SHA-256-hashed refresh tokens with reuse detection; unified JSON token delivery + strict `Authorization: Bearer` backend auth (no backend cookies, `ADR-18`); Web Option W1 holds the access token in JS memory and the refresh token in an encrypted `HttpOnly` Next.js cookie, so sessions survive a reload (never `localStorage`/`sessionStorage`/`IndexedDB`); future mobile uses iOS Keychain / Android Keystore (never `AsyncStorage`); raw-body Stripe signature verification; RBAC + ownership guards; Helmet; strict `ALLOWED_ORIGINS` CORS; rate limiting; magic-byte upload checks (**≤ 4 MB**) |
| **Privacy & Compliance** | No raw card data on NearKart servers; webhook PII payload redaction configurable (`WEBHOOK_PAYLOAD_RETENTION_DAYS=90`, subject to pre-production legal/accounting confirmation against chargeback windows, `NEW-6`); minimal public review PII (`firstName` + last initial) |
| **Accessibility** | WCAG 2.1 AA (Radix-based accessible primitives, semantic HTML, keyboard focus, contrast, ARIA labels) |
| **SEO** | SSR/ISR metadata-rich public pages, Open Graph tags, JSON-LD `LocalBusiness`, clean immutable slugs |
| **Localization Readiness** | UTC instants (`TIMESTAMPTZ`), IANA timezone per business (`America/Chicago` default), USD integer cents |
| **Observability** | Structured JSON logs, `StripeWebhookEvent`, `NotificationLog`, `Refund` audit trail, `@SkipThrottle()` health check (`GET /api/v1/health`) |
| **Maintainability** | TypeScript strict mode (`strict: true`, no `any`), modular monolith, Swagger OpenAPI kept synchronized |

---

## 9. MVP Scope

Included in MVP:
- Public landing, categories, Greater Austin search/filter/sort (distance in miles, price range, rating, keyword — **no** `nextAvailableSlot` on search cards)
- Business profile pages (gallery, hours in `America/Chicago`, cancellation preset, grouped services, reviews)
- Full auth lifecycle (`CUSTOMER` & `BUSINESS_OWNER`): register, login, logout, logout-all, refresh rotation, forgot/reset/change password, email verification
- Dual-role booking support (owners may book *other* businesses; self-booking blocked)
- Owner portal: onboarding checklist + manual approval submission, pause/resume, gallery CRUD (max 15 images), services CRUD/reorder/image, weekly hours, blocked times, configurable scheduling rules & cancellation preset (`12/24/48h`), incoming bookings, complete/no-show/cancel actions
- Real-time DST-safe slot engine & transactional booking creation (`64-bit` advisory lock + `EXCLUDE` constraint + orphan sweeper)
- Single-account Stripe Checkout + Stripe Webhooks (pending legal/accounting validation before live payments!) + late-payment auto-refund + atomic refunds
- Complete transactional email suite via Gmail SMTP + Nodemailer (welcome, verify, reset, confirmed, cancelled, payment failed, expired, late-payment refund)
- Auto-complete job (`48h` after `endAt`)
- Customer dashboard & reviews
- Swagger API documentation

---

## 10. Out-of-Scope Features (MVP)

Explicitly deferred from MVP:
- Admin dashboard & verification UI (`fullstack/admin/` — Phase 5)
- **Stripe Connect** automated payouts (deferred — see `§13`, `ADR-01`, `MEMORY.md`; architecture kept adaptable)
- Platform commission fees (`0%` in MVP — see `ADR-02`)
- **Tipping / gratuities** (`ADR-13`)
- **`nextAvailableSlot`** on search result cards (`ADR-13`)
- Multi-staff / per-stylist calendars & resource assignment
- Multi-service cart / bundled appointment checkout
- Multi-location businesses per owner (`ownerId @unique` in MVP — `ADR-03`)
- Promo codes, coupons, gift cards, loyalty points, memberships
- In-app real-time chat, SMS, push notifications, native mobile apps
- Multi-city / multi-currency rollout outside Greater Austin, TX
- Recurring appointments & automated waitlist
- Overnight operating hours (`closeTime <= openTime`)

---

## 11. Booking Requirements

1. **Single-Service Per Booking (MVP):** Reserves `[startAt, endAt)` plus business `bufferMinutes` trailing buffer for overlap checks.
2. **Backend-Calculated End Time & Pricing:** `endAt = startAt + service.durationMinutes`. All amounts calculated solely server-side in integer cents (`priceCents >= 50`).
3. **Concurrency Safety:** 64-bit per-business PostgreSQL advisory lock + `btree_gist` `EXCLUDE` constraint on `CONFIRMED` bookings.
4. **Booking Hold Window:** `PENDING_PAYMENT` holds expire at `expiresAt = now + 30 min` (matching Stripe Checkout minimum expiration). Cleaned by both `checkout.session.expired` webhook and 5-minute scheduled sweeper.
5. **Immutable Snapshots & Reference:** Unique `bookingNumber` (`NK-YYYY-XXXXXX` via PostgreSQL sequence) + immutable snapshots of service name, duration, cancellation window, and full price breakdown.
6. **Deactivated Service Mid-Checkout:** If an owner deactivates a service while a booking is `PENDING_PAYMENT`, payment confirmation honors the existing snapshot-backed booking.
7. **Timezone Consistency:** UTC `TIMESTAMPTZ` in DB; `America/Chicago` display & local schedule evaluation.
8. **Auto-Complete (`ADR-09`):** `CONFIRMED` bookings auto-transition to `COMPLETED` `48 hours` after `endAt` unless cancelled or marked `NO_SHOW`.

---

## 12. Cancellation & Refund Requirements (`ADR-08`, `ADR-10`)

| Initiator | Timing | Booking Status | Refund Behavior |
| --- | --- | --- | --- |
| Customer | `now < startAt` AND `>= cancellationHours` (`12/24/48h` snapshot) before `startAt` | `CANCELLED_BY_CUSTOMER` | **100% full refund** via Stripe |
| Customer | `now < startAt` AND `< cancellationHours` before `startAt` | `CANCELLED_BY_CUSTOMER` | **0% refund** (clear warning before confirming) |
| Customer | `now >= startAt` | *Blocked (`400`/`409`)* | Customer cannot cancel after booking start |
| Business Owner | Any time before `COMPLETED` / `NO_SHOW` | `CANCELLED_BY_BUSINESS` | **100% full refund** via Stripe |
| Late Payment Conflict | Stripe confirms payment after `EXPIRED` or `CANCELLED_BY_CUSTOMER` | Remains `EXPIRED` / `CANCELLED_BY_CUSTOMER` | **Automatic 100% full refund** (`LATE_PAYMENT_CONFLICT`) + email + alert |
| Unpaid / Expired | Hold/session expires | `EXPIRED` | No charge captured |
| Customer No-Show | Owner marks at/after `startAt + 15 min` | `NO_SHOW` | **0% refund** |

- `cancellationHours` cutoff uses exact elapsed UTC hours (`(startAt - now) / 3600s >= cancellationHoursSnapshot`). Disclose clearly around DST transitions.
- Cancellations execute atomically via conditional DB update before invoking `stripe.refunds.create()` outside DB transactions with idempotency keys.
- Refund lifecycle tracked in `Refund` table (`PENDING`, `SUCCEEDED`, `FAILED`) and finalized via `charge.refunded` / `charge.refund.updated` / `refund.failed` webhooks.

---

## 13. Payment Requirements (`ADR-01`, `ADR-02`, `ADR-10`, `ADR-15`)

> [!IMPORTANT]
> **Pre-Production Legal & Accounting Blocker:** Do not enable Stripe live mode (`sk_live_*`) until Texas/Austin sales-tax treatment and single-account payout/1099-K/money-transmitter compliance are professionally validated.

1. **Single Platform Account (MVP):** Stripe-hosted Checkout (`usd`, integer cents); Stripe Connect deferred but architecture kept adaptable.
2. **Commission & Tax:** No platform commission in MVP (`platformFeeCents = 0`). Sales tax treatment is **pending professional validation** — do **not** assume zero tax liability.
3. **Minimum Charge:** Enforce `Service.priceCents >= 50` (`$0.50 USD`) for Stripe card Checkout.
4. **Backend Price Authority:** Client sends only `businessId`, `serviceId`, `startAt`, optional `customerNotes`, and optional `Idempotency-Key`.
5. **Never Trust Frontend Redirect:** Only verified **`checkout.session.completed`** (`payment_status === 'paid'`) confirms payment, after verifying `amount_total === payment.amountCents` and `currency === payment.currency`. `payment_intent.succeeded` is ignored for Checkout flows.
6. **Raw-Body Signature Verification:** Verify `Stripe-Signature` on `POST /api/v1/webhooks/stripe` using raw unparsed body and `STRIPE_WEBHOOK_SECRET`. Invalid signature → `400 Bad Request`.
7. **Two-Step Idempotency:** Commit/claim `StripeWebhookEvent` outside the domain transaction so `FAILED` logs/retries survive rollbacks.
8. **Late-Payment Protection:** Automatic full refund if payment succeeds for an `EXPIRED` or `CANCELLED_BY_CUSTOMER` booking.
9. **No Tipping in MVP:** Gratuities explicitly excluded (`ADR-13`).

---

## 14. Security Requirements

- HTTPS enforced in production; Helmet security headers; strict CORS allowlist driven by `FRONTEND_URL`.
- `bcrypt` (cost 12); `15m` access JWT + rotating SHA-256-hashed refresh token stored in `RefreshSession` with reuse detection.
- **API Contract (`ADR-17`):** Unified JSON response envelope (`success`, `status`, `message`, `data`, optional `errors[]`, `timestamp`), JSON `status` matching actual HTTP status, pagination inside `data` (`items`, `page`, `limit`, `total`, `totalPages`), and empty body for `HTTP 204 No Content`.
- **Auth Transport (`ADR-18` — Option W1 Selected):** Both Web and future Mobile receive `accessToken` (`15m` JWT) and opaque `refreshToken` in JSON and authenticate exclusively via `Authorization: Bearer <accessToken>` (zero backend cookies, zero fallback). On the Web, Next.js keeps the refresh token in an encrypted `HttpOnly` cookie and the browser holds only the access token, in JS memory (never `localStorage`/`sessionStorage`/`IndexedDB`); the session is restored after a reload. Mobile uses iOS Keychain / Android Keystore (never `AsyncStorage`).
- **CORS & CSRF:** Strict `ALLOWED_ORIGINS` CORS allowlist (no wildcard `*`, `Authorization` allowed header) and `Helmet`. Cookie-based CSRF does not apply to the pure Bearer NestJS backend.
- Single-use hashed tokens for email verification and password reset.
- Strict server-side DTO validation (`whitelist`, `forbidNonWhitelisted`, `transform`), `@IsIn` role whitelisting on register (never `ADMIN`).
- Ownership checks on every non-public resource (consistent `403`/`404` policy).
- Image upload magic-byte verification (JPEG/PNG/WebP, **max `4 MB`**, max 15 gallery images per business, `NEW-9`).
- Dedicated rate limiting on `/auth/*`, `POST /bookings`, and `/location/autocomplete` (Geoapify quota protection); `/health` excluded via `@SkipThrottle()`.
- Secrets solely in validated env vars; parameterized queries for all Prisma and `$queryRaw` SQL; HTML escaping for user content in SMTP email templates; HMAC-SHA256 OTP hashing with backend-only `OTP_HASH_SECRET`.

---

## 15. Acceptance Criteria (MVP Release Gate)

### Discovery, Profiles & Onboarding
- [ ] Guests search Greater Austin businesses (miles, price range, rating, keyword) with pagination; no `nextAvailableSlot` required on search cards.
- [ ] Only `ACTIVE` businesses appear publicly; new businesses start as `DRAFT` and require readiness checklist + manual approval before going `ACTIVE`.
- [ ] One owner cannot create a second business (`ownerId @unique` → `409 Conflict`).
- [ ] Reviews expose only `firstName` + last initial (never email/phone).

### Auth, Security & Isolation
- [ ] Users cannot self-register as `ADMIN`; emails normalized lowercase.
- [ ] Full auth lifecycle works: register, login, access refresh with rotation, refresh-token reuse revokes family, logout, logout-all, forgot/reset/change password, email verification.
- [ ] Unified JSON response format (`ADR-17`) matches actual HTTP status across all endpoints, pagination uses `data.{items,page,limit,total,totalPages}`, and `204` has empty body.
- [ ] Both Web and Mobile receive JSON `accessToken` + opaque `refreshToken` (`ADR-18`) and authenticate exclusively via `Authorization: Bearer` (zero backend cookie fallback).
- [ ] Web never stores `refreshToken` in `localStorage`/`sessionStorage`/`IndexedDB`; XSS risks and BFF cookie CSRF rules (if W1 selected) are enforced.
- [ ] Strict `ALLOWED_ORIGINS` CORS blocks untrusted origins; backend requires no cookie-based CSRF guard for Bearer requests.
- [ ] Owners cannot read/mutate another owner's business, images, services, hours, blocked times, or bookings.
- [ ] Owners can book *other* businesses but receive `403 Forbidden` when attempting to book/review their own business.

### Availability, Booking & Payments
- [ ] Availability respects business-configurable `slotIntervalMinutes`, `minLeadTimeMinutes`, `bufferMinutes`, `maxAdvanceDays`, hours, blocks, confirmed bookings, and active holds in `America/Chicago`.
- [ ] DST spring-forward and fall-back boundary unit tests pass.
- [ ] Misaligned `startAt` or out-of-window bookings are rejected server-side (`400 Bad Request`).
- [ ] Concurrent identical/overlapping booking attempts result in exactly one booking succeeding and the other returning `409 Conflict`.
- [ ] Double-clicking checkout with same `Idempotency-Key` / active hold resumes the existing Checkout session instead of locking out the customer.
- [ ] Service price/duration/cancellation edits do not alter existing booking snapshots.
- [ ] Visiting `success_url` alone does **not** confirm booking: the backend needs a verified webhook or a paid session read from Stripe.
- [ ] Invalid Stripe webhook signature returns `400`; duplicate processed event returns `200` no-op; failed event persists `FAILED` log outside rollback and retries cleanly.
- [ ] Webhook verifies `amount_total` & `currency` before confirming.
- [ ] Late payment after `EXPIRED` or `CANCELLED_BY_CUSTOMER` triggers automatic full Stripe refund + customer email + anomaly log.
- [ ] Orphaned `PENDING_PAYMENT` holds are swept cleanly past `expiresAt + grace`.

### Cancellations, Refunds, Lifecycle & Emails
- [ ] Customer cancellation respects snapshotted `12/24/48h` preset and is blocked at/after `startAt`.
- [ ] Concurrent double-cancel creates at most one Stripe refund.
- [ ] Owner cancellation always triggers 100% refund; `COMPLETED >= endAt`, `NO_SHOW >= startAt + 15m`, auto-complete runs `+48h` after `endAt`.
- [ ] Gmail SMTP + Nodemailer sends & logs all MVP emails (Welcome, Verify, Reset, Confirmed, Cancelled, Payment Failed, Expired, Late-Payment Refund) without duplicates, plaintext OTP storage, or HTML injection.
- [ ] Swagger UI documents all `/api/v1` endpoints, unified `ADR-17` envelopes, DTOs, and `bearerAuth` security scheme; TypeScript strict build passes cleanly.

### Pre-Production Live-Payment Gate
- [ ] **Legal & accounting sign-off completed for Texas/Austin sales tax (`ADR-02`) and single-account Stripe payout/1099-K compliance (`ADR-01`).**
- [ ] Paid always-on Render production instance active (`ADR-14`).

---

## 16. Future Enhancements

- **Phase 5 — Admin Portal (`fullstack/admin/`):** Business verification UI, user/category management, booking/payment/refund monitoring, dispute resolution.
- **Stripe Connect:** Automated split payouts & KYC onboarding (`ADR-01`).
- **Automated Sales Tax / Commission Fees:** Stripe Tax or validated tax rules + marketplace commission (`ADR-02`).
- **Multi-Location Ownership:** Relax `Business.ownerId @unique` (`ADR-03`).
- **Multi-Staff Scheduling & Multi-Service Cart.**
- **Tipping / Gratuities (`ADR-13`).**
- **Search `nextAvailableSlot` caching (`ADR-13`).**
- **Promo codes, gift cards, memberships, waitlist, SMS reminders, native apps, additional US cities.**
