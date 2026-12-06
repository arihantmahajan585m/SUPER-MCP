# Security and Scaling Architecture

## 1. Long-Term Capacity Target
- **Design Target:** **200,000 registered users**.
- **Status Clarification:** This is a long-term architectural design target, **not** an achieved benchmark or a promise that 200,000 active users can be hosted indefinitely on free tiers. Infrastructure scaling will follow validated user growth and sponsor/revenue milestones.

## 2. Scaling Architecture Strategy
1. **API Versioning:** Prefix all REST/Worker endpoints with `/api/v1/` so mobile clients, n8n workflows, and external webhooks evolve without breaking contracts.
2. **Cursor-Based Pagination:** Use keyset/cursor pagination (`created_at`, `id`) on incident feeds, evidence timelines, and audit logs instead of deep `OFFSET` queries.
3. **Multi-Layer Caching:** Cache published `public_reports` and read-heavy geo-summaries at the Cloudflare edge with short TTLs and explicit cache invalidation upon approval events.
4. **Rate Limiting:** Apply IP and user-token rate limits at the edge (Cloudflare Workers) to protect intake endpoints, Olostep research triggers, and Gemini verification runs from quota exhaustion.
5. **Asynchronous Background Processing:** Offload web crawling (`Olostep`) and LLM verification (`Gemini`) to `Cloudflare Queues` so HTTP requests return immediately with a `research_jobs` tracking ID.
6. **Idempotency & Retry / Dead-Letter Handling:**
   - Require unique `idempotency_key` values on all research and notification jobs to prevent duplicate API spend.
   - Configure exponential backoff retries and route exhausted messages to a `dead_letter` queue/status for operator inspection.
7. **Database Indexing & Connection Pooling:** Use Supabase connection pooling (Supavisor) for serverless/edge workers and maintain composite indexes on `(status, created_at)` and `(incident_id, evidence_stage)`.
8. **Load & Regression Testing:** Use Keploy for API regression suites and run synthetic load tests before major public launches.

## 3. Security Controls
- **Strict Secret Isolation:** Store all API keys and `SUPABASE_SERVICE_ROLE_KEY` exclusively in server/worker environment variables. Audit build outputs to confirm no private keys leak into `NEXT_PUBLIC_*` bundles.
- **Role-Based Access Control (RBAC) + RLS:** Enforce authorization both in API middleware and at the PostgreSQL row level via Supabase RLS.
- **SSRF Protection on User-Submitted URLs:**
  - Parse and validate every user-supplied URL before sending it to Olostep or server-side fetchers.
  - Allow only `http:` and `https:` schemes on standard ports (`80`, `443`).
  - Block loopback (`127.0.0.0/8`, `::1`), private RFC1918 networks (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local/cloud metadata ranges (`169.254.169.254`), and internal hostnames.
- **Secure File Handling:** Restrict uploaded evidence to allowlisted MIME types (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`), enforce strict file size caps, strip sensitive EXIF metadata where privacy requires, and store files in private/signed Supabase Storage buckets.
- **Human-in-the-Loop Governance:** AI agents cannot unilaterally trigger public broadcasts or mark an incident `resolved` without an explicit human `approvals` record.
- **Immutable Audit Logging:** Record actor, timestamp, before/after state, and entity ID in `audit_logs` for every status change, approval, and configuration update.