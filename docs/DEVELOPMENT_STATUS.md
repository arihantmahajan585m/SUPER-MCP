# Development and Production Status

> **Last reviewed:** December 6, 2026
> **Accuracy rule:** “Implemented” describes code in this repository. “Production” describes the deployed app. Neither implies a 200,000-user benchmark.

## Repository and deployment

| Area | Status | Evidence / notes |
| --- | --- | --- |
| Next.js application | Implemented | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4 |
| Production hosting | Deployed | [https://super-mcp.vercel.app](https://super-mcp.vercel.app) |
| Production health | Available | `/api/health` reports database connectivity and configured adapter flags |
| Live integration status | Available | `/status` checks database, adapters, Crustdata company-search permission, Cyberwave reachability, and certificate count |
| Scheduled monitoring | Deployed | Vercel Cron daily at `00:00 UTC`, protected by `CRON_SECRET`; processes up to ten due rules per run |
| CI | Implemented | GitHub Actions runs Next type generation, ESLint, TypeScript, tests, and build |
| Security automation | Configured | CodeQL workflow and Dependabot configuration |

## Implemented product capabilities

- **Incident intake:** Category, title, location, description, optional media, and optional public URL.
- **Stepwise verification:** Streaming progress in a left/right execution workspace; form hides during the active run.
- **Research and reasoning:** Olostep adapter for public research and Groq adapter for structured report assessment, with deterministic offline fallbacks.
- **Data persistence:** Supabase PostgreSQL incident, evidence, research, agent-run, proposed-action, and audit records.
- **Authentication and governance:** Supabase Auth email/password; citizen registration; moderator-only approval/rejection and proof submission.
- **Secure evidence:** Private Supabase Storage, MIME/signature/size checks, SHA-256 hashes, duplicate resolution-proof rejection.
- **Resolution state machine:** Human approval plus post-remediation proof are required before resolution.
- **Public transparency:** Published resolution certificates, incident pages, tracker board, trace view, and system status.
- **Astra assistant:** RAG over current database/documentation context with Groq/Gemini provider options and a deterministic retrieval-only fallback.
- **Security controls:** Zod input validation, URL/DNS SSRF protection, in-process rate limits, RLS policy migration, and audit logging.

## External service scope

- **Active workflow adapters:** Olostep research and Groq structured reasoning are implemented. They can fall back to deterministic mock behavior.
- **Astra providers:** Astra can use `ASTRA_API_KEY`, `GEMINI_API_KEY`, or `GROQ_API_KEY` according to provider resolution logic.
- **Crustdata:** The status route verifies `/company/search` access using the free permissions endpoint. Crustdata is not used as incident evidence or legal verification.
- **Cyberwave:** Status route reachability only; no sensor ingestion is implemented.
- **Reserved/unimplemented:** `BITSBEE_OPS_API_KEY`, `HOOKS_API_KEY`, `BITSBEE_TREE_API_KEY` placeholders exist but have no active application integration.

See [.env.example](../.env.example) for names only and [Sponsor Integrations](./SPONSOR_INTEGRATIONS.md) for scope.

## Planned work and known limits

- Durable queue/worker processing for research and reasoning.
- Shared/distributed rate limiting and production-scale query/pooling review.
- Operational monitoring, centralized error tracking, alerting, and backup/restore drills.
- Load/soak testing; no 200,000-user capacity claim is currently supported.
- Optional vector/geospatial search only after requirements and costs are validated.
- Further end-to-end testing against staging providers and real deployment configuration.

For detailed next steps, see [Development Roadmap](./DEVELOPMENT_ROADMAP.md) and [Security & Scaling](./SECURITY_AND_SCALING.md).
