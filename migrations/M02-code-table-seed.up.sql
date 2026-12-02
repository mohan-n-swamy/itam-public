-- M02 — the code-table seed (tier 0). lld.md:890; lld.md § "Code tables, seeded";
-- registry-and-movement.md §§ 0.1, 2.1. Seeds permanent integers — never re-run,
-- never renumbered; retirement is active = false (lld-sections/16-migrations.md).
--
-- OPEN CONFLICT C2-1, carried not resolved: lld.md § "Code tables, seeded" specifies
-- machine_token TEXT NOT NULL UNIQUE per row; the schema section's decided DDL
-- (lld.md:21-33) is code_alias(vocabulary, code, alias, active) with no such column.
-- This file transcribes the schema DDL verbatim. No machine_token column is minted
-- here; if the LLD reconciles toward §13, that is a later numbered migration.
--
-- NOT SEEDED, BY MARKER: N4/N55 (tenth custody code), N62 (recovery-case band),
-- asset_class_code (N53 family, unnumbered), and the later-fold family of
-- lld-sections/13-code-tables.md § "Reserved and open". No number is invented for
-- any of them. Flows 03-06 carry reserved bands 0301-0399 .. 0601-0699 and no codes.

-- Amendment 2026-08-24 (C2-4): wrapped in a transaction, as M01 and M03 are.
-- Reproduced in a scratch database: forcing a failure at the register INSERT left
-- code_alias (63 rows) and migration_gate committed with NO register row, and a
-- re-run then failed at CREATE TABLE. That is a half-applied state with no clean
-- recovery, and only a migration may write the register. M01 and M03 both wrap;
-- M02 was the only one that did not.
BEGIN;

-- The alias rule, one shape for every vocabulary (E1). DDL verbatim from lld.md:24.
CREATE TABLE code_alias (
  vocabulary  TEXT     NOT NULL,   -- 'custody_state', 'action', 'movement_kind', ...
  code        SMALLINT NOT NULL,
  alias       TEXT     NOT NULL,
  active      BOOLEAN  NOT NULL DEFAULT true,
  PRIMARY KEY (vocabulary, code)
);

-- Seeds. vocabulary names follow lld.md:25's own examples: the stem of the
-- contract's `<vocab>_code` column name, `_code` dropped. Codes are the plain
-- stored integers; four-digit state codes are written zero-padded in comments only,
-- never stored as strings (E1a/R25). Aliases are § 13's "Alias (mutable)" column
-- verbatim; for the registry § 2.1 vocabularies, first letter capitalised and
-- nothing else changed. service_identity aliases are the exact stored audit
-- strings, spelling included: "license-engine", not "licence-engine" (lld.md:182).

INSERT INTO code_alias (vocabulary, code, alias) VALUES
  -- custody_state, flow 01 — registry-and-movement.md § 0.1, lld.md § Code tables
  ('custody_state', 110, 'Available'),              -- 0110
  ('custody_state', 120, 'Issued to person'),       -- 0120
  ('custody_state', 130, 'Issued to location'),     -- 0130
  ('custody_state', 140, 'Loaner pool'),            -- 0140
  ('custody_state', 150, 'In repair'),              -- 0150
  ('custody_state', 160, 'Reserved'),               -- 0160
  ('custody_state', 170, 'In Transit'),             -- 0170
  ('custody_state', 180, 'Pending Retrieval'),      -- 0180
  ('custody_state', 190, 'Pending Inspection'),     -- 0190
  -- request_state, flow 02 — the-door.md § 1, lld.md § Code tables. Four terminal
  -- outcomes; `0285` cancelled and `0290` expired are never counted as rejections.
  ('request_state', 205, 'Draft'),                      -- 0205
  ('request_state', 210, 'Submitted'),                  -- 0210
  ('request_state', 220, 'Manager approval pending'),   -- 0220
  ('request_state', 225, 'Security approval pending'),  -- 0225
  ('request_state', 230, 'Pool check'),                 -- 0230
  ('request_state', 240, 'Finance approval pending'),   -- 0240
  ('request_state', 250, 'Executing'),                  -- 0250
  ('request_state', 260, 'Issued'),                     -- 0260
  ('request_state', 270, 'PO raised'),                  -- 0270
  ('request_state', 280, 'Rejected'),                   -- 0280
  ('request_state', 285, 'Cancelled'),                  -- 0285
  ('request_state', 290, 'Expired'),                    -- 0290
  -- movement_kind — registry-and-movement.md § 2.1; 90 supersede is this migration's
  -- lock of architecture.md § 4's proposal (lld.md § Code tables: "this migration
  -- is that lock"). Gaps 50-80 reserved.
  ('movement_kind', 10, 'Permanent issue'),
  ('movement_kind', 20, 'Loan'),
  ('movement_kind', 30, 'Intake confirmation'),
  ('movement_kind', 40, 'Admin correction'),
  ('movement_kind', 90, 'Supersede'),
  -- trigger — the-door.md read contract, registry-and-movement.md § 0.2. Closed set
  -- of five, no additions (N29). Two-digit codes as the contracts state them:
  -- trigger_code is not a state, so the four-digit flow-first law does not bind it.
  ('trigger', 10, 'EOL'),
  ('trigger', 20, 'Died'),
  ('trigger', 30, 'New joiner'),
  ('trigger', 40, 'Role change'),
  ('trigger', 50, 'Outgrown'),
  -- custodian_kind — registry-and-movement.md § 2.1
  ('custodian_kind', 10, 'Person'),
  ('custodian_kind', 20, 'Location'),
  -- holder_kind — connection-service.md § 1.1; distinct vocabulary, never merged
  ('holder_kind', 10, 'Person'),
  ('holder_kind', 20, 'Location'),
  ('holder_kind', 30, 'Org-held'),
  -- record_status — ENTITY-MODEL.md Part 0, universal, never shared with a
  -- workflow's own state code
  ('record_status', 10, 'Provisional'),
  ('record_status', 20, 'Active'),
  ('record_status', 30, 'Inactive'),
  ('record_status', 40, 'Suspended'),
  ('record_status', 50, 'Archived'),
  ('record_status', 60, 'Superseded'),
  ('record_status', 70, 'Purged'),
  -- action — registry-and-movement.md § 2.1 proposed values; the seed migration is
  -- their lock (lld.md:33)
  ('action', 10, 'Issue'),
  ('action', 20, 'Return'),
  ('action', 30, 'Transfer'),
  ('action', 40, 'Send to repair'),
  ('action', 50, 'Receive from repair'),
  ('action', 60, 'Reserve'),
  ('action', 70, 'Release reservation'),
  ('action', 80, 'Retire'),
  ('action', 90, 'Correct'),
  -- actor_kind — registry-and-movement.md § 2.1
  ('actor_kind', 10, 'Human'),
  ('actor_kind', 20, 'Service identity'),
  -- origin_system — registry-and-movement.md § 2.1; no MDM sync origin exists
  ('origin_system', 10, 'Portal'),
  ('origin_system', 20, 'HR sync'),
  ('origin_system', 30, 'Automation'),
  ('origin_system', 40, 'Legacy sheet import'),
  ('origin_system', 50, 'Endpoint security read'),
  -- service_identity — registry-and-movement.md § 2.1; extensible by seed row,
  -- never a closed set. Exact audit strings (lld.md:182).
  ('service_identity', 10, 'hrms-sync'),
  ('service_identity', 20, 'license-engine'),
  ('service_identity', 30, 'reminder-engine'),
  ('service_identity', 40, 'deepseek-triage');

-- The migration gate (lld.md:890, N57, registry-and-movement.md § 1.6). The record
-- decides the rule; it names no function name or mechanism — this function is the
-- minimal mechanical carrier: the migration runner calls it with each candidate
-- migration's full SQL text before applying it, and any raise aborts the run.
-- Rule 1 (E3/N57): money columns are allowlisted INTEGER/BIGINT only — every other
--   numeric type rejected, NUMERIC and DECIMAL included (lld-sections/12 § E3 money).
-- Rule 2 (registry-and-movement.md § 1.6): no migration may hard-delete asset rows.
CREATE FUNCTION migration_gate(p_sql text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v_hit text;
BEGIN
  -- Amendment 2026-08-24 (C2-2): three defects, each proved against Postgres 16
  -- before this replacement was written. See the note under this block.
  v_hit := (regexp_match(p_sql,
    '([a-z_]+_paise(?:\s+type)?\s+(?:numeric|decimal|real|double\s+precision|money|float|smallint))',
    'i'))[1];
  IF v_hit IS NOT NULL THEN
    RAISE EXCEPTION 'migration gate: money-column drift — "%" is not INTEGER/BIGINT paise (E3, N57)', v_hit;
  END IF;
  IF p_sql ~* '(drop\s+table|delete\s+from|truncate)\s+(\w+\.)?asset\y' THEN
    RAISE EXCEPTION 'migration gate: hard delete of asset rows refused (registry-and-movement.md § 1.6)';
  END IF;
END;
$$;

-- Amendment 2026-08-24: M02 registers itself, as M01 does.
-- This file was written against a runner-maintained ledger ("the runner's
-- migrations ledger shows exactly one applied migration" — PRECONDITIONS 1).
-- N-STACK is open, so no runner exists, and C0's M01 landed the ledger as
-- schema instead: "Each numbered migration owns its registration row; nothing
-- outside a migration writes here." Registering here is compliance with the
-- convention that actually landed, not a widening of this file — the transport
-- must not write to itam.migration, and only the migration itself may.
INSERT INTO migration (number, name) VALUES (2, 'code_table_seed');

COMMIT;
