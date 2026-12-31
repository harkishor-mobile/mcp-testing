# NearKart — Independent Architecture Review Report (v1.3)

> **Review Scope:** Unified JSON API Response Standard (`ADR-17`) & JSON Token Authentication for Web and Mobile (`ADR-18`, superseding `ADR-07`, updating `ADR-06`)  
> **Review Date:** 2026-12-31  
> **Reviewed Commit Baseline:** `74ab631` (`feat(backend): implement auth lifecycle and user management (NK-3)`)  
> **Overall Verdict:** **`APPROVED` (Architecture & Documentation v1.3 — 0 Critical, 0 High, 3 Medium, 3 Low)**  
> **Implementation Authorization:** **HOLD** — Documentation approved, but **do not modify backend/frontend code** until the user explicitly approves v1.3 and confirms Web refresh persistence (Option W1 vs. Option W2).

---

## 1. Executive Summary

NearKart's v1.3 documentation cleanly transitions the platform from a web-only HTTP-only cookie API (`ADR-07`) and legacy error/pagination envelopes to:
1. A **Unified JSON API Response Standard (`ADR-17`)** across every endpoint and client (Web and future React Native Mobile), preserving real HTTP status codes, consistent `data.items` pagination, validation `errors[]`, and empty `HTTP 204` responses.
2. A **Pure JSON + `Authorization: Bearer` Authentication Contract (`ADR-18`)** delivering identical `15m` JWT access tokens and opaque rotating SHA-256-hashed refresh tokens to both Web and Mobile, with zero undocumented backend cookie fallback.
3. Explicit **client-specific storage security** forbidding `localStorage`, `sessionStorage`, and `IndexedDB` for browser refresh tokens, documenting XSS risk trade-offs honestly, and specifying iOS Keychain / Android Keystore for future Mobile.

All 16 mandatory verification checks pass with **zero Critical** and **zero High** findings in the architecture documentation. Three `MEDIUM` items capture expected code drift against commit `74ab631`, explicit Web Option W1 vs. W2 confirmation, and the `CHECKOUT_IN_PROGRESS` envelope detail.

---

## 2. Verification Checklist (All 16 Required Checks)

| # | Check | Status | Evidence & Notes |
| --- | --- | --- | --- |
| 1 | Unified response format across all documented API modules | **PASS** | `ADR-17`, `SYSTEM_DESIGN.md` §7, `REQUIREMENTS.md` §14, `DESIGN.md` §6, `PROJECT_RULES.md` #12 |
| 2 | JSON `status` always matches actual HTTP status | **PASS** | Explicit rule in `ADR-17`, `SYSTEM_DESIGN.md` §7, `PROJECT_RULES.md` #12; never HTTP `200` on error |
| 3 | `HTTP 204 No Content` has empty response body | **PASS** | Explicit exception in `ADR-17`, `SYSTEM_DESIGN.md` §7, `DESIGN.md` §6, `REQUIREMENTS.md` §14 |
| 4 | Validation error structure (`errors: [{ field, message }]`) consistent | **PASS** | Identical schema across `ADR-17` and `SYSTEM_DESIGN.md` §7 |
| 5 | Pagination contract (`data: { items, page, limit, total, totalPages }`) consistent | **PASS** | Replaced legacy `{ data, meta }` everywhere |
| 6 | Auth responses use unified envelope | **PASS** | `register` (`201`), `login` (`200`), `refresh` (`200`), and error examples all use `ADR-17` |
| 7 | Both Web and Mobile receive tokens in JSON | **PASS** | Single backend response shape; zero client-branching headers (`ADR-18`) |
| 8 | Access token remains short-lived JWT (`15m` / `900s`) | **PASS** | Preserved across `ADR-06`, `ADR-18`, `SYSTEM_DESIGN.md` §8 |
| 9 | Refresh token remains opaque CSPRNG string (NOT JWT) | **PASS** | 32-byte `base64url` CSPRNG; SHA-256 hash only in `RefreshSession.tokenHash` |
| 10 | Refresh-token rotation & family reuse detection intact | **PASS** | Preserved verbatim (`ADR-06`, `ADR-18`, `SYSTEM_DESIGN.md` §8) |
| 11 | Logout & password-related session revocation intact | **PASS** | `@Public() logout`, `logout-all`, `reset-password`, `change-password` updated to `{ refreshToken }` body |
| 12 | Browser XSS risks properly evaluated | **PASS** | `localStorage`/`sessionStorage`/`IndexedDB` rejected; Option W1 (BFF encrypted `HttpOnly` cookie) vs. W2 (in-memory SPA) trade-offs and XSS disclosure documented |
| 13 | Mobile secure-storage strategy documented | **PASS** | iOS Keychain / Android Keystore (`expo-secure-store` / `react-native-keychain`); `AsyncStorage` forbidden |
| 14 | CORS and CSRF consistent with Bearer authentication | **PASS** | NestJS backend drops cookie-CSRF assumption and retains strict `ALLOWED_ORIGINS` CORS + `Helmet`; Option W1 BFF cookie CSRF scoped strictly to Next.js `/api/auth/*` routes |
| 15 | Swagger / OpenAPI agrees with architecture | **PASS** | Generic `ApiSuccessResponseDto<T>`, `ApiPaginatedResponseDto<T>`, `ApiErrorResponseDto`, `ApiValidationErrorResponseDto`, and `bearerAuth` scheme specified |
| 16 | `ADR-06`, `ADR-07`, `ADR-17`, `ADR-18` do not contradict each other | **PASS** | `ADR-06` updated to JSON transport; `ADR-07` explicitly marked `Superseded by ADR-18`; `ADR-17` & `ADR-18` align identically |

---

## 3. Findings (Classified by Severity)

### Critical Findings
*None.*

### High Findings
*None.*

### Medium Findings
1. **`MED-1` — Expected Implementation Drift vs. Committed Code (`74ab631`)**
   - **Details:** The currently committed `NK-1`–`NK-3` NestJS code still implements v1.2 HTTP-only cookies (`nk_access`, `nk_refresh`, `cookie-parser`, `CsrfOriginGuard`, `COOKIE_DOMAIN`/`COOKIE_SECURE`) and legacy error/raw response formats.
   - **Action Required:** Create and execute a dedicated backend refactoring task (after explicit v1.3 approval) **before** starting `NK-4` or frontend `NK-10`. Do not merge new modules on top of v1.2 envelopes.
2. **`MED-2` — Web Refresh Persistence Choice (`Option W1` vs. `Option W2`)**
   - **Details:** `ADR-18` recommends **Option W1** (Next.js Route Handlers store the backend's JSON `refreshToken` in an AES-256-GCM encrypted `HttpOnly; Secure; SameSite=Lax` cookie strictly within Next.js), while documenting **Option W2** (pure in-memory SPA; re-login on reload).
   - **Action Required:** Confirm W1 or W2 explicitly before `NK-10` begins. If W1 is chosen, add a server-only `SESSION_ENCRYPTION_KEY` (32-byte key) to `fullstack/frontend/example.env` during Phase 2 setup.
3. **`MED-3` — `CHECKOUT_IN_PROGRESS` Machine-Readable Signaling (`NEW-11` vs. `ADR-17`)**
   - **Details:** `SYSTEM_DESIGN.md` §10 mentions `{ code: "CHECKOUT_IN_PROGRESS", bookingId }` on `409 Conflict` for concurrent `Idempotency-Key` booking calls, while `ADR-17` specifies the base error envelope `{ success: false, status, message, errors?, timestamp }` without an extra `code` field.
   - **Action Required:** During the v1.3 refactor, decide cleanly whether clients detect in-flight checkouts via HTTP `409` + `Retry-After: 2` header + descriptive `message` (preferred to keep `ADR-17` minimal) or allow an explicit optional `errors` item.

### Low Findings
1. **`LOW-1` — Endpoint Table Shorthand in `SYSTEM_DESIGN.md` §7 & §10–§12**
   - Notes such as `{ timezone, date, slots }` or `{ booking, checkoutUrl }` represent the inner `data` payload wrapped by `ResponseEnvelopeInterceptor`. Add a single clarifier line when implementing Swagger DTOs so readers never mistake shorthand for raw unwrapped output.
2. **`LOW-2` — Backend Cookie/CORS Cleanup During Refactor**
   - Remove `cookie-parser`, `@types/cookie-parser`, `CsrfOriginGuard`, `@SkipCsrf()`, `COOKIE_DOMAIN`, and `COOKIE_SECURE` from `fullstack/backend/` and `example.env` during the v1.3 refactor, and set CORS `credentials: false` (since NestJS accepts Bearer headers only).
3. **`LOW-3` — Existing Pre-Production Legal/Accounting Blockers Unchanged**
   - `ADR-01` (single-account Stripe payout/1099-K compliance), `ADR-02` (Texas/Austin sales-tax validation), `NEW-6` (90-day webhook PII redaction vs. chargeback window), T&C disclosures, and the `STRIPE_LIVE_MODE=true` fail-closed gate remain open prior to live payments.

---

## 4. Cross-Document Consistency Check

- **Stale Reference Scan:** Grep audit across `docs/`, `.agent/`, `MEMORY.md`, `TASKS.md`, and `README.md` (excluding historical `REVIEW_REPORT*.md`) confirmed **zero conflicting active references** to `nk_access`, `nk_refresh`, `CsrfOriginGuard`, `COOKIE_DOMAIN`, `COOKIE_SECURE`, `X-CSRF-Token`, `credentials: 'include'`, or legacy `{ data, meta }` / `{ statusCode, error, requestId, path }`. Remaining occurrences exist solely in explicit historical notes (`ADR-07` superseded text, `NK-1`/`NK-3` commit history `74ab631`) or explicit negation/removal statements.
- **Frozen Decisions Preserved:** Technology stack, Greater Austin market, USD integer cents, `America/Chicago` timezone, `ADR-01`–`ADR-05`, `ADR-08`–`ADR-16`, `STRIPE_LIVE_MODE=false`, and `4 MB` upload cap (`NEW-9`) are completely intact.
- **Database Impact:** Zero Prisma schema or migration changes required for `ADR-17` or `ADR-18`.

---

## 5. Final Verdict & Recommendation

- **Verdict:** **`APPROVED` (Architecture & Documentation v1.3)**
- **Critical / High Blockers:** None in architecture documentation.
- **Recommended Next Step (after explicit user approval):**
  1. Confirm **Option W1** (recommended) vs. **Option W2** for Web refresh-token persistence.
  2. Create and execute **`Backend v1.3 Refactor`** task: implement `ResponseEnvelopeInterceptor`, unified `HttpExceptionFilter`/`PrismaExceptionFilter`, `{ field, message }[]` validation errors, `data.items` pagination, empty `204`, JSON token delivery + `{ refreshToken }` body contracts, Bearer-only `JwtAuthGuard`, remove backend cookies & cookie-CSRF guard, update Swagger + `example.env` + all unit & E2E tests.
  3. Only after that refactor is verified and committed, proceed to **`NK-4`** (Cloudinary, Geoapify & Resend integrations).
