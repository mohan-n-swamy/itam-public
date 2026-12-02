-- M56 — bulk-confirm-redry. Assembled by ops/assemble-wave.py from C65; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C65 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C65 — verbatim from specs/001-itam-phase1/components/C65.md
SET LOCAL search_path=itam;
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
        OR (NEW.from_stage = 'confirm'  AND NEW.to_stage = 'dry_run')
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
-- >>> end C65

INSERT INTO migration (number, name) VALUES (56, 'bulk_confirm_redry');
COMMIT;
