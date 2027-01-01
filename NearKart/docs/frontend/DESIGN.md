# NearKart — Frontend Design & Architecture Specification

> **Document Status:** Updated v1.3 — Unified JSON API Response (`ADR-17`) & JSON Token Auth (`ADR-18`) · **Pending Code Refactor Approval**  
> **Last Updated:** 2026-12-31  
> **Framework:** Next.js (App Router) + TypeScript (strict mode)  
> **Approved Tooling (`ADR-16`):** Tailwind CSS + accessible Radix-based UI primitives + TanStack Query  
> **Deployment Target:** Vercel (`ADR-18`)  
> **Market Context:** Greater Austin Metro Area, TX · USD (`$`) · `America/Chicago`

---

## 1. Frontend Architecture Overview

The NearKart frontend (`fullstack/frontend/`) uses **Next.js (App Router)**, **TypeScript (`strict: true`)**, **Tailwind CSS**, **Radix-based accessible UI primitives**, and **TanStack Query** (`ADR-16`).

### Rendering Strategy by Route Type
| Route Type | Rendering Strategy | Rationale |
| --- | --- | --- |
| Landing (`/`), Categories (`/categories`), Business Profile (`/businesses/[slug]`) | Server Component (SSR / short ISR) | Fast TTFB, full SEO metadata & Open Graph previews |
| Search & Discovery (`/search`) | Server Component shell + Client filters synced to URL query params | Shareable URLs, back/forward history, fast initial render |
| Booking Flow (`/book/[businessSlug]`, `/checkout/result`) | Client Component + TanStack Query | Live slot queries, `Idempotency-Key` checkout submit, status polling |
| Auth (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`) | Client Component forms inside minimal layout | Clear validation, error/success states |
| Customer & Owner Dashboards (`/dashboard/**`, `/owner/**`) | Protected Client workspace + TanStack Query cache | Smooth mutations, optimistic updates, invalidation |

---

## 2. Core User Journeys

### Journey A — Discovery → Booking → Payment
1. Land on `/` → choose category or search keyword + Greater Austin location (Geoapify autocomplete).
2. Browse `/search` → filter (category, price range, min rating, radius in miles) & sort (`relevance`, `distance`, `rating`, `price`). *(No `nextAvailableSlot` on search cards — `ADR-13`.)*
3. Open `/businesses/[slug]` → view gallery, hours (`America/Chicago`), cancellation preset (`12/24/48h`), grouped active services, and customer reviews (`firstName` + last initial).
4. Click **Book** → `/book/[businessSlug]?serviceId=...`. If unauthenticated → `/login?next=/book/...`. If the signed-in `BUSINESS_OWNER` owns *this* business → show disabled state (*"You cannot book your own business"*, `ADR-12`).
5. Pick date (respecting `maxAdvanceDays`) → select slot (generated using business `slotIntervalMinutes`, `minLeadTimeMinutes`, `bufferMinutes` — `ADR-11`) → add optional notes (≤ 500 chars) → review itemized summary (no tipping in MVP — `ADR-13`) & snapshotted cancellation policy → click **Proceed to Payment**.
6. Client sends `POST /api/v1/bookings` with `Idempotency-Key` → redirects to Stripe Checkout URL. *(Double-click/retry safely resumes active hold.)*
7. Stripe redirects to `/checkout/result?bookingId=...&session_id=...`. TanStack Query polls `GET /api/v1/bookings/:id` briefly:
   - Shows *"Confirming your payment…"* until the backend reports `CONFIRMED` (from the Stripe webhook, or by reading the paid session from Stripe when the webhook is late).
   - If `EXPIRED`/`CANCELLED_BY_CUSTOMER` with late-payment anomaly (`ADR-10`), shows clear *"Your session expired before payment finalized — a full refund has been automatically initiated"* notice.
   - If still pending past poll timeout, links to `/dashboard/bookings/[id]` with **Resume Payment** CTA (if hold still active) — **never** falsely displays Confirmed!

### Journey B — Customer Cancellation & Review
1. Open `/dashboard/bookings/[id]`.
2. If `now < startAt` and booking is `CONFIRMED`/`PENDING_PAYMENT`, click **Cancel Booking** → modal previews refund eligibility from `cancellationHoursSnapshot` (`12/24/48h`): 100% if `>= cutoff`, `$0` warning if `< cutoff`. Disabled once `now >= startAt` (`ADR-08`).
3. After `COMPLETED` (marked by owner at/after `endAt`, or auto-completed `+48h` after `endAt` — `ADR-09`), customer submits 1–5 star review + optional comment (≤ 1000 chars).

### Journey C — Business Owner Onboarding & Operations
1. Register as `BUSINESS_OWNER` → verify email banner shown (non-blocking) → redirected to `/owner/onboarding`.
2. Complete **one** business profile (`ADR-03`), Greater Austin address (Geoapify), cover/gallery photos (max 15, Cloudinary), ≥ 1 service, weekly hours (`0=Sun…6=Sat`), scheduling parameters (`ADR-11`), and cancellation preset (`12/24/48h`, `ADR-08`).
3. Click **Submit for Review** (`DRAFT → PENDING_REVIEW`, `ADR-04`). Banner displays *Pending Manual Approval* until NearKart activates the business (`ACTIVE`). Once approved, owner can toggle `ACTIVE ↔ PAUSED`.
4. Manage bookings under `/owner/bookings`: mark `COMPLETED` (enabled at/after `endAt`), mark `NO_SHOW` (enabled at/after `startAt + 15m`), or cancel with reason (100% refund). Owners may also access `My Bookings` (`/dashboard/bookings`) to book *other* businesses (`ADR-12`).

---

## 3. Sitemap

```text
/                                    (Public — Landing & Discovery Home)
├── /search                          (Public — Search, Filters, Compare)
├── /categories                      (Public — 10 Beauty & Wellness Categories)
├── /businesses/[slug]               (Public — Business Profile, Services & Reviews)
├── /book/[businessSlug]             (Auth: CUSTOMER or other BUSINESS_OWNER)
├── /checkout/result                 (Auth — Post-Stripe Verification State)
├── /login                           (Guest — Sign In)
├── /register                        (Guest — Sign Up: Customer or Business Owner)
├── /forgot-password                 (Guest — Request Reset Email, ADR-05)
├── /reset-password                  (Guest — Set New Password via Token, ADR-05)
├── /verify-email                    (Public/Auth — Confirm Verification Token, ADR-05)
├── /how-it-works                    (Public)
├── /policies/cancellation           (Public — 12/24/48h Presets & Refund Rules)
├── /policies/privacy                (Public)
├── /policies/terms                  (Public)
│
├── /dashboard                       (Auth: CUSTOMER & BUSINESS_OWNER for personal bookings)
│   ├── /dashboard/bookings          (Upcoming, Past, Cancelled, Expired)
│   ├── /dashboard/bookings/[id]     (Receipt, Resume Payment, Cancel, Review)
│   └── /dashboard/profile           (Profile, Avatar, Change Password, Verify Banner)
│
└── /owner                           (Auth: BUSINESS_OWNER — Overview & KPIs)
    ├── /owner/onboarding            (Checklist Setup Wizard)
    ├── /owner/business              (Profile, Address, Gallery, Preset, Submit/Pause)
    ├── /owner/services              (CRUD, Reorder, Image Upload, Soft Disable)
    ├── /owner/availability          (Weekly Hours, Blocked Times, Scheduling Params)
    ├── /owner/bookings              (Bookings Queue, Filters, Complete/No-Show/Cancel)
    └── /owner/profile               (Personal Account, Avatar, Change Password)
```

---

## 4. Navigation Structure

- **Public / Logged Out:** Wordmark (`/`), `Explore`, `Categories`, `For Businesses`, `Sign In`, `Join NearKart`.
- **Logged In (`CUSTOMER`):** `My Bookings`, avatar menu (`Dashboard`, `Profile`, `Sign Out`, `Sign Out All Devices`).
- **Logged In (`BUSINESS_OWNER`, dual-role `ADR-12`):** `My Bookings` (`/dashboard/bookings`) + `Owner Portal` (`/owner`), avatar menu (`Owner Overview`, `Business & Photos`, `Services`, `Availability`, `Incoming Bookings`, `Personal Profile`, `Sign Out`, `Sign Out All Devices`).
- **Unverified Email Banner (`ADR-05`):** Subtle dismissible-per-session top banner with `Resend verification email` action until `emailVerified === true`.
- **Footer:** Positioning statement (`Greater Austin, TX · USD ($) · America/Chicago`), navigation & policy links.

---

## 5. Responsive Design & Design System (`ADR-16`)

- **Breakpoints:** Mobile `< 640px` · Tablet `640–1023px` · Desktop `1024–1279px` · Wide `≥ 1280px` (`max-w-7xl` container). Minimum `44×44px` touch targets.
- **Design Tokens (Tailwind CSS custom theme / CSS variables):**
  - Cool neutrals with vivid emerald and bright orange highlights. The only source is `frontend/src/styles/globals.css`; emails mirror the light values in `email.tokens.ts`.

  | Role | Light | Dark |
  | --- | --- | --- |
  | Canvas / surface / muted | `#F6F8FB` / `#FFFFFF` / `#EDF1F6` | `#0A0D13` / `#131923` / `#202A38` |
  | Text / secondary / muted | `#0B1220` / `#3F4B5D` / `#566276` | `#F5F8FC` / `#C5CFDD` / `#9DABBF` |
  | Brand emerald (hover) | `#047857` (`#065F46`) | `#34D399` (`#6EE7B7`) |
  | Accent orange / orange text | `#EA6A12` / `#AD4107` | `#FB8B3C` / `#FDAA6B` |
  | Success / warning / danger / info | `#116A37` / `#8A4B00` / `#C01C1C` / `#1D4FD7` | `#4ADE80` / `#FBBF24` / `#FF8F8F` / `#8AB8FF` |

  - Text pairs meet `4.5:1`; field outlines (`border-field`) meet `3:1`. Use `accent-strong`, not `accent`, for orange text and icons.
- **Motion:** Shared `--nk-duration-*` and `--nk-ease-*` tokens (160–420 ms), CSS only. Pages and sections rise in, cards arrive one after another (`nk-stagger`), cards that open something lift (`nk-lift`), filled buttons slide their gradient, and home sections rise while scrolling (`nk-reveal`). Nothing waits for an animation, and `prefers-reduced-motion` turns all of it off.
- **Typography:** Clean sans-serif (`Inter` / `DM Sans`) + optional editorial serif display (`Fraunces`) via `next/font`; `tabular-nums` for USD prices, durations, and times.
- **UI Primitives (Radix-based):** `Dialog`, `Sheet/Drawer`, `DropdownMenu`, `Tabs`, `Select`, `RadioGroup`, `Tooltip`, `Popover` for guaranteed focus trapping, keyboard navigation, and ARIA roles.
- **Status Badges:** Covers `PENDING_PAYMENT`, `CONFIRMED`, `COMPLETED` (with subtle `Auto-completed` caption if `autoCompleted`), `CANCELLED_BY_CUSTOMER`, `CANCELLED_BY_BUSINESS`, `NO_SHOW`, `EXPIRED`, `REFUND_PENDING`, `REFUNDED`, `PARTIALLY_REFUNDED`, `DRAFT`, `PENDING_REVIEW`, `ACTIVE`, `PAUSED`, `SUSPENDED`.

---

## 6. Routing, State Management, API Client & Web Token Storage (`ADR-06`, `ADR-16`, `ADR-17`, `ADR-18`)

- **URL State:** Search query, category, Greater Austin coordinates/radius (`radiusMiles`), price range, rating, sort, page.
- **Server State (TanStack Query):** Dedicated query keys (`['businesses', params]`, `['availability', slug, serviceId, date]`, `['booking', id]`, `['owner', 'business']`). Handles polling cleanly on `/checkout/result` (`refetchInterval` stops once terminal/confirmed or timeout reached).
- **Auth State (`AuthProvider`):** Holds **`accessToken` strictly in JavaScript memory** (never `localStorage`, `sessionStorage`, or `IndexedDB`) and hydrates user profile via `GET /api/v1/auth/me` with `Authorization: Bearer <accessToken>`.
- **Browser Refresh Token Persistence Strategy (`ADR-18` — Option W1 Selected):**
  - **Forbidden:** Never store `accessToken` or `refreshToken` in `localStorage`, `sessionStorage`, `IndexedDB`, or any cookie that scripts can read.
  - **Selected — Option W1 (Next.js encrypted cookie):** `src/app/api/auth/[action]` keeps the refresh token in an AES-256-GCM encrypted `HttpOnly` cookie limited to `/api/auth`; it never reaches page scripts. `AuthProvider` starts as `loading` on each page load, restores the session through `/api/auth/session` + `GET /auth/me`, and route guards wait for the result before redirecting.
  - **XSS Trade-Off:** Any JS-accessible token lacks `HttpOnly` isolation against executing XSS scripts. Mitigate with strict CSP, React auto-escaping, short `15m` access TTL, rotating opaque refresh tokens with family reuse detection, and zero Web Storage persistence.
- **Single API Client (`src/lib/api-client.ts`):**
  - Sends **`Authorization: Bearer <accessToken>`** on protected requests (no backend auth cookies; zero `credentials: 'include'` requirement for NestJS API calls).
  - **Unified Envelope Unwrapping (`ADR-17`):** Expects `{ success, status, message, data, errors?, timestamp }` (and empty body on `204`). Maps `errors: [{ field, message }]` directly to form field errors. Pagination reads `data.items`, `data.page`, `data.limit`, `data.total`, `data.totalPages`.
  - **Single-Flight Refresh Interceptor:** On `401 Unauthorized` (outside auth endpoints), queues concurrent requests, refreshes **once** (via `/api/auth/refresh`, one tab at a time), updates the in-memory `accessToken`, retries queued requests, or clears tokens and redirects to `/login?next=...` on failure.
  - **Logout & Change Password (`NEW-4`, `ADR-18`):** Logout clears the in-memory token and calls `/api/auth/logout`, which revokes the session (even when `accessToken` is expired) and deletes the cookie. `/api/auth/change-password` adds the stored `{ refreshToken }` to rotate the current device's session while revoking all other sessions.
  - Sends `Idempotency-Key` header on `POST /api/v1/bookings`. On `409 CHECKOUT_IN_PROGRESS` with `Retry-After: 2`, retries once cleanly after 2 seconds instead of creating a duplicate booking (`NEW-11`).
  - **CORS & CSRF:** Direct browser calls to NestJS rely on explicit `ALLOWED_ORIGINS` CORS + `Authorization: Bearer` (no cookie-based CSRF on NestJS). The Next.js BFF `/api/auth/*` routes enforce `SameSite=Lax` + `Origin`/`Referer` validation.
- **Shared Helpers:** `src/lib/formatters.ts` (`formatUsdFromCents`, `formatInChicagoTime`), `src/lib/routes.ts`.

---

## 7. Key Feature UI Flows & States

- **Discovery (`/search`):** Geoapify autocomplete (`min 3 chars`, debounced `300ms` to protect backend rate limit), filter sidebar/mobile sheet, distance in **miles**, no `nextAvailableSlot` on cards.
- **Owner Business Settings (`/owner/business`):** Readiness checklist bar (`Address ✓`, `≥1 Service ✓`, `Hours ✓`), `Submit for Review` button, `Pause / Resume` toggle once `ACTIVE` (disabled if 0 active services), `cancellationHours` preset selector (`12h`, `24h`, `48h`), gallery manager (drag/button reorder, cover selection, max 15 images, **≤ `4 MB`** JPEG/PNG/WebP — safe across Vercel preview proxy, backend & Cloudinary, `NEW-9`).
- **Owner Services (`/owner/services`):** Warn before deactivating the **last active service** of an `ACTIVE` business (*"Deactivating your last active service will automatically pause your listing"*, `HIGH-4`).
- **Owner Availability (`/owner/availability`):** Weekly hours editor (`0=Sun…6=Sat`, prevents `closeTime <= openTime`), scheduling parameters form (`slotIntervalMinutes: 15|30|60`, `minLeadTimeMinutes`, `bufferMinutes`, `maxAdvanceDays`), blocked time CRUD, warning banner listing any existing `CONFIRMED` bookings impacted by hours/block changes.
- **Owner Bookings (`/owner/bookings`):** Action buttons disabled with tooltip explanation until time-eligible (`Mark Completed` at/after `endAt`, `Mark No-Show` at/after `startAt + 15m`); strong irreversible confirmation dialogs.
- **Booking & Checkout (`/book/[businessSlug]`):** Disables dates beyond `maxAdvanceDays`; handles `409 Conflict` by reloading slots (and `409 CHECKOUT_IN_PROGRESS` by retrying briefly per `Retry-After`); disables submit button immediately; stores session `Idempotency-Key` per attempt so retries safely resume; **no tipping input** (`ADR-13`); itemized breakdown notes tax policy pending validation (`ADR-02`). Handles `202 Accepted` on cancel-vs-payment race by displaying automatic refund notice (`NEW-1`).
- **Required States on Every View:** Skeleton loading, clear empty state + CTA, human-readable error + retry, toast/banner success, conflict/expired/late-payment-refund states.

---

## 8. Accessibility & SEO

- **WCAG 2.1 AA:** Semantic HTML landmarks, single `<h1>`, labeled form fields, `aria-describedby` errors, keyboard focus indicators, `4.5:1` contrast, Radix modal focus traps & `Escape` handling, `aria-live="polite"` on slot loading & payment verification.
- **SEO:** `generateMetadata` on public routes, `LocalBusiness` / `BeautySalon` JSON-LD, clean immutable slugs, dynamic `sitemap.xml` (`ACTIVE` businesses + categories), `robots.txt` disallowing `/dashboard`, `/owner`, `/book`, `/checkout`, `/reset-password`, `/verify-email`.

---

## 9. Recommended Frontend Folder Structure

```text
fullstack/frontend/
├── public/
├── src/
│   ├── app/
│   │   ├── (public)/                # /, /search, /categories, /businesses/[slug], /how-it-works, /policies/*
│   │   ├── (auth)/                  # /login, /register, /forgot-password, /reset-password, /verify-email
│   │   ├── (booking)/               # /book/[businessSlug], /checkout/result
│   │   ├── (customer)/dashboard/    # /dashboard, /bookings, /bookings/[id], /profile
│   │   ├── (owner)/owner/           # /owner, /onboarding, /business, /services, /availability, /bookings, /profile
│   │   ├── layout.tsx               # QueryClientProvider + AuthProvider
│   │   ├── globals.css              # Tailwind v4/v3 tokens
│   │   ├── not-found.tsx
│   │   ├── error.tsx
│   │   ├── robots.ts
│   │   └── sitemap.ts
│   ├── components/
│   │   ├── ui/                      # Radix-based accessible primitives
│   │   ├── layout/
│   │   ├── discovery/
│   │   ├── business/
│   │   ├── booking/
│   │   └── owner/
│   ├── contexts/auth-context.tsx
│   ├── hooks/                       # TanStack Query hooks
│   ├── lib/
│   │   ├── api-client.ts            # Bearer header + ADR-17 envelope unwrapper + single-flight refresh
│   │   ├── api/                     # auth, categories, businesses, services, availability, bookings, reviews
│   │   ├── formatters.ts
│   │   ├── routes.ts
│   │   └── validators.ts
│   ├── types/
│   └── middleware.ts
├── .env.example
├── next.config.ts                   # Optional BFF rewrite proxy for preview/local
├── tsconfig.json
└── package.json
```

> **Note:** No frontend application code or dependencies have been created yet. Ready for fresh architecture review prior to Phase 2.
