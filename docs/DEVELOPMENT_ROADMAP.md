# Development Roadmap

## Phase 0: Environment & Knowledge Base Setup
- [x] Create permanent project documentation (`AGENTS.md`, `README.md`, `/docs/*`)
- [x] Create `.env.example` and safe `.gitignore` rules
- [x] Scaffold Next.js App Router inside `D:\Projects\SUPER-MCP` and verify `npm run dev` and `npm run build`

## Phase 1: Core Foundation & Data Layer (MVP Core)
- [x] Configure Supabase project and populate local `.env.local`
- [x] Codify PostgreSQL 16-table schema, RLS policies, and audit immutability trigger (`supabase/migrations/0001_production_schema_and_rls.sql`)
- [x] Implement Supabase Auth (citizen registration, email/password sign-in, and moderator RBAC checks)
- [x] Build hardened Zod validation schemas, SSRF URL validator, and DNS IP checks (`src/lib/validation/`, `src/lib/security/`)

## Phase 2: Incident Discovery & Proof of Resolution UI
- [x] Build Welcome Gate (`/`), Command Room (`/dashboard`), Tracker Board (`/board`), and Agent Trace (`/trace`)
- [x] Build citizen incident submission workflow (`Discover`) with category, location, and private Supabase Storage file upload
- [x] Build moderator/coordinator review queue (`/incidents`) for `proposed_actions`, `approvals`, and duplicate-proof-guarded `proof_of_resolution`
- [x] Publish shareable Proof-of-Resolution Certificates (`/reports/[slug]`)

## Phase 3: Intelligence Adapters, RAG & Monitoring
- [x] Implement `ResearchProvider` adapter interface with offline mock + Olostep live integration + `research_jobs` tracking
- [x] Implement `ReasoningProvider` adapter interface with offline mock + Groq structured JSON verification
- [x] Enforce Two-Lock Proof of Resolution gate requiring post-fix evidence + authenticated human approval before `resolved` status
- [x] Build Astra RAG assistant (`/api/astra`) docked in right sidebar without overlap
- [x] Add scheduled monitoring recheck endpoint (`/api/monitor`) for `monitoring_rules`

## Phase 4: Automation, Testing & Sponsor Extensions
- [x] Add automated security/domain test suite (`npm test`), GitHub Actions CI, and Dependabot configuration
- [x] Add CodeQL scanning in GitHub Actions
- [ ] Add Keploy API regression suites
- [ ] Connect external `n8n` cron trigger and remaining sponsor adapters (`Bitsbee Tree`, `Hooks`, `Bitsbee Ops`) once API keys are provisioned

## Phase 5: Edge Scaling & Production Hardening (200k Target)
- [ ] Move background research/verification pipelines to Cloudflare Workers + Cloudflare Queues
- [ ] Upgrade Astra RAG to `pgvector` HNSW + PostGIS geospatial deduplication and run 200k-user load tests
