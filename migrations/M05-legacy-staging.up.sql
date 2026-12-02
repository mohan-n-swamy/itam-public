-- M05 — legacy-staging. Assembled by ops/assemble-wave.py from C9; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C9 — verbatim from specs/001-itam-phase1/components/C9.md
-- M05 — legacy staging (tier 2 scaffolding). lld-sections/16-migrations.md M05 row;
-- design/services/legacy-import.md §§ 1.1, 1.2, 1.4, 1.7, 1.8, 1.11, 1.12; lld.md § Migrations
-- M05 row (line 893) and its N95 open wire (line 911).
--
-- N95, carried not closed: migrations/M02-code-table-seed.up.sql (applied, 63 rows across
-- 11 vocabularies) has no 'unverified'/'confirmed' row anywhere. legacy-import.md § 1.8:
-- the vocabulary "has no integer codes (N95)" and "every reference is by word alias" until
-- a seed migration assigns them -- M02 is applied and append-only, so this migration mints
-- no integer. `state` below is that word alias: the two words the contract names, and no
-- others. A later seed migration may still retrofit integers; this table does not decide
-- that, it only carries the two words that exist today.
--
-- Deliberately absent, by decision of the record, not omission:
--   * No register-truth write, ever (legacy-import.md §§ 1.1, 1.2, 1.8, 1.12 rule 1). This
--     table has no FK to itam.asset or itam.movement and no trigger reaches either.
--   * No confirmation-evidence writer, no canonicalisation-act writer, no audit-log
--     emission -- those are WRITES (C9c), not schema, and legacy-import.md never names who
--     performs them until N93/N96 close (§ 1.2, § 3 register). The columns those future
--     writes land in exist below; the writer and its grant do not.
--   * No origin_system_code / event_at columns. lld-sections/16-migrations.md's M05 row
--     ("stamped rows carry origin 40, event_at nullable by CHECK") describes the FUTURE
--     itam.movement row a promotion writer creates once N96 closes -- already provided for
--     by the applied CHECK at migrations/M04-spine.up.sql:255-256 (event_at_origin). This
--     table is not itam.movement and mints no copy of that column.
--   * No FK on import_job_id to a bulk-runner job-record table. M09 (bulk-runner) is ordered
--     after M05 and is unapplied; a forward FK is impossible under the wave order regardless
--     of what M09 eventually names its primary key.
--   * No second table for S8 work items. legacy-import.md § 1.7's read contract sources
--     "Work items, for S8" from "Own staging table" -- the four § 1.4 classes (duplicate
--     serial, pasted block, blank status, spelling variant) are deterministic QUERIES over
--     the columns below, never a materialised second table.

CREATE TABLE itam.legacy_import_staging (
  staging_row_id     UUID        PRIMARY KEY DEFAULT gen_random_uuid(),

  -- § 1.8 staged-row insert: "the file digest, and the import job id" + "idempotent on
  -- digest plus row identity". Row identity is (sheet_tab, sheet_row_number) -- the only
  -- row-locating terms the contract itself uses ("the largest tab", "the 809-row block").
  file_digest         TEXT        NOT NULL,   -- whole-file hash, shared by every row of one load (§ 1.8)
  import_job_id       UUID        NOT NULL,   -- bulk-runner job record id; no FK, see note above
  sheet_tab           TEXT        NOT NULL,   -- § 1.4 "the largest tab"; row identity, part 1
  sheet_row_number    INTEGER     NOT NULL,   -- § 1.4 "the 809-row block"; row identity, part 2

  -- § 1.8: "carrying the sheet's own values verbatim." No source enumerates the sheet's
  -- full column list, so the remainder lands as one verbatim capture rather than an
  -- invented column per unstated field.
  row_payload         JSONB       NOT NULL,   -- the sheet row, verbatim, whatever columns it carries

  -- Promoted out of row_payload only because a cited behaviour reads them directly:
  serial_raw          TEXT        NULL,       -- § 1.4 "12 duplicate serials" -- dedup query target; a blank is a fact, never coerced
  status_raw          TEXT        NULL,       -- § 1.4 "198 blank statuses", "11+ spellings of 'In Use'" -- verbatim, original spelling retained
  site_raw            TEXT        NULL,       -- § 1.7 read contract: rows "grouped by site" for S21/S25

  -- § 1.4 "the 809-row block pasted four times ... Detected deterministically by digest
  -- and row identity." file_digest is one value per whole file and cannot distinguish
  -- paste position; a per-ROW content digest is the only cited mechanism that can.
  row_content_hash    TEXT        NOT NULL,   -- hash of the row's own field values (§ 1.4, § 1.8)

  -- § 1.4 last bullet + § 1.8 "Canonicalisation" row: "An explicit, attributable act per
  -- value, retaining the original as evidence. Never a load-time rewrite." NULL until that
  -- act happens; status_raw is never overwritten by it.
  status_canonical    TEXT        NULL,       -- set only by the explicit act (C9c); never at load

  -- § 1.8 "State vocabulary" row + N95 above. Word alias, the two words the contract
  -- names and no others.
  state               TEXT        NOT NULL DEFAULT 'unverified'
                       CHECK (state IN ('unverified', 'confirmed')),

  -- § 1.2, § 1.8 "Confirmation evidence": "the evidence reference is stamped on the
  -- staging row. No register write happens here." Who writes it and how is N96; the
  -- column exists so that interim behaviour has somewhere to land. The writer is C9c.
  evidence_reference  TEXT        NULL,

  -- § 1.11 "Work-item age surfaces on S8" (N94's interim: age-visible, never expired or
  -- defaulted). E4: instants are UTC timestamptz.
  staged_at           timestamptz NOT NULL DEFAULT now(),

  -- § 1.8 idempotency: "re-running the import reports rows already staged, never stages
  -- them twice." The loader (C9b) detects the conflict at INSERT time against this
  -- constraint; this migration only makes the conflict detectable.
  CONSTRAINT legacy_staging_idempotent UNIQUE (file_digest, sheet_tab, sheet_row_number)
);

COMMENT ON TABLE itam.legacy_import_staging IS
  'legacy-import.md sec 1.1: the staging table and the unverified state. Owns only the '
  'quarantine; never writes a register-truth row (sec 1.1, 1.2, 1.8, 1.12 rule 1).';

-- lld-sections/16-migrations.md "Which seed permanent integers": "the legacy sheet load
-- ... rows are never deleted, never silently deduped." itam_app already has no DELETE or
-- TRUNCATE here -- the schema-wide default at migrations/M04-spine.up.sql:57-71 grants
-- only SELECT, INSERT to itam_app, and nothing in this file widens that (no GRANT
-- statement appears below; SELECT+INSERT is the same INSERT+SELECT-only floor
-- components/C10.md:140-145 states for append-only tables, inherited here rather than
-- restated). The trigger below is defence at the table itself against a superuser
-- session or a future default-grant change, the same shape components/C12.md uses for
-- itam.coverage's no-delete trigger.
REVOKE DELETE, TRUNCATE ON itam.legacy_import_staging FROM PUBLIC;

CREATE FUNCTION itam.legacy_staging_never_deleted() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.legacy_import_staging rows are never deleted or truncated: the '
      'legacy sheet load is one-time and permanent (lld-sections/16-migrations.md "Which '
      'seed permanent integers"; legacy-import.md sec 1.4 refuses silent dedup)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER legacy_staging_no_delete
    BEFORE DELETE OR TRUNCATE ON itam.legacy_import_staging
    FOR EACH STATEMENT EXECUTE FUNCTION itam.legacy_staging_never_deleted();
-- >>> end C9

INSERT INTO migration (number, name) VALUES (5, 'legacy_staging');
COMMIT;
