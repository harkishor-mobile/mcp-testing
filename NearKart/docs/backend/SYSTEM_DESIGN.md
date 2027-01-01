# NearKart — Backend System Design Specification

> **Document Status:** Updated v1.3 — Unified JSON API Response (`ADR-17`) & JSON Token Auth (`ADR-18`) · **Pending Code Refactor Approval**  
> **Last Updated:** 2026-12-31  
> **Framework:** NestJS + TypeScript (strict mode)  
> **Database:** Neon PostgreSQL + Prisma ORM  
> **API Docs:** Swagger (`@nestjs/swagger`)  
> **Deployment Target:** Render (Paid Always-On in Production, `ADR-14`)  
> **Market Context:** Greater Austin Metro Area, TX · USD (`$`, integer cents) · `America/Chicago`

> [!CAUTION]
> **Pre-Production Blocker (`ADR-01` & `ADR-02`):** Do **not** enable live Stripe payments (`sk_live_*`) until professional legal and accounting validation confirms Texas/Austin sales-tax treatment and single-account payment/payout/1099-K compliance.

---

## 1. Overall Backend Architecture

The NearKart backend (`fullstack/backend/`) is a **modular monolith** built with **NestJS**, designed for strict domain boundaries, transactional booking safety, idempotent payment reconciliation, and future extensibility to Stripe Connect (`ADR-01`) and the Phase 5 Admin Portal.

```mermaid
flowchart LR
    Web["Next.js Web App (Vercel / Optional W1 BFF)"] -->|HTTPS REST /api/v1 + JSON + Bearer JWT| API["NestJS Backend (Render Always-On)"]
    Mobile["Future React Native Mobile App"] -->|HTTPS REST /api/v1 + JSON + Bearer JWT| API
    Stripe["Stripe Platform"] -->|POST /api/v1/webhooks/stripe (raw body)| API
    API --> Prisma["Prisma ORM + $queryRaw"]
    Prisma --> DB["Neon PostgreSQL (+ btree_gist, pg_trgm)"]
    Cron["@nestjs/schedule Jobs"] --> API
    API -->|Checkout & Refunds| Stripe
    API -->|Transactional Emails| SMTP["Gmail SMTP (Nodemailer)"]
    API -->|Geocoding & Autocomplete| Geoapify["Geoapify API"]
    API -->|Server-Side Image Upload| Cloudinary["Cloudinary API"]
```

### Architectural Principles
1. **Backend as Single Source of Truth:** Totals, tax hooks, slot alignment, scheduling bounds, cancellation eligibility, and state transitions are computed and enforced exclusively server-side.
2. **Modular Monolith:** Clean NestJS domain modules with no premature microservices.
3. **Strict Layering:** `Controller → Service → Repository/Prisma → Integration Client`.
4. **Defense-in-Depth Concurrency:** 64-bit PostgreSQL advisory lock + `btree_gist` `EXCLUDE` constraint on `CONFIRMED` bookings + scheduled orphan-hold sweeper (`ADR-14`, `ADR-15`).
5. **Two-Step Webhook Idempotency & Auditability:** Every Stripe event is claimed/persisted outside domain transactions so failures/retries are never lost on rollback (`ADR-15`).
6. **Connect-Ready Payment Abstraction:** Stripe calls isolated in `StripeService`/`PaymentsService` with decoupled `Payment`/`Refund` models so Stripe Connect can be added post-MVP without rewriting booking flows (`ADR-01`).

---

## 2. NestJS Module Architecture

| Module | Responsibility | External Integrations |
| --- | --- | --- |
| `ConfigModule` (global) | Env loading & schema validation on startup (fail-fast) | Env vars |
| `ScheduleModule` (global) | Scheduled jobs: orphan-hold sweeper (5m), auto-complete (15m/hourly), webhook PII pruning (daily) | — |
| `PrismaModule` (global) | Managed `PrismaService` lifecycle, graceful shutdown | Neon PostgreSQL |
| `HealthModule` | Liveness & DB readiness (`GET /api/v1/health`, `@SkipThrottle()`) | DB ping |
| `AuthModule` | Register, login, refresh rotation + reuse detection, logout, logout-all, forgot/reset/change password, 6-digit OTP email verify | `bcrypt`, JWT, Gmail SMTP (Nodemailer) |
| `UsersModule` | Profile read/update, avatar upload/delete | Cloudinary |
| `CategoriesModule` | Public active category list (10 seeded MVP categories) | — |
| `BusinessesModule` | Public Greater Austin search/filter/sort/profile, owner single-business CRUD, submit-for-review, pause/resume, gallery CRUD | Geoapify, Cloudinary |
| `ServicesModule` | Service CRUD, soft-deactivation, reorder, optional service image upload/delete | Cloudinary |
| `AvailabilityModule` | Weekly hours (`0=Sun…6=Sat`), blocked times, business scheduling parameters, DST-safe slot computation | — |
| `BookingsModule` | Transactional booking creation (`Idempotency-Key` / hold resume), customer & owner booking queries, atomic cancel, complete, no-show, auto-complete | Stripe (via PaymentsModule), NotificationsModule |
| `PaymentsModule` | `PricingService`, Stripe Checkout creation, raw-body webhook controller, two-step idempotent webhook dispatcher, late-payment auto-refund, retry-safe `Refund` handling | Stripe SDK |
| `ReviewsModule` | Review creation (`COMPLETED` bookings only, non-self), atomic rating aggregation | — |
| `NotificationsModule` | Nodemailer Gmail SMTP transporter, HTML-escaped templates, deduplicated `NotificationLog` | Gmail SMTP (Nodemailer) |
| `LocationModule` | Geoapify autocomplete & geocoding proxy (throttled + cached, key server-side) | Geoapify |
| `UploadsModule` | Shared magic-byte image validator & Cloudinary upload/destroy helpers (no standalone public routes) | Cloudinary |

---

## 3. Layer Responsibilities

| Layer | Responsibility | Must NOT Do |
| --- | --- | --- |
| **Controller** | Route mapping, Swagger decorators, DTO binding, guards (`JwtAuthGuard`, `RolesGuard`), extracting `@CurrentUser()` or `req.rawBody` | Business logic, direct Prisma queries, external SDK calls |
| **Service** | Domain rules, state machine validation, pricing (`PricingService`), transactions, ownership enforcement, scheduling rules | Direct HTTP response manipulation |
| **Repository / Prisma** | Parameterized Prisma queries, `$queryRaw` Haversine search, advisory lock queries | HTTP concerns, Stripe/SMTP network calls |
| **Integration Client** | Wrapping Stripe, Nodemailer SMTP, Geoapify, Cloudinary SDKs; timeouts; idempotency keys; error normalization | Owning domain state transitions |
| **DTOs & Mappers** | Strict `class-validator` rules + safe response serialization (never returning `passwordHash`, `tokenHash`, secrets, or private PII in public routes) | Returning raw Prisma models directly |

---

## 4. Database Architecture

- **Engine:** Neon PostgreSQL (`btree_gist` and `pg_trgm` extensions enabled in initial migration).
- **Connections:** Pooled `DATABASE_URL` for runtime; direct `DIRECT_URL` for Prisma migrations (`prisma migrate deploy` in Render Pre-Deploy step).
- **Primary Keys:** UUID (`@default(uuid())`).
- **Booking Reference Sequence:** PostgreSQL sequence `booking_number_seq` formatted as `NK-YYYY-XXXXXX` (race-safe, zero `count()+1` collisions).
- **Timestamps:** UTC `TIMESTAMPTZ(6)` (`@db.Timestamptz(6)`). Local operating hours stored as `"HH:mm"` strings interpreted in `Business.timezone` (default `America/Chicago`).
- **Money:** Integer cents (`Int`) everywhere + explicit `currency` (`"USD"`). Never `Float` for currency.
- **Deletion Integrity (`onDelete: Restrict`):** All financial and historical relations (`Booking.customer`, `Booking.business`, `Booking.service`, `Payment.booking`, `Refund.payment`) **must** use `onDelete: Restrict`. Users/services/businesses are soft-deactivated (`isActive = false` / `status = SUSPENDED`) rather than hard-deleted.
- **Key Indexes & Constraints:**
  - `User`: `email` (unique, always stored lowercase/trimmed)
  - `RefreshSession`: `tokenHash` (unique), `familyId`, `(userId, revokedAt)`, `expiresAt`
  - `AuthToken`: `tokenHash` (unique), `(userId, type, expiresAt)`
  - `Business`: `ownerId` (**unique**, `ADR-03`), `slug` (unique), `status`, `(latitude, longitude)`, `averageRating`, `pg_trgm` GIN index on `name` & `description`
  - `BusinessImage`: `(businessId, displayOrder)`; partial unique index on `(businessId) WHERE is_cover = true` (single source of truth for cover image!)
  - `BusinessHours`: unique `(businessId, dayOfWeek)`
  - `Service`: `(businessId, isActive, displayOrder)`, `categoryId`, `priceCents`, `pg_trgm` GIN index on `name`
  - `Booking`: `bookingNumber` (unique), `(businessId, startAt, endAt, status)`, `(customerId, status)`, `(status, expiresAt)`, `(status, endAt)` (for sweeper & auto-complete jobs), `@@unique([customerId, idempotencyKey])` *(PostgreSQL treats multiple `NULL`s as distinct natively, so standard Prisma `@@unique` supports optional keys cleanly)*
  - `Booking` **DB Exclusion Constraint (`ADR-15` / `NEW-2`):**
    ```sql
    CREATE EXTENSION IF NOT EXISTS btree_gist;
    ALTER TABLE "Booking"
      ADD CONSTRAINT booking_no_overlap_confirmed
      EXCLUDE USING gist (
        business_id WITH =,
        tstzrange(start_at, end_at, '[)') WITH &&
      )
      WHERE (status = 'CONFIRMED');
    ```
    *(Note: PostgreSQL treats `timestamptz + interval` as `STABLE`, not `IMMUTABLE`, so a `GENERATED ALWAYS AS` column for `buffered_end_at` is **not** valid in Postgres. To enforce buffers at the DB layer beyond the 64-bit advisory lock, either maintain a `buffered_end_at TIMESTAMPTZ(6)` column via a `BEFORE INSERT OR UPDATE` trigger and index `tstzrange(start_at, buffered_end_at, '[)')`, or keep `EXCLUDE` on `[start_at, end_at)` while relying on the advisory lock for trailing buffer enforcement. Recommended MVP baseline: trigger-maintained `buffered_end_at` optional during Phase 3 migration review; advisory lock always enforces trailing buffer.)*
  - `Payment`: `bookingId` (unique), `stripeCheckoutSessionId` (unique), `stripePaymentIntentId` (unique)
  - `Refund`: `paymentId`, `stripeRefundId` (unique nullable), `idempotencyKey` (unique)
  - `StripeWebhookEvent`: `stripeEventId` (unique), `(processingStatus, createdAt)`
  - `Review`: `bookingId` (unique), `(businessId, isVisible)`
  - `NotificationLog`: `@@unique([eventType, recipient, sourceEventId])` *(prevents duplicate delivery for the same event/attempt while allowing distinct `PAYMENT_FAILED` emails across multiple declined cards using each Stripe `event.id`, `NEW-8`)*, `(status, createdAt)`

---

## 5. Prisma Data Models & Enums

### Enums
```prisma
enum UserRole {
  CUSTOMER
  BUSINESS_OWNER
  ADMIN // Reserved for Phase 5
}

enum AuthTokenType {
  EMAIL_VERIFICATION
  PASSWORD_RESET
}

enum BusinessStatus {
  DRAFT
  PENDING_REVIEW
  ACTIVE
  PAUSED
  SUSPENDED
}

enum BookingStatus {
  PENDING_PAYMENT
  CONFIRMED
  CANCELLED_BY_CUSTOMER
  CANCELLED_BY_BUSINESS
  COMPLETED
  NO_SHOW
  EXPIRED
}

enum PaymentStatus {
  PENDING
  SUCCEEDED
  FAILED
  REFUND_PENDING
  PARTIALLY_REFUNDED
  REFUNDED
  EXPIRED
}

enum RefundReason {
  CUSTOMER_CANCEL
  BUSINESS_CANCEL
  LATE_PAYMENT_CONFLICT
}

enum RefundStatus {
  PENDING
  SUCCEEDED
  FAILED
}

enum WebhookProcessingStatus {
  RECEIVED
  PROCESSED
  IGNORED
  FAILED
}

enum NotificationChannel {
  EMAIL
}

enum NotificationStatus {
  PENDING
  SENT
  FAILED
}
```
*(Note: Unused `PaymentStatus.PROCESSING` removed for card-only Checkout MVP.)*

### Core Model Summary (with Exact Scalar Types)
| Model | Key Fields & Types | Notes |
| --- | --- | --- |
| `User` | `id` (UUID), `email` (`VarChar(255)` unique), `passwordHash` (`VarChar(255)`), `firstName` (`VarChar(100)`), `lastName` (`VarChar(100)`), `phone?` (`VarChar(30)`), `role` (`UserRole`), `avatarUrl?`, `avatarPublicId?`, `emailVerified` (`Boolean @default(false)`), `passwordChangedAt?` (`Timestamptz(6)`), `isActive` (`Boolean @default(true)`), timestamps | Never expose `passwordHash` |
| `RefreshSession` | `id` (UUID), `userId` (FK User `Cascade`), `familyId` (UUID), `tokenHash` (`VarChar(64)` unique — SHA-256), `replacedBySessionId?` (UUID), `expiresAt` (`Timestamptz(6)`), `revokedAt?`, `revokedReason?`, `userAgent?`, `ipAddress?`, `createdAt` | Rotating refresh sessions + family reuse detection (`ADR-06`) |
| `AuthToken` | `id` (UUID), `userId` (FK User `Cascade`), `type` (`AuthTokenType`), `tokenHash` (`VarChar(64)` unique), `attempts` (`Int @default(0)`), `expiresAt` (`Timestamptz(6)`), `usedAt?`, `createdAt` | Single-use email verify OTP (`15m`, `email-otp:` HMAC), password recovery OTP (`15m`, `password-recovery-otp:` HMAC), and short-lived reset authorization (`10m`, `password-reset:` SHA-256) (`ADR-05`, `ADR-19`, `NK-21`) |
| `Business` | `id` (UUID), `ownerId` (UUID **unique**, FK User `Restrict`), `name` (`VarChar(150)`), `slug` (`VarChar(180)` unique, immutable post-approval), `description` (`Text`), `phone` (`VarChar(30)`), `email` (`VarChar(255)`), `addressLine1`, `addressLine2?`, `city`, `state` (`VarChar(10)`), `postalCode` (`VarChar(20)`), `country` (`VarChar(2) @default("US")`), `latitude` (`Decimal(9,6)`), `longitude` (`Decimal(9,6)`), `timezone` (`VarChar(64) @default("America/Chicago")`), `status` (`BusinessStatus @default(DRAFT)`), `isVerified` (`Boolean @default(false)` — set `true` atomically when operator approves `PENDING_REVIEW → ACTIVE`, `NEW-7`), `submittedForReviewAt?`, `approvedAt?`, `cancellationHours` (`Int @default(24)` — presets `12\|24\|48`), `slotIntervalMinutes` (`Int @default(15)` — presets `15\|30\|60`), `minLeadTimeMinutes` (`Int @default(60)`), `bufferMinutes` (`Int @default(0)`), `maxAdvanceDays` (`Int @default(90)`), `averageRating` (`Decimal(3,2) @default(0)`), `reviewCount` (`Int @default(0)`), timestamps | Single owner 1:1 (`ADR-03`), manual approval (`ADR-04`), configurable scheduling (`ADR-11`), cover image lives solely on `BusinessImage.isCover` |
| `Category` | `id` (UUID), `name` (`VarChar(100)`), `slug` (`VarChar(120)` unique), `description?`, `icon?`, `displayOrder` (`Int`), `isActive` (`Boolean @default(true)`), timestamps | 10 seeded MVP categories |
| `BusinessCategory` | `businessId`, `categoryId` (composite PK) | Many-to-many |
| `BusinessImage` | `id` (UUID), `businessId` (FK Business `Cascade`), `imageUrl`, `publicId`, `altText?` (`VarChar(200)`), `displayOrder` (`Int`), `isCover` (`Boolean @default(false)`), `createdAt` | Max 15 per business; single source of truth for cover |
| `BusinessHours` | `id` (UUID), `businessId` (FK Business `Cascade`), `dayOfWeek` (`Int`: **`0=Sunday … 6=Saturday`**), `openTime?` (`VarChar(5)` `"09:00"`), `closeTime?` (`VarChar(5)` `"18:00"`), `isClosed` (`Boolean @default(false)`) | Unique `(businessId, dayOfWeek)`; `openTime < closeTime` |
| `BusinessBlockedTime` | `id` (UUID), `businessId` (FK Business `Cascade`), `startAt` (`Timestamptz(6)`), `endAt` (`Timestamptz(6)`), `reason?` (`VarChar(200)`), `createdAt` | `startAt < endAt` |
| `Service` | `id` (UUID), `businessId` (FK Business `Restrict`), `categoryId` (FK Category `Restrict`), `name` (`VarChar(150)`), `description?` (`Text`), `durationMinutes` (`Int`, `15–480`), `priceCents` (`Int`, `>= 50`), `currency` (`VarChar(3) @default("USD")`), `imageUrl?`, `imagePublicId?`, `isActive` (`Boolean @default(true)`), `displayOrder` (`Int`), timestamps | Soft-deactivate only |
| `Booking` | `id` (UUID), `bookingNumber` (`VarChar(24)` unique), `idempotencyKey?` (`VarChar(100)`), `customerId` (FK User `Restrict`), `businessId` (FK Business `Restrict`), `serviceId` (FK Service `Restrict`), `serviceNameSnapshot` (`VarChar(150)`), `serviceDurationMinutesSnapshot` (`Int`), `cancellationHoursSnapshot` (`Int`), `bufferMinutesSnapshot` (`Int @default(0)`), `startAt` (`Timestamptz(6)`), `endAt` (`Timestamptz(6)`), `timezone` (`VarChar(64)`), `subtotalCents` (`Int`), `taxCents` (`Int`), `platformFeeCents` (`Int`), `totalCents` (`Int`), `currency` (`VarChar(3)`), `status` (`BookingStatus`), `customerNotes?` (`VarChar(500)`), `cancellationReason?` (`VarChar(500)`), `cancelledAt?`, `cancelledByUserId?`, `completedAt?`, `noShowMarkedAt?`, `autoCompleted` (`Boolean @default(false)`), `expiresAt?` (`Timestamptz(6)`), timestamps | Immutable snapshots; financial `Restrict` delete protection |
| `Payment` | `id` (UUID), `bookingId` (unique, FK Booking `Restrict`), `stripeCheckoutSessionId?` (unique), `stripeCheckoutUrl?` (`Text`), `stripePaymentIntentId?` (unique), `stripeChargeId?`, `amountCents` (`Int` — **invariant: `Payment.amountCents === Booking.totalCents`**), `refundedAmountCents` (`Int @default(0)`), `currency` (`VarChar(3)` — **invariant: equals `Booking.currency`**), `status` (`PaymentStatus`), `paidAt?`, `refundedAt?`, `failureReason?`, `anomalyFlag` (`Boolean @default(false)`), timestamps | 1:1 with Booking; Connect-adaptable (`ADR-01`) |
| `Refund` | `id` (UUID), `paymentId` (FK Payment `Restrict`), `stripeRefundId?` (unique), `idempotencyKey` (`VarChar(120)` unique), `amountCents` (`Int`), `currency` (`VarChar(3)`), `reason` (`RefundReason`), `status` (`RefundStatus @default(PENDING)`), `attemptCount` (`Int @default(0)`), `errorMessage?`, `succeededAt?`, timestamps | Supports late-payment & retry-safe refunds (`HIGH-1`, `ADR-10`) |
| `StripeWebhookEvent` | `id` (UUID), `stripeEventId` (`VarChar(120)` unique), `eventType` (`VarChar(100)`), `apiVersion?`, `payload` (`Json`), `processingStatus` (`WebhookProcessingStatus`), `processedAt?`, `errorMessage?`, `retryCount` (`Int @default(0)`), `redactedAt?`, timestamps | Two-step persistence + 90-day PII redaction (`ADR-15`) |
| `Review` | `id` (UUID), `bookingId` (unique, FK Booking `Restrict`), `customerId` (FK User `Restrict`), `businessId` (FK Business `Restrict`), `rating` (`Int`, `1–5`), `comment?` (`VarChar(1000)`), `isVisible` (`Boolean @default(true)`), timestamps | Non-self `COMPLETED` bookings only |
| `NotificationLog` | `id` (UUID), `userId?`, `bookingId?`, `sourceEventId` (`VarChar(120)` — e.g., Stripe `event.id`, `booking:<id>:confirmed`, `auth:<tokenId>`), `channel` (`NotificationChannel`), `eventType` (`VarChar(80)`), `providerMessageId?`, `recipient` (`VarChar(255)`), `status` (`NotificationStatus`), `errorMessage?`, `sentAt?`, `createdAt` | Deduplicated SMTP email audit log (`ADR-13`, `ADR-19`, `NEW-8`) |

---

## 6. Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ RefreshSession : has_sessions
    User ||--o{ AuthToken : has_tokens
    User ||--o| Business : owns_one
    User ||--o{ Booking : books
    User ||--o{ Review : writes
    User ||--o{ NotificationLog : receives

    Business ||--o{ BusinessCategory : categorized_as
    Category ||--o{ BusinessCategory : includes
    Category ||--o{ Service : classifies

    Business ||--o{ BusinessImage : has_gallery
    Business ||--o{ BusinessHours : defines_schedule
    Business ||--o{ BusinessBlockedTime : blocks_time
    Business ||--o{ Service : offers
    Business ||--o{ Booking : receives
    Business ||--o{ Review : gets

    Service ||--o{ Booking : reserved_for
    Booking ||--|| Payment : paid_by
    Payment ||--o{ Refund : refunded_by
    Booking ||--o| Review : reviewed_in
    Booking ||--o{ NotificationLog : triggers
```

---

## 7. REST API Design & Endpoint Contracts (`ADR-17`, `ADR-18`)

**Base Prefix:** `/api/v1`  
**Swagger Docs:** `/api/docs` (documents `bearerAuth` HTTP Bearer JWT scheme and generic `ADR-17` envelope wrappers)

### Unified JSON Response Envelopes (`ADR-17`)

#### Success Response (`200`, `201`, `202`)
```json
{
  "success": true,
  "message": "Request successful.",
  "status": 200,
  "data": {},
  "timestamp": "2026-12-31T10:00:00.000Z"
}
```

#### Paginated Success Response (strictly inside `data`)
```json
{
  "success": true,
  "message": "Businesses retrieved successfully.",
  "status": 200,
  "data": {
    "items": [],
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  },
  "timestamp": "2026-12-31T10:00:00.000Z"
}
```

#### Error Response (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `503`)
```json
{
  "success": false,
  "status": 400,
  "message": "Invalid request.",
  "timestamp": "2026-12-31T10:00:00.000Z"
}
```

#### Validation Error Response (`400` / `422` when appropriate)
```json
{
  "success": false,
  "status": 400,
  "message": "Validation failed.",
  "errors": [
    {
      "field": "email",
      "message": "Please provide a valid email address."
    },
    {
      "field": "password",
      "message": "Password is required."
    }
  ],
  "timestamp": "2026-12-31T10:00:00.000Z"
}
```

#### HTTP Status Code & Envelope Rules
- Supported HTTP status codes: `200`, `201`, `202`, `204`, `400`, `401`, `403`, `404`, `409`, `422` (only when appropriate), `429`, `500`, `503`.
- JSON `status` **must always match** the actual HTTP response status code. Never return HTTP `200` for failed requests.
- **`HTTP 204 No Content`** MUST have an **empty response body** — do **not** wrap `204` in JSON.
- `timestamp` is always ISO 8601 UTC.
- Never include stack traces, SQL internals, secrets, `passwordHash`, `tokenHash`, or redundant fields (`X-Request-Id` stays in HTTP response headers and server logs only).
- **Swagger Representation:** Define reusable schema wrappers (`ApiSuccessResponseDto<T>`, `ApiPaginatedResponseDto<T>`, `ApiErrorResponseDto`, `ApiValidationErrorResponseDto`) using `@ApiExtraModels` + `allOf`/`$ref` so every endpoint documents exact success, validation, and error envelopes.

### Endpoint Inventory

#### Health
| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/health` | Public (`@SkipThrottle()`) | Liveness + `SELECT 1` DB check (wrapped in `ADR-17` envelope) |

#### Auth & Profile (`ADR-05`, `ADR-06`, `ADR-17`, `ADR-18`)
| Method | Endpoint | Auth | Key Request / Response Notes |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public (throttled) | `{ email, password (8–128), firstName, lastName, role: CUSTOMER \| BUSINESS_OWNER }`; lowercases email; sends Welcome + 6-digit Verify OTP emails; returns `201` with `data: { accessToken, refreshToken, tokenType: "Bearer", expiresIn: 900, user }` |
| `POST` | `/auth/login` | Public (throttled) | `{ email, password }`; generic `401 Invalid email or password.`; returns `200` with `data: { accessToken, refreshToken, tokenType: "Bearer", expiresIn: 900, user }` |
| `POST` | `/auth/refresh` | Public (throttled) | Request body `{ refreshToken }`; rotates refresh token atomically; revokes entire family on reuse; returns `200` with `data: { accessToken, refreshToken, tokenType: "Bearer", expiresIn: 900 }` |
| `POST` | `/auth/logout` | **`@Public()`** | Request body `{ refreshToken }`; works even when `accessToken` (`15m`) is expired (`NEW-4`); revokes `RefreshSession` family if found; returns `200` idempotently; client clears local tokens |
| `POST` | `/auth/logout-all` | Bearer Auth | Revokes all active `RefreshSession` rows for current user; returns `200` |
| `POST` | `/auth/forgot-password` | Public (throttled) | `{ email }`; sends 6-digit recovery OTP (no reset link/token), silent cooldown, always returns `200` generic message (no user enumeration; `503` when email deferred) |
| `POST` | `/auth/verify-reset-otp` | Public (throttled) | `{ email, otp }`; verifies purpose-separated recovery OTP (`15m`, max `5` attempts, single-use) and returns short-lived (`10m`) single-use `{ resetToken, expiresIn }` |
| `POST` | `/auth/reset-password` | Public (throttled) | `{ token, newPassword }`; consumes reset authorization from `/auth/verify-reset-otp`, revokes all sessions, and sends `Password Reset Successful!` email |
| `POST` | `/auth/change-password` | Bearer Auth | `{ currentPassword, newPassword, refreshToken? }`; if `refreshToken` matches an active session of the user, revokes **all other** families, rotates current session, and returns new `{ accessToken, refreshToken, tokenType: "Bearer", expiresIn: 900 }` in `data`; else revokes all sessions |
| `POST` | `/auth/verify-email` | Public (throttled) | `{ email, otp }` (6-digit CSPRNG numeric OTP preserving leading zeros, `15m` TTL, single-use, `60s` resend cooldown, locks after `5` failed attempts; HMAC-SHA256 hashed with `OTP_HASH_SECRET`); marks `emailVerified = true` |
| `POST` | `/auth/resend-verification` | Bearer Auth (throttled) | Invalidates prior unused OTPs & sends fresh 6-digit verification OTP |
| `GET` | `/auth/me` | Bearer Auth | Safe user DTO (`id, email, firstName, lastName, phone, role, avatarUrl, emailVerified, hasBusiness`) |
| `PATCH` | `/users/me` | Bearer Auth | `{ firstName?, lastName?, phone? }` |
| `POST` | `/users/me/avatar` | Bearer Auth | Multipart image (JPEG/PNG/WebP magic-byte, **≤ 4 MB**, `NEW-9`) → Cloudinary *(deferred to `NK-4`)* |

#### Categories & Location (Public)
| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/categories` | Public | Active categories ordered by `displayOrder` |
| `GET` | `/location/autocomplete?q=...` | Public (strictly throttled 20/min/IP) | `q` 3–100 chars; cached short-TTL; biased to Greater Austin metro |

#### Businesses (Public Discovery — standardized on `:slug`)
| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/businesses` | Public | Filters: `q`, `category`, `lat`, `lng`, `radiusMiles`, `minPriceCents`, `maxPriceCents`, `minRating`, `sort` (`relevance\|distance\|rating\|price`), `page`, `limit` (max 50). No `nextAvailableSlot` (`ADR-13`). Only `status = 'ACTIVE' AND owner.isActive = true AND >= 1 active service` (`HIGH-4`). |
| `GET` | `/businesses/:slug` | Public | Profile, gallery (cover first), hours (`0=Sun…6=Sat`), scheduling meta, cancellation preset, grouped active services |
| `GET` | `/businesses/:slug/reviews` | Public | Paginated visible reviews (`firstName`, `lastInitial`, `rating`, `comment`, `createdAt` — zero private PII) |
| `GET` | `/businesses/:slug/availability?serviceId=...&date=YYYY-MM-DD` | Public | Returns `{ timezone: "America/Chicago", date, slots: [{ startAtUtc, endAtUtc, displayTime }] }`. Rejects past dates or `> today + maxAdvanceDays`. |

#### Owner — Business, Gallery, Services & Availability (`BUSINESS_OWNER`)
| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/owner/business` | `BUSINESS_OWNER` | Owner's single business (`404` if not yet created) |
| `POST` | `/owner/business` | `BUSINESS_OWNER` | Creates `DRAFT` business (geocodes Greater Austin address via Geoapify; unique collision-safe slug). Returns `409` if owner already has a business (`ADR-03`). |
| `PATCH` | `/owner/business` | `BUSINESS_OWNER` | Updates profile, categories, `cancellationHours` (`12\|24\|48`), scheduling params (`slotIntervalMinutes`, `minLeadTimeMinutes`, `bufferMinutes`, `maxAdvanceDays`). Slug immutable post-approval. |
| `POST` | `/owner/business/submit-for-review` | `BUSINESS_OWNER` | Validates readiness checklist (geocoded address + ≥ 1 active service + weekly hours); `DRAFT → PENDING_REVIEW` (`ADR-04`) |
| `POST` | `/owner/business/pause` | `BUSINESS_OWNER` | `ACTIVE → PAUSED` (warns about existing confirmed bookings; does not auto-cancel) |
| `POST` | `/owner/business/resume` | `BUSINESS_OWNER` | `PAUSED → ACTIVE` (requires `>= 1` active service & `owner.isActive = true`) |
| `POST` | `/owner/business/images` | `BUSINESS_OWNER` | Multipart upload (magic-byte, **≤ 4 MB**, max 15 images, `NEW-9`) → Cloudinary |
| `PATCH` | `/owner/business/images/reorder` | `BUSINESS_OWNER` | `{ imageIds: string[], coverImageId: string }` — atomically sets `displayOrder` and single `isCover=true` |
| `DELETE` | `/owner/business/images/:imageId` | `BUSINESS_OWNER` | Deletes DB record & Cloudinary asset; if deleted image was cover, promotes lowest `displayOrder` remaining image |
| `GET` | `/owner/services` | `BUSINESS_OWNER` | All services (active & inactive) |
| `POST` | `/owner/services` | `BUSINESS_OWNER` | `{ name, categoryId, description?, durationMinutes (15–480), priceCents (>= 50) }` |
| `PATCH` | `/owner/services/:serviceId` | `BUSINESS_OWNER` | Update details / `isActive` |
| `PATCH` | `/owner/services/reorder` | `BUSINESS_OWNER` | `{ serviceIds: string[] }` |
| `POST` | `/owner/services/:serviceId/image` | `BUSINESS_OWNER` | Optional service image upload (Cloudinary) |
| `DELETE` | `/owner/services/:serviceId/image` | `BUSINESS_OWNER` | Remove service image |
| `DELETE` | `/owner/services/:serviceId` | `BUSINESS_OWNER` | Soft-deactivate (`isActive = false`). If this was the **last active service** of an `ACTIVE` business, atomically transition `Business.status` to `PAUSED` and return warning (existing `CONFIRMED` bookings preserved, `HIGH-4`). Same rule applies to `PATCH` setting `isActive: false`. |
| `PUT` | `/owner/availability/hours` | `BUSINESS_OWNER` | Replaces 7-day hours (`dayOfWeek: 0–6`, `openTime < closeTime` if open); returns warning list of future `CONFIRMED` bookings now outside hours |
| `GET` | `/owner/availability/blocked-times` | `BUSINESS_OWNER` | Lists upcoming blocked times |
| `POST` | `/owner/availability/blocked-times` | `BUSINESS_OWNER` | `{ startAt, endAt, reason? }`; validates `startAt < endAt`; warns on overlapping `CONFIRMED` bookings |
| `DELETE` | `/owner/availability/blocked-times/:id` | `BUSINESS_OWNER` | Deletes blocked time |

#### Bookings, Checkout & Reviews (`ADR-08`–`ADR-12`, `ADR-15`)
| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/bookings` | `CUSTOMER \| BUSINESS_OWNER` | Body: `{ businessId, serviceId, startAt, customerNotes? }` + optional `Idempotency-Key` header. Rejects `customer.id === business.ownerId` (`403`). Returns `{ booking, checkoutUrl }`. |
| `GET` | `/bookings/me` | `CUSTOMER \| BUSINESS_OWNER` | Current user's customer bookings (paginated, status filter) |
| `GET` | `/bookings/:id` | Booking customer OR business owner | Returns booking, payment, refunds, and active `checkoutUrl` (if `PENDING_PAYMENT` & unexpired) |
| `POST` | `/bookings/:id/checkout-session` | Booking customer | Resumes active `PENDING_PAYMENT` Checkout URL (idempotent, returns `409` if expired/confirmed) |
| `POST` | `/bookings/:id/cancel` | Booking customer | Optional `{ reason? }`; blocked at/after `startAt`; atomic cancel + refund if `>= cancellationHoursSnapshot` before `startAt` |
| `GET` | `/owner/bookings` | `BUSINESS_OWNER` | Incoming bookings filtered by status & date range |
| `POST` | `/owner/bookings/:id/cancel` | `BUSINESS_OWNER` | Optional `{ reason? }`; always 100% refund if `CONFIRMED` |
| `POST` | `/owner/bookings/:id/complete` | `BUSINESS_OWNER` | Allowed only when `now >= booking.endAt` |
| `POST` | `/owner/bookings/:id/no-show` | `BUSINESS_OWNER` | Allowed only when `now >= booking.startAt + 15m` |
| `POST` | `/bookings/:id/review` | Booking customer (`!= owner`) | `{ rating (1–5), comment? (<= 1000) }`; requires `COMPLETED` |

#### Webhooks
| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `POST` | `/webhooks/stripe` | `Stripe-Signature` (`rawBody`) | Excluded from throttler; strict raw-body signature verification; returns unified `ADR-17` JSON envelope (`200` / `400` / `500`) |

### Core Field-Level DTO Contracts (Phase 3 Swagger Gate, `HIGH-3`)
Before Phase 3 tasks are marked `Completed`, Swagger (`@nestjs/swagger`) must document exact request/response DTO classes for all endpoints. Baseline required constraints:

| DTO | Key Fields & Constraints |
| --- | --- |
| `RegisterDto` | `email` (`@IsEmail`, normalized lowercase, ≤ 255), `password` (`8–128` chars), `firstName` (`1–100`), `lastName` (`1–100`), `role` (`@IsIn(['CUSTOMER', 'BUSINESS_OWNER'])`) |
| `CreateBusinessDto` | `name` (`2–150`), `description` (`10–2000`), `categoryIds` (`UUID[]`, `1–5`), `phone` (`10–30`), `email`, `addressLine1`, `city`, `state`, `postalCode`, `country` (`"US"`) |
| `CreateServiceDto` | `name` (`2–150`), `categoryId` (UUID), `description?` (`≤ 1000`), `durationMinutes` (`@IsInt @Min(15) @Max(480)`), `priceCents` (`@IsInt @Min(50) @Max(1000000)`) |
| `UpdateSchedulingDto` | `cancellationHours` (`@IsIn([12,24,48])`), `slotIntervalMinutes` (`@IsIn([15,30,60])`), `minLeadTimeMinutes` (`0–10080`), `bufferMinutes` (`0–120`), `maxAdvanceDays` (`1–365`) |
| `CreateBookingDto` | `businessId` (UUID), `serviceId` (UUID), `startAt` (ISO-8601 UTC string), `customerNotes?` (`≤ 500`) + optional header `Idempotency-Key` (`1–100` chars) |
| `BookingResponseDto` | `id`, `bookingNumber`, `status`, `startAt`, `endAt`, `timezone`, snapshots, `subtotalCents`, `taxCents`, `platformFeeCents`, `totalCents`, `currency`, `payment { status, amountCents, refundedAmountCents, anomalyFlag }`, `refunds[]`, `checkoutUrl?` |
| `CancelBookingDto` | `reason?` (`≤ 500`) |
| `CreateReviewDto` | `rating` (`@IsInt @Min(1) @Max(5)`), `comment?` (`≤ 1000`) |
| `PublicReviewDto` | `id`, `rating`, `comment?`, `createdAt`, `author { firstName, lastInitial }` *(no email/phone)* |
| `SearchBusinessesQueryDto` | `q?` (`≤ 100`), `category?`, `lat?`, `lng?`, `radiusMiles?` (`1–50`), `minPriceCents?`, `maxPriceCents?`, `minRating?` (`1–5`), `sort?`, `page` (`≥ 1`), `limit` (`1–50`) |

**Ownership Error Code Policy:** Return `403 Forbidden` when an authenticated user attempts to access or mutate a known resource belonging to another user (or attempts self-booking); return `404 Not Found` only when the resource ID does not exist.

---

## 8. Authentication, Session, Storage & CORS Architecture (`ADR-05`, `ADR-06`, `ADR-18`; `ADR-07` Superseded)

- **Password Hashing:** `bcrypt` cost factor `12`.
- **Tokens (Unified JSON Transport for Web & Mobile):**
  - **Access JWT:** `HS256`, TTL **`15m` (`900s`)**, payload `{ sub, email, role }`. Returned in JSON (`data.accessToken`), sent exclusively via `Authorization: Bearer <accessToken>`.
  - **Refresh Token:** 32-byte CSPRNG **opaque** token (`base64url`, NOT a JWT), TTL **`14d`** (configurable `1–90d`). Returned in JSON (`data.refreshToken`). Only SHA-256 hash stored in `RefreshSession.tokenHash`. Never log raw tokens or hashes.
- **Exact Auth Response Examples (`ADR-17` + `ADR-18`):**
  - **`POST /auth/login` (`200`) & `POST /auth/register` (`201`):**
    ```json
    {
      "success": true,
      "message": "Login successful.",
      "status": 200,
      "data": {
        "accessToken": "JWT_ACCESS_TOKEN",
        "refreshToken": "OPAQUE_REFRESH_TOKEN",
        "tokenType": "Bearer",
        "expiresIn": 900,
        "user": {
          "id": "user-id",
          "email": "user@example.com",
          "firstName": "John",
          "lastName": "Doe",
          "role": "CUSTOMER"
        }
      },
      "timestamp": "2026-12-31T10:00:00.000Z"
    }
    ```
  - **`POST /auth/refresh` (`200`, request body `{ refreshToken }`):**
    ```json
    {
      "success": true,
      "message": "Token refreshed successfully.",
      "status": 200,
      "data": {
        "accessToken": "NEW_JWT_ACCESS_TOKEN",
        "refreshToken": "NEW_OPAQUE_REFRESH_TOKEN",
        "tokenType": "Bearer",
        "expiresIn": 900
      },
      "timestamp": "2026-12-31T10:00:00.000Z"
    }
    ```
- **Strict Bearer-Only `JwtAuthGuard` (No Cookie Fallback):**
  - Reads **only** `Authorization: Bearer <accessToken>`. Backend sets/reads **zero** auth cookies (`nk_access`/`nk_refresh` deprecated & removed on refactor).
  - Validates JWT signature, expiration, `user.isActive`, and `iat >= floor(passwordChangedAt / 1000)`.
- **Refresh Rotation, Logout & Change-Password Rules:**
  - `POST /auth/refresh` accepts `{ refreshToken }` inside a DB transaction. If row is revoked or already rotated (`replacedBySessionId IS NOT NULL`) → **token reuse detected**: revoke **entire `familyId`**, return `401`. Else rotate within same `familyId` and return fresh `{ accessToken, refreshToken, tokenType: "Bearer", expiresIn: 900 }`.
  - `POST /auth/logout` is **`@Public()`** — works even if `accessToken` (`15m`) is expired. Accepts `{ refreshToken }`, revokes its `familyId` if valid, returns `200` idempotently. Client clears local tokens.
  - `POST /auth/change-password` accepts `{ currentPassword, newPassword, refreshToken? }`. If `refreshToken` matches an active session belonging to the user, revokes **all other** `familyId` sessions, rotates the current session, and returns new `{ accessToken, refreshToken, tokenType: "Bearer", expiresIn: 900 }`; else revokes all sessions.
  - Account deactivation (`User.isActive = false`) immediately revokes all `RefreshSession` rows and blocks login/refresh/protected routes; existing `CONFIRMED` bookings remain intact (`HIGH-4`).
- **Web vs. Mobile Client Token Storage Security (`ADR-18`):**
  - **Web (Next.js — Option W1 Selected, 2027-01-01):** Hold `accessToken` in JS memory. Next.js route handlers keep `refreshToken` in an encrypted `HttpOnly; Secure; SameSite=Lax` cookie limited to `/api/auth`, so a page reload restores the session. Zero `localStorage`, `sessionStorage`, or `IndexedDB`. This API still sets and reads no cookies.
  - **Mobile (Future React Native):** Store tokens in **iOS Keychain / Android Keystore** backed secure storage (`expo-secure-store` / `react-native-keychain`). Never use unencrypted `AsyncStorage`. Send `Authorization: Bearer <accessToken>` and wipe secure storage on logout.
- **CORS & CSRF Implications:**
  - Because NestJS backend authentication is exclusively `Authorization: Bearer` (no cookies), browsers never auto-attach credentials on cross-site calls; **cookie-based CSRF does not apply to the NestJS backend**.
  - Maintain strict **`ALLOWED_ORIGINS` CORS** (explicit origins, no `*` wildcard, `allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id']`), `Helmet`, and strict rate limiting on `/auth/*`.
- **Auth Tokens (`AuthToken`):** Email verification uses a single-use 6-digit numeric OTP (`15m` TTL, `60s` resend cooldown, max `5` failed attempts tracked via `attempts`, CSPRNG `crypto.randomInt(0, 1_000_000)` padded to 6 digits preserving leading zeros, domain-separated HMAC-SHA256 hash using dedicated backend-only `OTP_HASH_SECRET`, constant-time `timingSafeEqual` compare, invalidating prior active OTPs on regenerate; never static or plaintext); password reset uses a single-use opaque 32-byte token (`1h` TTL, domain-separated SHA-256 hash `password-reset:<token>`). All auth endpoints are rate-limited.

---

## 9. Availability & Timezone Algorithm (`America/Chicago`, `ADR-11`)

Inputs: `business.slug`, `serviceId`, `date` (`YYYY-MM-DD`).

1. Validate business is `ACTIVE`, service is `isActive` and belongs to business.
2. Parse `date` in `business.timezone` (`America/Chicago`); verify `today <= date <= today + business.maxAdvanceDays`.
3. Determine `dayOfWeek` (`0 = Sunday … 6 = Saturday`); load `BusinessHours`. If missing or `isClosed`, return `[]`.
4. Convert local `openTime` & `closeTime` (`openTime < closeTime`) to UTC instants `[windowStartUtc, windowEndUtc)` using Luxon / `date-fns-tz`:
   - **Spring-forward gap** (nonexistent local time, e.g., `02:30` Mar): skip nonexistent candidate slots cleanly.
   - **Fall-back overlap** (ambiguous local time, e.g., `01:30` Nov): deterministically resolve to first (CDT) occurrence and generate unique UTC instants monotonically.
5. Load overlapping `BusinessBlockedTime` and overlapping `Booking` rows where:
   - `status = 'CONFIRMED'`, OR
   - `status = 'PENDING_PAYMENT' AND expiresAt > now`.
6. Step candidate `slotStart` from `windowStartUtc` by `business.slotIntervalMinutes` (`15 | 30 | 60`). Compute `slotEnd = slotStart + service.durationMinutes`. Keep only if `slotEnd <= windowEndUtc` and `slotStart >= now + business.minLeadTimeMinutes`.
7. Exclude candidate if:
   - Overlaps any blocked time: `block.startAt < slotEnd && block.endAt > slotStart`.
   - Overlaps any busy booking **accounting for trailing buffer**: `existing.startAt < (slotEnd + bufferMinutes) && (existing.endAt + existing.bufferMinutesSnapshot) > slotStart`.
8. Return `{ timezone, date, slots }`.

**Write-Time Validation:** `POST /bookings` re-runs steps 1–7 identically inside the booking transaction and rejects misaligned `startAt`, out-of-window dates, or violations with `400 Bad Request` / `409 Conflict`.

---

## 10. Booking & Payment State Machines + Concurrency (`ADR-09`, `ADR-10`, `ADR-15`)

### Booking State Machine
```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT: POST /bookings (30m hold)
    PENDING_PAYMENT --> CONFIRMED: checkout.session.completed (paid & amount verified)
    PENDING_PAYMENT --> EXPIRED: checkout.session.expired / 5m sweeper
    PENDING_PAYMENT --> CANCELLED_BY_CUSTOMER: Customer cancels unpaid hold
    CONFIRMED --> COMPLETED: Owner (>= endAt) / Auto-complete (+48h post-endAt)
    CONFIRMED --> NO_SHOW: Owner (>= startAt + 15m)
    CONFIRMED --> CANCELLED_BY_CUSTOMER: Customer (< startAt; refund if >= preset)
    CONFIRMED --> CANCELLED_BY_BUSINESS: Owner (100% refund)
```

### Payment State Machine
```mermaid
stateDiagram-v2
    [*] --> PENDING: Checkout session created
    PENDING --> SUCCEEDED: checkout.session.completed (paid, verified)
    PENDING --> FAILED: payment_intent.payment_failed
    PENDING --> EXPIRED: checkout.session.expired / sweeper
    FAILED --> SUCCEEDED: Retry succeeds in same Checkout session
    FAILED --> EXPIRED: Session expires
    SUCCEEDED --> REFUND_PENDING: Backend creates Refund row & calls Stripe
    REFUND_PENDING --> REFUNDED: charge.refunded (full amount)
    REFUND_PENDING --> PARTIALLY_REFUNDED: charge.refunded (partial amount)
    REFUND_PENDING --> SUCCEEDED: refund.failed (alert & retry path)
```

### Double-Booking Prevention & Booking Creation Flow (`HIGH-3`, `NEW-11`)
1. **Idempotency & Active-Hold Resume Check (`NEW-11`):**
   - Look up by `(customerId, idempotencyKey)` (when header provided) OR active `PENDING_PAYMENT` hold for same `(customerId, businessId, serviceId, startAt)`:
     - If found with non-null, unexpired `stripeCheckoutUrl` → return **`200 OK` `{ booking, checkoutUrl }`** (idempotent replay).
     - If found with `stripeCheckoutUrl === null` and `createdAt >= now - 30s` (Request #1 still awaiting Stripe API) → return **`409 Conflict` with header `Retry-After: 2` and `{ code: "CHECKOUT_IN_PROGRESS", bookingId }`** (never creates a duplicate Checkout Session!).
     - If found with `stripeCheckoutUrl === null` and `createdAt < now - 30s` (crashed Request #1) → return **`409 Conflict`** instructing client to wait/pick again while orphan-hold sweeper expires the row (never creates a second session for the same `Idempotency-Key`).
2. Validate `customer.id !== business.ownerId` (`403 Forbidden`), `business.status === 'ACTIVE'`, `business.owner.isActive === true`, `service.isActive === true`, `service.priceCents >= 50` (`HIGH-4`).
3. Inside `prisma.$transaction`:
   - Acquire **64-bit PostgreSQL advisory lock**:
     `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))` (parameterized `businessId`).
   - Re-validate hours, DST rules, slot alignment, lead time, advance window, blocked times, and overlapping bookings (with `bufferMinutes`). Return `409 Conflict` if occupied.
   - Generate `bookingNumber` from PostgreSQL sequence `booking_number_seq`.
   - Compute totals via `PricingService` (integer cents; `platformFeeCents = 0`, `taxCents` pluggable pending `ADR-02` validation).
   - Insert `Booking` (`PENDING_PAYMENT`, `expiresAt = now + 30 min`, full snapshots) + `Payment` (`PENDING`).
4. **Outside DB transaction:** Call `stripe.checkout.sessions.create(...)` with `expires_at = Math.floor(expiresAt / 1000)`, `unit_amount` in USD cents, and `metadata: { bookingId, bookingNumber, businessId, customerId }`.
   - Persist `stripeCheckoutSessionId` and `stripeCheckoutUrl` on `Payment`.
   - If Stripe API fails immediately → mark `Booking = EXPIRED`, `Payment = FAILED` to release slot right away and return `502`/`503`.
5. Return `{ booking, checkoutUrl }`.

*(Defense-in-Depth: `booking_no_overlap_confirmed` `btree_gist` `EXCLUDE` constraint guarantees PostgreSQL itself rejects overlapping `CONFIRMED` bookings even if a lock were bypassed.)*

---

## 11. Stripe Webhook Architecture (Two-Step Idempotency + Late Payment, `ADR-10`, `ADR-15`)

### Raw-Body Setup
- Bootstrap NestJS with `rawBody: true` (verify `express.json()` limit e.g. `1mb` does not exhaust memory and stream is preserved as `req.rawBody: Buffer`).
- Verify `Stripe-Signature` header via `stripe.webhooks.constructEvent(req.rawBody, sig, STRIPE_WEBHOOK_SECRET)`.
- Missing/invalid signature → `400 Bad Request`, log warning, zero DB mutations.

### Two-Step Idempotent Processing Flow
1. **Step 1 — Claim Event (OUTSIDE domain transaction):**
   - Attempt `INSERT` into `StripeWebhookEvent` (`stripeEventId: event.id`, `eventType`, `payload`, `processingStatus: RECEIVED`).
   - On `P2002` unique violation, read existing row:
     - `PROCESSED` or `IGNORED` → return **`200 OK`** (safe no-op).
     - `RECEIVED` and updated `< 2 min` ago → return **`503 Service Unavailable`** (let Stripe retry cleanly if in-flight worker crashes).
     - `FAILED` or stale `RECEIVED` (`>= 2 min`) → atomically claim via `updateMany` (`processingStatus = 'RECEIVED'`, `retryCount: { increment: 1 }`).
2. **Step 2 — Domain Transaction (`prisma.$transaction`):**
   - **`checkout.session.completed`** *(only confirmation event!)*:
     - Ignore unless `session.payment_status === 'paid'`.
     - Verify `session.amount_total === payment.amountCents` and `session.currency.toLowerCase() === payment.currency.toLowerCase()`. On mismatch → flag `anomalyFlag = true`, alert ops, throw controlled error (never silently confirm!).
     - Acquire 64-bit advisory lock on `booking.businessId`.
     - **Normal case (`Booking.status === PENDING_PAYMENT`):** Atomically set `Payment` (`SUCCEEDED`, `stripePaymentIntentId`, `paidAt`) and `Booking` (`CONFIRMED`, `expiresAt = null`). Queue post-commit Gmail SMTP confirmation emails (customer + owner).
     - **Late-payment conflict (`Booking.status` is `EXPIRED` or `CANCELLED_BY_CUSTOMER`) (`ADR-10`):**
       - Set `Payment` (`SUCCEEDED`, `stripePaymentIntentId`, `paidAt`, `anomalyFlag = true`).
       - **Never** confirm the booking!
       - Create `Refund` row (`reason: LATE_PAYMENT_CONFLICT`, `idempotencyKey: 'late-refund-' + booking.id`, `status: PENDING`).
       - Commit, then immediately execute automatic full Stripe refund outside DB transaction + send late-payment refund email + log high-severity ops alert.
     - **Already `CONFIRMED`:** Safe idempotent no-op.
   - **`checkout.session.expired`:** If still `PENDING_PAYMENT`, set `Booking = EXPIRED`, `Payment = EXPIRED`. Send expired email post-commit (`ADR-13`).
   - **`payment_intent.succeeded`:** Mark `StripeWebhookEvent` as `IGNORED` (prevents dual-event races with `checkout.session.completed`).
   - **`payment_intent.payment_failed`:** If `Payment` is `PENDING` or `FAILED` (monotonicity guard — **never** overwrite `SUCCEEDED`!), set `Payment = FAILED` + `failureReason`. Send payment-failed email (`ADR-13`).
   - **`charge.refunded` / `charge.refund.updated` / `refund.failed` (`HIGH-1`, `NEW-5`):**
     - Match `Refund` row by `stripeRefundId` first. If not found (early webhook arriving before HTTP response persisted `stripeRefundId`), **fallback match by `metadata.refundId`** and backfill `stripeRefundId` atomically!
     - Enforce monotonic transitions (`PENDING → SUCCEEDED | FAILED`). Recompute `Payment.refundedAmountCents` & status (`REFUNDED` / `PARTIALLY_REFUNDED` / `SUCCEEDED` alert if failed).
   - **Other event types:** Mark `IGNORED`.
   - Mark `StripeWebhookEvent = PROCESSED` (or `IGNORED`), `processedAt = now` inside the transaction.
3. **Error Handling (`catch` OUTSIDE rolled-back domain transaction):**
   - Update `StripeWebhookEvent` to `FAILED`, store sanitized `errorMessage`, return `500` so Stripe retries automatically.
4. **PII Retention (`ADR-15` #6, `NEW-6`):**
   - Daily cron redacts sensitive customer billing PII in `StripeWebhookEvent.payload` older than `WEBHOOK_PAYLOAD_RETENTION_DAYS` (default **`90`**, sets `redactedAt`), while keeping audit metadata (`stripeEventId`, `eventType`, `processingStatus`, timestamps) and financial tables (`Booking`, `Payment`, `Refund`) permanently (`onDelete: Restrict`).
   - **Pre-Production Review Note (`NEW-6`):** Because `maxAdvanceDays` defaults to `90` days and card-network chargeback windows commonly run up to `120` days *post-service*, legal/accounting must confirm whether `WEBHOOK_PAYLOAD_RETENTION_DAYS` stays `90` (relying on Stripe as authoritative dispute evidence store) or should be extended (e.g., `180–210` days) before production launch.

---

## 12. Cancellation & Refund Handling (`ADR-08`, `ADR-15`)

1. Verify ownership (`CUSTOMER` owns booking, or `BUSINESS_OWNER` owns business).
2. **Customer cutoff:** Reject if `now >= booking.startAt` (`400`/`409`).
3. **Atomic transition (no double-cancel race):**
   Inside `prisma.$transaction`, execute `updateMany` where `id = bookingId AND status IN ('PENDING_PAYMENT', 'CONFIRMED')`. If `count === 0`, return `409 Conflict`.
4. **If previously `PENDING_PAYMENT` (`NEW-1`):**
   - Call `stripe.checkout.sessions.expire(sessionId)` outside DB tx (skip if `stripeCheckoutSessionId` is `null`).
   - If Stripe reports session **already completed/paid**: do **NOT** return `409 Conflict` (Step 3 already committed `CANCELLED_BY_CUSTOMER`!). Return **`202 Accepted`** with `{ booking, paymentStatus: 'FINALIZING_AUTO_REFUND', message: 'Booking cancelled. Your payment completed just before cancellation; an automatic full refund is being processed.' }` (webhook `ADR-10` completes the auto-refund deterministically).
5. **If previously `CONFIRMED`:**
   - Refund check:
     - `BUSINESS_OWNER` cancel → **100% refund** (`BUSINESS_CANCEL`).
     - `CUSTOMER` cancel → elapsed UTC `(startAt - now) / 3600s >= cancellationHoursSnapshot` → **100% refund** (`CUSTOMER_CANCEL`); else **0% refund**.
   - If refundable: create `Refund` row (`PENDING`, `idempotencyKey: 'refund-' + booking.id`) & set `Payment.status = REFUND_PENDING` inside tx.
   - **Outside DB transaction:** Call `stripe.refunds.create({ payment_intent, amount, metadata: { refundId: refund.id, bookingId: booking.id, reason: refund.reason } }, { idempotencyKey })` (`NEW-5`).
     - Success → store `stripeRefundId` (finalized via `charge.refunded` webhook; if webhook arrived first, `metadata.refundId` fallback already matched & backfilled!).
     - API failure → increment `attemptCount`, store `errorMessage` on `Refund` (booking stays cancelled, Refund Retry Sweeper picks it up safely!).
6. Send cancellation emails (customer + owner) post-commit via Gmail SMTP.

---

## 13. Scheduled Background Jobs (`ADR-09`, `ADR-14`, `ADR-15`)

| Job | Cadence | Responsibility |
| --- | --- | --- |
| **Orphan-Hold Sweeper** | Every 5 min | Finds `PENDING_PAYMENT` bookings where `expiresAt + 5m < now`. If `stripeCheckoutSessionId` exists, retrieves session status from Stripe first (skips if `paid`, leaving confirmation/late-refund to webhook; expires if `open`). Marks `EXPIRED` + `Payment = EXPIRED`. Handles crashed pre-Stripe rows with `null` session ID safely! |
| **Booking Auto-Complete** | Every 15 min (or hourly) | Transitions `CONFIRMED` bookings where `endAt + 48h <= now` to `COMPLETED`, `completedAt = now`, `autoCompleted = true`. |
| **Refund Retry Sweeper** | Every 15 min | Retries `Refund` rows where `status = 'PENDING' AND attemptCount < 5 AND updatedAt < now - 2m` — covers **both** failed initial API calls **and** crash-before-first-Stripe-call rows (`stripeRefundId IS NULL`, `NEW-5`). For rows older than 20h with `stripeRefundId IS NULL`, queries `stripe.refunds.list({ payment_intent })` matching `metadata.refundId` before retrying to prevent duplicate refunds past Stripe's 24h idempotency-key TTL. |
| **Webhook PII Redaction** | Daily | Redacts customer PII from `StripeWebhookEvent.payload` older than `WEBHOOK_PAYLOAD_RETENTION_DAYS` (default `90`, subject to pre-production review per `NEW-6`). |

*(Ensure multi-instance lock safety if scaled horizontally in future via DB advisory lock per job run.)*

---

## 14. External Service Integrations (`NK-4`)

- **Gmail SMTP + Nodemailer (`NotificationsModule`, `ADR-19`, `NK-21`):** Reusable non-blocking transporter (`smtp.gmail.com:587`, STARTTLS, explicit connection/greeting/socket timeouts) gated behind strict boolean `EMAIL_DELIVERY_ENABLED` (zero outbound SMTP requests when `false`; `verifyConnection()` runs non-blockingly on startup outside `test`). Every email renders through the shared editorial table-based template system (`src/modules/notifications/templates/`) with inline CSS, NearKart brand tokens, multipart HTML + plain-text fallback, and HTML escaping. Templates cover Welcome, Email Verification OTP, Password Recovery OTP (no link/token), Password Reset Successful, Booking Confirmed (customer + owner), Booking Cancelled + Refund Info (customer + owner), Payment Failed, Booking Expired, and Late-Payment Auto-Refund (`ADR-13`; `NK-18` payment triggers remain inactive). `AuthMailService` delegates directly to `NotificationsService`. Deduplicates already-`SENT` rows via unique `(eventType, recipient, sourceEventId)` in `NotificationLog` so duplicate webhooks are skipped while distinct `PAYMENT_FAILED` attempts send separately (`NEW-8`). SMTP failures/missing config log `FAILED` with a safe categorized reason without throwing or leaking SMTP passwords, OTPs, reset tokens, or raw provider messages. `POST /auth/resend-verification` enforces `EMAIL_OTP_COOLDOWN_SECONDS` (`429`) and returns `503` when delivery is deferred or rejected.
- **Geoapify (`LocationModule`):** Server-side proxy only (`GEOAPIFY_API_KEY` never exposed). Greater Austin metro bounding box bias/validation (`AUSTIN_BOUNDS_MIN_LAT=29.95`, `AUSTIN_BOUNDS_MAX_LAT=30.75`, `AUSTIN_BOUNDS_MIN_LNG=-98.15`, `AUSTIN_BOUNDS_MAX_LNG=-97.35`, `NEW-2`), `5s` request timeout via `AbortController`, and short-TTL (`5m`, max `500` entries) cache. Endpoints: `GET /api/v1/location/autocomplete?q=...&limit=...` (`@Public()`, `20/min/IP`, `q` 3–100 chars) and `GET /api/v1/location/geocode?address=...` (Bearer auth, `20/min/IP`). Returns normalized `{ formattedAddress, addressLine1, city, state, postalCode, country, latitude, longitude, placeId?, withinGreaterAustin }`.
- **Cloudinary (`UploadsModule`):** Backend-only SDK wrapper (`CLOUDINARY_API_SECRET` strictly server-side; zero standalone public upload routes). Validates binary magic bytes + declared MIME match + pixel dimensions (`1–8000px`) + strict **`4 MB` (`4,194,304` bytes)** cap per `NEW-9` (JPEG/PNG/WebP only; rejects SVG, markup, GIF, PDF, executables, and arbitrary external URL uploads). Centralized `f_auto`/`q_auto` profiles:
  - `AVATAR`: `nearkart/avatars/<userId>/<uuid>`, `512 × 512`, `crop: 'fill'`, `gravity: 'face'`
  - `BUSINESS_GALLERY`: `nearkart/businesses/<businessId>/<uuid>`, `1600 × 1200`, `crop: 'limit'`
  - `BUSINESS_THUMBNAIL`: derived variant `600 × 450`, `crop: 'fill'`, `gravity: 'auto'` (no re-upload)
  - `SERVICE_IMAGE`: `nearkart/services/<businessId>/<uuid>`, `1200 × 900`, `crop: 'limit'`
  - Safe `replaceImage()` uploads & validates first, persists DB reference, runs compensating cleanup on DB failure, and deletes old asset only after DB commit succeeds. Ownership prefix checks prevent cross-user deletion (`403`). Wired to `POST /api/v1/users/me/avatar` and `DELETE /api/v1/users/me/avatar`.
- **Firebase Cloud Messaging (`NotificationsModule`, `NK-17` — Web + Future React Native):** Singleton-guarded `FirebaseAdminService` initializes `firebase-admin` once from backend-only `FIREBASE_SERVICE_ACCOUNT_PATH` (absolute path or safe `~/` expansion; never exposed to clients or logged). Multi-device `DeviceToken` persistence supports `WEB`, `ANDROID`, and `IOS` platforms with `User.pushNotificationsEnabled` opt-in/out and `NotificationLog` (`channel = PUSH`) deduplication via `(eventType, userId, sourceEventId)`. Authenticated Bearer-JWT APIs (`ADR-17` envelope, `ADR-18` auth — `userId` derived strictly from JWT; raw FCM tokens never returned):
  - `POST /api/v1/notifications/devices` — register/refresh `{ token, platform: "WEB" | "ANDROID" | "IOS", deviceName? }` (`200`, returns safe summary with `tokenSuffix` only; possession of a live FCM token reassigns shared-device ownership).
  - `DELETE /api/v1/notifications/devices` — deactivate `{ token }` owned by caller (`200 { removed: boolean }`; strictly scoped to caller `userId`).
  - `DELETE /api/v1/notifications/devices/:id` — deactivate one device by UUID owned by caller (`200 { removed: boolean }`).
  - `GET /api/v1/notifications/status` — returns `{ pushNotificationsEnabled, fcmConfigured, activeDeviceCount, devices }`.
  - `PATCH /api/v1/notifications/preferences` — toggle `{ pushNotificationsEnabled }`.
  - **Future React Native (Android/iOS) Contract:** Obtain the native FCM token via `@react-native-firebase/messaging`, call `POST /api/v1/notifications/devices` with `platform: "ANDROID"` or `"IOS"` after login/signup and on `onTokenRefresh`, call `DELETE /api/v1/notifications/devices` best-effort prior to `POST /api/v1/auth/logout`, and route notification taps using the validated relative `data.url` path (e.g. `/dashboard/bookings/<id>` or `/owner/bookings`). Unregistered/invalid tokens returned by FCM (`messaging/registration-token-not-registered`, `messaging/invalid-registration-token`, `messaging/invalid-argument`) are automatically deactivated.

---

## 15. Validation, Exception Handling & Security

- **Global `ValidationPipe`:** `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`.
- **Response Envelope & Exception Filters (`ADR-17`):** Global `ResponseEnvelopeInterceptor` (skips `204`) wraps `200`/`201`/`202` responses into `{ success: true, message, status, data, timestamp }`. `HttpExceptionFilter` + `PrismaExceptionFilter` map `P2002 → 409`, `P2025 → 404`, validation → `400` with `errors: [{ field, message }]`, unknown → generic `500` (full stack logged server-side only). JSON `status` always equals the actual HTTP status code.
- **Security Hardening:** `helmet()`, strict `ALLOWED_ORIGINS` CORS allowlist (no `*` wildcard), `@nestjs/throttler` (global + stricter `/auth/*`, `POST /bookings`, `/location/autocomplete`; `@SkipThrottle()` on `/health` & `/webhooks/stripe`), parameterized SQL, no sensitive fields or tokens in logs. *(Cookie-based CSRF does not apply to the pure Bearer NestJS backend per `ADR-18`.)*
- **Logging:** Structured JSON logger with `requestId`, `method`, `path`, `statusCode`, `durationMs`, `userId`.

---

## 16. Environment Variables

```env
# Runtime
NODE_ENV=development
PORT=4000
API_PREFIX=api/v1
FRONTEND_URL=http://localhost:3000
ALLOWED_ORIGINS=http://localhost:3000

# Database (Neon PostgreSQL)
DATABASE_URL=postgresql://...pooled...
DIRECT_URL=postgresql://...direct...

# Auth (ADR-06, ADR-18 — pure JSON + Bearer; cookie vars deprecated on backend refactor)
JWT_SECRET=replace-with-strong-random-secret
JWT_ACCESS_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_DAYS=14

# Stripe (ADR-01, ADR-02 — test mode only until legal/accounting sign-off!)
STRIPE_LIVE_MODE=false
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_SUCCESS_URL=http://localhost:3000/checkout/result?bookingId={BOOKING_ID}&session_id={CHECKOUT_SESSION_ID}
STRIPE_CANCEL_URL=http://localhost:3000/checkout/result?bookingId={BOOKING_ID}&cancelled=true
# Backend substitutes {BOOKING_ID}; {CHECKOUT_SESSION_ID} is substituted verbatim by Stripe

# Gmail SMTP + Nodemailer & OTP Security (NK-19 / ADR-19)
EMAIL_DELIVERY_ENABLED=true
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-gmail-address@gmail.com
SMTP_PASSWORD=your-google-app-password
SMTP_SECURE=false
SMTP_FROM_EMAIL=your-gmail-address@gmail.com
OTP_HASH_SECRET=replace_with_32_plus_char_random_otp_hmac_secret
EMAIL_OTP_COOLDOWN_SECONDS=60

# Geoapify
GEOAPIFY_API_KEY=...

# Cloudinary
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...

# Defaults & Operational Config
DEFAULT_TIMEZONE=America/Chicago
DEFAULT_CURRENCY=USD
BOOKING_HOLD_MINUTES=30
DEFAULT_CANCELLATION_HOURS=24
MAX_IMAGE_UPLOAD_BYTES=4194304
WEBHOOK_PAYLOAD_RETENTION_DAYS=90
AUSTIN_BOUNDS_MIN_LAT=29.95
AUSTIN_BOUNDS_MAX_LAT=30.75
AUSTIN_BOUNDS_MIN_LNG=-98.15
AUSTIN_BOUNDS_MAX_LNG=-97.35
```

Frontend (`.env.local` / Vercel):
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## 17. Deployment Architecture (`ADR-14`, `ADR-18`)

- **Frontend (Vercel):** Deployed from `fullstack/frontend/`. Calls the pure JSON+Bearer NestJS API directly, except sign-in, refresh, sign-out and password changes, which go through Next.js `/api/auth/*` (Option W1). Requires `SESSION_COOKIE_SECRET` and `API_ORIGIN`; set `TRUST_PROXY_HOPS` on the API.
- **Backend (Render):** Deployed from `fullstack/backend/`.
  - **Production:** **Paid always-on instance** (prevents cold-start webhook timeouts). Free tier permitted in dev/testing only.
  - **Build Command:** `npx prisma generate && npm run build`
  - **Pre-Deploy Command:** `npx prisma migrate deploy` (uses `DIRECT_URL`; never inside `npm start`!)
  - **Start Command:** `node dist/main` with `app.enableShutdownHooks()`.
  - **Health Check Path:** `/api/v1/health` (`@SkipThrottle()`).
- **Database (Neon):** Separate branches for `dev`, `staging`, `production`. Pooled `DATABASE_URL` + direct `DIRECT_URL`.
- **Stripe Webhooks:** Production endpoint → `https://api.<domain>/api/v1/webhooks/stripe`. Local CLI → `stripe listen --forward-to localhost:4000/api/v1/webhooks/stripe` (separate signing secret!).

---

## 18. Recommended NestJS Folder Structure

```text
fullstack/backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/              # Includes btree_gist, pg_trgm, booking_number_seq SQL
│   └── seed.ts                  # 10 MVP categories
├── src/
│   ├── common/
│   │   ├── decorators/          # @CurrentUser, @Roles, @Public
│   │   ├── filters/             # HttpExceptionFilter, PrismaExceptionFilter (ADR-17)
│   │   ├── guards/              # JwtAuthGuard (Bearer-only, ADR-18), RolesGuard
│   │   ├── interceptors/        # ResponseEnvelopeInterceptor (ADR-17), LoggingInterceptor
│   │   ├── dto/                 # ApiSuccessResponseDto, ApiPaginatedResponseDto, ApiErrorResponseDto
│   │   └── utils/               # timezone (DST), currency, slug, htmlEscape
│   ├── config/
│   │   └── env.validation.ts
│   ├── prisma/
│   ├── jobs/                    # orphanHoldSweeper, autoComplete, refundRetry, webhookPiiRedaction
│   ├── modules/
│   │   ├── health/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── categories/
│   │   ├── businesses/
│   │   ├── services/
│   │   ├── availability/
│   │   ├── bookings/
│   │   ├── payments/            # pricing.service, stripe.service, payments.service, webhooks.controller
│   │   ├── reviews/
│   │   ├── notifications/       # resend.service, templates/, notifications.service
│   │   ├── location/            # geoapify.service
│   │   └── uploads/             # cloudinary.service, magicByteValidator
│   ├── app.module.ts
│   └── main.ts
├── test/
│   ├── unit/
│   └── e2e/
├── .env.example
├── nest-cli.json
├── tsconfig.json
└── package.json
```

> **Note:** No backend code, migrations, or dependencies have been created yet. Ready for fresh architecture review prior to Phase 3.
