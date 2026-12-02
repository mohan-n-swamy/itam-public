-- M32 — bulk-payload-digest. Assembled by ops/assemble-wave.py from C43; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C43 — verbatim from specs/001-itam-phase1/components/C43.md
ALTER TABLE itam.bulk_job_dry_run
  ADD COLUMN payload_digest TEXT NULL
  CHECK (payload_digest IS NULL OR payload_digest ~ '^sha256:[0-9a-f]{64}$');

COMMENT ON COLUMN itam.bulk_job_dry_run.payload_digest IS
  'sha256 of the canonicalised execute payload (rows ordered by natural key, data keys sorted). '
  'executeJob refuses when the presented rows digest differently; NULL on rows retained before '
  'this column means the dry run cannot vouch for content and execute refuses until a fresh dry run.';
-- >>> end C43

INSERT INTO migration (number, name) VALUES (32, 'bulk_payload_digest');
COMMIT;
