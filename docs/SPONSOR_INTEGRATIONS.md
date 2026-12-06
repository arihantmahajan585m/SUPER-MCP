# Sponsor and External Integrations

This matrix distinguishes features used in the live application from status checks and reserved configuration. A key being present is not evidence that a provider contributes data to incident verification.

## Integration matrix

| Provider | Implemented use | Environment variable | Current limitation |
| --- | --- | --- | --- |
| **Olostep** | Research adapter scrapes submitted public URLs and searches for public corroboration in the discovery and monitoring flows | `OLOSTEP_API_KEY` | Provider responses can be empty or unavailable; offline fallback is not live research |
| **Groq** | Structured report reasoning; optional Astra answer synthesis | `GROQ_API_KEY`, optional `GROQ_MODEL` | The report workflow uses deterministic mock fallback if the call fails or is unconfigured |
| **Google Gemini** | Optional model provider for Astra | `GEMINI_API_KEY` | Not the incident report reasoning adapter; provider selection depends on configured Astra/Gemini credentials |
| **Crustdata** | `/status` checks account permission for `/company/search` using the free `/account/endpoints` API | `CRUSTDATA_API_KEY` | No company search/enrichment is used in incident verification |
| **Cyberwave** | `/status` performs an API reachability check | `CYBERWAVE_API_KEY` | No live sensor observations are ingested into incident decisions |
| **Supabase** | PostgreSQL, Auth, and private evidence storage | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Service-role key is privileged and must remain server-only |
| **Vercel** | Production hosting, Git deployment, and scheduled monitor invocation | Vercel project settings; `CRON_SECRET` | Cron currently runs daily, not continuously |
| **Bitsbee Ops** | None in current request path | `BITSBEE_OPS_API_KEY` | Reserved placeholder; not consumed by current app code |
| **Hooks** | None in current request path | `HOOKS_API_KEY` | Reserved placeholder; not consumed by current app code |
| **Bitsbee Tree** | None in current request path | `BITSBEE_TREE_API_KEY` | Reserved placeholder; not consumed by current app code |
| **n8n / Keploy** | No current runtime integration | No active key | Possible future workflow automation/testing tools; not required for deployment |

## Secret handling

- Keep all API key **values** in local `.env.local` or Vercel environment settings; never put them in Markdown, commits, screenshots, issue comments, or client bundles.
- Only `NEXT_PUBLIC_*` settings are exposed to browser code. The Supabase anon key is designed for public use with restrictive RLS; the service-role key bypasses RLS and must never be exposed.
- The project may document environment-variable names. It must not document real credential values.
- After changing Vercel environment settings, redeploy and verify the corresponding server-side health/status route.

## Verification notes

- `/api/health` reports whether selected adapter environment variables are configured; it does not prove that every provider API call succeeds.
- `/status` makes provider checks. Crustdata's check is read-only and free according to its permissions endpoint documentation, and tests whether `/company/search` is enabled. It does not consume company-search credits.
- Cyberwave's current check is only an HTTP reachability probe; it must not be presented as evidence of sensor integration.
- Adapter results and fallbacks should remain distinguishable in UI and audit data so mock output is never represented as live corroboration.
