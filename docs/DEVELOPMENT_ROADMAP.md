# Development Roadmap

## Phase 0: Environment & Knowledge Base Setup (Current)
- [x] Create permanent project documentation (`AGENTS.md`, `README.md`, `/docs/*`, `.cursor/rules/*`)
- [x] Create `.env.example`, `.cursorignore`, and safe `.gitignore` rules
- [ ] Scaffold Next.js App Router cleanly inside `D:\Projects\SUPER-MCP` and verify `npm run dev` boots without peer dependency errors

## Phase 1: Core Foundation & Data Layer (MVP Core)
- [ ] Configure Supabase project (free tier) and populate local `.env.local`
- [ ] Apply initial PostgreSQL schema migrations (`docs/DATABASE_DESIGN.md`) and enable RLS policies
- [ ] Implement Supabase Auth (citizen and organization member sign-in)
- [ ] Build Zod validation schemas and SSRF URL validator in `src/lib/validation/`

## Phase 2: Incident Discovery & Proof of Resolution UI
- [ ] Build citizen incident submission workflow (`Discover`) with category, location, and evidence upload
- [ ] Build incident detail view displaying chronological evidence (`initial_report` vs. `proof_of_resolution`)
- [ ] Build moderator/coordinator review queue for `proposed_actions` and `approvals`

## Phase 3: Intelligence Adapters (Olostep & Gemini)
- [ ] Implement `ResearchProvider` adapter interface with offline mock + Olostep live integration
- [ ] Implement `ReasoningProvider` adapter interface with offline mock + Gemini structured JSON verification
- [ ] Enforce Proof of Resolution gate requiring post-fix evidence + human approval before `resolved` status

## Phase 4: Automation, Testing & Sponsor Extensions
- [ ] Add Keploy API test suites and GitHub Actions CI (`typecheck`, `lint`, `test`)
- [ ] Configure Dependabot and CodeQL security scanning
- [ ] Connect `n8n` scheduled monitoring workflows and remaining sponsor adapters (`Bitsbee Tree`, `Crustdata`, `Cyberwave`, `Hooks`, `Bitsbee Ops`) as credentials are provisioned

## Phase 5: Edge Scaling & Production Hardening
- [ ] Move background research/verification pipelines to Cloudflare Workers + Cloudflare Queues
- [ ] Configure edge caching, rate limiting, and load testing toward the 200,000-user architectural target