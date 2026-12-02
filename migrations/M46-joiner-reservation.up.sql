-- M46 — joiner-reservation. Assembled by ops/assemble-wave.py from C55; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C55 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C55 — verbatim from specs/001-itam-phase1/components/C55.md
SET LOCAL search_path=itam;
CREATE TABLE joiner_reservation (
 reservation_id UUID PRIMARY KEY,
 idempotency_key UUID NOT NULL UNIQUE,
 request_id UUID NOT NULL UNIQUE REFERENCES request(request_id),
 beneficiary_provisional_id UUID NOT NULL REFERENCES provisional_person(provisional_id),
 asset_id UUID NOT NULL REFERENCES asset(asset_id),
 reserve_movement_id UUID NOT NULL UNIQUE REFERENCES movement(movement_id),
 actor_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 asset_snapshot JSONB NOT NULL CHECK(jsonb_typeof(asset_snapshot)='object'),
 receipt JSONB NOT NULL CHECK(jsonb_typeof(receipt)='object'),
 audit_event_id UUID NOT NULL REFERENCES audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX joiner_reservation_asset ON joiner_reservation(asset_id);
CREATE TRIGGER joiner_reservation_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON joiner_reservation FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON joiner_reservation FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON joiner_reservation TO itam_app;
-- >>> end C55

INSERT INTO migration (number, name) VALUES (46, 'joiner_reservation');
COMMIT;
