-- Disposable-schema acceptance for M25. Rolls back all synthetic job records.
DO $$ BEGIN
  IF current_database() !~ '^itam_rehearsal_[a-z0-9_]+$' THEN
    RAISE EXCEPTION 'requires an explicit disposable rehearsal database';
  END IF;
END $$;
BEGIN;
SET LOCAL search_path = itam;
SET LOCAL ROLE itam_app;
DO $$
DECLARE
  job TEXT := 'BJ-REHEARSAL-M25';
  previous TEXT := NULL;
  next TEXT;
  diff UUID := gen_random_uuid();
BEGIN
  INSERT INTO bulk_job(job_id,file_digest,operation_type,declared_scope,natural_key_column,
    actor,idempotency_key,created_at,recorded_at)
  VALUES(job,'synthetic','Asset transfer between sites','synthetic scope','serial',
    'synthetic actor','m25-schema-only',clock_timestamp(),clock_timestamp());
  BEGIN
    INSERT INTO bulk_job_stage VALUES(gen_random_uuid(),job,NULL,'parse','synthetic actor',clock_timestamp(),clock_timestamp());
    RAISE EXCEPTION USING ERRCODE='XX000', MESSAGE='NULL from-stage illegally skipped upload';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  FOREACH next IN ARRAY ARRAY['upload','parse','validate','dry_run','confirm'] LOOP
    INSERT INTO bulk_job_stage VALUES(gen_random_uuid(),job,previous,next,'synthetic actor',clock_timestamp(),clock_timestamp());
    previous := next;
  END LOOP;
  IF (SELECT stage FROM bulk_job_stage_current WHERE job_id=job) <> 'confirm' THEN
    RAISE EXCEPTION 'stage projection did not advance under application role';
  END IF;
  BEGIN
    INSERT INTO bulk_job_stage VALUES(gen_random_uuid(),job,'confirm','execute','synthetic actor',clock_timestamp(),clock_timestamp());
    RAISE EXCEPTION USING ERRCODE='XX000', MESSAGE='execute accepted absent confirmation';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  INSERT INTO bulk_job_dry_run VALUES(diff,job,0,1,0,0,0,1,1,clock_timestamp(),'[]',clock_timestamp(),clock_timestamp());
  INSERT INTO bulk_job_confirm VALUES(gen_random_uuid(),job,diff,'synthetic confirmer','schema check',clock_timestamp());
  FOREACH next IN ARRAY ARRAY['execute','halted','dry_run','confirm'] LOOP
    INSERT INTO bulk_job_stage VALUES(gen_random_uuid(),job,previous,next,'synthetic actor',clock_timestamp(),clock_timestamp());
    previous := next;
  END LOOP;
  diff := gen_random_uuid();
  INSERT INTO bulk_job_dry_run VALUES(diff,job,0,1,0,0,0,1,1,clock_timestamp(),'[]',clock_timestamp(),clock_timestamp());
  BEGIN
    INSERT INTO bulk_job_stage VALUES(gen_random_uuid(),job,'confirm','execute','synthetic actor',clock_timestamp(),clock_timestamp());
    RAISE EXCEPTION USING ERRCODE='XX000', MESSAGE='execute accepted superseded diff confirmation';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  INSERT INTO bulk_job_confirm VALUES(gen_random_uuid(),job,diff,'synthetic confirmer','fresh diff check',clock_timestamp());
  INSERT INTO bulk_job_stage VALUES(gen_random_uuid(),job,'confirm','execute','synthetic actor',clock_timestamp(),clock_timestamp());
  INSERT INTO bulk_job_stage VALUES(gen_random_uuid(),job,'execute','result','synthetic actor',clock_timestamp(),clock_timestamp());
  IF (SELECT stage FROM bulk_job_stage_current WHERE job_id=job) <> 'result' THEN
    RAISE EXCEPTION 'confirmed job did not reach result';
  END IF;
END $$;
ROLLBACK;
SELECT 'PASS: M25 app-role stage advancement, skipped-stage refusal, confirmation and resumed diff guards' AS result;
