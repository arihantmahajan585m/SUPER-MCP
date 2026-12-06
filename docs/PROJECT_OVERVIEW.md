# Project Overview

## Mission

SUPER-MCP helps communities turn reported civic hazards into evidence-backed, auditable cases and prevents unverified claims from being treated as completed resolutions.

## Product principles

- **Evidence before conclusions:** Public research and submitted material are recorded as sources and evidence, not silently treated as facts.
- **AI assists; humans govern:** AI produces a structured assessment and recommendation. An authorized moderator makes governance decisions.
- **Proof before closure:** Resolution requires documented post-remediation evidence and a human approval gate.
- **Transparency with privacy:** Public certificates expose approved resolution information; private evidence files and privileged credentials remain protected.

## Current end-to-end workflow

1. A citizen or operator submits a hazard report through `/discover`.
2. The server validates fields, applies request limits, and checks optional URLs against URL/DNS SSRF controls.
3. Olostep researches a submitted public URL and/or searches public sources. Research progress is streamed to the interface.
4. Groq assesses the claims and sources, returning structured claims, contradictions, a recommended action, confidence, and a summary. The model cannot mark an incident resolved.
5. The application stores incident, evidence, research, reasoning, proposal, and audit records in Supabase.
6. A moderator reviews the proposed action in `/incidents`. Citizen accounts are view-only for governance actions.
7. An authorized moderator supplies actual post-repair evidence. Approval and proof are both required before the case may move to resolved.
8. A verified resolution can be published as a shareable certificate and monitored through the scheduled route.

Discovery currently performs research and reasoning synchronously within one request, while streaming step progress to the browser. Durable background workers are a future scaling enhancement, not part of the current production path.

## Users

- **Citizens and residents:** Submit hazards and follow public case status.
- **Moderators and civic operators:** Review AI proposals and record evidence-backed decisions.
- **Organizations and community groups:** Potential future multi-member workflows; broad multi-tenant operations require additional product and scaling work.

## Current product areas

- `/discover` — report intake and streamed research/verification.
- `/incidents` — authenticated governance queue and proof-of-resolution workflow.
- `/incidents/[id]` — incident case view.
- `/board` — tracker board.
- `/trace` — research and verification trace.
- `/reports` and `/reports/[slug]` — certificate gallery and public resolution records.
- `/dashboard` — command room.
- `/status` and `/api/health` — integration and machine-health views.
- `/access` — authentication and operator access.

The app is hosted on Vercel at [super-mcp.vercel.app](https://super-mcp.vercel.app). See the [README](../README.md) for setup and the [system architecture](./SYSTEM_ARCHITECTURE.md) for implementation detail.
