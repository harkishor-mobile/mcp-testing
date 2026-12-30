# MEMORY.md — Project Memory & Progress Tracker

Living source of truth for project state, confirmed decisions, Plane tracking metadata, implementation progress, and open questions for the **Developer Portfolio** project.

Cross-references: [SKILL.md](./SKILL.md) · [REQUIREMENTS.md](./REQUIREMENTS.md) · [DESIGN.md](./DESIGN.md) · [RULES.md](./RULES.md) · [TASKS.md](./TASKS.md)

---

## 1. Project Overview

| Attribute | Value |
| --- | --- |
| **Project Name** | Developer Portfolio |
| **Purpose** | Modern, clean, responsive, accessible professional developer portfolio with light/dark theme support and smooth animations. |
| **Current Phase** | All planned phases A–E complete (`DP-001`–`DP-018` **Done**) |
| **Website Implementation** | **Complete (`18/18` tasks Done)** — ready for real content & deployment |
| **Personal Content** | Fictional UI-testing demo data populated (**Alex Morgan** — `src/data/*.ts`) |

---

## 2. Repository & Project Location

| Attribute | Value |
| --- | --- |
| **GitHub Repository** | `harkishor-mobile/mcp-testing` (https://github.com/harkishor-mobile/mcp-testing) |
| **Local Repository Root** | `Learning/` (`/Users/mobile/Documents/mobile-dev/Learning`) |
| **Project Directory** | `Learning/developer-portfolio/` |
| **Active Git Branch** | `development` (tracking `origin/development`) |
| **Default Remote Branch** | `main` |

---

## 3. Confirmed Technology Stack

- **Framework:** Next.js `16.5.3` (App Router, Turbopack)
- **UI & Language:** React `19.3.1` / `react-dom` `19.3.1` + TypeScript `6.0.3` (`strict: true`, `noUncheckedIndexedAccess: true`, no `any`)
- **Linting:** ESLint `9.39.5` + `eslint-config-next` `16.5.3`
- **Styling:** Tailwind CSS `4.3.5` + `@tailwindcss/postcss` `4.3.5` (class-based `@custom-variant dark` configured in `src/app/globals.css`)
- **Animations:** Framer Motion `15.0.4` *(installed; `<MotionConfig reducedMotion="user">` & presets planned for `DP-003` / `DP-013`)*
- **Icons:** Lucide React (`lucide-react` `1.97.0`) *(installed)*
- **Typography:** `Inter` (`--font-inter`) + `JetBrains Mono` (`--font-jetbrains-mono`) via `next/font/google` *(configured in `src/app/layout.tsx` and `src/app/globals.css`)*
- **Theme Management:** Custom zero-dependency `ThemeProvider` (`useSyncExternalStore` + inline pre-hydration script in `src/lib/theme.ts`) with `prefers-color-scheme`, `localStorage` persistence, and cross-tab sync *(implemented in `DP-005`)*

---

## 4. Important Architecture Decisions

| ID | Decision | Status | Rationale |
| --- | --- | --- | --- |
| **AD-01** | Single-page portfolio layout with 9 semantic anchor sections (`#home` to `#contact` + Footer) | Confirmed (in docs) | Clean recruiter/client flow with smooth anchor navigation and mobile drawer. |
| **AD-02** | Server Components by default; isolate `"use client"` strictly to interactive components | Confirmed (in docs) | Minimizes JS bundle and improves Core Web Vitals. |
| **AD-03** | Decoupled placeholder data modules under `src/data/*.ts` typed by `src/types/portfolio.ts` | Confirmed (in docs) | Lets real developer info be plugged in later without touching UI components. |
| **AD-04** | Semantic CSS custom properties for light & dark themes mapped to Tailwind | Confirmed (in docs) | Guarantees crisp theme parity and prevents duplicate hardcoded hex values. |
| **AD-05** | Centralized Framer Motion presets in `src/lib/motion.ts` with `reducedMotion="user"` | Confirmed (in docs) | Consistent feel and guaranteed reduced-motion accessibility. |
| **AD-06** | Placeholder-first content policy — zero invented personal details | Confirmed | Protects accuracy until real developer content is supplied. |

---

## 5. Documentation Status

| File | Path | Status |
| --- | --- | --- |
| `SKILL.md` | `Learning/developer-portfolio/docs/SKILL.md` | Created — **Audited (pending approval)** |
| `REQUIREMENTS.md` | `Learning/developer-portfolio/docs/REQUIREMENTS.md` | Created — **Audited (pending approval)** |
| `DESIGN.md` | `Learning/developer-portfolio/docs/DESIGN.md` | Created — **Audited (pending approval)** |
| `RULES.md` | `Learning/developer-portfolio/docs/RULES.md` | Created — **Audited (pending approval)** |
| `MEMORY.md` | `Learning/developer-portfolio/docs/MEMORY.md` | Created — **Audited (pending approval)** |
| `TASKS.md` | `Learning/developer-portfolio/docs/TASKS.md` | Created — **Audited (pending approval)** |

---

## 6. Plane Project & Task Tracking Information

| Attribute | Value |
| --- | --- |
| **Plane Workspace Slug** | `mcp-testing-dev` |
| **Plane Workspace ID** | `5bb0780b-81b5-4934-931e-3b282ef513b4` |
| **Plane Project Name** | `MCP Testing` |
| **Plane Project Identifier** | `MCPTE` |
| **Plane Project ID** | `58b733f6-bf81-4ec7-8f85-3c26d3bb5f84` |
| **Available States** | `Backlog`, `Todo`, `In Progress`, `Done`, `Cancelled` |
| **Existing Integration Verification Item** | `MCPTE-8` — no longer accessible/present in Plane as of Phase 2 |
| **Portfolio Implementation Tasks** | `MCPTE-11`–`MCPTE-28` (`DP-001`–`DP-018`): all **18** tasks are **`Done`** |

> **Completion Policy (from `RULES.md`):** Before coding, verify the Plane task and move it to `In Progress` (re-fetch to confirm). Before marking `Done`, verify implementation, required checks (`tsc`, `lint`, `build`, theme/responsive checks), and a created completion comment (re-fetch comments to confirm), then update `Done` (re-fetch to confirm) and sync `TASKS.md` and `MEMORY.md`. Screenshots are **optional** and never required or blocking.

---

## 7. Implementation Progress

- **Overall Status:** **Complete (`18/18` Done)** — Phases A–E completed, verified with `typecheck`, `lint`, static audit, production `build` (`5/5` static pages), and SSR route verification.
- **Next Optional Steps:** Replace fictional `Alex Morgan` data (including broken 404 Unsplash portrait URL) with real content, wire a contact-form email delivery backend, set `NEXT_PUBLIC_SITE_URL`, and perform optional manual browser spot-checks.

### Completed Features
- [x] `DP-001` (`MCPTE-11`): Initialized Next.js `16.5.3` (Turbopack, App Router) + React `19.3.1` + TypeScript `6.0.3` (`strict: true`, `noUncheckedIndexedAccess: true`) + ESLint `9.39.5` inside `Learning/developer-portfolio/`. Created `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.gitignore`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, plus auto-generated `AGENTS.md`. Verified `typecheck`, `lint`, `build`, and `dev` server (`http://localhost:3000`). Evidence in Plane: screenshot `Screenshot 2026-12-30 at 4.49.47 PM.png` (`e0e878dd-26a8-4bf5-b70f-136c7af9ca5d`, 67,816 bytes) and completion comment (`9c8627a2-ee8c-431f-9152-434b19ffd793`). Completed `2026-12-30T11:21:17Z`.
- [x] `DP-002` (`MCPTE-12`): Configured Tailwind CSS `4.3.5` (`@tailwindcss/postcss` `4.3.5`, `postcss.config.mjs`, `@import "tailwindcss"`, `@custom-variant dark`), installed `framer-motion` `15.0.4` and `lucide-react` `1.97.0` (0 vulnerabilities), and updated `src/app/page.tsx` to use Tailwind utility classes. Verified `typecheck`, `lint`, `build`, and compiled CSS output. Completion comment (`bd99b0e6-b8e2-4a20-b0f0-9fadc38e0e06`). Completed `2026-12-30T11:37:09Z`.
- [x] `DP-003` (`MCPTE-13`): Established `public/`, `src/components/{layout,sections,ui}/`, strict `src/types/portfolio.ts` (zero `any`), `src/lib/{utils,motion}.ts`, 7 placeholder-only `src/data/*.ts` modules, `Inter` & `JetBrains Mono` fonts via `next/font/google` in `src/app/layout.tsx` with placeholder Open Graph/Twitter metadata and skip-to-main-content link (`#main-content`), mapped `--font-sans`/`--font-mono` in `src/app/globals.css`, and verified `typecheck`, `lint`, `build` (463ms). Completion comment (`8b48f494-60ca-468b-9c26-68f1efcbb039`). Completed `2026-12-30T11:42:09Z`.
- [x] `DP-004` (`MCPTE-14`): Implemented `:root` (light) and `.dark` (dark) WCAG AA semantic CSS custom properties mapped to Tailwind v4 `@theme inline` in `src/app/globals.css` (with reduced-motion smooth scroll), created 6 strict TypeScript UI primitives (`Container`, `SectionHeading`, `Button`, `Card`, `Badge`, `Reveal`) in `src/components/ui/`, updated `layout.tsx` and `page.tsx` to use semantic tokens. Verified zero hardcoded hex in components, zero `any`, `typecheck`, `lint`, `build` (689ms). Completion comment (`23201fc7-2db6-4b68-a623-fb8fb65465c1`). Completed `2026-12-30T11:47:31Z`.
- [x] `DP-005` (`MCPTE-15`): Implemented zero-dependency theme switching (`src/lib/theme.ts` anti-FOUC script, `src/components/layout/ThemeProvider.tsx` using `useSyncExternalStore` + `<MotionConfig reducedMotion="user">`, `src/components/layout/ThemeToggle.tsx` with Lucide `Sun`/`Moon` icons), wired into `layout.tsx` (`suppressHydrationWarning`) and `page.tsx`. Verified `typecheck`, `lint`, `build` (979ms). Completion comment (`4e8c703d-e3c4-41de-a605-39da6cb68034`). Completed `2026-12-30T11:54:15Z`.
- [x] `DP-006` (`MCPTE-16`): Implemented sticky `Navbar`, accessible `MobileMenu`, `Footer`, shared `SocialIcons` helper, and `isPlaceholderValue` utility. Completion comment (`84cb07b3-c241-4142-b82a-56ef0bc2363e`). Completed `2026-12-30T11:59:19Z`.
- [x] `DP-007` (`MCPTE-17`): Built `HeroSection` (`#home`) and `AboutSection` (`#about`) from placeholder `src/data/profile.ts`. Completion comment (`46809cf9-b41a-4f60-bbc8-2b99a0839958`). Completed `2026-12-30T11:59:21Z`.
- [x] `DP-008` (`MCPTE-18`): Built `ExperienceSection` (`#experience`) timeline cards from placeholder `src/data/experience.ts`. Completion comment (`19f80164-60ec-4d19-b932-d78715c3d61f`). Completed `2026-12-30T11:59:22Z`.
- [x] `DP-009` (`MCPTE-19`): Built `SkillsSection` (`#skills`) and `ToolsSection` (`#tools`) grouped cards/badges from placeholder `src/data/{skills,tools}.ts`. Completion comment (`0b7c0913-72d9-4275-937c-2bd54a45896d`). Completed `2026-12-30T12:04:19Z`.
- [x] `DP-010` (`MCPTE-20`): Built `ProjectsSection` (`#projects`) uniform-height cards with `aspect-video` preview slots and safe Demo/Code placeholders. Completion comment (`2c4530f7-6ea6-4863-af26-7f031bb305ab`). Completed `2026-12-30T12:04:22Z`.
- [x] `DP-011` (`MCPTE-21`): Built `AchievementsSection` (`#achievements`) balanced card grid with optional verification link. Completion comment (`c0e404c2-fadd-4e59-82c1-bee051dd5045`). Completed `2026-12-30T12:04:24Z`.
- [x] `DP-012` (`MCPTE-22`): Built `ContactSection` (`#contact`), `CopyEmailButton`, and accessible validated `ContactForm` with explicit unconfigured-backend notice. Completion comment (`e89eb4ee-9966-434e-bbba-d5750c8016b0`). Completed `2026-12-30T12:04:27Z`.
- [x] `DP-013` (`MCPTE-23`): Centralized `mobileMenuVariants`/`MENU_TRANSITION`/`MAX_STAGGER_DELAY`, clamped `Reveal` stagger, replaced `transition-all` in `Card`. Completion comment (`75b7a35e-c04c-4308-a356-738be2916ae8`). Completed `2026-12-30T12:36:54Z`.
- [x] `DP-014` (`MCPTE-24`): Tightened `Navbar` tablet sizing, enforced `min-h-11` mobile tap targets, added `min-w-0 break-all` on email, uniform `h-full` on `Skills`/`Tools` cards, and `overflow-x-clip` on `<main>`. Completion comment (`c7ce2263-0e1d-41d6-9dda-62707ef6c652`). Completed `2026-12-30T12:36:57Z`.
- [x] `DP-015` (`MCPTE-25`): Added `robots.ts`, `sitemap.ts`, themed `not-found.tsx`, `metadataBase`/canonical/OG URLs, and audited Server/Client boundaries (7 minimal leaf Client Components). Completion comment (`e20ad07a-103d-4c8f-893f-e07505fa481b`). Completed `2026-12-30T12:37:01Z`.
- [x] `DP-016` (`MCPTE-26`): Audited interactive flows, WCAG AA contrast, remote image HTTP status (`images.openai.com` `200`, Unsplash portrait `404`), static scan, and production SSR routes (`/` `200`, `/robots.txt` `200`, `/sitemap.xml` `200`, custom `404`); logged 6 defects for `DP-017`. Completion comment (`7cebca99-6e31-4f52-a5f5-4b9dabc16398`). Completed `2026-12-30T12:48:45Z`.
- [x] `DP-017` (`MCPTE-27`): Fixed all 6 `DP-016` defects (`SafeImage` fallback, `bg-subtle` AA contrast, `MobileMenu` `pointerdown` + `Escape` focus return, `CopyEmailButton` timer cleanup, `Navbar` top/bottom scroll checks, `ContactForm` focus on invalid field & notice wording). Re-verified `typecheck`, `lint`, static scan, `build` (`5/5`), and SSR routes. Completion comment (`e933df35-2dcf-4a8c-ac93-ceab273dd790`). Completed `2026-12-30T12:50:24Z`.
- [x] `DP-018` (`MCPTE-28`): Completed final documentation synchronization in `TASKS.md` and `MEMORY.md` (`18/18` Done; screenshots optional per `RULES.md`). Completion comment (`d229b986-3cfa-4506-84b5-5b07dcc83f30`).

### Pending Features
- [ ] Replace fictional demo data (`Alex Morgan`) and 404 Unsplash portrait URL with final real developer content when ready
- [ ] Configure real contact-form email delivery backend & `NEXT_PUBLIC_SITE_URL` before production deployment
- [ ] Optional manual spot-checks in Safari, Firefox, Edge, and Chrome

---

## 8. Known Issues

- **Tooling note (Chrome DevTools / Plane MCP):** Browser subagent cannot attach to Chrome unless remote debugging is enabled (`chrome://inspect/#remote-debugging`), and Plane MCP's `workitem_attachment` tool only supports `upload_from_url` (public URL). Because screenshots are **optional** under the updated Plane workflow, neither limitation blocks task completion.
- **Broken demo portrait URL (`src/data/profile.ts`):** `https://images.unsplash.com/photo-1500648767791-00dcc994a43b` returns `HTTP 404`. `SafeImage` handles this gracefully with the `AM` initials fallback until replaced with a valid local/hosted portrait.
- **Note (Repo-level, outside this project):** Local GitHub HTTPS push credential isolation was discussed earlier; keep any future PAT rotation outside chat and project files.

---

## 9. Important Future Decisions

These decisions remain open and should be confirmed with the user before or during implementation:

1. **Theme provider choice (Resolved in `DP-005`):** Selected custom zero-dependency React context (`useSyncExternalStore`) + inline pre-hydration script instead of adding `next-themes`.
2. **Contact form delivery:** Choose between client-side demo state / `mailto:` fallback vs. real backend delivery (e.g., Resend, Formspree, or Next.js Route Handler).
3. **Real developer content:** Supply `[DEVELOPER_NAME]`, `[ROLE_TITLE]`, bio, experience items, skills, project details/images/URLs, achievements, tools, resume link, contact email, social URLs, and production `[SITE_URL]`.
4. **Projects filtering:** Decide whether to add category filter tabs once the real list of projects is known.
5. **Plane task breakdown:** Confirm granularity and priorities for portfolio Plane tasks after documentation approval.
6. **Deployment target:** Confirm hosting platform (e.g., Vercel or other) before configuring canonical URLs and environment variables.

---

## 10. Changelog

| Date | Summary |
| --- | --- |
| `2026-12-30` | Created initial documentation suite (`SKILL.md`, `REQUIREMENTS.md`, `DESIGN.md`, `RULES.md`, `MEMORY.md`) in `Learning/developer-portfolio/`. |
| `2026-12-30` | Moved all 5 documentation files into `Learning/developer-portfolio/docs/` and added `TASKS.md`. |
| `2026-12-30` | Completed documentation audit: aligned all `docs/` paths and cross-references, added `TASKS.md` sync rule to `RULES.md`, and tightened dark/light WCAG AA color contrast tokens in `DESIGN.md`. |
| `2026-12-30` | Created `MCPTE-11`–`MCPTE-28` (`DP-001`–`DP-018`) in Plane with `blocked_by` relations, aligned titles to `[MCPTE-XX]`, and pushed docs to `origin/development` (`e3c3845`). |
| `2026-12-30` | Moved `MCPTE-11` (`DP-001`) to `In Progress`; initialized Next.js `16.5.3` App Router + React `19.3.1` + TypeScript `6.0.3` + ESLint `9.39.5` in `developer-portfolio/`. `typecheck`, `lint`, `build`, and `dev` server passed. |
| `2026-12-30` | Verified screenshot attachment (`e0e878dd-26a8-4bf5-b70f-136c7af9ca5d`), posted & verified completion comment (`9c8627a2-ee8c-431f-9152-434b19ffd793`), and moved `MCPTE-11` (`DP-001`) to `Done`. |
| `2026-12-30` | Updated Plane completion workflow across docs: `In Progress` verified before start; verified implementation + verified completion comment required before `Done`; `Done` verified after update; `TASKS.md` & `MEMORY.md` kept in sync; screenshots and attachments are optional and never block completion. |
| `2026-12-30` | Pushed `DP-001` & updated workflow docs to `origin/development` (`4fd29c6`). |
| `2026-12-30` | Completed `DP-002` (`MCPTE-12`): configured Tailwind CSS `4.3.5` + `@tailwindcss/postcss` `4.3.5`, installed `framer-motion` `15.0.4` & `lucide-react` `1.97.0`, verified `typecheck`/`lint`/`build`, posted comment (`bd99b0e6-b8e2-4a20-b0f0-9fadc38e0e06`), and moved `MCPTE-12` to `Done`. |
| `2026-12-30` | Pushed `DP-002` to `origin/development` (`15c2f4b`). |
| `2026-12-30` | Completed `DP-003` (`MCPTE-13`): created reusable `src/` architecture, strict types, `lib/{utils,motion}.ts`, 7 placeholder data modules, Google fonts + skip link in `layout.tsx`, verified `typecheck`/`lint`/`build`, posted comment (`8b48f494-60ca-468b-9c26-68f1efcbb039`), and moved `MCPTE-13` to `Done`. |
| `2026-12-30` | Pushed `DP-003` to `origin/development` (`4093750`). |
| `2026-12-30` | Completed `DP-004` (`MCPTE-14`): implemented WCAG AA light/dark CSS tokens and 6 UI primitives (`Container`, `SectionHeading`, `Button`, `Card`, `Badge`, `Reveal`), verified zero hex/any, `typecheck`/`lint`/`build`, posted comment (`23201fc7-2db6-4b68-a623-fb8fb65465c1`), and moved `MCPTE-14` to `Done`. |
| `2026-12-30` | Pushed `DP-004` to `origin/development` (`deaacb4`). |
| `2026-12-30` | Completed `DP-005` (`MCPTE-15`): implemented zero-dependency `ThemeProvider` (`useSyncExternalStore` + `<MotionConfig reducedMotion="user">`), `ThemeToggle`, and `src/lib/theme.ts` anti-FOUC script; verified `typecheck`/`lint`/`build`, posted comment (`4e8c703d-e3c4-41de-a605-39da6cb68034`), and moved `MCPTE-15` to `Done`. |
| `2026-12-30` | Pushed `DP-005` to `origin/development` (`7bb3ca2`). |
| `2026-12-30` | Completed `DP-006`–`DP-008` (`MCPTE-16`–`MCPTE-18`): built `Navbar`, `MobileMenu`, `Footer`, `SocialIcons`, `HeroSection`, `AboutSection`, and `ExperienceSection`; verified `typecheck`/`lint`/`build`, posted & verified comments, and moved all 3 to `Done`. |
| `2026-12-30` | Pushed `DP-006`–`DP-008` to `origin/development` (`0564bfc`). |
| `2026-12-30` | Completed `DP-009`–`DP-012` (`MCPTE-19`–`MCPTE-22`): built `SkillsSection`, `ToolsSection`, `ProjectsSection`, `AchievementsSection`, `ContactSection`, `CopyEmailButton`, and `ContactForm` (all 9 sections now composed); verified `typecheck`/`lint`/`build`, posted & verified comments, and moved all 4 to `Done`. |
| `2026-12-30` | Pushed `DP-009`–`DP-012` to `origin/development` (`6a93b39`). |
| `2026-12-30` | Populated fictional UI-testing demo data (`Alex Morgan`) across `src/data/*.ts`, synced metadata in `layout.tsx`, and added `images.unsplash.com` / `images.openai.com` to `next.config.ts` `remotePatterns`. |
| `2026-12-30` | Pushed demo data to `origin/development` (`98b9df6`). |
| `2026-12-30` | Completed Phase D (`DP-013`–`DP-015` / `MCPTE-23`–`MCPTE-25`): motion polish, responsive audit/fixes, `robots.ts`, `sitemap.ts`, `not-found.tsx`, `metadataBase`/canonical/OG URLs, and Server/Client audit; verified `typecheck`/`lint`/`build` (5/5 static pages), posted comments, and moved all 3 to `Done`. |
| `2026-12-30` | Pushed Phase D to `origin/development` (`e4a778a`). |
| `2026-12-30` | Updated theme palette to **Midnight Navy, Electric Blue, and Violet** across `globals.css`, `Badge.tsx` (`violet` variant), `HeroSection`, `ProjectsSection`, `AchievementsSection`, `ExperienceSection`, and `docs/DESIGN.md` (all pairs WCAG AA verified). |
| `2026-12-30` | Pushed Midnight Navy / Electric Blue / Violet palette update to `origin/development` (`4804213`). |
| `2026-12-30` | Completed Phase E (`DP-016`–`DP-018` / `MCPTE-26`–`MCPTE-28`): ran cross-device/browser code audit + SSR route checks, logged and fixed 6 defects (`SafeImage`, AA placeholder contrast, `MobileMenu` `pointerdown` & `Escape` focus return, `CopyEmailButton` timer cleanup, `Navbar` scroll edge cases, `ContactForm` error focus & wording), verified `typecheck`/`lint`/static scan/`build` (`5/5`)/SSR, posted & verified Plane comments, and synced `TASKS.md` & `MEMORY.md` (`18/18` Done). |
