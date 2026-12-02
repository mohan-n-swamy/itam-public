-- M21 — s8-queue-code-correction. Assembled by ops/assemble-wave.py from C32; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C32 — verbatim from specs/001-itam-phase1/components/C32.md
-- M21 (S8 exception-queue code-correction partition) — restore the M15 meanings
-- on 0801-0806 and mint 0807-0812 for the six queues the locked S8 design draws.
--
-- Authority: docs/ACCESS-POLICY-TEMPLATE.md's "S8 exception queue codes" row
-- (approved; supplied values are never edited unilaterally) binds 0801-0806 to
-- the M15 meanings. M16 rebound those six codes to the designed queue names --
-- a repurpose, not an alias edit: code_alias.alias is the mutable column
-- (migrations/M02-code-table-seed.up.sql), the code->meaning binding is not.
--
-- RESTORE, verbatim from M15's own INSERT (migrations/M15-s8-exception-queue-seed
-- .up.sql) -- same in-place UPDATE mechanism M16 used, pointed back at the
-- seeded meanings:
UPDATE itam.code_alias
SET alias = CASE code
  WHEN 801 THEN 'Approval overdue'                  -- 0801
  WHEN 802 THEN 'Asset state exception'             -- 0802
  WHEN 803 THEN 'Rental return due or overdue'      -- 0803
  WHEN 804 THEN 'Idle rented asset'                 -- 0804
  WHEN 805 THEN 'Consent missing'                   -- 0805
  WHEN 806 THEN 'Payroll confirmation missing'      -- 0806
END
WHERE vocabulary = 'exception_queue' AND code BETWEEN 801 AND 806;

-- MINT, the next free codes in the 08xx place, named verbatim from the locked
-- screen's QUEUES list (web/src/screens/generated/S8ExceptionQueues.tsx). These
-- are the codes S8_QUEUE_BY_CODE points at; 0801-0806 stay the policy-owned
-- exception types (the N53 family) and no designed queue may claim them again.
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('exception_queue', 807, 'Failed syncs'),                  -- 0807
  ('exception_queue', 808, 'Overdue loaners'),               -- 0808
  ('exception_queue', 809, 'Pending retrieval'),             -- 0809
  ('exception_queue', 810, 'Orphan seats'),                  -- 0810
  ('exception_queue', 811, 'Wipe pending'),                  -- 0811
  ('exception_queue', 812, 'Security forced replacements');  -- 0812

-- NOT HERE, by marker: queue rows (derived from source facts, never seeded),
-- cadence/snooze/rung-recipient dials (N53 family; reminder-engine refuses
-- unseeded values by construction), and every watcher producer that will raise
-- rows carrying these codes (lld-sections/24-svc-watchers.md, NEEDS_LIVE_WIRE).
-- >>> end C32

INSERT INTO migration (number, name) VALUES (21, 's8_queue_code_correction');
COMMIT;
