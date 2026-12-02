-- M29 — policy-publication. Assembled by ops/assemble-wave.py from C40; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C40 — verbatim from specs/001-itam-phase1/components/C40.md
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('policy_version_state',20,'Active'),('policy_version_state',60,'Superseded'),
 ('action',400,'Publish policy version'),('entity_type',400,'Policy version');

CREATE TABLE itam.policy_publication (
 version_id UUID PRIMARY KEY,
 publication_number BIGSERIAL NOT NULL UNIQUE,
 previous_version_id UUID UNIQUE REFERENCES itam.policy_publication(version_id),
 effective_on DATE NOT NULL,
 effective_at TIMESTAMPTZ NOT NULL,
 published_at TIMESTAMPTZ NOT NULL,
 published_by TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 reason TEXT NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 dial_values JSONB NOT NULL CHECK(jsonb_typeof(dial_values)='object'),
 audit_event_id UUID NOT NULL UNIQUE REFERENCES itam.audit_event(event_id),
 idempotency_key UUID NOT NULL UNIQUE,
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 CHECK(effective_at>=published_at),
 CHECK(effective_on=(effective_at AT TIME ZONE 'Asia/Kolkata')::date)
);
CREATE UNIQUE INDEX policy_publication_one_initial ON itam.policy_publication((true)) WHERE previous_version_id IS NULL;

CREATE FUNCTION itam.policy_publication_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE head itam.policy_publication%ROWTYPE; entry RECORD; expected_keys TEXT[] := ARRAY[
 'reminder.escalation_hours','queue.width_threshold','queue.critical_hours','queue.high_hours','queue.medium_hours',
 'loaner.maximum_days','loaner.extension_minimum_days','loaner.substandard_cap_days','loaner.purchase_trigger_days','reconciliation.minimum_coverage_percent',
 'depreciation.method','depreciation.end_user_life_years','depreciation.infrastructure_life_years',
 'depreciation.salvage_percent','depreciation.partial_year_attribution','tco.include_gst','bulk.failure_threshold_percent'];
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
CREATE TRIGGER policy_publication_insert BEFORE INSERT ON itam.policy_publication
 FOR EACH ROW EXECUTE FUNCTION itam.policy_publication_guard();
CREATE TRIGGER policy_publication_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.policy_publication
 FOR EACH STATEMENT EXECUTE FUNCTION itam.policy_publication_guard();
REVOKE UPDATE,DELETE,TRUNCATE ON itam.policy_publication FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON itam.policy_publication TO itam_app;
GRANT USAGE,SELECT ON SEQUENCE itam.policy_publication_publication_number_seq TO itam_app;
-- >>> end C40

INSERT INTO migration (number, name) VALUES (29, 'policy_publication');
COMMIT;
