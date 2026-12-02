-- M09 — satellites. Assembled by ops/assemble-wave.py from C31, C30, C28, C27; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C31 — verbatim from specs/001-itam-phase1/components/C31.md
-- Reverse of M09's report-engine partition ("Reversible DDL").
-- Lawful only while 9 (or this file's re-anchored number) is the highest
-- applied number: itam.migration is append-only (C0's raising trigger) so
-- this file cannot and does not remove the register row.

DO $$
BEGIN
    IF (SELECT max(number) FROM itam.migration) <> 9 THEN
        RAISE EXCEPTION 'cannot reverse M09 report-engine partition: a later migration is applied';
    END IF;
END
$$;

DROP TABLE IF EXISTS itam.saved_slice_dimension;
DROP TABLE IF EXISTS itam.saved_slice;
-- >>> end C31

-- <<< partition C30 — verbatim from specs/001-itam-phase1/components/C30.md
-- Reverse of M09's bulk-runner partition ("Reversible DDL").
-- Lawful only while 9 (or this file's re-anchored number) is the highest
-- applied number AND this partition's tables are empty: job, stamp, parse,
-- diff, confirm, override and outcome rows are append-only history -- the
-- retained diff is "what the executor was authorised against" -- and a
-- reverse that orphans them is a refusal, not a rollback. itam.migration is
-- append-only (C0's raising trigger) so this file cannot and does not
-- remove the register row.

DO $$
BEGIN
    IF (SELECT max(number) FROM itam.migration) <> 9 THEN
        RAISE EXCEPTION 'cannot reverse M09 bulk-runner: a later migration is applied';
    END IF;
    IF EXISTS (SELECT 1 FROM itam.bulk_job)
       OR EXISTS (SELECT 1 FROM itam.bulk_job_stage)
       OR EXISTS (SELECT 1 FROM itam.bulk_job_stage_current)
       OR EXISTS (SELECT 1 FROM itam.bulk_job_parse)
       OR EXISTS (SELECT 1 FROM itam.bulk_job_dry_run)
       OR EXISTS (SELECT 1 FROM itam.bulk_job_confirm)
       OR EXISTS (SELECT 1 FROM itam.bulk_job_override)
       OR EXISTS (SELECT 1 FROM itam.bulk_job_row_outcome) THEN
        RAISE EXCEPTION 'cannot reverse M09 bulk-runner: history rows exist and are append-only';
    END IF;
END
$$;

DROP TRIGGER IF EXISTS bulk_execute_confirm_gate ON itam.bulk_job_stage;
DROP TRIGGER IF EXISTS bulk_stage_legal_advancement ON itam.bulk_job_stage;
DROP TRIGGER IF EXISTS bulk_job_row_outcome_append_only ON itam.bulk_job_row_outcome;
DROP TRIGGER IF EXISTS bulk_job_override_append_only ON itam.bulk_job_override;
DROP TRIGGER IF EXISTS bulk_job_confirm_append_only ON itam.bulk_job_confirm;
DROP TRIGGER IF EXISTS bulk_job_dry_run_append_only ON itam.bulk_job_dry_run;
DROP TRIGGER IF EXISTS bulk_job_parse_append_only ON itam.bulk_job_parse;
DROP TRIGGER IF EXISTS bulk_job_stage_append_only ON itam.bulk_job_stage;
DROP TRIGGER IF EXISTS bulk_job_append_only ON itam.bulk_job;
DROP FUNCTION IF EXISTS itam.bulk_execute_refuses_unconfirmed();
DROP FUNCTION IF EXISTS itam.bulk_stage_applies_legal_advancement();
DROP FUNCTION IF EXISTS itam.bulk_rows_never_modified();
DROP TABLE IF EXISTS itam.bulk_job_row_outcome;
DROP TABLE IF EXISTS itam.bulk_job_override;
DROP TABLE IF EXISTS itam.bulk_job_confirm;
DROP TABLE IF EXISTS itam.bulk_job_dry_run;
DROP TABLE IF EXISTS itam.bulk_job_parse;
DROP TABLE IF EXISTS itam.bulk_job_stage_current;
DROP TABLE IF EXISTS itam.bulk_job_stage;
DROP TABLE IF EXISTS itam.bulk_job;
-- >>> end C30

-- <<< partition C28 — verbatim from specs/001-itam-phase1/components/C28.md
-- Reverse of M09's work-profile partition ("Reversible DDL").
-- Lawful only while 9 (or this file's re-anchored number) is the highest
-- applied number AND this partition's tables are empty: classification rows
-- and answers are append-only history, and a reverse that orphans them is a
-- refusal, not a rollback. itam.migration is append-only (C0's raising
-- trigger) so this file cannot and does not remove the register row.

DO $$
BEGIN
    IF (SELECT max(number) FROM itam.migration) <> 9 THEN
        RAISE EXCEPTION 'cannot reverse M09 work-profile: a later migration is applied';
    END IF;
    IF EXISTS (SELECT 1 FROM itam.work_profile_row)
       OR EXISTS (SELECT 1 FROM itam.work_profile_validation)
       OR EXISTS (SELECT 1 FROM itam.interview_answer) THEN
        RAISE EXCEPTION 'cannot reverse M09 work-profile: history rows exist and are append-only';
    END IF;
END
$$;

DELETE FROM itam.code_alias WHERE vocabulary = 'work_profile';
DROP TRIGGER IF EXISTS interview_answer_append_only ON itam.interview_answer;
DROP TRIGGER IF EXISTS work_profile_validation_append_only ON itam.work_profile_validation;
DROP TRIGGER IF EXISTS work_profile_row_append_only ON itam.work_profile_row;
DROP FUNCTION IF EXISTS itam.work_profile_rows_never_modified();
DROP TABLE IF EXISTS itam.interview_answer;
DROP TABLE IF EXISTS itam.work_profile_validation;
DROP TABLE IF EXISTS itam.work_profile_row;
-- >>> end C28

-- <<< partition C27 — verbatim from specs/001-itam-phase1/components/C27.md
-- Reverse of M09's connection-service partition ("Reversible DDL").
-- Lawful only while 9 (or this file's re-anchored number) is the highest
-- applied number AND this partition's tables are empty: rate and swap rows
-- are append-only history, and a reverse that orphans them is a refusal, not
-- a rollback. itam.migration is append-only (C0's raising trigger) so this
-- file cannot and does not remove the register row.

DO $$
BEGIN
    IF (SELECT max(number) FROM itam.migration) <> 9 THEN
        RAISE EXCEPTION 'cannot reverse M09 connection-service: a later migration is applied';
    END IF;
    IF EXISTS (SELECT 1 FROM itam.connection)
       OR EXISTS (SELECT 1 FROM itam.connection_rate)
       OR EXISTS (SELECT 1 FROM itam.connection_sim_swap) THEN
        RAISE EXCEPTION 'cannot reverse M09 connection-service: rows exist and history is append-only';
    END IF;
END
$$;

DROP TRIGGER IF EXISTS connection_sim_swap_append_only ON itam.connection_sim_swap;
DROP TRIGGER IF EXISTS connection_rate_append_only ON itam.connection_rate;
DROP FUNCTION IF EXISTS itam.connection_history_never_modified();
DROP TABLE IF EXISTS itam.connection_sim_swap;
DROP TABLE IF EXISTS itam.connection_rate;
DROP TABLE IF EXISTS itam.connection;
-- >>> end C27

COMMIT;
