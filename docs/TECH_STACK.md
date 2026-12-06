# Technology Stack

## 1. Stack Overview

| Layer | Technology | Role | Current Status |
| :--- | :--- | :--- | :--- |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS | Web application UI, SSR/RSC pages, forms, dashboards | Planned (to be initialized in `D:\Projects\SUPER-MCP`) |
| **Database & Auth** | Supabase (PostgreSQL, Auth, Row Level Security) | Primary relational store, authentication, tenant/role isolation | Planned (not yet connected) |
| **Edge API & Async Jobs** | Cloudflare Workers, Cloudflare Queues | Low-latency API endpoints, background research/verification jobs | Planned (deferred until MVP core verified) |
| **Web Research Engine** | Olostep | Search, scrape, crawl public sources, and monitor URLs | Planned (API key not yet configured) |
| **Reasoning & Verification** | Google Gemini | Claim extraction, source comparison, contradiction detection, structured JSON reports | Planned (API key not yet configured) |
| **Workflow Automation** | n8n | Scheduled monitoring rechecks, notifications, webhook orchestration | Planned |
| **Testing & CI/CD** | Keploy, GitHub Actions, Dependabot, CodeQL | API regression testing, automated checks, dependency & security scanning | Planned |

## 2. Architectural Principles

### Modular Provider Adapters
All external integrations must sit behind TypeScript interfaces under `src/lib/adapters/` (e.g., `ResearchProvider`, `ReasoningProvider`, `EnrichmentProvider`, `SensorProvider`).
- Core domain services (`src/lib/services/`) interact only with internal domain types and adapter interfaces.
- Swapping a provider or running offline mock adapters during local development must require zero changes to UI components or database schemas.

### MVP Simplicity Rule
- **Phase 1 Priority:** Initialize Next.js cleanly, build TypeScript domain models, connect Supabase PostgreSQL + Auth + RLS, and validate the core `Discover -> Investigate -> Verify -> Approve -> Resolve` pipeline using Next.js server routes/actions first.
- **Deferred Infrastructure:** Introduce Cloudflare Workers and Cloudflare Queues once the core data model and adapter contracts are verified locally, ensuring compatibility without premature operational complexity.