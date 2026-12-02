-- M36 — people-feed-policy-guard. Assembled by ops/assemble-wave.py from C47; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C47 — verbatim from specs/001-itam-phase1/components/C47.md
CREATE OR REPLACE FUNCTION itam.policy_publication_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE head itam.policy_publication%ROWTYPE; entry RECORD; expected_keys TEXT[] := ARRAY[
 'reminder.escalation_hours','people_feed.maximum_snapshot_age_seconds','queue.width_threshold','queue.critical_hours','queue.high_hours','queue.medium_hours',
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
-- >>> end C47

INSERT INTO migration (number, name) VALUES (36, 'people_feed_policy_guard');
COMMIT;
