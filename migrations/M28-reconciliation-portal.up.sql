-- M28 — reconciliation-portal. Assembled by ops/assemble-wave.py from C39; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C39 — verbatim from specs/001-itam-phase1/components/C39.md
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('discrepancy_type',10,'Not found where register says'),
 ('discrepancy_type',20,'Found where register does not say'),
 ('discrepancy_type',30,'Custodian mismatch'),
 ('discrepancy_type',40,'Duplicate serial'),
 ('discrepancy_type',50,'Duplicate asset tag'),
 ('discrepancy_type',60,'Unknown asset found in the field'),
 ('action',390,'Record reconciliation operation'),
 ('entity_type',390,'Reconciliation cycle');

CREATE TABLE itam.reconciliation_population (
 cycle_id UUID NOT NULL REFERENCES itam.reconciliation_cycle(cycle_id),
 asset_id UUID NOT NULL REFERENCES itam.asset(asset_id),
 serial_normalised TEXT,
 expected_movement_id UUID REFERENCES itam.movement(movement_id),
 state_code SMALLINT,
 location_id UUID REFERENCES itam.asset_location(location_id),
 expected_city TEXT,
 custodian_person_id TEXT REFERENCES itam.people_employee(person_id),
 eligible_for_accuracy BOOLEAN NOT NULL,
 exclusion_reason TEXT CHECK(exclusion_reason IN ('unverified_custody','missing_identity','in_transit')),
 evidence_at TIMESTAMPTZ,
 PRIMARY KEY(cycle_id,asset_id),
 CHECK(eligible_for_accuracy=(exclusion_reason IS NULL)),
 CHECK(NOT eligible_for_accuracy OR
   (serial_normalised IS NOT NULL AND expected_movement_id IS NOT NULL AND evidence_at IS NOT NULL))
);
CREATE TABLE itam.reconciliation_walk_event (
 event_id UUID PRIMARY KEY,
 cycle_id UUID NOT NULL REFERENCES itam.reconciliation_cycle(cycle_id),
 location_id UUID NOT NULL REFERENCES itam.asset_location(location_id),
 event_kind TEXT NOT NULL CHECK(event_kind IN ('started','completed')),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(cycle_id,location_id,event_kind)
);
CREATE TABLE itam.reconciliation_operation (
 operation_id UUID PRIMARY KEY,
 cycle_id UUID NOT NULL REFERENCES itam.reconciliation_cycle(cycle_id),
 operation_kind TEXT NOT NULL CHECK(operation_kind IN ('open','walk_start','walk_complete','scan','resolve','compute','close')),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 request_payload JSONB NOT NULL,
 receipt JSONB NOT NULL,
 audit_event_id UUID NOT NULL UNIQUE REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX reconciliation_discrepancy_one_resolution
 ON itam.reconciliation_discrepancy_event(resolves_discrepancy_event_id)
 WHERE event_kind='resolved';
CREATE FUNCTION itam.reconciliation_portal_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION '% is append-only',TG_TABLE_NAME; END;
$$;
DO $$
DECLARE object_name TEXT;
BEGIN
 FOREACH object_name IN ARRAY ARRAY['reconciliation_population','reconciliation_walk_event','reconciliation_operation'] LOOP
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.%I FOR EACH STATEMENT EXECUTE FUNCTION itam.reconciliation_portal_immutable()',object_name||'_immutable',object_name);
  EXECUTE format('REVOKE UPDATE,DELETE,TRUNCATE ON itam.%I FROM PUBLIC,itam_app',object_name);
  EXECUTE format('GRANT SELECT,INSERT ON itam.%I TO itam_app',object_name);
 END LOOP;
END;
$$;
-- >>> end C39

INSERT INTO migration (number, name) VALUES (28, 'reconciliation_portal');
COMMIT;
