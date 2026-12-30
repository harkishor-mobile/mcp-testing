# SKILL.md — Technical Skills & Implementation Playbook

This document defines the technical capabilities, confirmed stack, component architecture, and engineering practices required to build the **Developer Portfolio** inside `Learning/developer-portfolio/`.

All implementation must align with [REQUIREMENTS.md](./REQUIREMENTS.md), [DESIGN.md](./DESIGN.md), [RULES.md](./RULES.md), [MEMORY.md](./MEMORY.md), and [TASKS.md](./TASKS.md).

---

## 1. Confirmed Technology Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Framework | **Next.js (App Router)** | File-based routing, Server Components, metadata/SEO APIs, image & font optimization |
| UI & Language | **React + TypeScript** | Strict type-safe component development (`strict: true`, no `any`) |
| Styling | **Tailwind CSS** | Utility-first styling, responsive design, CSS variable theme tokens |
| Animations | **Framer Motion** | Scroll reveals, layout transitions, micro-interactions, reduced-motion support |
| Icons | **Lucide React** | Lightweight, consistent, tree-shakable SVG icon set |
| Typography | **`next/font/google`** | Self-hosted zero-CLS loading for `Inter` (sans) and `JetBrains Mono` (mono) |
| Theming | **CSS custom properties + class-based dark mode** | Seamless light/dark theme switching without flash of unstyled theme (FOUC); confirm minimal provider approach (`next-themes` or custom context + inline init script) before package install |

---

## 2. Core Implementation Skills

### 2.1 Next.js App Router
- **Server Components by default:** Keep `layout.tsx`, `page.tsx`, and static content sections as React Server Components to minimize shipped JavaScript.
- **Scoped Client Components:** Add `"use client"` only where interactivity, browser APIs, or Framer Motion hooks are required (e.g., `Navbar`, `MobileMenu`, `ThemeToggle`, `ThemeProvider`, `ContactForm`, `Reveal`).
- **Metadata & SEO:** Use Next.js `Metadata` export in `src/app/layout.tsx`, plus `src/app/sitemap.ts` and `src/app/robots.ts`.
- **Fonts & Media:** Load fonts with `next/font/google` and attach CSS variables to `<html>`; render any future raster images with `next/image` (explicit `width`/`height` or `fill` + `sizes`).
- **Error & Not-Found Boundaries:** Provide clean `not-found.tsx` and basic metadata fallbacks when appropriate.

### 2.2 React & TypeScript
- Enable TypeScript `strict: true` (including `noUncheckedIndexedAccess` where practical).
- Model all portfolio data in dedicated interfaces inside `src/types/portfolio.ts` (`ProfileData`, `ExperienceItem`, `SkillCategory`, `ProjectItem`, `AchievementItem`, `ToolCategory`, `NavItem`, `SocialLink`).
- Prefer explicit prop interfaces, discriminated unions for state (e.g., form submission status: `'idle' | 'submitting' | 'success' | 'error'`), and `type`-only imports (`import type`).
- Avoid `any`, unsafe type assertions (`as Foo` without validation), and non-null assertions (`!`).
- Keep components pure, single-purpose, and composable.

### 2.3 Tailwind CSS & Design Tokens
- Map semantic light and dark palette tokens defined in [DESIGN.md](./DESIGN.md) to CSS custom properties inside `src/app/globals.css` (`:root` for light, `.dark` for dark).
- Use Tailwind utilities consuming those semantic tokens (e.g., background, elevated surface, border, primary/secondary/muted text, accent) instead of duplicating raw hex values across components.
- Follow **mobile-first** class ordering (`base` → `sm:` → `md:` → `lg:` → `xl:`).
- Use consistent spacing scale and container max-width (`max-w-6xl mx-auto px-4 sm:px-6 lg:px-8`).

### 2.4 Light / Dark Theme Implementation
- **System preference detection:** Default to the user's `prefers-color-scheme` on first visit, then persist explicit user selection in `localStorage`.
- **No theme flash (FOUC):** Apply the resolved theme class before first paint (via `next-themes` with `attribute="class"` + `suppressHydrationWarning` on `<html>`, or an equivalent minimal inline script).
- **Accessible toggle:** `ThemeToggle` must expose a clear `aria-label` (e.g., `"Switch to dark mode"` / `"Switch to light mode"`), use Lucide `Sun` / `Moon` icons, and avoid hydration mismatch by rendering theme-dependent labels/icons cleanly after mount.
- **Full parity:** Every component, card, badge, input, border, focus ring, and hover state must be verified in **both** light and dark themes.

### 2.5 Framer Motion
- Wrap the app in `<MotionConfig reducedMotion="user">` so OS reduced-motion preferences are automatically respected.
- Centralize animation presets (durations, easings, viewport settings, reusable variants) in `src/lib/motion.ts`.
- Animate only GPU-composited properties (`transform`, `opacity`) to avoid layout thrashing.
- Trigger scroll reveals with `viewport={{ once: true, amount: "some" }}` or a low threshold so tall mobile sections never remain stuck invisible.
- Keep motion subtle, fast, and purposeful (no distracting infinite loops or heavy parallax).

### 2.6 Lucide React
- Import only the icons actually used (named imports from `lucide-react`).
- Size icons consistently via utility classes (`size-4`, `size-5`, `size-6`) and keep stroke widths uniform.
- Mark decorative icons with `aria-hidden="true"`; provide `aria-label` or screen-reader text for icon-only buttons/links.

### 2.7 Responsive UI Development
- Design for `360px`–`430px` mobile screens first, then scale smoothly across tablet (`768px`) and desktop (`1024px`, `1280px+`).
- Prevent horizontal overflow at every breakpoint (`overflow-x-clip` only if genuinely needed, never masking layout bugs).
- Ensure interactive tap targets are at least `44×44px` on touch devices.
- Collapse desktop navigation into a keyboard-accessible mobile drawer/menu below `md` (`768px`).

### 2.8 Accessibility (a11y)
- Use semantic HTML landmarks: `<header>`, `<nav>`, `<main>`, `<section id="..." aria-labelledby="...">`, `<article>`, `<footer>`.
- Maintain strict heading hierarchy (`<h1>` once in Hero, `<h2>` for section titles, `<h3>` for card/item titles).
- Add a visible-on-focus "Skip to main content" link at the top of `layout.tsx`.
- Ensure WCAG 2.1 AA contrast ratios (`≥ 4.5:1` for normal text, `≥ 3:1` for large text and UI components) in both light and dark modes.
- Keep keyboard navigation complete: visible `focus-visible` rings, `Escape` closes mobile menu, proper `<label>`/`htmlFor` associations on form fields, and `aria-live="polite"` for form feedback.

### 2.9 SEO & Performance
- Complete Open Graph and Twitter metadata, canonical URL placeholder (`[SITE_URL]`), descriptive `<title>` and `<meta name="description">`.
- Include structured `sitemap.ts` and `robots.ts`.
- Optional: JSON-LD `Person` schema using placeholders only until real developer details are provided.
- Keep bundle lean: prefer Server Components, avoid unnecessary third-party libraries, and avoid importing entire icon packs or heavy animation plugins.
- Target strong Core Web Vitals (fast LCP, zero CLS via `next/font` and explicit media dimensions, low INP).

---

## 3. Component Architecture

Planned directory structure under `Learning/developer-portfolio/`:

```text
developer-portfolio/
├── docs/
│   ├── SKILL.md
│   ├── REQUIREMENTS.md
│   ├── DESIGN.md
│   ├── RULES.md
│   ├── MEMORY.md
│   └── TASKS.md
├── public/                       # Static assets (created during implementation)
├── src/
│   ├── app/
│   │   ├── globals.css           # Tailwind directives + light/dark CSS tokens
│   │   ├── layout.tsx            # Root layout, fonts, ThemeProvider, MotionConfig, SEO metadata
│   │   ├── page.tsx              # Composes all 9 portfolio sections
│   │   ├── robots.ts             # Search crawler rules
│   │   └── sitemap.ts            # XML sitemap definition
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Navbar.tsx        # Sticky top navigation + scroll state
│   │   │   ├── MobileMenu.tsx    # Accessible mobile navigation menu
│   │   │   ├── ThemeProvider.tsx # Client theme provider wrapper
│   │   │   ├── ThemeToggle.tsx   # Light/dark toggle button
│   │   │   └── Footer.tsx        # Footer with quick links, socials, copyright
│   │   ├── sections/
│   │   │   ├── HeroSection.tsx
│   │   │   ├── AboutSection.tsx
│   │   │   ├── ExperienceSection.tsx
│   │   │   ├── SkillsSection.tsx
│   │   │   ├── ProjectsSection.tsx
│   │   │   ├── AchievementsSection.tsx
│   │   │   ├── ToolsSection.tsx
│   │   │   └── ContactSection.tsx
│   │   └── ui/
│   │       ├── Badge.tsx
│   │       ├── Button.tsx
│   │       ├── Card.tsx
│   │       ├── Container.tsx
│   │       ├── Reveal.tsx        # Reusable Framer Motion scroll-reveal wrapper
│   │       └── SectionHeading.tsx
│   ├── data/
│   │   ├── profile.ts            # Hero, About, Contact & social placeholders
│   │   ├── experience.ts         # Experience timeline placeholders
│   │   ├── skills.ts             # Technical skills categories placeholders
│   │   ├── projects.ts           # Projects showcase placeholders
│   │   ├── achievements.ts       # Achievements placeholders
│   │   ├── tools.ts              # Dev tools & technologies placeholders
│   │   └── navigation.ts         # Header & footer anchor navigation config
│   ├── lib/
│   │   ├── motion.ts             # Shared Framer Motion variants & transitions
│   │   └── utils.ts              # Class-name helper (no unnecessary bloat)
│   └── types/
│       └── portfolio.ts          # Shared TypeScript interfaces
├── next.config.ts
├── tsconfig.json
└── package.json
```

> **Note:** No source files, `package.json`, or configuration files exist yet. This structure is the blueprint for implementation after documentation approval and Plane task planning.

---

## 4. Coding Practices & Verification Checklist

- Keep content strictly separated from presentation: **all editable text and placeholders live in `src/data/*.ts`**.
- Never hardcode personal developer info, companies, metrics, or URLs inside JSX components.
- Keep components concise (ideally under ~150 lines); extract repeated UI patterns into `src/components/ui/`.
- Verify every feature before completion with:
  - `npx tsc --noEmit` (zero TypeScript errors)
  - `npm run lint` (zero lint errors)
  - `npm run build` (clean production build)
  - Manual visual check in **light mode**, **dark mode**, **mobile**, **tablet**, and **desktop** viewports (screenshots are optional for debugging or visual review and are **not** required for Plane task completion).
- Follow the Plane task workflow in [RULES.md](./RULES.md) and [TASKS.md](./TASKS.md): move the task to `In Progress` and verify before starting; after verification, add and verify a completion comment, move the task to `Done` and verify, then update `TASKS.md` and `MEMORY.md`.
