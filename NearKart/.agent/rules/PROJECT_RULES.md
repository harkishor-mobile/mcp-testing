# NearKart — Strict Project Rules

These rules apply to all developers and AI coding agents working inside the `NearKart/` project.

---

## 1. TypeScript & Code Quality
1. **TypeScript Strict Mode:** Enable and maintain `strict: true` across frontend and backend `tsconfig.json` files.
2. **Avoid `any`:** Never use `any`. Use explicit interfaces, discriminated unions, `unknown` with runtime narrowing, or generics.
3. **Reusable & Maintainable Code:** Favor small, cohesive, single-responsibility functions and shared utilities over copy-pasted logic.
4. **Separation of Concerns:** Keep UI, TanStack Query state, API clients, controllers, business services, DB queries, and third-party SDK wrappers cleanly separated.
5. **No Overengineering:** Build the simplest solution that satisfies documented requirements cleanly (modular monolith, no premature microservices).
6. **No Unnecessary Dependencies:** Do not install packages beyond the frozen stack and approved tooling (`ADR-16`: Tailwind CSS, Radix-based primitives, TanStack Query) without explicit approval.

## 2. Security, Auth & Configuration
7. **No Hardcoded Secrets:** Never hardcode API keys, DB URLs, JWT secrets, Stripe secrets, or credentials anywhere in code, tests, or docs.
8. **Use Environment Variables:** Load all secrets and runtime config via validated environment variables; keep `fullstack/backend/example.env` and `fullstack/frontend/example.env` updated with safe placeholders only. Never expose backend secrets (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `JWT_SECRET`, `OTP_HASH_SECRET`, `DATABASE_URL`, `SMTP_PASSWORD`, `GEOAPIFY_API_KEY`, `CLOUDINARY_API_SECRET`) to frontend code. Rely on the single root `Learning/.gitignore` — never create duplicate `.gitignore` files inside `NearKart/`.
9. **Secure Auth, JSON Tokens & Storage (`ADR-05`, `ADR-06`, `ADR-18`; `ADR-07` superseded):**
   - Hash passwords with `bcrypt` (cost 12); hash refresh/reset/verify tokens with SHA-256.
   - Use `15m` access JWT (`HS256`, `900s`) + rotating opaque DB-backed `RefreshSession` with family reuse detection.
   - Return both `accessToken` and `refreshToken` in unified JSON envelopes (`ADR-17`) for **both Web and Mobile**; `JwtAuthGuard` accepts **only** `Authorization: Bearer <accessToken>` with **zero** backend cookie fallback.
   - **Web storage (Option W1, approved 2027-01-01, replaces W2):** Hold `accessToken` **strictly in JS memory**. Keep `refreshToken` only in the encrypted `HttpOnly; Secure; SameSite=Lax` cookie owned by the Next.js `/api/auth/*` routes. **Never** store tokens in `localStorage`, `sessionStorage`, `IndexedDB`, or a cookie that scripts can read. A page reload restores the session.
   - **Mobile storage (future React Native):** Use iOS Keychain / Android Keystore (`expo-secure-store` / `react-native-keychain`); **never** `AsyncStorage`.
   - `POST /auth/logout` is `@Public()` (accepts `{ refreshToken }` and revokes family even if `accessToken` expired); `change-password` rotates current `familyId` when `refreshToken` matches while revoking all other sessions.
   - Keep strict `ALLOWED_ORIGINS` CORS (no wildcard `*`) + `Helmet`; cookie-based CSRF does not apply to the pure Bearer NestJS backend.
   - Never allow `ADMIN` self-registration; normalize emails lowercase.
   - Never log raw access tokens, refresh tokens, OTPs, reset tokens, or hashes.
10. **Strict Authorization & Ownership:** Enforce RBAC + resource ownership checks in services (`403` for cross-owner/self-booking violations; `404` for nonexistent IDs). Remember `BUSINESS_OWNER` can book *other* businesses, never their own (`ADR-12`).
11. **Strict Input & Upload Validation:** Use global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`). Validate image uploads by MIME **and** magic bytes (JPEG/PNG/WebP, **≤ `4 MB`**, max 15 gallery images per business — safe across Vercel `4.5 MB` proxy limit, `NEW-9`). Render all SMTP emails via the shared editorial template system (`notifications/templates/`) with HTML escaping and plain-text fallbacks (`NK-21`). Hash 6-digit CSPRNG OTPs with HMAC-SHA256 + `OTP_HASH_SECRET` using distinct purpose prefixes (`email-otp:` vs `password-recovery-otp:`) and never email password-reset links or tokens (`ADR-19`).
12. **Unified JSON API Responses & Error Handling (`ADR-17`):** Return `{ success: true, message, status, data, timestamp }` for `200`/`201`/`202` (with pagination `{ items, page, limit, total, totalPages }` strictly inside `data`), empty body for `204 No Content`, and `{ success: false, status, message, errors?, timestamp }` for all errors via `HttpExceptionFilter` / `PrismaExceptionFilter`. JSON `status` must always match the actual HTTP status code. Never leak stack traces, SQL errors, `passwordHash`, or `tokenHash`.

## 3. Payments, Booking & Concurrency Safety (`ADR-01`, `ADR-02`, `ADR-08`–`ADR-15`)
13. **Stripe Environment Mode & No Live Payments Before Legal/Accounting Sign-Off:**
    - Use strict boolean `STRIPE_LIVE_MODE=false` (`"true"` / `"false"` only; reject arbitrary strings at startup).
    - Validate Stripe credential prefixes match the selected mode (`sk_test_`/`pk_test_` for `false`; `sk_live_`/`pk_live_` for `true`).
    - Never silently fall back from live to test mode.
    - Until Texas/Austin sales-tax treatment (`ADR-02`), single-account payment/payout compliance (`ADR-01`), and explicit production authorization are completed, **`STRIPE_LIVE_MODE=true` must fail closed** (no live Checkout Sessions, no live webhook confirmation, explicit configuration error).
14. **Backend-Only Pricing:** Compute `subtotalCents`, `taxCents`, `platformFeeCents`, and `totalCents` strictly server-side in integer cents (`priceCents >= 50`). Never trust frontend totals or redirects (`success_url`).
15. **Double-Booking & Lifecycle Safety:** Always use 64-bit PostgreSQL advisory locks (`hashtextextended`), preserve the `btree_gist` `EXCLUDE` constraint on `CONFIRMED` bookings, enforce `onDelete: Restrict` on financial relations, and enforce business scheduling parameters identically in slot calculation and `POST /bookings`.
16. **Two-Step Idempotent Webhooks & Safe Refunds:**
    - Verify `Stripe-Signature` on raw unparsed body (`POST /api/v1/webhooks/stripe`).
    - Claim/persist `StripeWebhookEvent` outside the domain transaction so `FAILED` logs persist on rollback.
    - Confirm Checkout bookings solely on `checkout.session.completed` (`payment_status === 'paid'`), verifying `amount_total` and `currency`.
    - Auto-refund late payments on `EXPIRED` or `CANCELLED_BY_CUSTOMER` bookings (`ADR-10`); pass `metadata: { refundId, bookingId }` on all Stripe refunds & recover `stripeRefundId IS NULL` stuck rows (`NEW-5`).
    - Enforce `Payment.amountCents === Booking.totalCents` invariant (`NEW-2`).
    - Perform atomic conditional cancellation updates before calling Stripe Refunds outside DB transactions (return `202 Accepted` on cancel-vs-payment race, `NEW-1`).

## 4. Architecture, Documentation & Workflow Integrity
17. **Preserve Frozen Stack & Folder Structure:** Do not change the frozen technology stack or rename/move/delete `docs/`, `fullstack/frontend/`, `fullstack/backend/`, `fullstack/admin/`.
18. **No Unrelated Changes:** Keep edits strictly scoped to the task. Do not silently invent business policies.
19. **Keep Docs Synchronized:** Update `docs/`, `MEMORY.md`, `TASKS.md`, and `ARCHITECTURE_DECISIONS.md` whenever decisions change.
20. **Documentation-First & Verification Gate:** Follow `Requirements → Design → Architecture Review → Development`. Never mark tasks `Completed` in `TASKS.md` or `Done` in Plane without completed implementation and verified checks/tests. Never commit or push unless explicitly instructed.

## 5. Mandatory Plane Task Status Workflow (Permanent Project Rule)
Applies to **every** NearKart backend and frontend task, without exception (Plane project: `NearKart` / **`NK`**):

**Before starting any task:**
1. Find the corresponding Plane task (`NK-1`–`NK-14`, or subsequent approved tasks).
2. Move its status from **`Backlog`** to **`In Progress`**.
3. Verify the status change succeeded in Plane.
4. Only then begin implementation.

**After implementation:**
- **`Done`:** Move to `Done` **only** when implementation is complete, acceptance criteria are satisfied, and required checks/tests pass.
- **`Backlog`:** If work is unfinished or blocked (document the blocker) but still planned, return it to `Backlog` unless actively being worked on.
- **`Cancelled`:** If the task is no longer required or its scope is abandoned, move it to `Cancelled`.

Always verify the final Plane status after every transition. Never mark incomplete or unverified work as `Done`.
