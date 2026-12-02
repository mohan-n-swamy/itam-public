# High-Level Design (HLD) — ITAM Public — Hardware Custody & SaaS License Lifecycle Platform

A modern TypeScript, Fastify, React 19, and PostgreSQL IT Asset Management (ITAM) and SaaS license lifecycle platform built on `xxyy` 4-digit integer state machines, an append-only custody movement ledger, HRMS joiner/leaver automation, and exact integer financial accounting.

## 1. System Topology

```mermaid
flowchart LR
    HRMS["HRMS Joiner / Leaver Sync"] --> API["Fastify ITAM API"]
    MDM["MDM Telemetry"] --> API
    Web["React 19 IT & Finance Console"] --> API
    API --> Ledger["PostgreSQL Append-Only Movement Ledger"]
    Ledger --> Derived["Derived Current Custody & SaaS Seats"]
```

## 2. Architectural Decisions and Rejected Alternatives

| Decision | Why It Holds | Rejected Alternative |
|---|---|---|
| Append-only movement ledger + derived current custody | Guarantees complete historical auditability for security incidents and compliance audits. | Overwriting `assigned_to` in place on an `assets` row |
| 4-digit `xxyy` integer state codes | Encodes both workflow surface (`xx`) and lifecycle stage (`yy`) in fast, rename-proof integers. | Ad-hoc `VARCHAR` status strings |
| Unified Hardware + SaaS License Spine | One employee offboarding event reclaims both physical laptops and paid SaaS seats simultaneously. | Separate IT hardware tool and SaaS spreadsheet |

## 3. Data Flow and Failure Boundaries

1. **Configuration Boundary:** Startup validates `.env` variables and declarative config schemas before accepting traffic or running scheduled jobs.
2. **Adapter Boundary:** External services (databases, chat channels, HRMS, warehouses, or LLM providers) sit behind explicit adapter modules so failures stay isolated and testable with local mocks.
3. **Observability and Audit:** State transitions and job executions emit structured logs and deterministic status records rather than mutating state silently.

## 4. Scaling Notes

- **1x to 10x load:** Single-node Docker Compose or process supervisor handles standard team workloads with indexed database queries and bounded worker concurrency.
- **First bottleneck at 10x+:** High-frequency webhook or batch ingestion queues; mitigate by separating the stateless HTTP receiver from background worker processes sharing Redis or PostgreSQL locks.
