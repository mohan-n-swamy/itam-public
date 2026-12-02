# 2026 Open-Source IT Asset Management (ITAM) & SaaS Governance Research

While **Snipe-IT** (PHP/Laravel) and **Shelf.nu** serve general check-in/check-out tracking well, modern engineering and security teams running SOC 2 / ISO 27001 audits in 2026 hit three recurring gaps:
1. **Mutable Custody Columns:** Updating `assigned_user_id` in place makes historical point-in-time incident forensics (*"which employee held MAC address X during the security alert?"*) fragile.
2. **Disconnected SaaS Seat Reclamation:** Hardware tracking and SaaS seat offboarding live in separate tools, leaving paid seats active weeks after an HRMS termination.
3. **Pre-Day-1 Joiner Reservations:** High-growth teams need automatic stock reservation the moment an offer is signed in HRMS, plus exit-recovery proposals the moment notice is recorded.

`itam-public` addresses all three on a modern TypeScript + Fastify + React 19 + PostgreSQL stack using `xxyy` integer state machines and append-only custody ledgers.
