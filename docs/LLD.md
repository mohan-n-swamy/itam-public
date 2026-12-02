# Low-Level Design (LLD) & Operations Runbook — ITAM Public — Hardware Custody & SaaS License Lifecycle Platform

This document defines the module responsibilities, environment contract, and operational procedures for `itam-public`.

## 1. Module and File Inventory

| Path | Responsibility |
|---|---|
| `migrations/` | Ordered PostgreSQL schema migrations for assets, movements, places, software seats, and procurement |
| `src/db/adapters/` | Focused SQL adapters for custody, intake, joiner reservations, SaaS reclaim, money, and reconciliation |
| `src/http/` | Fastify routes, access-control policy (`ACCESS-CONTROL.md`), and Slack interaction handlers |
| `web/` | React 19 + Vite asset register, multi-select bulk actions, and finance spend views |
| `bin/itam-demo.mjs` | Standalone CLI walkthrough of `xxyy` state codes and ledger derivation |

## 2. Environment Variable Contract

| Variable | Default / Example | Required | Description |
|---|---|---|---|
| `PORT` | `4200` | Yes | Fastify API and web UI server port |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/itam` | Yes | PostgreSQL database connection URL |
| `HRMS_WEBHOOK_SECRET` | `replace_me` | Yes | HMAC secret authenticating inbound HRMS joiner/mover/leaver webhooks |
| `MDM_PROVIDER` | `mock` | Yes | Device management sync adapter (`mock`, `jamf`, `intune`, or `kandji`) |
| `IDLE_SAAS_RECLAIM_DAYS` | `30` | Yes | Inactivity threshold before proposing SaaS license reclamation |

## 3. Extension Recipe

1. Configure your office/warehouse locations (`places`) and hardware SKU categories after running `npm run migrate`.
2. Point your HRMS webhook (BambooHR, Workday, Rippling, Darwinbox) at the joiner/exit intake endpoints.
3. Wire your IdP/SCIM or MDM read adapter in `src/db/adapters/` to automate SaaS seat reclamation.

## 4. Operations Runbook

### 1. Run standalone custody ledger demo

```bash
node bin/itam-demo.mjs
```

### 2. Apply database migrations

```bash
npm run migrate
```

### 3. Run route & adapter unit tests

```bash
npx vitest run src/http/__tests__/money-routes.test.ts src/http/__tests__/intake-routes.test.ts
```
