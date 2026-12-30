# TASKS.md — Project Task Tracker

Centralized task tracking document for the **Developer Portfolio Website** inside `Learning/developer-portfolio/`.

Cross-references: [SKILL.md](./SKILL.md) · [REQUIREMENTS.md](./REQUIREMENTS.md) · [DESIGN.md](./DESIGN.md) · [RULES.md](./RULES.md) · [MEMORY.md](./MEMORY.md)

---

## 1. Project Overview

`TASKS.md` serves as the single local index mapping **Developer Portfolio** development work to **Plane** (`mcp-testing-dev` / project `MCP Testing`, identifier `MCPTE`). It tracks task ownership of requirements, current workflow status, priorities, dependencies, and completion counts so repository progress stays aligned with Plane.

| Attribute | Value |
| --- | --- |
| **Project** | Developer Portfolio (`Learning/developer-portfolio/`) |
| **Plane Workspace** | `mcp-testing-dev` |
| **Plane Project** | `MCP Testing` (`MCPTE`) |
| **Active Git Branch** | `development` |
| **Task Breakdown Status** | Created in Plane (`MCPTE-11`–`MCPTE-28`: 0 `Backlog`, 18 `Done`) |

---

## 2. Task Status Definitions

All tasks use exactly these five statuses, matching the configured workflow states in Plane project `MCPTE`:

| Status | Plane Group | Definition |
| --- | --- | --- |
| **Backlog** | `backlog` | Planned or identified work that is documented for later consideration and not yet prioritized or ready to start. |
| **Todo** | `unstarted` | Approved and clearly scoped task ready to be picked up for implementation. |
| **In Progress** | `started` | Task actively being worked on, implemented, or verified. |
| **Done** | `completed` | Task fully implemented, verified (required tests/checks), documented with a verified Plane completion comment, and confirmed `Done` in Plane. Screenshots are optional and never required. |
| **Cancelled** | `cancelled` | Task intentionally dropped, superseded, or deemed out of scope; must include a documented reason. |

---

## 3. Task List

| Task ID | Task Name | Description | Status | Plane Task ID | Priority | Dependencies |
| --- | --- | --- | --- | --- | --- | --- |
| **DP-001** | [MCPTE-11] Initialize Next.js project with TypeScript and App Router | Phase A – Setup: Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `6.0.3` (`strict` + `noUncheckedIndexedAccess`), ESLint `9.39.5` initialized in `Learning/developer-portfolio/`. `typecheck`, `lint`, `build`, `dev` server (`localhost:3000`), and visual check passed. Screenshot attached (`e0e878dd-26a8-4bf5-b70f-136c7af9ca5d`) & completion comment added (`9c8627a2-ee8c-431f-9152-434b19ffd793`). | Done | `MCPTE-11` | High | None |
| **DP-002** | [MCPTE-12] Configure Tailwind CSS, dependencies and development scripts | Phase A – Setup: Tailwind CSS `4.3.5` (`@tailwindcss/postcss` `4.3.5`), `framer-motion` `15.0.4`, and `lucide-react` `1.97.0` installed (0 vulnerabilities). Created `postcss.config.mjs`, updated `src/app/globals.css` (`@import "tailwindcss"`, `@custom-variant dark`) and `src/app/page.tsx`. Verified `typecheck`, `lint`, `build`, and compiled Tailwind CSS output. Completion comment added (`bd99b0e6-b8e2-4a20-b0f0-9fadc38e0e06`). | Done | `MCPTE-12` | High | DP-001 (`MCPTE-11`) |
| **DP-003** | [MCPTE-13] Establish reusable folder structure and base application layout | Phase A – Setup: Created `public/`, `src/components/{layout,sections,ui}/`, strict `src/types/portfolio.ts` (zero `any`), `src/lib/{utils,motion}.ts`, 7 placeholder-only `src/data/*.ts` modules, `Inter` & `JetBrains Mono` in `src/app/layout.tsx` with placeholder metadata and skip-to-main-content link (`#main-content`). Verified `typecheck`, `lint`, `build`. Completion comment added (`8b48f494-60ca-468b-9c26-68f1efcbb039`). | Done | `MCPTE-13` | High | DP-002 (`MCPTE-12`) |
| **DP-004** | [MCPTE-14] Implement design tokens, typography, colors and reusable UI components | Phase B – Design Foundation: Implemented WCAG AA `:root`/`.dark` CSS tokens mapped to Tailwind v4 `@theme inline` in `globals.css`, plus `Container`, `SectionHeading`, `Button`, `Card`, `Badge`, and `Reveal` in `src/components/ui/`. Zero hardcoded hex colors or `any`. Verified `typecheck`, `lint`, `build`. Completion comment added (`23201fc7-2db6-4b68-a623-fb8fb65465c1`). | Done | `MCPTE-14` | High | DP-003 (`MCPTE-13`) |
| **DP-005** | [MCPTE-15] Implement light/dark theme switching with persistence | Phase B – Design Foundation: Zero-dependency `ThemeProvider` (`useSyncExternalStore` + `<MotionConfig reducedMotion="user">`), `ThemeToggle` (Lucide `Sun`/`Moon`), shared `src/lib/theme.ts` anti-FOUC script, `prefers-color-scheme`, `localStorage` persistence, and cross-tab sync. Verified `typecheck`, `lint`, `build`. Completion comment added (`4e8c703d-e3c4-41de-a605-39da6cb68034`). | Done | `MCPTE-15` | High | DP-004 (`MCPTE-14`) |
| **DP-006** | [MCPTE-16] Implement responsive navigation and footer | Phase B – Design Foundation: Built sticky `Navbar` (scroll backdrop + `IntersectionObserver` active highlight), Framer Motion `MobileMenu` (`44×44px`, `Escape`/outside click close), `Footer` (quick links, socials, dynamic year, back-to-top), and shared `SocialIcons` helper. Verified `typecheck`, `lint`, `build`. Completion comment (`84cb07b3-c241-4142-b82a-56ef0bc2363e`). | Done | `MCPTE-16` | High | DP-004 (`MCPTE-14`), DP-005 (`MCPTE-15`) |
| **DP-007** | [MCPTE-17] Build Hero and About sections | Phase C – Portfolio Sections: Built `HeroSection` (`#home`) and `AboutSection` (`#about`) from placeholder `src/data/profile.ts` with single `<h1>`, CTAs, safe placeholder resume/social/image handling, and 2×2 highlights grid. Verified `typecheck`, `lint`, `build`. Completion comment (`46809cf9-b41a-4f60-bbc8-2b99a0839958`). | Done | `MCPTE-17` | High | DP-006 (`MCPTE-16`) |
| **DP-008** | [MCPTE-18] Build Professional Experience section | Phase C – Portfolio Sections: Built `ExperienceSection` (`#experience`) timeline cards from placeholder `src/data/experience.ts` with role, company, timeframe, location, bullet highlights, and tech badges. Verified `typecheck`, `lint`, `build`. Completion comment (`19f80164-60ec-4d19-b932-d78715c3d61f`). | Done | `MCPTE-18` | Medium | DP-004 (`MCPTE-14`) |
| **DP-009** | [MCPTE-19] Build Technical Skills and Development Tools sections | Phase C – Portfolio Sections: Built `SkillsSection` (`#skills`) and `ToolsSection` (`#tools`) grouped cards/badges from placeholder `src/data/{skills,tools}.ts` with Lucide icons (no fake percentages). Verified `typecheck`, `lint`, `build`. Completion comment (`0b7c0913-72d9-4275-937c-2bd54a45896d`). | Done | `MCPTE-19` | Medium | DP-004 (`MCPTE-14`) |
| **DP-010** | [MCPTE-20] Build Projects Showcase section | Phase C – Portfolio Sections: Built `ProjectsSection` (`#projects`) uniform-height cards with `aspect-video` preview slots, Featured badge, tech tags, and safe disabled placeholder Demo/Code links. Verified `typecheck`, `lint`, `build`. Completion comment (`2c4530f7-6ea6-4863-af26-7f031bb305ab`). | Done | `MCPTE-20` | High | DP-004 (`MCPTE-14`) |
| **DP-011** | [MCPTE-21] Build Achievements section | Phase C – Portfolio Sections: Built `AchievementsSection` (`#achievements`) balanced card grid with `Award`/`Calendar` icons and optional verification link omitted when placeholder. Verified `typecheck`, `lint`, `build`. Completion comment (`c0e404c2-fadd-4e59-82c1-bee051dd5045`). | Done | `MCPTE-21` | Medium | DP-004 (`MCPTE-14`) |
| **DP-012** | [MCPTE-22] Build Contact section | Phase C – Portfolio Sections: Built `ContactSection` (`#contact`), `CopyEmailButton`, and accessible validated `ContactForm` (`aria-invalid`, `aria-describedby`, `aria-live="polite"`, explicit unconfigured-backend notice). All 9 sections composed in `src/app/page.tsx`. Verified `typecheck`, `lint`, `build`. Completion comment (`e89eb4ee-9966-434e-bbba-d5750c8016b0`). | Done | `MCPTE-22` | High | DP-004 (`MCPTE-14`) |
| **DP-013** | [MCPTE-23] Implement smooth animations and transitions | Phase D – Interaction & Polish: Added `MAX_STAGGER_DELAY`, `MENU_TRANSITION`, and `mobileMenuVariants` in `src/lib/motion.ts`; clamped `Reveal` stagger; updated `MobileMenu` to use shared variants; replaced `transition-all` in `Card` with `transition-[transform,border-color,box-shadow]`. Verified `typecheck`, `lint`, `build`. Comment (`75b7a35e-c04c-4308-a356-738be2916ae8`). | Done | `MCPTE-23` | Medium | DP-007–DP-012 (`MCPTE-17`–`MCPTE-22`) |
| **DP-014** | [MCPTE-24] Implement responsive layouts for mobile, tablet and desktop | Phase D – Interaction & Polish: Tightened `Navbar` tablet spacing (`768px`), enforced `min-h-11` mobile tap targets on `Button` & `ContactForm` inputs, added `min-w-0 break-all` on email display, uniform `h-full` on `Skills`/`Tools` card reveals, and `overflow-x-clip` on `<main>`. Verified `typecheck`, `lint`, `build`. Comment (`c7ce2263-0e1d-41d6-9dda-62707ef6c652`). | Done | `MCPTE-24` | High | DP-006–DP-012 (`MCPTE-16`–`MCPTE-22`) |
| **DP-015** | [MCPTE-25] Improve accessibility, SEO and performance | Phase D – Interaction & Polish: Added `src/app/robots.ts`, `src/app/sitemap.ts`, themed `src/app/not-found.tsx`, `metadataBase`/canonical/OG URLs in `layout.tsx`, and audited Server/Client boundaries (only 7 minimal leaf Client Components). Verified `typecheck`, `lint`, `build`. Comment (`e20ad07a-103d-4c8f-893f-e07505fa481b`). | Done | `MCPTE-25` | High | DP-013 (`MCPTE-23`), DP-014 (`MCPTE-24`) |
| **DP-016** | [MCPTE-26] Perform cross-device and cross-browser verification | Phase E – Testing & Delivery: Executed code-level audit, WCAG 2.1 AA contrast math, remote image HTTP checks (`images.openai.com` `200`, Unsplash portrait `404`), static scan (`CLEAN_STATIC_SCAN`), and production SSR route checks (`/` `200`, `/robots.txt` `200`, `/sitemap.xml` `200`, custom `404`). Logged 6 defects for DP-017; noted manual browser spot-checks recommended (Chrome DevTools remote debugging unavailable). Comment (`7cebca99-6e31-4f52-a5f5-4b9dabc16398`). | Done | `MCPTE-26` | High | DP-015 (`MCPTE-25`) |
| **DP-017** | [MCPTE-27] Fix identified UI and functional issues | Phase E – Testing & Delivery: Fixed all 6 DP-016 defects — added `SafeImage` `onError` fallback (`AboutSection` initials badge & `ProjectsSection` card fallback), changed placeholder text on `bg-subtle` to `text-ink-secondary` (`6.92:1` AA), upgraded `MobileMenu` to `pointerdown` + `Escape` focus return (`Button` `ComponentPropsWithRef`), added `CopyEmailButton` timer cleanup ref, added `Navbar` top/bottom scroll checks, and focused first invalid field + refined notice in `ContactForm`. Verified `typecheck`, `lint`, static scan, `build` (5/5), and SSR routes. Comment (`e933df35-2dcf-4a8c-ac93-ceab273dd790`). | Done | `MCPTE-27` | Medium | DP-016 (`MCPTE-26`) |
| **DP-018** | [MCPTE-28] Capture final screenshots and complete project documentation | Phase E – Testing & Delivery: Updated `MEMORY.md` and `TASKS.md` to reflect completed Phases A–E (`18/18` Done), final verification results, and follow-up notes. Screenshots optional per updated `RULES.md`. Comment (`d229b986-3cfa-4506-84b5-5b07dcc83f30`). | Done | `MCPTE-28` | Medium | DP-017 (`MCPTE-27`) |

> **Note:** Native `blocked_by` dependency relations are configured directly in Plane matching the Dependencies column above. Existing unrelated task `MCPTE-8` (*Verify Plane MCP Integration*) is tracked separately and excluded from the portfolio counts below.

---

## 4. Workflow Rules

- Every development task must have a unique **Task ID**.
- Every Plane task must have its corresponding entry in this document.
- Keep task statuses synchronized with Plane (`mcp-testing-dev` / `MCPTE`).
- **Before starting a task:**
  1. Find the exact Plane task and verify its title and current status.
  2. Update its status to `In Progress`.
  3. Fetch the task again and verify the status is `In Progress`.
  4. Start implementation only after successful verification.
- **After completing a task:**
  1. Complete the implementation and run required tests and verification (`tsc`, `lint`, `build` where applicable, and theme/responsive checks).
  2. Add a meaningful **completion comment** to the Plane task with actual implementation details and verification results.
  3. Fetch task comments and verify the comment was successfully created.
  4. Update the Plane task status from `In Progress` to `Done`.
  5. Fetch the task again and verify its final status is `Done`.
  6. Update `TASKS.md` and `MEMORY.md` (`Task List`, `Completion Summary`, and progress/changelog) with actual completion details.
- **Screenshots are optional:** Screenshot capture and attachment in Plane are **not** mandatory, must **not** block task completion, and must **not** require asking the user to upload screenshots manually. Screenshots may be used optionally for debugging or visual review only.
- **Failure handling:**
  - If implementation or required verification fails, keep the task `In Progress`, do **not** mark it `Done`, and report the exact failure.
  - If Plane comment creation or verification fails, keep the task `In Progress`, do **not** mark it `Done`, and report the exact error.
  - If the status update fails, do **not** claim completion and report the actual verified status.
- Record **Cancelled** tasks with a clear reason (either in the Description/notes or Plane comment).
- Update this document (`Task List` and `Completion Summary`) whenever any task status changes.

---

## 5. Completion Summary

| Status | Count |
| --- | ---: |
| **Backlog** | 0 |
| **Todo** | 0 |
| **In Progress** | 0 |
| **Done** | 18 |
| **Cancelled** | 0 |
| **Total** | **18** |

> *Counts reflect the 18 Developer Portfolio tasks (`DP-001`–`DP-018` / `MCPTE-11`–`MCPTE-28`) created in Plane.*
