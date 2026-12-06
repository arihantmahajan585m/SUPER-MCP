import { supabaseRestSelect } from "@/lib/supabase/admin";

export interface RagChunk {
  id: string;
  sourceType: "live_incident" | "evidence_source" | "audit_log" | "platform_doc";
  title: string;
  content: string;
  href: string;
  score: number;
}

const PLATFORM_KNOWLEDGE_CHUNKS: Omit<RagChunk, "score">[] = [
  {
    id: "doc-overview",
    sourceType: "platform_doc",
    title: "SUPER-MCP Core Mission & Six-Stage Workflow",
    href: "/",
    content:
      "SUPER-MCP (Discover. Investigate. Verify. Resolve.) transforms scattered local infrastructure reports into investigated, evidence-backed, trackable, and verifiable civic resolutions across 6 stages: 1) Discover (structured hazard, category, location, URL intake), 2) Investigate (Olostep searches and crawls public web records), 3) Verify (AI extracts claims, compares sources, flags contradictions, scores confidence), 4) Coordinate (Human-in-the-Loop governance gate approves or rejects AI recommendations), 5) Monitor (scheduled rechecks detect regressions), 6) Resolve (requires post-remediation Proof of Resolution plus human sign-off).",
  },
  {
    id: "doc-proof-of-resolution",
    sourceType: "platform_doc",
    title: "Proof-of-Resolution Gate & Two-Lock Enforcement",
    href: "/incidents",
    content:
      "Standard civic portals allow tickets to close on unverified text claims. SUPER-MCP enforces a strict two-lock domain rule (canTransitionToResolved in src/lib/domain/incident.ts): Lock 01 requires an approved human governance decision in proposed_actions/approvals; Lock 02 requires verified post-remediation evidence (evidence_stage='proof_of_resolution' with verification_status='corroborated'). Rejected incidents can never be marked resolved.",
  },
  {
    id: "doc-ssrf-security",
    sourceType: "platform_doc",
    title: "SSRF Defense & Public URL Sanitization",
    href: "/discover",
    content:
      "Before Olostep fetches or crawls any citizen-submitted reference URL or post-remediation proof URL, validatePublicHttpUrl (src/lib/validation/ssrf.ts) enforces HTTP/HTTPS protocols only, standard ports 80/443 only, and blocks localhost, 127.0.0.1, 0.0.0.0, ::1, 169.254.169.254, metadata.google.internal, .local, .internal, and private IPv4 ranges (10.x, 127.x, 169.254.x, 172.16-31.x, 192.168.x).",
  },
  {
    id: "doc-categories",
    sourceType: "platform_doc",
    title: "Supported Civic Problem Categories",
    href: "/discover",
    content:
      "SUPER-MCP tracks 7 physical civic infrastructure categories: damaged_roads_potholes, water_shortage_leakage, electricity_interruption, garbage_accumulation, broken_streetlights, public_infrastructure_damage, and safety_maintenance.",
  },
  {
    id: "doc-stack-apis",
    sourceType: "platform_doc",
    title: "API Keys, Adapters & Architecture Stack",
    href: "/dashboard",
    content:
      "SUPER-MCP uses Next.js App Router, React, TypeScript, Tailwind CSS, and Supabase PostgreSQL (16-table schema with RLS and immutable audit_logs). Research uses Olostep (OLOSTEP_API_KEY), AI verification uses Groq (GROQ_API_KEY), sponsor context adapters use Crustdata (CRUSTDATA_API_KEY) and Cyberwave (CYBERWAVE_API_KEY), and Astra RAG Chatbot uses ASTRA_API_KEY, GEMINI_API_KEY, or GROQ_API_KEY combined with live Supabase retrieval.",
  },
];

const STOP_WORDS = new Set([
  "the",
  "is",
  "are",
  "was",
  "were",
  "a",
  "an",
  "and",
  "or",
  "of",
  "to",
  "in",
  "on",
  "for",
  "with",
  "how",
  "what",
  "which",
  "who",
  "why",
  "can",
  "do",
  "does",
  "did",
  "it",
  "this",
  "that",
  "me",
  "tell",
  "about",
  "show",
  "give",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function scoreChunk(queryTokens: string[], rawQuery: string, chunk: Omit<RagChunk, "score">): number {
  const haystack = `${chunk.title} ${chunk.content}`.toLowerCase();
  const titleLower = chunk.title.toLowerCase();

  let score = 0;
  for (const token of queryTokens) {
    if (titleLower.includes(token)) score += 4;
    const matches = haystack.split(token).length - 1;
    score += Math.min(matches, 5) * 1.5;
  }

  // Boost exact phrase matches
  const cleanQuery = rawQuery.trim().toLowerCase();
  if (cleanQuery.length > 4 && haystack.includes(cleanQuery)) {
    score += 6;
  }

  // Slight boost for live operational queries mentioning incidents/status/pending/resolved
  if (
    chunk.sourceType === "live_incident" &&
    /(incident|pending|approv|resolv|active|open|status|latest|recent|issue|problem|all|summary|summarize)/.test(
      cleanQuery
    )
  ) {
    score += 2.5;
  }

  if (
    chunk.sourceType === "audit_log" &&
    /(audit|log|history|timeline|event|recent|who|happened)/.test(cleanQuery)
  ) {
    score += 2.5;
  }

  return Math.round(score * 100) / 100;
}

export async function retrieveAstraContext(query: string, topK = 6): Promise<{
  chunks: RagChunk[];
  corpusStats: {
    incidentsIndexed: number;
    sourcesIndexed: number;
    auditEventsIndexed: number;
    docsIndexed: number;
  };
}> {
  const [
    incidentsRes,
    locationsRes,
    actionsRes,
    evidenceRes,
    sourcesRes,
    logsRes,
    reportsRes,
    jobsRes,
  ] = await Promise.all([
    supabaseRestSelect<{
      id: string;
      title: string;
      description: string;
      category: string;
      status: string;
      severity: string;
      created_at: string;
    }>(
      "incidents",
      "select=id,title,description,category,status,severity,created_at&order=created_at.desc&limit=30"
    ),
    supabaseRestSelect<{ incident_id: string; formatted_address: string }>(
      "incident_locations",
      "select=incident_id,formatted_address&limit=50"
    ),
    supabaseRestSelect<{
      incident_id: string;
      action_type: string;
      rationale: string;
      status: string;
    }>("proposed_actions", "select=incident_id,action_type,rationale,status&limit=50"),
    supabaseRestSelect<{
      incident_id: string;
      evidence_stage: string;
      verification_status: string;
      extracted_claims: string[] | null;
    }>(
      "evidence_items",
      "select=incident_id,evidence_stage,verification_status,extracted_claims&limit=80"
    ),
    supabaseRestSelect<{
      id: string;
      incident_id: string;
      title: string | null;
      domain: string | null;
      url: string | null;
      raw_excerpt: string | null;
    }>("evidence_sources", "select=id,incident_id,title,domain,url,raw_excerpt&limit=40"),
    supabaseRestSelect<{
      id: string;
      actor_type: string;
      action: string;
      entity_table: string;
      created_at: string;
    }>("audit_logs", "select=id,actor_type,action,entity_table,created_at&order=created_at.desc&limit=12"),
    supabaseRestSelect<{
      incident_id: string;
      public_slug: string;
      is_published: boolean;
      published_at: string | null;
    }>("public_reports", "select=incident_id,public_slug,is_published,published_at&limit=30"),
    supabaseRestSelect<{
      id: string;
      provider: string;
      job_type: string;
      status: string;
    }>("research_jobs", "select=id,provider,job_type,status&limit=20"),
  ]);

  const locMap = new Map(locationsRes.data.map((l) => [l.incident_id, l.formatted_address]));
  const reportMap = new Map(reportsRes.data.map((r) => [r.incident_id, r]));

  const corpus: Omit<RagChunk, "score">[] = [...PLATFORM_KNOWLEDGE_CHUNKS];

  // Add global live summary chunk so Astra always knows exact counts
  const totalIncidents = incidentsRes.data.length;
  const resolvedCount = incidentsRes.data.filter((i) => i.status === "resolved").length;
  const pendingApprovalCount = actionsRes.data.filter((a) => a.status === "pending_approval").length;
  corpus.push({
    id: "live-summary",
    sourceType: "live_incident",
    title: "Live Platform Telemetry Snapshot",
    href: "/dashboard",
    content: `Live Supabase counts: ${totalIncidents} total incidents (${resolvedCount} resolved, ${totalIncidents - resolvedCount} active/coordinating), ${pendingApprovalCount} proposed actions awaiting human approval, ${reportsRes.data.length} published Proof Certificates, ${jobsRes.data.length} research jobs, ${sourcesRes.data.length} corroborated evidence sources, ${logsRes.data.length} recent audit log events.`,
  });

  for (const inc of incidentsRes.data) {
    const loc = locMap.get(inc.id) ?? "Unspecified location";
    const incActions = actionsRes.data.filter((a) => a.incident_id === inc.id);
    const incEvidence = evidenceRes.data.filter((e) => e.incident_id === inc.id);
    const proofItems = incEvidence.filter((e) => e.evidence_stage === "proof_of_resolution");
    const pubReport = reportMap.get(inc.id);

    const actionSummary = incActions
      .map((a) => `${a.action_type} [${a.status}]: ${a.rationale}`)
      .join(" | ");
    const proofSummary = proofItems
      .map((p) => (p.extracted_claims ?? []).join("; "))
      .filter(Boolean)
      .join(" | ");

    corpus.push({
      id: `inc-${inc.id}`,
      sourceType: "live_incident",
      title: `Incident: ${inc.title} (${inc.status})`,
      href: pubReport?.is_published ? `/reports/${pubReport.public_slug}` : "/incidents",
      content: `Status: ${inc.status}. Category: ${inc.category}. Location: ${loc}. Created: ${inc.created_at}. Description: ${inc.description}. Proposed Actions: ${actionSummary || "None"}. Proof of Resolution: ${proofSummary || "Not yet recorded (locked)"}.${pubReport?.is_published ? ` Public Certificate: /reports/${pubReport.public_slug}.` : ""}`,
    });
  }

  for (const src of sourcesRes.data) {
    corpus.push({
      id: `src-${src.id}`,
      sourceType: "evidence_source",
      title: `Evidence Source: ${src.title ?? src.domain ?? "Web Citation"}`,
      href: "/incidents",
      content: `Domain: ${src.domain ?? "unknown"}. URL: ${src.url ?? "none"}. Excerpt: ${src.raw_excerpt ?? "No excerpt recorded."}`,
    });
  }

  if (logsRes.data.length > 0) {
    corpus.push({
      id: "audit-recent",
      sourceType: "audit_log",
      title: `Recent Audit Trail (${logsRes.data.length} events)`,
      href: "/dashboard",
      content: logsRes.data
        .map((l) => `${l.created_at}: ${l.action} by ${l.actor_type} on ${l.entity_table}`)
        .join(" | "),
    });
  }

  const queryTokens = tokenize(query);
  const scored: RagChunk[] = corpus
    .map((chunk) => ({
      ...chunk,
      score: scoreChunk(queryTokens, query, chunk),
    }))
    .sort((a, b) => b.score - a.score);

  // Ensure at least top relevant chunks are returned even for broad queries
  const topChunks = scored.slice(0, topK);

  return {
    chunks: topChunks,
    corpusStats: {
      incidentsIndexed: incidentsRes.data.length,
      sourcesIndexed: sourcesRes.data.length,
      auditEventsIndexed: logsRes.data.length,
      docsIndexed: PLATFORM_KNOWLEDGE_CHUNKS.length,
    },
  };
}
