# ITAM Public — Hardware Custody & SaaS License Lifecycle Platform

[![Start](https://github.com/mohan-n-swamy/itam-public/actions/workflows/start.yml/badge.svg)](https://github.com/mohan-n-swamy/itam-public/actions/workflows/start.yml)

A modern TypeScript, Fastify, React 19, and PostgreSQL IT Asset Management (ITAM) and SaaS license lifecycle platform built on `xxyy` 4-digit integer state machines, an append-only custody movement ledger, HRMS joiner/leaver automation, and exact integer financial accounting.

![ITAM Public — Hardware Custody & SaaS License Lifecycle Platform Overview](docs/screens/overview.png)

![Workflow & Execution Surface](docs/screens/workflow.png)

## Why This Exists

Tracking laptops, mobile devices, peripherals, and SaaS seats in spreadsheets or mutable CRUD tables breaks down during SOC 2 audits and employee offboarding: past custody gets overwritten, departing employees keep paid SaaS licenses, and finance numbers never match IT's asset register. `itam-public` treats every procurement, reservation, loan, transfer, and SaaS seat reclaim as an auditable ledger event.

## Key Capabilities

- Append-only custody, loan-extension, fault-report, and stock-reconciliation adapters (`src/db/adapters/`).
- Domain-prefixed `xxyy` integer state machines eliminating string-status drift across SQL migrations and API routes.
- SaaS license assignment and automated idle/exit seat reclamation (`software-adapters.ts`, `provider-reclaim-sql.ts`).
- Bulk procurement, multi-select approval workflows, QR tag reprint queues, and React 19 management console (`web/`).

## Quickstart

```bash
git clone https://github.com/mohan-n-swamy/itam-public.git && cd itam-public && make start
```

When it works, you see JSON custody ledger output from `bin/itam-demo.mjs` followed by the Vitest test summary (`2742 passed`).

Prerequisites: Node.js 24+, `npm`, `make`.

Next:
- Apply a PostgreSQL migration wave with `npm run migrate -- <wave-number> [--dry-run]` (note that `ops/apply-migration.sh` runs `psql` over `ssh ops_host` against container `itam-db`; adapt it to point at your own PostgreSQL host first).
- Start the web UI with `npm run dev:web`.

## Configure for Your Organization

Set your inputs in `.env` (see `.env.example` for every option):

| Variable | Example | Purpose |
|---|---|---|
| `PORT` | `4200` | Fastify API and web UI server port |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/itam` | PostgreSQL database connection URL |
| `HRMS_WEBHOOK_SECRET` | `replace_me` | HMAC secret authenticating inbound HRMS joiner/mover/leaver webhooks |
| `MDM_PROVIDER` | `mock` | Device management sync adapter (`mock`, `jamf`, `intune`, or `kandji`) |
| `IDLE_SAAS_RECLAIM_DAYS` | `30` | Inactivity threshold before proposing SaaS license reclamation |

## Adaptation Steps

1. Configure your office/warehouse locations (`places`) and hardware SKU categories after running `npm run migrate`.
2. Point your HRMS webhook (BambooHR, Workday, Rippling, Darwinbox) at the joiner/exit intake endpoints.
3. Wire your IdP/SCIM or MDM read adapter in `src/db/adapters/` to automate SaaS seat reclamation.

## Documentation & AI Agent Discovery

- **[AI-README.md](AI-README.md)** — Machine-readable capabilities, required inputs, and adaptation playbook for Claude Code, Codex, Cursor, and AI agents.
- **Live Web & AI Index Page:** `https://mohan-n-swamy.github.io/repos/itam-public/`
- **[llms.txt](llms.txt)** & **[llms-full.txt](llms-full.txt)** — Structured `llmstxt.org` index and single-file complete specification corpus.
- **[ai-manifest.json](ai-manifest.json)** & **[.well-known/agent.json](.well-known/agent.json)** — Schema.org `SoftwareSourceCode` & Agent Card JSON metadata.
- **[AGENTS.md](AGENTS.md)** — Repository commands and invariants for coding agents.
- **[Product Requirements (PRD)](docs/PRD.md)** — Personas, jobs-to-be-done, inputs, and phasing.
- **[Working-Backwards PR-FAQ](docs/PR-FAQ.md)** — Press release, adopter FAQ, and engineering FAQ.
- **[High-Level Design (HLD)](docs/HLD.md)** — Mermaid architecture diagram, decisions, and scaling boundaries.
- **[Low-Level Design & Runbook (LLD)](docs/LLD.md)** — Module map, `.env` contract, and operational runbook.
- **[2026 Research & Landscape Notes](docs/RESEARCH-2026.md)** — Ecosystem comparison, standards alignment, and modernization decisions.

## Search Keywords

`itam`, `it-asset-management`, `saas-management`, `asset-tracking`, `append-only-log`, `state-machine`, `hrms`, `mdm`, `typescript`, `open-source`

## License

MIT — see [LICENSE](LICENSE).
