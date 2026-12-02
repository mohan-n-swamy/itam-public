-- M67 — durable-provider-reclaim. Assembled by ops/assemble-wave.py from C71; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C71 — verbatim from specs/001-itam-phase1/components/C71.md
CREATE TABLE itam.provider_reclaim (
 operation_id UUID PRIMARY KEY,
 product_id TEXT NOT NULL,
 person_id TEXT NOT NULL,
 mapping_id UUID NOT NULL,
 seat_event_id UUID NOT NULL REFERENCES itam.licence_seat_event(event_id),
 vendor_seat_external_id TEXT NOT NULL CHECK(length(vendor_seat_external_id)>0),
 requested_by_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 state_code SMALLINT NOT NULL CHECK(state_code IN(1510,1520,1530,1540,1550,1570)),
 attempt_count INTEGER NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
 lease_token UUID,
 lease_until TIMESTAMPTZ,
 next_attempt_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL,
 updated_at TIMESTAMPTZ NOT NULL,
 FOREIGN KEY(mapping_id,product_id,person_id) REFERENCES itam.provider_mapping(mapping_id,product_id,person_id),
 CHECK((state_code=1520)=(lease_token IS NOT NULL AND lease_until IS NOT NULL))
);
-- 1540 keeps the obligation: an uncertain reclaim is never re-dispatched beside itself. One live operation per
-- (product, person) is the only uniqueness: a reversed seat_reclaimed restores the seat under its original event,
-- and a second operation beside the finished one must be able to name that event again.
CREATE UNIQUE INDEX provider_reclaim_obligation ON itam.provider_reclaim(product_id,person_id) WHERE state_code<1550;
CREATE INDEX provider_reclaim_seat ON itam.provider_reclaim(product_id,person_id,seat_event_id,created_at);
CREATE TABLE itam.provider_reclaim_attempt (
 attempt_id UUID PRIMARY KEY,
 operation_id UUID NOT NULL REFERENCES itam.provider_reclaim(operation_id),
 attempt_number INTEGER NOT NULL CHECK(attempt_number>=0),
 state_code SMALLINT NOT NULL CHECK(state_code IN(1510,1520,1530,1540,1550,1570)),
 lease_token UUID,
 observation JSONB NOT NULL CHECK(jsonb_typeof(observation)='object'),
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX provider_reclaim_attempt_operation ON itam.provider_reclaim_attempt(operation_id,recorded_at);
CREATE TRIGGER provider_reclaim_attempt_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.provider_reclaim_attempt FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON itam.provider_reclaim_attempt FROM PUBLIC,itam_app;
REVOKE DELETE,TRUNCATE ON itam.provider_reclaim FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON itam.provider_reclaim,itam.provider_reclaim_attempt TO itam_app;
GRANT UPDATE(state_code,attempt_count,lease_token,lease_until,next_attempt_at,updated_at) ON itam.provider_reclaim TO itam_app;
-- The M48 move table, with the end rule inverted: 1550 needs the engine's seat_reclaimed event under this
-- operation key and no current seat. 1570 ends an operation no worker ever claimed: no vendor call was made, so
-- nothing is ambiguous and the obligation is released. 1540, 1550 and 1570 are terminal; no way out of 1540 is minted here.
CREATE FUNCTION itam.provider_reclaim_legal_move() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 -- Binds the app role, the only runtime writer. The owner can drop a trigger anyway; rehearsals use it to move time.
 IF current_user<>'itam_app' THEN RETURN NEW; END IF;
 IF OLD.state_code IN (1540,1550,1570) THEN RAISE EXCEPTION 'provider_reclaim % is terminal',OLD.state_code; END IF;
 IF NEW.attempt_count<OLD.attempt_count THEN RAISE EXCEPTION 'provider_reclaim attempt_count never decreases'; END IF;
 IF NOT ((OLD.state_code=1510 AND NEW.state_code=1520)
  OR (OLD.state_code=1510 AND NEW.state_code=1570 AND OLD.attempt_count=0 AND NEW.attempt_count=0)
  OR (OLD.state_code=1520 AND NEW.state_code=1520 AND NEW.lease_token IS DISTINCT FROM OLD.lease_token)
  OR (OLD.state_code=1520 AND NEW.state_code IN (1530,1540,1550))
  OR (OLD.state_code=1530 AND NEW.state_code IN (1520,1540))) THEN
  RAISE EXCEPTION 'provider_reclaim move % to % is not legal',OLD.state_code,NEW.state_code;
 END IF;
 IF NEW.state_code=1550 AND (EXISTS(SELECT 1 FROM itam.licence_seat_current s WHERE s.product_id=NEW.product_id AND s.person_id=NEW.person_id)
   OR NOT EXISTS(SELECT 1 FROM itam.licence_seat_event e WHERE e.event_kind_code=70 AND e.idempotency_key=NEW.operation_id::text
    AND e.product_id=NEW.product_id AND e.person_id=NEW.person_id AND e.actor_kind_code=20 AND e.vendor_call_outcome='verified')) THEN
  RAISE EXCEPTION 'provider_reclaim 1550 requires the verified reclaim event and no current seat';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER provider_reclaim_legal_move BEFORE UPDATE ON itam.provider_reclaim
 FOR EACH ROW EXECUTE FUNCTION itam.provider_reclaim_legal_move();
-- The move table binds UPDATE only. Under the bare INSERT grant an operation is born reserved on the exact recorded seat.
CREATE FUNCTION itam.provider_reclaim_born_reserved() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF current_user='itam_app' AND (NEW.state_code<>1510 OR NEW.attempt_count<>0 OR NOT EXISTS(SELECT 1 FROM itam.licence_seat_current s
   WHERE s.product_id=NEW.product_id AND s.person_id=NEW.person_id AND s.vendor_seat_external_id=NEW.vendor_seat_external_id
    AND s.last_event_id=NEW.seat_event_id)) THEN
  RAISE EXCEPTION 'provider_reclaim is born at 1510 with no attempt on the recorded seat';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER provider_reclaim_born_reserved BEFORE INSERT ON itam.provider_reclaim
 FOR EACH ROW EXECUTE FUNCTION itam.provider_reclaim_born_reserved();

-- M60 body; expected_keys grows by one C71 key, the only dial whose value is a list.
CREATE OR REPLACE FUNCTION itam.policy_publication_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE head itam.policy_publication%ROWTYPE; entry RECORD; expected_keys TEXT[] := ARRAY[
 'reminder.escalation_hours','people_feed.maximum_snapshot_age_seconds','queue.width_threshold','queue.critical_hours','queue.high_hours','queue.medium_hours',
 'loaner.maximum_days','loaner.extension_minimum_days','loaner.substandard_cap_days','loaner.purchase_trigger_days','reconciliation.minimum_coverage_percent',
 'depreciation.method','depreciation.end_user_life_years','depreciation.infrastructure_life_years',
 'depreciation.salvage_percent','depreciation.partial_year_attribution','tco.include_gst','bulk.failure_threshold_percent',
 'exit_recovery.deadline_days','seat_reclaim.proposal_expiry_days','software.google_revocation_client_ids'];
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
  ELSIF entry.key='software.google_revocation_client_ids' THEN
   -- 1 to 100 distinct trimmed strings: 100 is the adapter's own INVALID_TOKEN_TARGETS ceiling. No identifier format is assumed.
   IF jsonb_typeof(entry.value)<>'array' OR jsonb_array_length(entry.value) NOT BETWEEN 1 AND 100
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(entry.value) e WHERE jsonb_typeof(e)<>'string' OR (e#>>'{}')<>btrim(e#>>'{}')
     OR length(e#>>'{}') NOT BETWEEN 1 AND 500 OR (e#>>'{}') ~ '[[:cntrl:]]')
    OR (SELECT count(DISTINCT e) FROM jsonb_array_elements_text(entry.value) e)<>jsonb_array_length(entry.value) THEN
    RAISE EXCEPTION 'invalid revocation client id list';
   END IF;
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

INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('action',720,'Request provider reclaim'),('entity_type',720,'Provider reclaim'),
 ('action',721,'Execute provider reclaim'),
 ('provider_execution_state',1570,'cancelled_before_dispatch');
-- >>> end C71

INSERT INTO migration (number, name) VALUES (67, 'durable_provider_reclaim');
COMMIT;
