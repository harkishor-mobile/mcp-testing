# RULES.md — Development, Quality & Workflow Rules

These rules are mandatory for all development inside `Learning/developer-portfolio/`. Any deviation requires explicit user approval.

Cross-references: [SKILL.md](./SKILL.md) · [REQUIREMENTS.md](./REQUIREMENTS.md) · [DESIGN.md](./DESIGN.md) · [MEMORY.md](./MEMORY.md) · [TASKS.md](./TASKS.md)

---

## 1. Architecture & Technology Rules

1. **Use Next.js App Router exclusively** (`src/app/`). Do not use the legacy Pages Router (`pages/`).
2. **Use TypeScript throughout** (`.ts` / `.tsx`) with `strict: true`.
3. **Avoid `any` types** — use explicit interfaces, generics, `unknown` with type narrowing, or discriminated unions instead.
4. **Use Tailwind CSS for styling.** Avoid large inline `style={{}}` objects (except dynamic values such as CSS variables when genuinely necessary) and avoid arbitrary CSS files outside `src/app/globals.css`.
5. **Avoid unnecessary dependencies.** Before installing any new npm package beyond the confirmed stack (`next`, `react`, `react-dom`, `typescript`, `tailwindcss`, `framer-motion`, `lucide-react`, and approved minimal theme helper if chosen), justify the need and get approval.
6. **Keep content decoupled from UI.** Store all portfolio copy, links, and placeholder data in `src/data/*.ts`; do not hardcode personal content inside JSX components.

---

## 2. Component & Styling Rules

7. **Build reusable, modular components.** Place shared primitives in `src/components/ui/`, layout chrome in `src/components/layout/`, and page sections in `src/components/sections/`.
8. **Keep components small and maintainable.** Prefer focused components under ~150 lines; split growing sections into clean subcomponents.
9. **Avoid hardcoded duplicate styles.** Use semantic CSS custom properties (`DESIGN.md`) and shared UI components (`Button`, `Card`, `Badge`, `SectionHeading`, `Container`, `Reveal`) rather than copying long class strings or hex codes across files.
10. **Follow mobile-first responsive development.** Style the base layout for small mobile screens first, then progressively enhance at `sm:`, `md:`, `lg:`, and `xl:`.
11. **Support both light and dark themes.** Every new or modified component must render cleanly and legibly in both themes before it is considered complete.
12. **Prefer Server Components by default.** Add `"use client"` only on the smallest leaf component that requires client-side state, browser APIs, or Framer Motion hooks.

---

## 3. Accessibility, Motion & Content Integrity Rules

13. **Use accessible semantic HTML.** Use proper landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`), one `<h1>` per page, logical heading levels, explicit form `<label>`s, and `aria-label` on icon-only controls.
14. **Meet WCAG 2.1 AA contrast** (`≥ 4.5:1` normal text, `≥ 3:1` large text & UI elements) and keep visible `focus-visible` outlines on every interactive element.
15. **Respect reduced-motion preferences.** Wrap the app with `<MotionConfig reducedMotion="user">` and avoid aggressive, flashing, or blocking animations.
16. **Never invent personal developer details.** Use clear placeholders (`[DEVELOPER_NAME]`, `[COMPANY_NAME]`, `[PROJECT_TITLE]`, `[EMAIL]`, etc.) until real information is provided by the user.
17. **Never commit secrets or tokens.** Keep credentials, API keys, and `.env` files strictly out of source code, docs, and Git history.

---

## 4. Scope, Git & Quality Verification Rules

18. **Do not introduce unrelated changes.** Keep every commit and edit strictly scoped to the current task. Do not modify repository-level files (`README.md`, `GITHUB_MCP_WORKFLOW.md`, `.gitignore`, `.github/`) or MCP configuration (`~/.gemini/config/mcp_config.json`) unless explicitly asked.
19. **Follow the repository Git workflow.** Work on the `development` branch (or feature branches branched from `development`) as documented in `../../GITHUB_MCP_WORKFLOW.md`. Never force-push or overwrite history without explicit approval.
20. **Run verification checks after every implementation task:**
    - `npx tsc --noEmit` — must pass with **0 errors**.
    - `npm run lint` — must pass with **0 errors**.
    - `npm run build` — must succeed cleanly when completing pages/features or preparing a milestone.
    - Manual verification of **both light and dark themes** and **mobile / tablet / desktop** layouts.

---

## 5. Plane Task Tracking & Completion Rules

21. **Before starting any Plane task:**
    - Find the exact Plane task and verify its title and current status.
    - Update its status to `In Progress`.
    - Fetch the task again and verify the status is `In Progress`.
    - Start implementation **only** after successful verification.
22. **After completing a Plane task:**
    - Complete the implementation and run all required tests/verification (`npx tsc --noEmit`, `npm run lint`, `npm run build` where applicable, and theme/responsive checks).
    - Add a **meaningful completion comment** to the Plane task containing actual implementation details and verification results.
    - Fetch the task comments and **verify the comment was successfully created**.
    - Update the Plane task status from `In Progress` to `Done`.
    - Fetch the task again and **verify its final status is `Done`**.
    - Update `TASKS.md` and `MEMORY.md` with actual completion details, statuses, and counts.
23. **Screenshot policy (optional only):**
    - Screenshot capture is **not** mandatory.
    - Screenshot attachment in Plane is **not** mandatory.
    - Never block task completion because of missing screenshots, and never ask the user to manually upload screenshots.
    - Screenshots may be used optionally for debugging or visual review only.
24. **Failure handling:**
    - If implementation or required verification fails: keep the task `In Progress`, do **not** mark it `Done`, and report the exact failure.
    - If Plane comment creation or verification fails: keep the task `In Progress`, do **not** mark it `Done`, and report the exact error.
    - If the status update to `Done` fails: do **not** claim completion; report the actual verified status.
    - Never mark a task `Done` without successful implementation, required verification, and a verified completion comment.
25. **Keep `MEMORY.md` and `TASKS.md` synchronized.** Update progress, task statuses, completion counts, decisions, completed/pending features, and known issues whenever a milestone or Plane task changes.
26. **Wait for approval at phase gates.** Do not jump ahead to creating Plane tasks, installing packages, scaffolding Next.js, or pushing commits until the user approves the current phase.
