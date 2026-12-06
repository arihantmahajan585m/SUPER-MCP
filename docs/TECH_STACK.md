# Technology Stack and Environment Configuration

This page documents the stack currently present in the repository. Planned infrastructure is identified separately; dependency presence or a configured variable alone is not evidence that a provider is active.

## Runtime stack

| Layer | Technology | Status and purpose |
| --- | --- | --- |
| Application | Next.js 16 App Router, React 19, TypeScript 5 | Implemented; pages, route handlers, server actions, streamed verification progress |
| UI | Tailwind CSS 4, Geist, Newsreader | Implemented; responsive workspace and editorial UI |
| Validation | Zod 4 | Implemented; report and assistant input validation |
| Persistence | Supabase PostgreSQL | Implemented; application records written server-side |
| Identity | Supabase Auth | Implemented; email/password sign-in and citizen registration |
| Authorization | Profile role checks and PostgreSQL RLS | Implemented; moderator-only governance and proof actions |
| File storage | Supabase Storage | Implemented; private incident-evidence bucket, validated file uploads, signed access |
| Web research | Olostep API | Implemented behind `ResearchProvider`; used for submitted URL scraping and web searches |
| Report reasoning | Groq Chat Completions API | Implemented behind `ReasoningProvider`; structured claims and recommendations |
| Retrieval assistant | Astra route + Supabase/document retrieval | Implemented; Groq/Gemini provider selection or deterministic retrieval-only response |
| Hosting | Vercel | Production deployment at `https://super-mcp.vercel.app` |
| Scheduled invocation | Vercel Cron | Implemented; daily `/api/monitor` schedule |
| Test and CI | Node test runner, ESLint, TypeScript, GitHub Actions, CodeQL, Dependabot | Implemented; see `.github/workflows/ci.yml` |

## Design principles

- **Modular adapters:** External research, reasoning, and sponsor status checks are isolated under `src/lib/adapters/`.
- **Server-side trust boundary:** Service-role credentials and provider keys are only read by server modules.
- **Fail-safe governance:** AI can propose an action but cannot authorize it or resolve an incident; moderator checks and proof requirements are enforced server-side.
- **Graceful provider fallback:** Research and reasoning have explicit deterministic offline fallback paths when keys are absent or provider calls fail. The UI should identify those provider modes rather than treating mock output as live research.
- **Incremental scale:** The deployed MVP uses Next.js request processing and Supabase. Distributed workers, queues, and vector/geospatial indexing are future work, not assumed current capabilities.

## Environment configuration

Create `.env.local` from `.env.example` for local work. Put production values in Vercel Project Settings → Environment Variables. Do not copy secret values into documentation, client code, issue reports, or Git.

| Variable | Required for | Exposure / notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical URL, metadata, sitemap | Public; defaults to production URL |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project | Public project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser-compatible Supabase access | Public/anon key; policies must remain restrictive |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side privileged database and storage access | **Secret; server-only. Never use a `NEXT_PUBLIC_` prefix.** |
| `OLOSTEP_API_KEY` | Live web research and scraping | Secret; without it research uses the adapter's offline behavior |
| `GROQ_API_KEY` | Structured report reasoning; Astra fallback | Secret |
| `GROQ_MODEL` | Optional Groq model selection | Non-secret setting; defaults to `openai/gpt-oss-120b` |
| `GEMINI_API_KEY` | Optional Gemini provider for Astra | Secret; not the report-verification provider |
| `ASTRA_API_KEY` | Optional explicit Astra provider credential | Secret; takes precedence over provider fallback credentials |
| `ASTRA_MODEL` | Optional Astra model selection | Non-secret setting |
| `CRUSTDATA_API_KEY` | Crustdata status permission check | Secret; check targets `/company/search` via the free `/account/endpoints` API |
| `CYBERWAVE_API_KEY` | Cyberwave status/reachability check | Secret; no sensor-ingestion workflow is claimed |
| `CRON_SECRET` | Authorization of `/api/monitor` scheduled requests | Secret; configure consistently with Vercel Cron authorization |
| `DEMO_OPERATOR_PASSWORD` | Development-only sign-in for an existing demo moderator | Secret; demo login is disabled in production and does not create/elevate users |
| `BITSBEE_OPS_API_KEY` | Reserved for possible future integration | Not currently consumed by application code |
| `HOOKS_API_KEY` | Reserved for possible future integration | Not currently consumed by application code |
| `BITSBEE_TREE_API_KEY` | Reserved for possible future integration | Not currently consumed by application code |

The exact variable-name template is [.env.example](../.env.example). Keep secret values only in ignored local environment files or deployment secret settings.
