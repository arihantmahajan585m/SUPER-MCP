# Sponsor Integrations

> **Strict Integrity Rule:** No sponsor API is currently connected, funded, or tested. Do not claim active integration or live credits until verified in `docs/DEVELOPMENT_STATUS.md`.

## Integration Matrix

| Sponsor | Planned Responsibility | Adapter Interface | Env Variable(s) | Credentials & Quota Status | Integration Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Olostep** | Central web research engine: search, scrape, crawl public sources, and support URL monitoring | `ResearchProvider` | `OLOSTEP_API_KEY` | Not yet provisioned; free-tier/credit limits to be documented upon signup | **Planned (Not Connected)** |
| **Google Gemini** | Core reasoning engine: analyze evidence, extract claims, compare sources, flag contradictions, generate structured reports | `ReasoningProvider` | `GEMINI_API_KEY` | Not yet provisioned; verify Google AI Studio free-tier RPM/TPM quotas before load testing | **Planned (Not Connected)** |
| **Crustdata** | Enrich profiles of relevant organizations, contractors, or civic entities. **Constraint:** Informational enrichment onlyâ€”never use as legal verification | `OrgEnrichmentProvider` | `CRUSTDATA_API_KEY` | Not yet provisioned; check trial/sponsor credit terms | **Planned (Not Connected)** |
| **Cyberwave** | Ingest real-world IoT sensor or digital-twin observations. **Constraint:** Any simulated or synthetic feed must be explicitly flagged (`is_simulated = true`) | `SensorProvider` | `CYBERWAVE_API_KEY` | Not yet provisioned | **Planned (Not Connected)** |
| **Bitsbee Ops** | Multi-step agent orchestration, task routing, and human approval workflow support where available | `OpsOrchestrationProvider` | `BITSBEE_OPS_API_KEY` | Not yet provisioned | **Planned (Not Connected)** |
| **n8n** | Scheduled monitoring jobs, periodic source rechecks, and multi-channel notifications | `WorkflowWebhookProvider` | *(To be added when webhook/instance configured)* | Self-hosted/local open-source option available at zero cost | **Planned (Not Connected)** |
| **Keploy** | API traffic recording, automated test generation, and regression testing | CLI / CI Runner | *(None required for local open-source CLI)* | Open-source CLI available at zero cost | **Planned (Not Connected)** |
| **Hooks** | Distribution of human-approved public-awareness summaries and community updates | `AwarenessDistributionProvider` | `HOOKS_API_KEY` | Not yet provisioned | **Planned (Not Connected)** |
| **Bitsbee Tree** | Public incident status pages, QR code generation for physical sites, and shareable issue updates | `PublicPageProvider` | `BITSBEE_TREE_API_KEY` | Not yet provisioned | **Planned (Not Connected)** |
| **.xyz** | Primary production domain via eligible free sponsor offer, if available | DNS / Hosting Config | *(N/A)* | Eligibility and renewal pricing after Year 1 must be verified before registration | **Planned (Unverified)** |
| **Homingo Learn** | Reference material for engineering and agent-development patterns | Documentation / Learning | *(N/A)* | External learning resource | **Reference Only** |

## Guardrails for Sponsor Adapters
- Every adapter must implement graceful degradation (e.g., returning structured `UNAVAILABLE` or `MOCK` status when its API key is unset).
- All outbound requests from `Olostep` or webhook adapters must pass URL allowlist/SSRF validation.
- Never commit API keys or paste them into client-side bundles.
- The Crustdata status check uses its free `/account/endpoints` permissions API to verify `/company/search` access; it does not run a billable company search.