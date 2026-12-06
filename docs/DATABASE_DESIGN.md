# Database Design (PostgreSQL / Supabase)

> **Source of truth:** The applied schema is defined by [`supabase/migrations/0001_production_schema_and_rls.sql`](../supabase/migrations/0001_production_schema_and_rls.sql). The DDL below is a design reference; update it alongside migrations and verify it against the deployed Supabase schema before using it as an operational runbook.

All tables use `snake_case` naming, UUID primary keys (`gen_random_uuid()`), and `timestamptz` audit timestamps.

## 1. Entity Relationship Summary
- **Identity & Tenancy:** `profiles` -> `memberships` <- `organizations`
- **Core Incident Lifecycle:** `incidents` -> `incident_locations`, `evidence_sources`, `evidence_items`, `research_jobs`, `agent_runs`, `sensor_observations`
- **Governance & Resolution:** `incidents` -> `proposed_actions` -> `approvals`, `monitoring_rules`, `notifications`, `public_reports`
- **Compliance & Traceability:** `audit_logs`

## 2. PostgreSQL Schema Reference (SQL DDL)

-- 1. User Profiles (extends Supabase auth.users)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  avatar_url text,
  phone_number text,
  global_role text not null default 'citizen' check (global_role in ('citizen', 'moderator', 'super_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Organizations (Municipalities, NGOs, Housing Societies, Campuses, Businesses)
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  org_type text not null check (org_type in ('municipality', 'ngo', 'housing_society', 'institution', 'business')),
  jurisdiction_region text,
  enrichment_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Organization Memberships
create table memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'coordinator', 'reviewer', 'member')),
  created_at timestamptz not null default now(),
  unique (organization_id, profile_id)
);

-- 4. Core Incidents
create table incidents (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references profiles(id) on delete set null,
  assigned_organization_id uuid references organizations(id) on delete set null,
  title text not null,
  description text not null,
  category text not null check (category in (
    'damaged_roads_potholes',
    'water_shortage_leakage',
    'electricity_interruption',
    'garbage_accumulation',
    'broken_streetlights',
    'public_infrastructure_damage',
    'safety_maintenance'
  )),
  status text not null default 'discovered' check (status in (
    'discovered',
    'investigating',
    'verified',
    'coordinating',
    'monitoring',
    'resolution_pending',
    'resolved',
    'rejected'
  )),
  severity text not null default 'medium' check (severity in ('low', 'medium', 'high', 'critical')),
  resolution_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Incident Locations
create table incident_locations (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null unique references incidents(id) on delete cascade,
  formatted_address text not null,
  landmark text,
  city text,
  state_region text,
  postal_code text,
  country_code char(2) default 'IN',
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now()
);

-- 6. Evidence Sources (External URLs, Public Notices, News, Official Portals)
create table evidence_sources (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  source_type text not null check (source_type in ('citizen_link', 'olostep_search', 'olostep_crawl', 'official_notice', 'sensor_feed')),
  url text,
  domain text,
  title text,
  raw_excerpt text,
  reliability_score numeric(3,2) check (reliability_score >= 0 and reliability_score <= 1),
  fetched_at timestamptz not null default now()
);

-- 7. Evidence Items (Concrete Proof Artifacts: Initial & Post-Remediation)
create table evidence_items (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  source_id uuid references evidence_sources(id) on delete set null,
  submitted_by uuid references profiles(id) on delete set null,
  evidence_stage text not null check (evidence_stage in ('initial_report', 'investigation', 'monitoring_update', 'proof_of_resolution')),
  media_type text not null check (media_type in ('image', 'video', 'document', 'web_snapshot', 'sensor_reading', 'text_claim')),
  storage_path text,
  content_hash text,
  extracted_claims jsonb not null default '[]'::jsonb,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'corroborated', 'contradicted', 'inconclusive')),
  captured_at timestamptz,
  created_at timestamptz not null default now()
);

-- 8. Research Jobs (Olostep Asynchronous Tasks)
create table research_jobs (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  provider text not null default 'olostep',
  job_type text not null check (job_type in ('search', 'scrape', 'crawl', 'monitor_recheck')),
  query_payload jsonb not null,
  idempotency_key text not null unique,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'dead_letter')),
  attempt_count integer not null default 0,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 9. Agent Runs (Gemini Structured Reasoning & Verification Outputs)
create table agent_runs (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  research_job_id uuid references research_jobs(id) on delete set null,
  provider text not null default 'gemini',
  model_name text not null,
  run_purpose text not null check (run_purpose in ('initial_verification', 'contradiction_check', 'action_proposal', 'resolution_verification')),
  structured_output jsonb not null,
  confidence_score numeric(3,2),
  token_usage jsonb,
  created_at timestamptz not null default now()
);

-- 10. Sensor Observations (Cyberwave & External Telemetry)
create table sensor_observations (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid references incidents(id) on delete set null,
  provider text not null default 'cyberwave',
  sensor_external_id text not null,
  metric_name text not null,
  metric_value numeric not null,
  unit text,
  is_simulated boolean not null default false,
  observed_at timestamptz not null,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 11. Proposed Actions (AI-Generated Recommendations Awaiting Human Approval)
create table proposed_actions (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  agent_run_id uuid references agent_runs(id) on delete set null,
  action_type text not null check (action_type in (
    'assign_organization',
    'request_more_evidence',
    'publish_awareness_notice',
    'schedule_monitoring',
    'mark_resolved'
  )),
  rationale text not null,
  action_payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending_approval' check (status in ('pending_approval', 'approved', 'rejected', 'executed', 'expired')),
  created_at timestamptz not null default now()
);

-- 12. Approvals (Human-in-the-Loop Sign-Offs)
create table approvals (
  id uuid primary key default gen_random_uuid(),
  proposed_action_id uuid not null unique references proposed_actions(id) on delete cascade,
  approver_id uuid not null references profiles(id) on delete restrict,
  decision text not null check (decision in ('approved', 'rejected')),
  review_notes text,
  decided_at timestamptz not null default now()
);

-- 13. Monitoring Rules (Scheduled Rechecks via n8n / Cloudflare Queues)
create table monitoring_rules (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  target_url text,
  check_interval_minutes integer not null default 1440 check (check_interval_minutes >= 15),
  is_active boolean not null default true,
  last_checked_at timestamptz,
  next_check_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 14. Notifications
create table notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_profile_id uuid not null references profiles(id) on delete cascade,
  incident_id uuid references incidents(id) on delete cascade,
  channel text not null check (channel in ('in_app', 'email', 'webhook')),
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- 15. Public Reports (Shareable Proof Pages / Bitsbee Tree Integration)
create table public_reports (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null unique references incidents(id) on delete cascade,
  public_slug text not null unique,
  external_page_url text,
  qr_code_url text,
  summary_markdown text not null,
  is_published boolean not null default false,
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 16. Audit Logs (Immutable Operational Trail)
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid references profiles(id) on delete set null,
  actor_type text not null check (actor_type in ('user', 'system_worker', 'ai_agent', 'webhook')),
  entity_table text not null,
  entity_id uuid not null,
  action text not null,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);

## 3. Essential Indexes
- `idx_memberships_profile_id` on `memberships(profile_id)`
- `idx_incidents_status_created_at` on `incidents(status, created_at desc)`
- `idx_incidents_category` on `incidents(category)`
- `idx_incidents_assigned_org` on `incidents(assigned_organization_id)`
- `idx_incident_locations_geo` on `incident_locations(latitude, longitude)`
- `idx_evidence_items_incident_stage` on `evidence_items(incident_id, evidence_stage)`
- `idx_research_jobs_status_created` on `research_jobs(status, created_at)`
- `idx_agent_runs_incident_id` on `agent_runs(incident_id)`
- `idx_proposed_actions_status` on `proposed_actions(status, created_at)`
- `idx_monitoring_rules_next_check` on `monitoring_rules(is_active, next_check_at)`
- `idx_notifications_recipient_unread` on `notifications(recipient_profile_id, read_at)`
- `idx_audit_logs_entity` on `audit_logs(entity_table, entity_id, created_at desc)`

## 4. Row Level Security (RLS) Plan
- Enable RLS (`alter table <name> enable row level security;`) on **all 16 tables**.
- **Public Read Access:** Verified non-sensitive `incidents`, `incident_locations`, corroborated `evidence_items`, and `public_reports` (`is_published = true`) can be read publicly without exposing reporter `phone_number` or private drafts.
- **Reporter Access:** Authenticated citizens can insert `incidents` and `evidence_items` where `reporter_id = auth.uid()` and view their own submissions regardless of publication status.
- **Organization Member Access:** Users with a `memberships` row for `assigned_organization_id` can view internal evidence, create `approvals` (if `role in ('owner', 'admin', 'coordinator', 'reviewer')`), and attach `proof_of_resolution` evidence.
- **Server-Only Mutations:** `research_jobs`, `agent_runs`, and `audit_logs` are written strictly by server-side workers using `SUPABASE_SERVICE_ROLE_KEY`, never directly from browser clients.