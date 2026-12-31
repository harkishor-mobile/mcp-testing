# NearKart

> **Discover, Compare & Book Local Beauty and Wellness Services**  
> Initial Market: **Greater Austin Metro Area, Texas, USA** · Currency: **USD** · Primary Timezone: **`America/Chicago`**

---

## Project Status

**Current Phase:** **Development Phase – In Progress** *(Authorized 2026-12-31)*  
Documentation updated to **v1.3** adding **`ADR-17`** (Unified JSON API Response Format) and **`ADR-18`** (JSON Token Authentication for Web & Mobile, superseding `ADR-07`). Independent review in [REVIEW_REPORT_V1_3.md](./docs/REVIEW_REPORT_V1_3.md). Code refactoring from v1.2 (`74ab631`) to v1.3 awaits explicit approval.  
Development runs in **Stripe TEST mode only** via strict boolean `STRIPE_LIVE_MODE=false`. **`STRIPE_LIVE_MODE=true` must fail closed** until legal/accounting validation (`ADR-01`, `ADR-02`, `NEW-6`, T&C disclosures) and explicit production authorization are completed.  
Every backend and frontend task follows the **Mandatory Plane Task Status Workflow** (`Backlog → In Progress → verify → implement → Done / Backlog / Cancelled`) defined in [PROJECT_RULES.md](./.agent/rules/PROJECT_RULES.md).

Development environment templates are located at `fullstack/backend/example.env` and `fullstack/frontend/example.env` (safe placeholders only; never commit real `.env` files).

Development sequence:  
`Requirements → Design → Architecture Review → ADR Resolution → v1.2 Review (APPROVED) → Development (Stripe Test Mode)`

---

## Folder Structure

```text
Learning/
├── .gitignore                     # Single root ignore file (no duplicate in NearKart/)
└── NearKart/
    ├── .agent/
    │   ├── rules/
    │   │   └── PROJECT_RULES.md       # Strict engineering & AI agent rules
    │   └── skills/
    │       └── nearkart/
    │           └── SKILL.md           # Project-specific agent context & ADRs
    ├── docs/
    │   ├── REQUIREMENTS.md            # Product & MVP requirements (v1.2)
    │   ├── REVIEW_REPORT.md           # Initial review report (historical)
    │   ├── REVIEW_REPORT_V1_1.md      # Independent v1.1 re-review report (historical)
    │   ├── REVIEW_REPORT_V1_2.md      # Independent v1.2 review report (historical)
    │   ├── REVIEW_REPORT_V1_3.md      # Independent v1.3 review report (ADR-17/ADR-18)
    │   ├── ARCHITECTURE_DECISIONS.md  # Approved ADRs (ADR-01–ADR-18; ADR-07 superseded)
    │   ├── frontend/
    │   │   └── DESIGN.md              # Next.js frontend design & architecture (v1.3)
    │   └── backend/
    │       └── SYSTEM_DESIGN.md       # NestJS, Prisma & Stripe webhook design (v1.3)
    ├── fullstack/
    │   ├── frontend/                  # Next.js 16 (App Router) + Tailwind v4 + Radix UI (NK-9 & NK-10 code verified; browser QA pending)
    │   ├── backend/                   # NestJS 12 + Prisma 7 + TypeScript (NK-1–NK-8 Completed)
    │   └── admin/                     # Admin portal (Phase 5 — Future)
    ├── MEMORY.md                      # Approved decisions, blockers & current phase
    ├── TASKS.md                       # Phased task tracker
    └── README.md
```

---

## Frozen Technology Stack & Approved Tooling

| Layer | Technology |
| --- | --- |
| Frontend | Next.js + TypeScript + Tailwind CSS + Radix-based UI primitives + TanStack Query (Vercel) |
| Backend | NestJS + TypeScript (Render — paid always-on in production; free tier dev-only) |
| Database | Neon PostgreSQL (`btree_gist`, `pg_trgm`) + Prisma ORM |
| Authentication | Access JWT (`15m`) + rotating opaque DB-backed refresh tokens + bcrypt (JSON + `Authorization: Bearer`, `ADR-18`) |
| Email | Resend |
| Location / Geocoding | Geoapify (server-side proxy) |
| Media / Images | Cloudinary |
| Payments | Stripe Checkout + Stripe Webhooks (single platform account MVP; Connect deferred) |
| API Documentation | Swagger (`@nestjs/swagger`) |
| Repository | GitHub |

---

## Key Documentation

- [Architecture Decisions (`ADR-01`–`ADR-18`)](./docs/ARCHITECTURE_DECISIONS.md)
- [Initial Review Report (v1.0)](./docs/REVIEW_REPORT.md)
- [Independent Re-Review Report (v1.1)](./docs/REVIEW_REPORT_V1_1.md)
- [Independent Review Report (v1.2)](./docs/REVIEW_REPORT_V1_2.md)
- [Independent Review Report (v1.3 — ADR-17/ADR-18)](./docs/REVIEW_REPORT_V1_3.md)
- [Requirements Specification (v1.3)](./docs/REQUIREMENTS.md)
- [Frontend Design Specification (v1.3)](./docs/frontend/DESIGN.md)
- [Backend System Design (v1.3)](./docs/backend/SYSTEM_DESIGN.md)
- [Project Memory & Blockers](./MEMORY.md)
- [Task Tracker](./TASKS.md)
- [Project Rules](./.agent/rules/PROJECT_RULES.md)
- [NearKart Agent Skill](./.agent/skills/nearkart/SKILL.md)
