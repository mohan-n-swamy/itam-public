# AGENTS.md — ITAM Public — Hardware Custody & SaaS License Lifecycle Platform

Read this file first before modifying `itam-public`.

## Purpose

A modern TypeScript, Fastify, React 19, and PostgreSQL IT Asset Management (ITAM) and SaaS license lifecycle platform built on `xxyy` 4-digit integer state machines, an append-only custody movement ledger, HRMS joiner/leaver automation, and exact integer financial accounting.

## Commands

```bash
node bin/itam-demo.mjs                  # run zero-DB xxyy state & append-only custody ledger demo
npm install && npx vitest run src/http/__tests__/money-routes.test.ts src/http/__tests__/intake-routes.test.ts
npm run migrate && npm run dev:web      # apply PostgreSQL migrations and start UI
```

## Module Map

  - `migrations/`: Ordered PostgreSQL schema migrations for assets, movements, places, software seats, and procurement
  - `src/db/adapters/`: Focused SQL adapters for custody, intake, joiner reservations, SaaS reclaim, money, and reconciliation
  - `src/http/`: Fastify routes, access-control policy (`ACCESS-CONTROL.md`), and Slack interaction handlers
  - `web/`: React 19 + Vite asset register, multi-select bulk actions, and finance spend views
  - `bin/itam-demo.mjs`: Standalone CLI walkthrough of `xxyy` state codes and ledger derivation

## Invariants

1. Keep all organization names, credentials, domains, and thresholds in `.env` or external config files. Never hardcode company names, host IPs, or secrets in source files.
2. Deterministic business logic belongs in code and lookup tables, not inside LLM prompts.
3. Update `docs/HLD.md`, `docs/LLD.md`, and `.env.example` in the same commit whenever an interface or environment variable changes.
4. Run the repository smoke check and secret scan before opening a pull request.
