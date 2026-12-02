-- M45 — source-bound-exit-recovery. Assembled by ops/assemble-wave.py from C54; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C54 — verbatim from specs/001-itam-phase1/components/C54.md
GRANT UPDATE(valid_to) ON itam.external_identity TO itam_app;
-- The grant is column-wide; the trigger narrows it to closing an open mapping once (E5).
CREATE FUNCTION itam.external_identity_close_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.valid_to IS NOT NULL OR NEW.valid_to IS NULL OR NEW.valid_to<OLD.valid_from THEN
  RAISE EXCEPTION 'external_identity mapping is closed once and never reopened';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER external_identity_close_only BEFORE UPDATE ON itam.external_identity
 FOR EACH ROW EXECUTE FUNCTION itam.external_identity_close_only();
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('action',560,'Consume people movement event'),('entity_type',560,'People movement event'),
 ('action',570,'Mark verified exit recovery'),('entity_type',570,'Exit recovery asset');

CREATE FUNCTION itam.people_exit_history_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION '% is append-only',TG_TABLE_NAME; END $$;
DO $$ DECLARE name text; BEGIN
 FOREACH name IN ARRAY ARRAY['people_movement_event','people_event_consumed','people_event_outcome'] LOOP
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.%I FOR EACH STATEMENT EXECUTE FUNCTION itam.people_exit_history_immutable()',name||'_immutable',name);
  EXECUTE format('REVOKE UPDATE,DELETE,TRUNCATE ON itam.%I FROM PUBLIC,itam_app',name);
 END LOOP;
END $$;

CREATE FUNCTION itam.verified_exit_recovery(p_asset uuid,p_person text,p_external text,p_delta jsonb,p_event_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 PERFORM 1 FROM itam.people_movement_event e JOIN itam.people_employee p ON p.person_id=e.person_id
 JOIN itam.people_event_consumed consumed ON consumed.event_id=e.event_id
 JOIN itam.sync_state sync ON sync.source='hrms.employee_master'
 JOIN itam.asset_current_state custody ON custody.asset_id=p_asset
 JOIN itam.movement holding ON holding.movement_id=custody.as_of_movement_id
 WHERE e.person_id=p_person AND e.event_type='leaver' AND e.payload->>'source'='hrms'
 AND p.status='exited' AND p.date_of_exit IS NOT NULL AND p.date_of_exit <= (statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date
 AND e.payload->>'date_of_exit'=p.date_of_exit::text AND e.detected_at<=p_event_at AND p_event_at<=statement_timestamp()
 AND sync.status='ok' AND sync.last_synced_at<=statement_timestamp() AND sync.last_synced_at>=statement_timestamp()-interval '24 hours'
 AND holding.recorded_at<=e.detected_at AND holding.event_at IS NOT NULL
 AND custody.state_code=120 AND custody.custodian_kind_code=10 AND custody.custodian_person_id=p_person AND custody.custodian_location_id IS NULL
 AND p_external='people-exit:'||e.event_id::text||':'||p_asset::text
 AND p_delta->'exit_recovery'->>'event_id'=e.event_id::text
 AND p_delta->'exit_recovery'->>'expected_movement_id'=custody.as_of_movement_id::text
 AND (SELECT o.outcome_code FROM itam.people_event_outcome o WHERE o.event_id=e.event_id ORDER BY o.recorded_at DESC,o.outcome_row_id DESC LIMIT 1)=10
 AND NOT EXISTS(SELECT 1 FROM itam.people_movement_event newer WHERE newer.person_id=p_person AND newer.event_type='joiner' AND newer.detected_at>=e.detected_at)
 FOR SHARE OF p,sync;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION itam.verified_exit_recovery(uuid,text,text,jsonb,timestamptz) FROM PUBLIC,itam_app;

-- Preserve the deployed private function and every M23 public wrapper guard.
-- Refuse assembly against an unexpected private implementation rather than replacing it wholesale.
DO $migration$
DECLARE source text; original text; changed text;
BEGIN
 source:=pg_get_functiondef('itam.applymovement_custody_private(uuid,smallint,smallint,smallint,smallint,text,uuid,smallint,text,smallint,smallint,timestamptz,jsonb,uuid,smallint,date,text,text)'::regprocedure);
 original:=$old$  IF p_custodian_kind_code = 10 THEN$old$;
 IF (length(source)-length(replace(source,original,'')))/length(original)<>1 THEN RAISE EXCEPTION 'Unexpected custody implementation'; END IF;
 changed:=$new$  IF p_to_state_code=180 AND (
    p_from_state_code=120 AND p_custodian_kind_code=10 AND p_custodian_location_id IS NULL
    AND p_actor_kind_code=20 AND p_actor_id='hrms-sync' AND p_origin_system_code=20
    AND p_movement_kind_code=30 AND p_action_code=570 AND p_corrects_movement_id IS NULL
    AND p_trigger_code IS NULL AND p_loaner_return_by IS NULL
    AND itam.verified_exit_recovery(p_asset_id,p_custodian_person_id,p_external_id,p_attribute_delta,p_event_at)
  ) IS NOT TRUE THEN RAISE EXCEPTION 'VerifiedExitRecoveryRequired'; END IF;
  IF p_custodian_kind_code = 10 THEN$new$;
 source:=replace(source,original,changed);
 original:=$old$AND status IN ('active', 'pending')$old$;
 IF (length(source)-length(replace(source,original,'')))/length(original)<>1 THEN RAISE EXCEPTION 'Unexpected custodian predicate'; END IF;
 source:=replace(source,original,$new$AND (status IN ('active', 'pending') OR (status='exited' AND p_to_state_code=180 AND p_from_state_code=120))$new$);
 EXECUTE source;
END $migration$;
-- >>> end C54

INSERT INTO migration (number, name) VALUES (45, 'source_bound_exit_recovery');
COMMIT;
