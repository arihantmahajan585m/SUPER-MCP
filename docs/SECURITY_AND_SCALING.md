# Security, Operations, and Scaling

## Current deployment and scale statement

SUPER-MCP is deployed on Vercel at [super-mcp.vercel.app](https://super-mcp.vercel.app). The production application uses Supabase and external API providers configured through server-side environment variables.

The **200,000 registered-user figure is a future design target, not a measured capacity or load-test result**. Do not promise capacity, availability, or response-time objectives until representative production-like load tests and operational reviews have been completed.

## Implemented controls

- **Authentication and authorization:** Supabase Auth email/password sessions are verified server-side. Citizen, moderator, and super-admin roles are read from profiles. Approval, rejection, and resolution-proof operations require moderator authorization.
- **Database isolation:** PostgreSQL Row Level Security policies are defined in the Supabase migration. Server-side service-role operations bypass RLS, so every privileged action also needs explicit server-side authorization and validation.
- **Secret isolation:** Supabase service-role and provider API keys are server-only. Public `NEXT_PUBLIC_*` configuration is limited to values intended for browser use. Never commit `.env.local` or production credentials.
- **Input validation:** Zod schemas validate public incident and Astra inputs.
- **SSRF protection:** Public reference URLs are restricted to safe HTTP(S) destinations and standard ports; DNS resolution is checked to prevent access to private, loopback, link-local, and metadata addresses.
- **Uploads:** Evidence requires authentication, an allowed MIME type, matching file-signature bytes, and a size limit. Evidence is stored in a private Supabase bucket. Resolution proof is SHA-256 hashed and duplicate hashes are rejected.
- **Abuse controls:** API actions use an in-process sliding-window rate limiter. Uploads and discovery have separate limits.
- **Human governance:** The model may suggest actions but cannot approve an action or declare an incident resolved. Human approval and proof-of-resolution are both required.
- **Auditability:** Important workflow changes are written to `audit_logs`; the database migration installs a trigger preventing ordinary audit-row modification/deletion.
- **Scheduled route protection:** `/api/monitor` requires a matching `CRON_SECRET` bearer token or an authenticated moderator session. Vercel Cron is scheduled daily.
- **Build and dependency checks:** GitHub Actions runs lint, type generation/type-checking, tests, and a production build; CodeQL and Dependabot configuration are present.

## Current limitations and 200k-user readiness

The application is production-deployed, but it is **not yet load-certified or architected as a horizontally coordinated high-scale platform**:

1. **Synchronous verification:** Research and reasoning execute during a single `/api/discover` request. Provider latency and platform request duration constrain throughput and user experience.
2. **Process-local rate limiting:** The sliding-window store is in memory. Serverless instances do not share counters, so it is not a global abuse-control boundary.
3. **Scheduled monitoring throughput:** Vercel Cron runs daily and each invocation selects at most ten due rules. Large backlogs need pagination, batching, and durable scheduling.
4. **Database connections and query profiles:** Review Supabase pooling, concurrency, indexes, query plans, storage limits, and backup/recovery before scaling traffic.
5. **Observability:** Add structured logs, centralized error tracking, provider latency/error metrics, alerts, and operational dashboards before broad launch.
6. **Capacity evidence:** Run load and soak tests against a production-like environment; test provider quotas, failure modes, storage, and recovery. No 200k-user benchmark is currently claimed.

## Recommended scale-up sequence

1. Measure baseline request volume, provider latency, DB query timings, and error rates.
2. Move long-running research/reasoning into durable jobs with idempotency, retries, backoff, dead-letter handling, and user-visible job status.
3. Replace process-local rate limiting with a shared store or managed edge control.
4. Add cursor pagination and query-plan-driven indexes; tune Supabase connection pooling.
5. Establish monitoring, incident response, backup/restore drills, retention policy, and privacy review.
6. Run staged concurrency and soak tests, then scale hosting/database tiers only when measured need and budget support it.
7. Consider vector search/PostGIS only when validated product requirements justify the operational and migration costs.

Cloudflare Workers/Queues, PostGIS, vector indexing, and multi-region infrastructure are options for future work—not deployed components.
