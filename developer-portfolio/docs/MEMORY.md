# MEMORY.md — Project Memory & Progress Tracker

Living source of truth for project state, confirmed decisions, Plane tracking metadata, implementation progress, and open questions for the **Developer Portfolio** project.

Cross-references: [SKILL.md](./SKILL.md) · [REQUIREMENTS.md](./REQUIREMENTS.md) · [DESIGN.md](./DESIGN.md) · [RULES.md](./RULES.md) · [TASKS.md](./TASKS.md)

---

## 1. Project Overview

| Attribute | Value |
| --- | --- |
| **Project Name** | Developer Portfolio |
| **Purpose** | Modern, clean, responsive, accessible professional developer portfolio with light/dark theme support and smooth animations. |
| **Current Phase** | Documentation created — **pending verification & approval** |
| **Website Implementation** | **Not started** |
| **Personal Content** | Not yet provided (placeholders only — no invented details) |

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

- **Framework:** Next.js (App Router)
- **UI & Language:** React + TypeScript (`strict: true`, no `any`)
- **Styling:** Tailwind CSS (CSS custom properties + class-based dark mode)
- **Animations:** Framer Motion (`<MotionConfig reducedMotion="user">`)
- **Icons:** Lucide React (`lucide-react`)
- **Typography:** `Inter` + `JetBrains Mono` via `next/font/google`
- **Theme Management:** Light/dark toggle with system preference detection & `localStorage` persistence *(exact minimal helper to confirm before package install)*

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
| **Existing Integration Verification Item** | `MCPTE-8` — *Verify Plane MCP Integration* (`In Progress`, priority `medium`) |
| **Portfolio Implementation Tasks** | **Not created yet** (awaiting user approval after documentation review) |

> **Completion Policy (from `RULES.md`):** No Plane task may be moved to `Done` without verification (`tsc`, `lint`, `build`, responsive & light/dark checks), a meaningful completion comment, and relevant completion screenshots attached.

---

## 7. Implementation Progress

- **Overall Status:** **Not started** (0% implementation complete)
- **Next Approved Milestone:** Approve the 6 audited documentation files → plan & create Plane tasks → scaffold Next.js app.

### Completed Features
- *None yet — documentation phase only.*

### Pending Features
- [ ] Next.js App Router + TypeScript + Tailwind CSS + Framer Motion + Lucide React scaffolding
- [ ] Theme system (Light & Dark CSS tokens, `ThemeProvider`, `ThemeToggle`, system preference + persistence)
- [ ] Shared UI primitives (`Container`, `SectionHeading`, `Button`, `Card`, `Badge`, `Reveal`)
- [ ] Responsive Navigation (`Navbar` + accessible `MobileMenu`)
- [ ] Hero / Introduction section (`#home`)
- [ ] About Me section (`#about`)
- [ ] Professional Experience section (`#experience`)
- [ ] Technical Skills section (`#skills`)
- [ ] Projects Showcase section (`#projects`)
- [ ] Achievements section (`#achievements`)
- [ ] Development Tools & Technologies section (`#tools`)
- [ ] Contact Section (`#contact`) with validation & copy-email action
- [ ] Footer with quick links, social links, copyright & back-to-top
- [ ] SEO setup (`Metadata`, Open Graph, `sitemap.ts`, `robots.ts`)
- [ ] Full accessibility, responsive, light/dark theme, TypeScript, lint & build verification
- [ ] Populate real developer content (replacing all `[PLACEHOLDER]` values)

---

## 8. Known Issues

- *No code issues yet (website not initialized).*
- **Note (Repo-level, outside this project):** Local GitHub HTTPS push credential isolation was discussed earlier; keep any future PAT rotation outside chat and project files.

---

## 9. Important Future Decisions

These decisions remain open and should be confirmed with the user before or during implementation:

1. **Theme provider choice:** Install lightweight `next-themes` vs. a small custom React context + inline pre-hydration script.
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
