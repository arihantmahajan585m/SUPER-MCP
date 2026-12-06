# AGENTS.md — GROUNDPULSE AI Engineering & Agent Protocol

## 1. Project Identity
- **Project Name:** GROUNDPULSE AI
- **Tagline:** Discover. Investigate. Verify. Resolve.
- **Core Differentiator:** **Proof of Resolution** — An incident cannot be marked resolved merely because a user or AI agent claims it is fixed. Resolution requires verifiable, timestamped supporting evidence.
- **Documentation Index:** Always consult `docs/DEVELOPMENT_STATUS.md` and `docs/SYSTEM_ARCHITECTURE.md` before proposing changes. Do not ask the user to repeat background already documented in `/docs`.

## 2. Strict Engineering & Safety Rules
1. **Inspect Before Modifying:** Read existing files (`package.json`, `tsconfig.json`, `next.config.*`, `src/` or `app/`) before making edits. Never delete or recreate the Next.js application.
2. **Zero-Cost-First Policy:** Prioritize free tiers, student benefits, sponsor credits, local development, and open-source tools. **Never** activate paid plans, paid trials, or billing-required services without explicit user approval.
3. **No Fabricated Claims:** Never invent completed features, sponsor connections, API access, credits, or test results. Clearly distinguish **Planned**, **Implemented**, **Tested**, and **Blocked** states.
4. **Secret Isolation:**
   - Never expose private keys (`SUPABASE_SERVICE_ROLE_KEY`, `OLOSTEP_API_KEY`, `GEMINI_API_KEY`, etc.) in client components, `NEXT_PUBLIC_*` variables, or version control.
   - Never create `.env.local` with fake credentials. Instruct the user to populate `.env.local` locally when real credentials are obtained.
5. **Modular Adapter Pattern:** Isolate external providers (`Olostep`, `Gemini`, `Crustdata`, `Cyberwave`, `Bitsbee Ops`, `Hooks`, `Bitsbee Tree`) behind TypeScript interfaces in `src/lib/adapters/`. Core domain logic must not depend directly on vendor SDKs or HTTP payloads.
6. **Human-in-the-Loop Consequential Actions:** External notifications, public report publishing, municipal escalations, and incident status transitions to `resolved` require explicit human approval via `proposed_actions` and `approvals`.
7. **Input & URL Validation (SSRF Defense):** Validate all external inputs with schema validation (e.g., Zod). Any user-submitted URL passed to scrapers or research adapters must be validated against private IP ranges, localhost, metadata endpoints, and non-HTTP(S) schemes.
8. **Code Quality & Minimal Dependencies:**
   - Write strict TypeScript for all new application code.
   - Keep business logic separate from React UI components.
   - Avoid adding dependencies unless strictly necessary and compatible with the installed Next.js/React/ESLint versions.
   - Prefer small, verifiable implementation steps. Do not claim a feature works until it has been executed and verified.

## 3. Core Domain Workflow
1. **Discover:** Citizen submits problem category, location, description, and initial evidence.
2. **Investigate:** Olostep adapter searches/crawls public sources for corroborating context.
3. **Verify:** Gemini adapter extracts claims, compares sources, flags contradictions, and outputs structured JSON assessments.
4. **Coordinate:** System creates `proposed_actions`; authorized humans approve or reject in `approvals`.
5. **Monitor:** Scheduled workflows (`n8n` / Cloudflare Queues) check for status changes or new public updates.
6. **Resolve:** Incident transitions to `resolved` only after new post-remediation evidence passes verification and approval.