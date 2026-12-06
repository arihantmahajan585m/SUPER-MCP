-- SUPER-MCP Production PostgreSQL Schema, Indexes, RLS Policies & Audit Immutability
-- Aligns with docs/DATABASE_DESIGN.md and docs/SECURITY_AND_SCALING.md

create extension if not exists pgcrypto;

-- 1. User Profiles (extends Supabase auth.users)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  avatar_url text,
  phone_number text,
  global_role text not null default 'citizen' check (global_role in ('citizen', 'moderator', 'super_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Organizations
create table if not exists organizations (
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
create table if not exists memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'coordinator', 'reviewer', 'member')),
  created_at timestamptz not null default now(),
  unique (organization_id, profile_id)
);

-- 4. Core Incidents
create table if not exists incidents (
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
create table if not exists incident_locations (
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

-- 6. Evidence Sources
create table if not exists evidence_sources (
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

-- 7. Evidence Items (Initial + Post-Remediation Proof)
create table if not exists evidence_items (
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

-- 8. Research Jobs (Olostep Async Tracking)
create table if not exists research_jobs (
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

-- 9. Agent Runs (Structured Reasoning Outputs)
create table if not exists agent_runs (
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

-- 10. Sensor Observations
create table if not exists sensor_observations (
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

-- 11. Proposed Actions (Human Gate Queue)
create table if not exists proposed_actions (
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
create table if not exists approvals (
  id uuid primary key default gen_random_uuid(),
  proposed_action_id uuid not null unique references proposed_actions(id) on delete cascade,
  approver_id uuid not null references profiles(id) on delete restrict,
  decision text not null check (decision in ('approved', 'rejected')),
  review_notes text,
  decided_at timestamptz not null default now()
);

-- 13. Monitoring Rules
create table if not exists monitoring_rules (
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
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_profile_id uuid not null references profiles(id) on delete cascade,
  incident_id uuid references incidents(id) on delete cascade,
  channel text not null check (channel in ('in_app', 'email', 'webhook')),
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- 15. Public Reports
create table if not exists public_reports (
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

-- 16. Immutable Audit Logs
create table if not exists audit_logs (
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

-- Essential Composite Indexes for 200k-User Scale
create index if not exists idx_memberships_profile_id on memberships(profile_id);
create index if not exists idx_incidents_status_created_at on incidents(status, created_at desc);
create index if not exists idx_incidents_category on incidents(category);
create index if not exists idx_incidents_assigned_org on incidents(assigned_organization_id);
create index if not exists idx_incident_locations_geo on incident_locations(latitude, longitude);
create index if not exists idx_evidence_items_incident_stage on evidence_items(incident_id, evidence_stage);
create index if not exists idx_evidence_items_content_hash on evidence_items(content_hash) where content_hash is not null;
create index if not exists idx_research_jobs_status_created on research_jobs(status, created_at);
create index if not exists idx_agent_runs_incident_id on agent_runs(incident_id);
create index if not exists idx_proposed_actions_status on proposed_actions(status, created_at);
create index if not exists idx_monitoring_rules_next_check on monitoring_rules(is_active, next_check_at);
create index if not exists idx_notifications_recipient_unread on notifications(recipient_profile_id, read_at);
create index if not exists idx_audit_logs_entity on audit_logs(entity_table, entity_id, created_at desc);

-- Append-Only Immutability Guard on audit_logs
create or replace function prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs is append-only; updates and deletes are forbidden';
end;
$$;

drop trigger if exists trg_audit_logs_immutable on audit_logs;
create trigger trg_audit_logs_immutable
  before update or delete on audit_logs
  for each row execute function prevent_audit_log_mutation();

-- Enable Row Level Security (RLS) on all 16 tables
alter table profiles enable row level security;
alter table organizations enable row level security;
alter table memberships enable row level security;
alter table incidents enable row level security;
alter table incident_locations enable row level security;
alter table evidence_sources enable row level security;
alter table evidence_items enable row level security;
alter table research_jobs enable row level security;
alter table agent_runs enable row level security;
alter table sensor_observations enable row level security;
alter table proposed_actions enable row level security;
alter table approvals enable row level security;
alter table monitoring_rules enable row level security;
alter table notifications enable row level security;
alter table public_reports enable row level security;
alter table audit_logs enable row level security;

-- Core RLS Policies
drop policy if exists "profiles_self_read" on profiles;
create policy "profiles_self_read" on profiles
  for select using (auth.uid() = id);

drop policy if exists "incidents_public_read" on incidents;
create policy "incidents_public_read" on incidents
  for select using (status <> 'rejected' or reporter_id = auth.uid());

drop policy if exists "incidents_reporter_insert" on incidents;
create policy "incidents_reporter_insert" on incidents
  for insert with check (reporter_id is null or reporter_id = auth.uid());

drop policy if exists "locations_public_read" on incident_locations;
create policy "locations_public_read" on incident_locations
  for select using (true);

drop policy if exists "sources_public_read" on evidence_sources;
create policy "sources_public_read" on evidence_sources
  for select using (true);

drop policy if exists "evidence_corroborated_or_owner_read" on evidence_items;
create policy "evidence_corroborated_or_owner_read" on evidence_items
  for select using (verification_status = 'corroborated' or submitted_by = auth.uid());

drop policy if exists "public_reports_published_read" on public_reports;
create policy "public_reports_published_read" on public_reports
  for select using (is_published = true);

drop policy if exists "notifications_recipient_read" on notifications;
create policy "notifications_recipient_read" on notifications
  for select using (recipient_profile_id = auth.uid());

drop policy if exists "approvals_moderator_insert" on approvals;
create policy "approvals_moderator_insert" on approvals
  for insert with check (
    approver_id = auth.uid()
    and exists (
      select 1 from profiles p
      where p.id = auth.uid() and p.global_role in ('moderator', 'super_admin')
    )
  );
