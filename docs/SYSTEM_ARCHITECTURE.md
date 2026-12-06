# System Architecture

## Architecture summary

SUPER-MCP is a modular Next.js App Router application deployed on Vercel. Its current incident verification flow runs synchronously within a server request and streams step updates to the browser. Provider adapters isolate outbound APIs, and Supabase PostgreSQL is the system of record. Human authorization and post-remediation proof are separate gates in the incident lifecycle.

Cloudflare Workers, Cloudflare Queues, n8n, and a distributed background-job service are not in the current request path.

## System context

```mermaid
flowchart LR
  Browser[Citizen / Moderator browser]
  Next[Next.js App Router on Vercel]
  Validation[Zod + URL / DNS safety validation]
  Research[Olostep research adapter]
  Reasoning[Groq reasoning adapter]
  Supabase[(Supabase PostgreSQL)]
  Storage[(Private Supabase Storage)]
  Cron[Vercel Cron daily]
  Monitor[/api/monitor]
  Astra[/api/astra]
  Retrieval[Supabase + documentation retrieval]
  Gemini[Optional Gemini provider]
  Browser --> Next
  Next --> Validation
  Validation --> Research
  Research --> Reasoning
  Reasoning --> Next
  Next --> Supabase
  Next --> Storage
  Browser -->|moderator-only decisions| Next
  Cron --> Monitor
  Monitor --> Research
  Browser --> Astra
  Astra --> Retrieval
  Retrieval --> Astra
  Astra --> Reasoning
  Astra --> Gemini
```

## Incident workflow and data flow

1. **Intake:** `/discover` submits multipart form data to `/api/discover`. The server applies an IP-keyed rate limit, validates fields with Zod, and resolves public reference URLs to reject unsafe schemes, ports, addresses, or DNS results.
2. **Evidence upload:** Optional photos/PDFs are uploaded through `/api/evidence/upload`. Auth is required; MIME, size, and magic bytes are validated. Resolution-proof uploads require a moderator and are hashed to reject duplicate proof.
3. **Research:** `OlostepResearchAdapter` scrapes up to two submitted URLs and searches for relevant public sources. Research citations are URL-validated and normalized. Without a configured key, the adapter uses its deterministic offline path.
4. **Reasoning:** `GroqReasoningAdapter` requests JSON containing extracted claims, contradictions, a recommended action, confidence, and summary. The model instruction prohibits resolving incidents. Missing keys or provider/parsing failures use an explicit mock fallback.
5. **Persistence:** The server records the incident, location, research job, evidence sources/items, agent run, proposed action, and audit event in Supabase. The client receives newline-delimited progress messages and the final result.
6. **Human governance:** The moderator must approve/reject the proposed action. Citizen registration does not grant moderator privileges. Authorization is enforced on the server, not only through disabled UI controls.
7. **Proof and resolution:** A moderator supplies a post-remediation inspection note and real evidence. The server verifies approval, stored file, file signature/size/hash, duplicate status, and workflow state before recording proof and resolving.
8. **Publication:** Successful resolution publishes a public report/certificate. Public routes expose only published report data.
9. **Monitoring:** Vercel Cron invokes `/api/monitor` once per day as configured in `vercel.json`. A valid `CRON_SECRET` bearer token is required. Each invocation processes at most ten due rules and uses the research adapter for rechecks.

## Application boundaries

| Layer | Responsibility |
| --- | --- |
| `src/app/`, `src/components/` | Pages, forms, streamed progress UI, governance queue, certificates |
| `src/app/api/` | HTTP boundaries for discovery, uploads, monitoring, health, and Astra |
| `src/lib/domain/`, `src/lib/validation/` | Domain states, workflow rules, and request schemas |
| `src/lib/server/` | Server-side orchestration for discovery and persistence |
| `src/lib/adapters/` | Olostep research, Groq reasoning, and Crustdata/Cyberwave status checks |
| `src/lib/security/`, `src/lib/storage/` | Rate limiting, DNS-aware SSRF validation, file and storage controls |
| `src/lib/supabase/` | Server-side Supabase clients, auth/session lookup, REST operations |
| `supabase/migrations/` | PostgreSQL tables, indexes, policies, and audit immutability trigger |

## Persistence model

The migration `supabase/migrations/0001_production_schema_and_rls.sql` defines the production data model: profiles, organizations and memberships, incidents and locations, sources and evidence, research jobs and agent runs, sensor observations, proposed actions, approvals, monitoring rules, notifications, public reports, and audit logs. It includes indexes, role-based policies, and an append-only audit-log trigger. See [Database Design](./DATABASE_DESIGN.md).

## Operational constraints and evolution

- Discovery currently executes within one HTTP request; provider latency and hosting request limits therefore bound the workflow.
- Rate limiting uses an in-process sliding-window store, which is not a globally coordinated rate limiter across serverless instances.
- Monitoring runs on a daily Vercel Cron schedule and processes at most ten due rules per invocation; it is not a high-frequency queue.
- The architecture has not been load-certified for 200,000 users. Before that target, move long-running work to a durable queue/worker system, use distributed rate limiting, review Supabase connection/pooling limits, and run controlled load tests.
- Preserve adapter contracts and workflow invariants when introducing async execution: idempotency, retries, visible job state, auditability, server-only secrets, human approval, and proof-gated resolution.
