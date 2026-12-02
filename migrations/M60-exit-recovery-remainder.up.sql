-- M60 — exit-recovery-remainder. Assembled by ops/assemble-wave.py from C68; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C68 — verbatim from specs/001-itam-phase1/components/C68.md
-- C68: exit deadline and seat-proposal dials, source-bound seat reclaim proposals, remaining reminder families.

SET LOCAL search_path=itam;
INSERT INTO code_alias(vocabulary,code,alias) VALUES
 ('action',680,'Propose seat reclaim on exit'),('entity_type',680,'Seat reclaim proposal');

-- M36 body; expected_keys grows by the two C68 dials, and both are day counts added to a date, so they carry the ceiling that arithmetic supports.
CREATE OR REPLACE FUNCTION itam.policy_publication_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE head itam.policy_publication%ROWTYPE; entry RECORD; expected_keys TEXT[] := ARRAY[
 'reminder.escalation_hours','people_feed.maximum_snapshot_age_seconds','queue.width_threshold','queue.critical_hours','queue.high_hours','queue.medium_hours',
 'loaner.maximum_days','loaner.extension_minimum_days','loaner.substandard_cap_days','loaner.purchase_trigger_days','reconciliation.minimum_coverage_percent',
 'depreciation.method','depreciation.end_user_life_years','depreciation.infrastructure_life_years',
 'depreciation.salvage_percent','depreciation.partial_year_attribution','tco.include_gst','bulk.failure_threshold_percent',
 'exit_recovery.deadline_days','seat_reclaim.proposal_expiry_days'];
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'policy_publication is append-only'; END IF;
 IF NOT NEW.dial_values ?& expected_keys OR EXISTS(SELECT 1 FROM jsonb_object_keys(NEW.dial_values) k WHERE NOT k=ANY(expected_keys)) THEN
  RAISE EXCEPTION 'policy publication requires the full known dial snapshot';
 END IF;
 FOR entry IN SELECT key,value FROM jsonb_each(NEW.dial_values) LOOP
  IF entry.value='null'::jsonb THEN CONTINUE; END IF;
  IF entry.key IN ('depreciation.partial_year_attribution','tco.include_gst') THEN
   RAISE EXCEPTION 'Finance methodology is unresolved';
  ELSIF entry.key='depreciation.method' THEN
   IF entry.value NOT IN ('"SLM"'::jsonb,'"WDV"'::jsonb) THEN RAISE EXCEPTION 'invalid depreciation method'; END IF;
  ELSE
   IF jsonb_typeof(entry.value)<>'number' OR (entry.value::text)::numeric<>trunc((entry.value::text)::numeric) THEN
    RAISE EXCEPTION 'policy dial requires an integer';
   END IF;
   IF entry.key IN ('reconciliation.minimum_coverage_percent','depreciation.salvage_percent','bulk.failure_threshold_percent') THEN
    IF (entry.value::text)::numeric<0 OR (entry.value::text)::numeric>100 THEN RAISE EXCEPTION 'invalid policy percent'; END IF;
   ELSIF entry.key IN ('exit_recovery.deadline_days','seat_reclaim.proposal_expiry_days') THEN
    IF (entry.value::text)::numeric<1 OR (entry.value::text)::numeric>36500 THEN RAISE EXCEPTION 'invalid policy day count'; END IF;
   ELSIF (entry.value::text)::numeric<1 OR (entry.value::text)::numeric>2147483647 THEN RAISE EXCEPTION 'invalid positive policy integer';
   END IF;
  END IF;
 END LOOP;
 PERFORM pg_advisory_xact_lock(hashtextextended('itam-policy-publication',0));
 SELECT * INTO head FROM itam.policy_publication ORDER BY publication_number DESC LIMIT 1;
 IF NEW.previous_version_id IS DISTINCT FROM head.version_id THEN
  RAISE EXCEPTION 'policy predecessor is not the current publication';
 END IF;
 IF head.version_id IS NOT NULL AND (NEW.effective_at<=head.effective_at OR NEW.publication_number<=head.publication_number) THEN
  RAISE EXCEPTION 'policy effective/publication order must increase';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM itam.audit_event a WHERE a.event_id=NEW.audit_event_id
    AND a.actor_kind_code=10 AND a.actor_person_id=NEW.published_by
    AND a.action_code=400 AND a.entity_type_code=400 AND a.entity_id=NEW.version_id::text) THEN
  RAISE EXCEPTION 'policy publication requires its correlated human audit';
 END IF;
 RETURN NEW;
END;
$$;

-- A reclaim proposal is the people-feed engine's own row, bound to one verified hrms leaver signal and one
-- currently assigned seat. Every other kind-30 insert is refused, whoever attempts it.
CREATE FUNCTION itam.licence_seat_reclaim_proposal_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.actor_kind_code IS DISTINCT FROM 20 OR NEW.actor_id IS DISTINCT FROM 'hrms-sync' OR NEW.origin_system_code IS DISTINCT FROM 20
  OR NEW.product_id IS NULL OR NEW.person_id IS NULL OR NEW.vendor_seat_external_id IS NULL OR NEW.leaver_signal_id IS NULL
  OR NEW.snapshot_id IS NULL OR btrim(NEW.snapshot_id)='' OR NEW.proposal_expires_at IS NULL OR NEW.proposal_expires_at<=NEW.event_at
  OR NEW.request_id IS NOT NULL OR NEW.corrects_event_id IS NOT NULL OR NEW.reclaim_state_code IS NOT NULL OR NEW.confirmed_by IS NOT NULL
  OR NEW.vendor_response IS NOT NULL OR NEW.vendor_call_outcome IS NOT NULL OR NEW.revoked IS NOT NULL
  OR NEW.outstanding_steps IS NOT NULL OR NEW.pool_position_at_refusal IS NOT NULL OR NEW.resulting_pool_position IS NOT NULL
  OR NEW.assignment_source_code IS NOT NULL OR NEW.recorded_at IS DISTINCT FROM NEW.event_at
  OR NEW.idempotency_key IS DISTINCT FROM 'people-exit-seat:'||NEW.leaver_signal_id||':'||NEW.product_id||':'||NEW.vendor_seat_external_id THEN
  RAISE EXCEPTION 'SeatReclaimProposalRefused: a proposal is the hrms-sync engine''s source-bound row and carries no vendor or confirmation fact';
 END IF;
 PERFORM 1 FROM itam.people_movement_event e JOIN itam.people_employee p ON p.person_id=e.person_id
  JOIN itam.sync_state sync ON sync.source='hrms.employee_master'
  WHERE e.event_id::text=NEW.leaver_signal_id AND e.person_id=NEW.person_id AND e.event_type='leaver' AND e.payload->>'source'='hrms'
  AND p.status='exited' AND p.date_of_exit IS NOT NULL AND p.date_of_exit<=(statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date
  AND e.payload->>'date_of_exit'=p.date_of_exit::text AND date_trunc('milliseconds',e.detected_at)<=NEW.event_at AND NEW.event_at<=statement_timestamp()
  -- The cited snapshot is the live sync row at microsecond grain, never a caller's string; the apply path holds the hrms-sync lock, so it cannot move.
  AND NEW.snapshot_id='hrms.employee_master@'||to_char(sync.last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
  AND sync.status='ok' AND sync.last_synced_at<=statement_timestamp() AND sync.last_synced_at>=statement_timestamp()-interval '24 hours'
  AND (SELECT o.outcome_code FROM itam.people_event_outcome o WHERE o.event_id=e.event_id ORDER BY o.recorded_at DESC,o.outcome_row_id DESC LIMIT 1)=10
  AND NOT EXISTS(SELECT 1 FROM itam.people_movement_event newer WHERE newer.person_id=e.person_id AND newer.event_type='joiner' AND newer.detected_at>=e.detected_at)
  AND EXISTS(SELECT 1 FROM itam.licence_seat_current s WHERE s.product_id=NEW.product_id AND s.person_id=NEW.person_id
   AND s.vendor_seat_external_id=NEW.vendor_seat_external_id AND s.seat_state_code=1320 AND s.assigned_at<=e.detected_at)
  FOR SHARE OF p;
 IF NOT FOUND THEN RAISE EXCEPTION 'SeatReclaimProposalRefused: no verified open hrms leaver signal holds this assigned seat'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER licence_seat_reclaim_proposal_legal_move BEFORE INSERT ON itam.licence_seat_event
 FOR EACH ROW WHEN (NEW.event_kind_code=30) EXECUTE FUNCTION itam.licence_seat_reclaim_proposal_guard();
-- The proposal and its service audit commit together; the engine is service identity 10, never a person.
CREATE FUNCTION itam.licence_seat_reclaim_proposal_record() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO itam.audit_event(event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,delta)
 VALUES(gen_random_uuid(),20,NULL,10,680,680,NEW.event_id::text,NEW.event_at,clock_timestamp(),
  jsonb_build_object('after',jsonb_build_object('product_id',NEW.product_id,'person_id',NEW.person_id,'vendor_seat_external_id',NEW.vendor_seat_external_id,
   'leaver_signal_id',NEW.leaver_signal_id,'snapshot_id',NEW.snapshot_id,'proposal_expires_at',NEW.proposal_expires_at)));
 RETURN NEW;
END $$;
CREATE TRIGGER licence_seat_reclaim_proposal_receipt AFTER INSERT ON itam.licence_seat_event
 FOR EACH ROW WHEN (NEW.event_kind_code=30) EXECUTE FUNCTION itam.licence_seat_reclaim_proposal_record();
REVOKE UPDATE,DELETE,TRUNCATE ON itam.licence_seat_event FROM PUBLIC,itam_app;

-- The reminder outbox admits the two remaining families that hold a reserved exception_queue code (809, 811). Refuse an unexpected table shape rather than guess at it.
DO $migration$
DECLARE found RECORD; dropped INTEGER:=0;
BEGIN
 FOR found IN SELECT conname FROM pg_constraint WHERE conrelid='itam.reminder_notification_outbox'::regclass AND contype='c'
   AND pg_get_constraintdef(oid) LIKE '%exception_type_code%' LOOP
  EXECUTE format('ALTER TABLE itam.reminder_notification_outbox DROP CONSTRAINT %I',found.conname); dropped:=dropped+1;
 END LOOP;
 IF dropped<>4 THEN RAISE EXCEPTION 'Unexpected reminder outbox checks: % found, 4 expected',dropped; END IF;
END $migration$;
ALTER TABLE itam.reminder_notification_outbox
 ADD CONSTRAINT reminder_outbox_type CHECK(exception_type_code IN(801,808,809,811)),
 ADD CONSTRAINT reminder_outbox_request CHECK((exception_type_code=801)=(request_id IS NOT NULL)),
 ADD CONSTRAINT reminder_outbox_asset CHECK((exception_type_code IN(808,809,811))=(asset_id IS NOT NULL)),
 ADD CONSTRAINT reminder_outbox_approval_subject CHECK(exception_type_code<>801 OR exception_row_id=request_id);
-- >>> end C68

INSERT INTO migration (number, name) VALUES (60, 'exit_recovery_remainder');
COMMIT;
