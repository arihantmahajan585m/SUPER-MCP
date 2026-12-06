<div align="center">

# ⚡ SUPER-MCP

### Evidence-Verified Civic Resolution Platform

**Discover · Investigate · Verify · Resolve**

Turn community hazard reports into researched, human-governed, evidence-backed resolutions.

<a href="https://github.com/arihantmahajan585m/SUPER-MCP/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/arihantmahajan585m/SUPER-MCP/actions/workflows/ci.yml/badge.svg"></a>
<a href="https://super-mcp.vercel.app"><img alt="Production" src="https://img.shields.io/badge/Production-Live-16a34a?logo=vercel&logoColor=white"></a>
<img alt="Next.js 16.5.0" src="https://img.shields.io/badge/Next.js-16.5.0-111111?logo=next.js&logoColor=white">
<img alt="React 19.3.1" src="https://img.shields.io/badge/React-19.3.1-149eca?logo=react&logoColor=white">
<img alt="TypeScript 5.x" src="https://img.shields.io/badge/TypeScript-5.x-3178c6?logo=typescript&logoColor=white">
<img alt="Tailwind CSS 4.x" src="https://img.shields.io/badge/Tailwind_CSS-4.x-06b6d4?logo=tailwindcss&logoColor=white">
<img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres%20%7C%20Auth%20%7C%20Storage-3fcf8e?logo=supabase&logoColor=white">
<img alt="Olostep Research" src="https://img.shields.io/badge/Research-Olostep-6d5dfc">
<img alt="Groq AI" src="https://img.shields.io/badge/AI-Groq-f55036">

<p>
  <a href="https://super-mcp.vercel.app">Open production</a> ·
  <a href="https://super-mcp.vercel.app/status">System status</a> ·
  <a href="https://super-mcp.vercel.app/api/health">Health API</a> ·
  <a href="./docs/SYSTEM_ARCHITECTURE.md">Architecture</a>
</p>

</div>

> **AI recommends. Humans authorize. Evidence proves resolution.** An AI proposal is never treated as approval, and an incident cannot be marked resolved without an authorized human decision and post-remediation evidence.

SUPER-MCP is an evidence-led civic incident platform combining community reports, public web research, structured AI assessment, moderator governance, and proof-of-resolution in an auditable workflow.

> The production URL is live. It does not imply a 200,000-user load test or a production capacity guarantee; see [scaling status](./docs/SECURITY_AND_SCALING.md).

## Product workflow

1. **Report:** A citizen submits a categorized incident, location, description, optional evidence, and an optional public reference URL.
2. **Validate and research:** The server validates the submission and public URL, then uses Olostep to scrape a submitted URL and/or search public sources. Research runs in the request and its progress is streamed to the browser.
3. **Assess:** Groq returns structured extracted claims, contradictions, a confidence score, and a proposed action. If a provider key is unavailable or the request fails, the current adapters can return an explicitly labelled deterministic mock assessment.
4. **Persist:** The app records the incident, evidence, research job, AI run, proposed action, and audit event in Supabase PostgreSQL.
5. **Review:** An authenticated moderator approves or rejects the proposed action. Citizens can sign in and view the governance queue, but do not receive moderator permissions by signing up.
6. **Resolve:** A moderator submits genuine post-remediation evidence. The server validates the upload and rejects reused proof hashes; the incident transitions to resolved only when the human approval and proof requirements are both satisfied.
7. **Publish and monitor:** Verified resolutions can appear as public certificates. Vercel Cron invokes the protected monitoring endpoint daily; due monitoring rules are rechecked with the research adapter.

## System design

The current product is a **modular, server-rendered Next.js application with synchronous, streamed request processing**. Provider adapters separate external APIs from the domain workflow. Supabase is the system of record. Human approval and proof-of-resolution are explicit authorization/state-machine gates.

```mermaid
flowchart LR
  Citizen[Citizen / Moderator browser] --> UI[Next.js App Router UI]
  UI -->|multipart submission| API[Next.js route handlers and server actions]
  API --> Validate[Zod validation and URL / DNS SSRF checks]
  Validate --> Research[Olostep research adapter]
  Research --> Reason[Groq structured reasoning adapter]
  Reason -->|streamed progress and result| UI
  Reason --> Store[Supabase PostgreSQL via server-only credentials]
  UI -->|moderator-only decisions| Gate[Human approval gate]
  Gate --> Proof[Validated post-remediation evidence]
  Proof --> Store
  Store --> Certificate[Published resolution certificate]
  Cron[Vercel Cron: daily] --> Monitor[Protected monitoring route]
  Monitor --> Research
  Astra[Astra RAG API] --> Retrieval[Supabase and documentation retrieval]
  Retrieval --> AstraModel[Configured Groq / Gemini / Astra provider]
  AstraModel --> UI
```

### Trust and data boundaries

- Browser UI talks to Next.js routes and server actions; provider secrets and the Supabase service-role credential stay server-side.
- Supabase PostgreSQL stores incidents, locations, evidence metadata, sources, research jobs, agent runs, proposed actions, approvals, monitoring rules, public reports, profiles, and audit logs. The migration defines Row Level Security policies and an append-only audit-log trigger.
- Evidence files are stored in the private Supabase Storage bucket. Uploads are restricted by size, MIME type, and file signature; resolution proof is SHA-256 hashed and duplicate hashes are rejected.
- Public URLs are checked for allowed schemes, ports, and unsafe DNS/IP targets before being sent to research services.
- Roles are checked server-side. The database role is `citizen`, `moderator`, or `super_admin`; client-side disabled buttons are not the security boundary.

## Technology stack

| Area | Current technology | Use |
| --- | --- | --- |
| Web application | Next.js 16 App Router, React 19, TypeScript 5 | Server-rendered pages, streamed API responses, forms, and server actions |
| Styling | Tailwind CSS 4 | Responsive workspace and component styling |
| Validation | Zod 4 | Request and domain input validation |
| Data and authentication | Supabase PostgreSQL, Supabase Auth, Supabase Storage | Incident ledger, identities, private evidence, RLS |
| Research | Olostep REST API | Submitted-URL scraping and public web search |
| Structured reasoning | Groq OpenAI-compatible chat completions | Claims, contradictions, recommendation, confidence, and summary |
| Retrieval assistant | Astra endpoint with Supabase/document retrieval; Groq or Gemini provider | Context-grounded assistant responses |
| Hosting and scheduled work | Vercel | Production hosting, deployment integration, daily Cron invocation |
| Quality checks | ESLint, TypeScript, Node test runner, GitHub Actions, CodeQL, Dependabot | Lint, type-check, tests, build, and dependency/security checks |

Cloudflare Workers/Queues, PostGIS, vector indexing, n8n, and Keploy are **not part of the current production request path**. They remain possible future options, not deployed capabilities.

## Sponsor and external integrations

Configured environment variables do not by themselves prove an integration is active. See the [integration matrix](./docs/SPONSOR_INTEGRATIONS.md) for implemented scope and limits.

| Provider | Current role | Configuration |
| --- | --- | --- |
| Olostep | Research adapter used in the report pipeline and scheduled rechecks | `OLOSTEP_API_KEY` |
| Groq | Structured incident reasoning; also an Astra model fallback | `GROQ_API_KEY`, optional `GROQ_MODEL` |
| Gemini | Optional Astra model provider/fallback; not the report-verification adapter | `GEMINI_API_KEY` |
| Crustdata | Status page checks `/company/search` permission through the free permissions endpoint; not used to verify incidents | `CRUSTDATA_API_KEY` |
| Cyberwave | Status/reachability check; no live sensor-ingestion workflow is claimed | `CYBERWAVE_API_KEY` |
| Supabase | Database, Auth, and private evidence storage | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| Vercel | Hosting and scheduled `/api/monitor` invocation | Vercel project settings; `CRON_SECRET` protects the monitor endpoint |

The repository also reserves `BITSBEE_OPS_API_KEY`, `HOOKS_API_KEY`, and `BITSBEE_TREE_API_KEY` in `.env.example` for possible future integrations. They are not currently used by the implemented workflow. Astra can optionally use `ASTRA_API_KEY` and `ASTRA_MODEL`. See the [environment reference](./docs/TECH_STACK.md#environment-configuration).

## Local development

### Requirements

- Node.js 24 (the CI runtime; compatible local Node versions may also work)
- npm
- Supabase project credentials for database-backed workflows

### Setup

```powershell
npm ci
Copy-Item .env.example .env.local
# Fill in local environment values in .env.local; never commit this file.
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Some pages can render without all optional providers; research and reasoning adapters may use deterministic offline fallbacks. A fully functional persistence/auth workflow requires a configured Supabase project and the migration in `supabase/migrations/`.

### Checks

```powershell
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Deployment

- **Host:** Vercel
- **Production URL:** [https://super-mcp.vercel.app](https://super-mcp.vercel.app)
- **Deployment source:** GitHub repository `arihantmahajan585m/SUPER-MCP`, `master` branch
- **Scheduled monitor:** `vercel.json` invokes `/api/monitor` daily at `00:00 UTC`; the route requires Vercel Cron authorization using `CRON_SECRET` and processes up to ten due rules per invocation.
- **Post-deploy checks:** Visit `/status` for live adapter-permission/reachability checks and `/api/health` for database and configured-adapter indicators. Neither endpoint returns secret values.

Set production secrets in Vercel Project Settings → Environment Variables, not in source code. Redeploy after changing variables. See [production operations and scaling](./docs/SECURITY_AND_SCALING.md).

## Repository map

```text
src/app/                 App Router pages, API routes, and server actions
src/components/          Shared UI, workspace shell, incident queue
src/lib/adapters/        Olostep, Groq, Crustdata, and Cyberwave adapters
src/lib/domain/          Domain types and workflow/state-machine rules
src/lib/server/          Server-side incident pipeline
src/lib/security/        Rate limits and DNS-aware SSRF checks
src/lib/storage/         Evidence file validation and storage helpers
supabase/migrations/     PostgreSQL schema, RLS policies, indexes, triggers
tests/                   Focused security and domain tests
docs/                    Architecture, operations, data, and integration docs
```

## Documentation

- [Project overview](./docs/PROJECT_OVERVIEW.md)
- [System architecture](./docs/SYSTEM_ARCHITECTURE.md)
- [Technology stack and environment variables](./docs/TECH_STACK.md)
- [Sponsor integrations and verified scope](./docs/SPONSOR_INTEGRATIONS.md)
- [Database design](./docs/DATABASE_DESIGN.md)
- [Security and scaling status](./docs/SECURITY_AND_SCALING.md)
- [Development status](./docs/DEVELOPMENT_STATUS.md)
- [Development roadmap](./docs/DEVELOPMENT_ROADMAP.md)
- [Problem and solution](./docs/PROBLEM_AND_SOLUTION.md)
- [GitHub Student Benefits](./docs/GITHUB_STUDENT_BENEFITS.md)

## Security

Never commit `.env.local`, provider credentials, access tokens, or real user data. `SUPABASE_SERVICE_ROLE_KEY` and all provider API keys are server-only. `NEXT_PUBLIC_*` values are exposed to browser code; only the Supabase project URL, anon key, and public site URL belong there. Report security issues privately to the repository maintainers rather than publishing exploit details.
