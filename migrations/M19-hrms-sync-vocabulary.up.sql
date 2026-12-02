-- M19 — hrms-sync-vocabulary. Assembled by ops/assemble-wave.py from C33; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C33 — verbatim from specs/001-itam-phase1/components/C33.md
-- M19 (hrms sync vocabulary partition) — seed the audit action for a
-- people-sync upsert and the external_identity.system_code value for hrms.
--
-- Registry check, action: M02 seeds action 10..90 only (Issue..Correct). No
-- later up-migration adds an action row. Next free integer is 100. Alias
-- 'Sync upsert' — a sync upsert is not Correct (90); hrms-sync.ts currently
-- hard-codes 90 and that binding is the defect this seed makes honest to fix.
--
-- Registry check, external_system: no code_alias vocabulary named
-- 'external_system' or 'system' exists in any migrations/*.up.sql. Code 10 =
-- 'hrms' scopes external_identity rows to hrms (people-read.ts
-- NEEDS_LIVE_WIRE on system_code; identity-and-routing.md prose
-- "system_code = hrms").
--
-- Forward seed only. No .down.sql.

INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('action', 100, 'Sync upsert'),
  ('external_system', 10, 'hrms');

GRANT UPDATE ON itam.people_employee, itam.sync_state TO itam_app;
CREATE UNIQUE INDEX people_employee_hrms_identity_uq
  ON itam.people_employee (hrms_employee_id);
CREATE UNIQUE INDEX external_identity_hrms_person_open_uq
  ON itam.external_identity (person_id)
  WHERE system_code = 10 AND valid_to IS NULL;
CREATE UNIQUE INDEX external_identity_hrms_external_open_uq
  ON itam.external_identity (external_id)
  WHERE system_code = 10 AND valid_to IS NULL;
-- >>> end C33

INSERT INTO migration (number, name) VALUES (19, 'hrms_sync_vocabulary');
COMMIT;
