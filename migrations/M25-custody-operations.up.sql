-- M25 — custody-operations. Assembled by ops/assemble-wave.py from C36; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C36 — verbatim from specs/001-itam-phase1/components/C36.md
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('action', 170, 'Enter loaner pool'),
  ('action', 180, 'Complete inspection'),
  ('action', 190, 'Record custody evidence'),
  ('service_event_type', 10, 'Inspection completed'),
  ('service_event_type', 20, 'Repair sent'),
  ('service_event_type', 30, 'Repair received'),
  ('bar_event_kind', 10, 'Bar placed'),
  ('bar_event_kind', 20, 'Bar lifted'),
  ('bar_state', 10, 'Barred'),
  ('bar_state', 20, 'Not barred'),
  ('wipe_event_kind', 10, 'Backup confirmed'),
  ('wipe_event_kind', 20, 'Wipe attested'),
  ('wipe_event_kind', 30, 'Wipe verified'),
  ('wipe_event_kind', 40, 'ITAD certificate attached');

ALTER TABLE itam.service_event ALTER COLUMN actor_id TYPE TEXT USING actor_id::text;
ALTER TABLE itam.service_event ADD CONSTRAINT service_event_actor_nonblank
  CHECK (btrim(actor_id) <> '');

CREATE OR REPLACE FUNCTION itam.bulk_stage_applies_legal_advancement() RETURNS trigger AS $$
DECLARE
    current_stage TEXT;
BEGIN
    IF (
           (NEW.from_stage IS NULL      AND NEW.to_stage = 'upload')
        OR (NEW.from_stage = 'upload'   AND NEW.to_stage = 'parse')
        OR (NEW.from_stage = 'parse'    AND NEW.to_stage = 'validate')
        OR (NEW.from_stage = 'validate' AND NEW.to_stage = 'dry_run')
        OR (NEW.from_stage = 'dry_run'  AND NEW.to_stage = 'confirm')
        OR (NEW.from_stage = 'confirm'  AND NEW.to_stage = 'execute')
        OR (NEW.from_stage = 'execute'  AND NEW.to_stage = 'result')
        OR (NEW.from_stage = 'execute'  AND NEW.to_stage = 'halted')
        OR (NEW.from_stage = 'halted'   AND NEW.to_stage = 'dry_run')
    ) IS NOT TRUE THEN
        RAISE EXCEPTION 'illegal bulk stage advancement % -> %: no stage is skippable', NEW.from_stage, NEW.to_stage;
    END IF;

    SELECT stage INTO current_stage
      FROM itam.bulk_job_stage_current WHERE job_id = NEW.job_id;
    IF current_stage IS DISTINCT FROM NEW.from_stage THEN
        RAISE EXCEPTION 'stage advancement does not start from the job''s current stage: projected %, stamp claims %', current_stage, NEW.from_stage;
    END IF;

    INSERT INTO itam.bulk_job_stage_current (job_id, stage, projected_at)
    VALUES (NEW.job_id, NEW.to_stage, NEW.recorded_at)
    ON CONFLICT (job_id) DO UPDATE
        SET stage = EXCLUDED.stage, projected_at = EXCLUDED.projected_at;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION itam.bulk_execute_refuses_unconfirmed() RETURNS trigger AS $$
BEGIN
    IF NEW.to_stage = 'execute' AND NOT EXISTS (
        SELECT 1 FROM itam.bulk_job_confirm c
         WHERE c.job_id = NEW.job_id
           AND c.dry_run_id = (
               SELECT d.dry_run_id FROM itam.bulk_job_dry_run d
                WHERE d.job_id = NEW.job_id
                ORDER BY d.recorded_at DESC LIMIT 1)
    ) THEN
        RAISE EXCEPTION 'stage 6 does not open: no confirm row accepts this job''s latest retained dry run';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

GRANT UPDATE (stage, projected_at) ON itam.bulk_job_stage_current TO itam_app;
-- >>> end C36

INSERT INTO migration (number, name) VALUES (25, 'custody_operations');
COMMIT;
