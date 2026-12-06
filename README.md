# SUPER-MCP

**Discover. Investigate. Verify. Resolve.**

SUPER-MCP is a community intelligence and civic problem-resolution platform that turns scattered local infrastructure reports into investigated, evidence-backed, trackable, and verifiable resolutions.

## Core Differentiator: Proof of Resolution
A problem is never marked resolved simply because a user or AI agent claims it is fixed. Every resolution requires timestamped, verifiable post-remediation evidence reviewed through a human-in-the-loop approval workflow.

## Technology Stack (Planned)
- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS
- **Database & Auth:** Supabase (PostgreSQL, Auth, Row Level Security)
- **Edge API & Async Jobs:** Cloudflare Workers, Cloudflare Queues
- **AI & Intelligence:** Olostep (web research & crawl), Google Gemini (reasoning, claim comparison, structured verification)
- **Automation & QA:** n8n, Keploy, GitHub Actions, Dependabot, CodeQL

## Live deployment
Production is published on Vercel at [https://super-mcp.vercel.app/](https://super-mcp.vercel.app/). After each `master` push, inspect `/status` and `/api/health` to confirm adapters are wired.

## Local Environment Setup
1. **Scaffold & Verify Next.js:** Initialize Next.js App Router inside this workspace and verify `npm run dev` starts cleanly without peer dependency errors.
2. **Configure Environment Variables:**
   - Copy `.env.example` to `.env.local` locally on your machine.
   - Populate real API keys in `.env.local` as accounts and credits are provisioned.
   - Never commit `.env.local` or real secrets to Git.

## Project Documentation
- [AGENTS.md](./AGENTS.md) â€” Rules and operational guardrails for AI coding sessions
- [Project Overview](./docs/PROJECT_OVERVIEW.md) â€” Mission, workflow, target users, and business hypotheses
- [Problem & Solution](./docs/PROBLEM_AND_SOLUTION.md) â€” Civic issue categories and Proof of Resolution model
- [Tech Stack](./docs/TECH_STACK.md) â€” Stack choices, adapter boundaries, and MVP simplicity rules
- [System Architecture](./docs/SYSTEM_ARCHITECTURE.md) â€” End-to-end pipeline, queues, and approval gates
- [Sponsor Integrations](./docs/SPONSOR_INTEGRATIONS.md) â€” Sponsor roles, quotas, and actual connection status
- [GitHub Student Benefits](./docs/GITHUB_STUDENT_BENEFITS.md) â€” Student Developer Pack evaluation and limits
- [Database Design](./docs/DATABASE_DESIGN.md) â€” PostgreSQL schema, indexes, and RLS design
- [Security & Scaling](./docs/SECURITY_AND_SCALING.md) â€” 200k-user architectural target, SSRF defense, and controls
- [Development Roadmap](./docs/DEVELOPMENT_ROADMAP.md) â€” Phased implementation plan
- [Development Status](./docs/DEVELOPMENT_STATUS.md) â€” Current verified state of the repository