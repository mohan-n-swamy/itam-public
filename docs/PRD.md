# Product Requirements Document — ITAM Public — Hardware Custody & SaaS License Lifecycle Platform

A modern TypeScript, Fastify, React 19, and PostgreSQL IT Asset Management (ITAM) and SaaS license lifecycle platform built on `xxyy` 4-digit integer state machines, an append-only custody movement ledger, HRMS joiner/leaver automation, and exact integer financial accounting.

## 1. Problem

Tracking laptops, mobile devices, peripherals, and SaaS seats in spreadsheets or mutable CRUD tables breaks down during SOC 2 audits and employee offboarding: past custody gets overwritten, departing employees keep paid SaaS licenses, and finance numbers never match IT's asset register. `itam-public` treats every procurement, reservation, loan, transfer, and SaaS seat reclaim as an auditable ledger event.

## 2. Users and Jobs-to-be-Done

| Persona | Job-to-be-Done |
|---|---|
| IT Operations & Security Lead | Maintain unbroken chain-of-custody across warehouses, employees, and repair vendors with instant SOC 2 / ISO 27001 point-in-time exports. |
| People / HRMS Operations | Auto-reserve hardware for incoming hires and trigger hardware + SaaS recovery proposals upon employee exit. |
| Finance Controller | Reconcile capex hardware procurement and recurring SaaS spend in exact integer minor units. |

## 3. Core Capabilities

- Append-only custody, loan-extension, fault-report, and stock-reconciliation adapters (`src/db/adapters/`).
- Domain-prefixed `xxyy` integer state machines eliminating string-status drift across SQL migrations and API routes.
- SaaS license assignment and automated idle/exit seat reclamation (`software-adapters.ts`, `provider-reclaim-sql.ts`).
- Bulk procurement, multi-select approval workflows, QR tag reprint queues, and React 19 management console (`web/`).

## 4. Configurable Inputs

Adopters configure the system for their own organization without editing core application logic:

| Variable | Default / Example | Purpose |
|---|---|---|
| `PORT` | `4200` | Fastify API and web UI server port |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/itam` | PostgreSQL database connection URL |
| `HRMS_WEBHOOK_SECRET` | `replace_me` | HMAC secret authenticating inbound HRMS joiner/mover/leaver webhooks |
| `MDM_PROVIDER` | `mock` | Device management sync adapter (`mock`, `jamf`, `intune`, or `kandji`) |
| `IDLE_SAAS_RECLAIM_DAYS` | `30` | Inactivity threshold before proposing SaaS license reclamation |

## 5. Phasing and Stability Exit Criteria

1. **Phase 1 (Local Synthetic Run):** Clone the repository, copy `.env.example` to `.env`, and run the quickstart commands against synthetic seed data. Exit criterion: smoke checks pass with zero external credentials.
2. **Phase 2 (Read-Only Shadow Wiring):** Connect read-only credentials or webhook listeners in shadow/dry-run mode. Exit criterion: 100 consecutive events or queries reconcile cleanly against source records.
3. **Phase 3 (Production Cutover):** Enable live writes, alerts, or routing behind bounded retry and idempotency guards.

## 6. Non-Goals

- Shipping organization-specific business rules hardcoded in application source.
- Storing credentials, personal customer records, or tenant URLs inside version control.
- Replacing deterministic validation or arithmetic with unconstrained model prompts.
