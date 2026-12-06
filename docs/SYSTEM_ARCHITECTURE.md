# System Architecture

## 1. High-Level Pipeline
1. **Discover (Citizen / Org UI -> Next.js API):** Zod-validated intake writes initial incident, location, evidence item, and audit log into Supabase PostgreSQL with RLS.
2. **Enqueue (Cloudflare Queues / Async Worker):** Dispatches an idempotent background job (`research_jobs`) and returns immediately to the client.
3. **Investigate (Olostep Adapter):** Searches, scrapes, and crawls public web sources after SSRF validation; stores normalized citations in `evidence_sources`.
4. **Verify (Gemini Adapter):** Extracts claims, compares sources, flags contradictions, and records structured JSON output in `agent_runs` and `proposed_actions`.
5. **Coordinate (Human Approval Gate):** Authorized human coordinators or org admins approve or reject `proposed_actions` in `approvals` before triggering `Notifications`, `Hooks`, or `Bitsbee Tree` adapters.
6. **Monitor & Resolve (n8n / Post-Remediation Proof):** Scheduled rechecks monitor changes; `incidents.status` transitions to `resolved` only after new `proof_of_resolution` evidence is verified and human-approved.

## 2. Architectural Boundaries
1. **Presentation Layer (`src/app/`, `src/components/`):**
   - Renders incident intake forms, evidence timelines, verification summaries, and approval queues.
   - Contains zero direct database admin calls and zero third-party API secrets.
2. **Domain & Validation Layer (`src/lib/domain/`, `src/lib/validation/`):**
   - Enforces state machine transitions (`discovered -> investigating -> verified -> coordinating -> monitoring -> resolution_pending -> resolved`).
   - Blocks direct transitions to `resolved` unless at least one post-remediation `evidence_item` is verified and an `approvals` record with `decision = 'approved'` exists.
3. **Adapter Layer (`src/lib/adapters/`):**
   - Encapsulates HTTP calls, retries, timeouts, and response normalization for Olostep, Gemini, Crustdata, Cyberwave, Bitsbee Ops, Hooks, and Bitsbee Tree.
   - Supports deterministic mock implementations when API keys are absent.
4. **Data & Security Layer (`Supabase`):**
   - Enforces tenant and role isolation via PostgreSQL Row Level Security (RLS).
   - Records all state mutations and approval decisions in `audit_logs`.