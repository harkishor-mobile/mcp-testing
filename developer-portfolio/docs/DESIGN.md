# DESIGN.md — UI/UX Design System

This document defines the visual language, color system, typography, spacing, component patterns, responsive layouts, motion behavior, and accessibility standards for the **Developer Portfolio** in `Learning/developer-portfolio/`.

Cross-references: [SKILL.md](./SKILL.md) · [REQUIREMENTS.md](./REQUIREMENTS.md) · [RULES.md](./RULES.md) · [MEMORY.md](./MEMORY.md) · [TASKS.md](./TASKS.md)

---

## 1. Design Direction & Aesthetic

- **Goal:** Modern, clean, high-trust developer portfolio aesthetic—crisp editorial typography, generous whitespace, subtle surface elevation, restrained accent color, and refined motion.
- **Principles:**
  1. **Content first:** Visual chrome serves readability and scannability—no cluttered gradients, neon glows, or floating gimmicks.
  2. **Consistent rhythm:** Repeated container width, vertical section cadence, and border radius create effortless polish.
  3. **True light & dark parity:** Both themes are intentionally crafted first-class experiences, not a crude CSS color inversion.
  4. **Purposeful interaction:** Hover states and transitions provide crisp feedback without slowing navigation.

---

## 2. Typography

Loaded via `next/font/google` with zero Cumulative Layout Shift (CLS).

| Role | Font Family | Variable | Usage |
| --- | --- | --- | --- |
| Primary Sans | **`Inter`** | `--font-inter` | Headings, body prose, navigation, buttons, cards |
| Monospace | **`JetBrains Mono`** | `--font-jetbrains-mono` | Section index labels, tech tags, dates, identifiers, code-inspired accents |

### Type Scale (Mobile → Desktop)

| Element | Mobile | Desktop (`lg+`) | Weight | Line Height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Hero Title (`h1`) | `2.25rem` (`36px`) | `3.75rem` (`60px`) | `700` (Bold) | `1.1` | `-0.03em` |
| Section Heading (`h2`) | `1.75rem` (`28px`) | `2.25rem` (`36px`) | `600` (Semibold) | `1.2` | `-0.02em` |
| Card / Item Title (`h3`) | `1.125rem` (`18px`) | `1.25rem` (`20px`) | `600` (Semibold) | `1.35` | `-0.01em` |
| Body Large (Lead) | `1.0625rem` (`17px`) | `1.125rem` (`18px`) | `400` (Regular) | `1.65` | `normal` |
| Body Default | `0.9375rem` (`15px`) | `1rem` (`16px`) | `400` (Regular) | `1.6` | `normal` |
| Small / Meta / Badge | `0.75rem`–`0.8125rem` (`12–13px`) | `0.8125rem` (`13px`) | `500` (Medium) | `1.4` | `0.01em` |
| Section Eyebrow (Mono) | `0.75rem` (`12px`) | `0.75rem` (`12px`) | `500` (Medium) | `1.4` | `0.08em` uppercase |

---

## 3. Color System (Midnight Navy, Electric Blue & Violet)

All colors are exposed as CSS custom properties (`:root` for Light, `.dark` for Dark) and consumed through Tailwind semantic utilities.

### Light Theme (`:root`)

| Token | Hex | Role |
| --- | --- | --- |
| `--bg-primary` | `#F8FAFC` | Cool slate-white page canvas |
| `--bg-surface` | `#FFFFFF` | Cards, navbar backdrop (with opacity), inputs |
| `--bg-card` | `#FFFFFF` | Card surface |
| `--bg-subtle` | `#F1F5F9` | Secondary buttons, badges, subtle wells |
| `--border-default` | `#E2E8F0` | Card borders, dividers, input borders |
| `--border-strong` | `#CBD5E1` | Hover borders, active outlines |
| `--text-primary` | `#0F172A` | Midnight Navy headings & high-emphasis text (`17.06:1` on canvas) |
| `--text-secondary` | `#475569` | Body prose & badge text (`6.92:1` on subtle, `7.58:1` on card) |
| `--text-muted` | `#64748B` | Dates & captions on `#F8FAFC`/`#FFFFFF` (`4.55–4.76:1`); use `--text-secondary` on `--bg-subtle` |
| `--accent` | `#1D4ED8` | Electric Blue primary CTAs (`6.70:1` with white text) |
| `--accent-hover` | `#1E40AF` | Primary button/link hover |
| `--accent-text` | `#1D4ED8` | Electric Blue links/eyebrows (`6.16:1` on `--accent-subtle`) |
| `--accent-subtle` | `#EFF6FF` | Highlighted Electric Blue badge tints |
| `--accent-foreground` | `#FFFFFF` | Text/icons on `--accent` buttons |
| `--accent-secondary` | `#6D28D9` | Restrained Violet secondary accent (timeline indicator) |
| `--accent-secondary-text` | `#6D28D9` | Violet accent text/icons (`6.48:1` on `--accent-secondary-subtle`) |
| `--accent-secondary-subtle` | `#F5F3FF` | Soft Violet badge/icon tints |
| `--success` | `#15803D` | Form success state, availability dot |
| `--warning` | `#B45309` | Informational warning states |
| `--error` | `#B91C1C` | Form validation errors |

### Dark Theme (`.dark`)

| Token | Hex | Role |
| --- | --- | --- |
| `--bg-primary` | `#0B1120` | Deep Midnight Navy page canvas |
| `--bg-surface` | `#0F172A` | Elevated containers, sticky header backdrop |
| `--bg-card` | `#151F33` | Midnight Navy cards, interactive tiles, inputs |
| `--bg-subtle` | `#1E293B` | Secondary buttons, neutral badges |
| `--border-default` | `#24324B` | Subtle navy borders, dividers, input borders |
| `--border-strong` | `#334768` | Hover borders, active outlines |
| `--text-primary` | `#F1F5F9` | Cool white headings & high-emphasis text (`17.19:1` on canvas) |
| `--text-secondary` | `#CBD5E1` | Body prose (`11.09:1` on card) |
| `--text-muted` | `#94A3B8` | Dates, captions, secondary metadata (`6.42:1` on card) |
| `--accent` | `#2563EB` | Electric Blue primary button fills (`5.17:1` with white text) |
| `--accent-hover` | `#3B82F6` | Primary button hover state |
| `--accent-text` | `#60A5FA` | Electric Blue links & highlights (`6.47:1` on card) |
| `--accent-subtle` | `#172554` | Deep Electric Blue badge tints (`5.78:1` with `--accent-text`) |
| `--accent-foreground` | `#FFFFFF` | Text/icons on `--accent` buttons |
| `--accent-secondary` | `#8B5CF6` | Restrained Violet secondary accent (timeline indicator) |
| `--accent-secondary-text` | `#A78BFA` | Violet accent text/icons (`6.05:1` on card, `5.60:1` on subtle) |
| `--accent-secondary-subtle` | `#2E1065` | Deep Violet badge/icon tints |
| `--success` | `#4ADE80` | Form success state, availability dot |
| `--warning` | `#FBBF24` | Informational warning states |
| `--error` | `#F87171` | Form validation errors |

---

## 4. Spacing, Radius & Elevation

- **Container Width:** `max-w-6xl` (`1152px`), centered with horizontal padding: `px-4 sm:px-6 lg:px-8`.
- **Section Vertical Spacing:** `py-16 sm:py-20 lg:py-24` (tighter Hero top padding to keep key CTA above the fold).
- **Anchor Scroll Offset:** `scroll-mt-20` on every `<section id="...">` to clear the `64px` sticky navbar.
- **Grid Gaps:** `gap-4 sm:gap-6` for card grids; `space-y-8` to `space-y-12` between section heading and content.
- **Border Radius:**
  - Buttons & inputs: `rounded-lg` (`8px`)
  - Badges / pills: `rounded-full`
  - Cards & media frames: `rounded-2xl` (`16px`)
  - Mobile drawer: `rounded-xl` (`12px`)
- **Elevation:**
  - Favor crisp `1px` borders (`border-[var(--border-default)]`) over heavy drop shadows.
  - Light theme cards may add a subtle shadow on hover (`shadow-sm` → `shadow-md`).
  - Dark theme relies on background surface contrast + border highlight on hover rather than dark shadows.

---

## 5. Core UI Components

### 5.1 Navigation Bar (`Navbar` + `MobileMenu`)
- Height: `64px` (`h-16`), sticky at top (`sticky top-0 z-40`).
- Backdrop: translucent surface with `backdrop-blur-md` and `1px` bottom border (visible cleanly on scroll).
- Left: `[DEVELOPER_NAME]` wordmark or compact monogram linking to `#home`.
- Center/Right (Desktop `md+`): concise single-line section links + `ThemeToggle` icon button.
- Mobile (`< md`): `ThemeToggle` + hamburger/close toggle button (`44×44px` tap target) expanding an accessible vertical menu panel.

### 5.2 Buttons
| Variant | Style | Usage |
| --- | --- | --- |
| **Primary** | Solid `--accent` background, `--accent-foreground` text, subtle hover darken (`--accent-hover`) and focus ring | Main CTA ("View Projects", "Send Message") |
| **Secondary / Outline** | Transparent or `--bg-surface`, `1px` `--border-default`, `--text-primary`; hover `--bg-subtle` & `--border-strong` | Secondary CTA ("Contact Me", "Source Code", "Copy Email") |
| **Ghost / Icon** | Transparent, `--text-secondary` → `--text-primary` + `--bg-subtle` on hover | Theme toggle, mobile menu trigger, social icon buttons |

- Minimum height: `40px` (`h-10`) on desktop, `44px` (`min-h-11`) for primary mobile actions.
- All buttons support `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2`.

### 5.3 Cards
- Background: `--bg-surface` (light) / `--bg-card` (dark), `1px` border `--border-default`, `rounded-2xl`, padding `p-6`.
- Hover state (interactive cards): border shifts to `--border-strong`, slight upward lift (`-translate-y-0.5` or Framer Motion `y: -2`), smooth `200ms` transition.
- **Project Cards:** Media frame (`aspect-video`, `overflow-hidden`, subtle inner border), title, 2–3 line description, tech badge row, and pinned footer row for Demo / Code links so cards align evenly across rows.

### 5.4 Badges / Tags
- Neutral skill/tech badges: `--bg-subtle`, `1px` border, `--text-secondary`, `text-xs font-mono`, `px-2.5 py-1 rounded-full`.
- Highlight/status badges (e.g., Featured, Availability): `--accent-subtle` background with `--accent` text in light mode and `--accent-text` in dark mode.

### 5.5 Form Inputs (Contact Section)
- Full width, `rounded-lg`, `1px` border `--border-default`, `--bg-surface`/`--bg-card`, clear `<label>` above every field.
- Focus state: border transitions to `--accent` with soft focus ring.
- Error state: border shifts to `--error`, concise inline error message directly below input linked via `aria-describedby`.

---

## 6. Responsive Breakpoints & Section Layouts

| Breakpoint | Width | Layout Guidance |
| --- | --- | --- |
| **Mobile (default)** | `< 640px` | Single-column layout, full-width or stacked CTA buttons, compact padding (`px-4`), mobile menu drawer. |
| **Small (`sm`)** | `640px+` | Side-by-side CTA buttons, slightly wider card padding and vertical spacing. |
| **Tablet (`md`)** | `768px+` | Desktop inline navbar appears; 2-column grids for Skills, Projects, Achievements, Tools, and About highlights. |
| **Desktop (`lg`)** | `1024px+` | Spacious 2-column Hero/About/Contact splits; 2–3 column Project & Achievement grids. |
| **Wide (`xl`)** | `1280px+` | Content remains comfortably anchored in `max-w-6xl` container for optimal line length (`60–75` chars for prose). |

---

## 7. Animation & Interaction Guidelines

- **Library:** Framer Motion wrapped globally in `<MotionConfig reducedMotion="user">`.
- **Standard Easing:** `[0.22, 1, 0.36, 1]` (crisp, natural deceleration — no bouncy overshoots).
- **Standard Durations:**
  - Micro-interactions (hover, toggle, icon swap): `150ms–200ms`
  - Mobile menu open/close: `200ms–250ms`
  - Section / card scroll reveal: `400ms–500ms` (`opacity: 0 → 1`, `y: 16 → 0`)
  - Stagger between sibling cards: `60ms–80ms` (cap total stagger so cards never feel sluggish)
- **Trigger Rule:** `viewport={{ once: true, amount: "some" }}` (ensures content animates in reliably on short mobile screens and never replays annoyingly when scrolling back up).
- **Reduced Motion:** When `prefers-reduced-motion: reduce` is active, disable positional transforms and fall back to instant or minimal opacity transitions.

---

## 8. Accessibility & Contrast Checklist

- [ ] Text-to-background contrast `≥ 4.5:1` for normal text and `≥ 3:1` for large text/icons in **both** light and dark modes (double-check muted text tokens on dark cards).
- [ ] Visible `focus-visible` indicator on every link, button, input, and toggle.
- [ ] No information conveyed by color alone (pair errors/status dots with text or icons).
- [ ] Keyboard-only walkthrough reaches every interactive control in logical order, including mobile menu (`Escape` closes) and theme toggle.
- [ ] Readable body line length (`max-w-prose` / ~`65ch`) inside About, Experience, and Contact descriptions.
- [ ] All decorative icons have `aria-hidden="true"`; all icon-only controls have descriptive `aria-label`.
- [ ] Respects OS reduced-motion preference globally.
