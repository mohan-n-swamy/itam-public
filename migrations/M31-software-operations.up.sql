-- M31 — software-operations. Assembled by ops/assemble-wave.py from C42; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C42 — verbatim from specs/001-itam-phase1/components/C42.md
CREATE FUNCTION itam.software_product_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '%.% is append-only: wrong rows are retired by a new event, never UPDATE or DELETE (E5)', TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE itam.software_product_event (
  event_id                    UUID PRIMARY KEY,
  product_id                  TEXT NOT NULL CHECK(btrim(product_id)<>''),
  previous_event_id           UUID UNIQUE,
  product_name                TEXT NOT NULL CHECK(btrim(product_name)<>''),
  vendor_id                   TEXT NOT NULL CHECK(btrim(vendor_id)<>''),
  vendor_name                 TEXT NOT NULL CHECK(btrim(vendor_name)<>''),
  business_owner_person_id    TEXT NOT NULL REFERENCES itam.people_employee (person_id),
  category                    TEXT NOT NULL CHECK(btrim(category)<>''),
  data_processing             TEXT NOT NULL CHECK(btrim(data_processing)<>''),
  data_residency              TEXT NOT NULL CHECK(btrim(data_residency)<>''),
  security_review_outcome     TEXT,
  admin_api_capability        TEXT NOT NULL CHECK(admin_api_capability IN ('unprobed','none','google_workspace','microsoft_365','adobe')),
  deprovisioning_probe        TEXT,
  sso_position                TEXT NOT NULL CHECK(btrim(sso_position)<>''),
  state_code                  SMALLINT NOT NULL CHECK(state_code IN (1210,1220,1230,1240,1250,1260)),
  record_status_code          SMALLINT NOT NULL CHECK(record_status_code IN (10,20,50)),
  acquisition_lane_code       SMALLINT,
  reason                      TEXT NOT NULL CHECK(btrim(reason)<>''),
  actor_person_id             TEXT NOT NULL REFERENCES itam.people_employee (person_id),
  event_at                    TIMESTAMPTZ NOT NULL,
  recorded_at                 TIMESTAMPTZ NOT NULL,
  UNIQUE(event_id,product_id),
  FOREIGN KEY(previous_event_id,product_id) REFERENCES itam.software_product_event(event_id,product_id),
  CHECK(previous_event_id IS DISTINCT FROM event_id),
  CHECK(previous_event_id IS NOT NULL OR state_code=1210),
  CHECK(acquisition_lane_code IS NULL OR acquisition_lane_code IN (10,20))
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.software_product_event FROM PUBLIC, itam_app;
CREATE TRIGGER software_product_event_append_only
  BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.software_product_event
  FOR EACH STATEMENT EXECUTE FUNCTION itam.software_product_append_only();
CREATE UNIQUE INDEX software_product_event_initial ON itam.software_product_event(product_id) WHERE previous_event_id IS NULL;
CREATE INDEX software_product_event_product_ix ON itam.software_product_event (product_id, event_at);

CREATE TABLE itam.software_product_current (
  product_id                  TEXT PRIMARY KEY,
  last_event_id               UUID NOT NULL,
  product_name                TEXT NOT NULL CHECK(btrim(product_name)<>''),
  vendor_id                   TEXT NOT NULL CHECK(btrim(vendor_id)<>''),
  vendor_name                 TEXT NOT NULL CHECK(btrim(vendor_name)<>''),
  business_owner_person_id    TEXT NOT NULL REFERENCES itam.people_employee (person_id),
  category                    TEXT NOT NULL CHECK(btrim(category)<>''),
  data_processing             TEXT NOT NULL CHECK(btrim(data_processing)<>''),
  data_residency              TEXT NOT NULL CHECK(btrim(data_residency)<>''),
  security_review_outcome     TEXT,
  admin_api_capability        TEXT NOT NULL CHECK(admin_api_capability IN ('unprobed','none','google_workspace','microsoft_365','adobe')),
  deprovisioning_probe        TEXT,
  sso_position                TEXT NOT NULL CHECK(btrim(sso_position)<>''),
  state_code                  SMALLINT NOT NULL CHECK(state_code IN (1210,1220,1230,1240,1250,1260)),
  record_status_code          SMALLINT NOT NULL CHECK(record_status_code IN (10,20,50)),
  acquisition_lane_code       SMALLINT CHECK(acquisition_lane_code IS NULL OR acquisition_lane_code IN (10,20)),
  FOREIGN KEY(last_event_id,product_id) REFERENCES itam.software_product_event(event_id,product_id)
);
CREATE INDEX software_product_current_state_ix ON itam.software_product_current (state_code);

CREATE TABLE itam.software_operation (
  operation_id      UUID PRIMARY KEY,
  actor_person_id   TEXT NOT NULL REFERENCES itam.people_employee (person_id),
  request_payload   JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
  receipt           JSONB NOT NULL CHECK(jsonb_typeof(receipt)='object'),
  recorded_at       TIMESTAMPTZ NOT NULL
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.software_operation FROM PUBLIC, itam_app;
CREATE TRIGGER software_operation_append_only
  BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.software_operation
  FOR EACH STATEMENT EXECUTE FUNCTION itam.software_product_append_only();

-- App role: SELECT/INSERT on events and operations; UPDATE on the H projection.
-- licence_seat_current is a rebuildable projection: reclaim and S32 reversal
-- remove the current row (history stays on licence_seat_event). itam_app needs
-- DELETE on that projection only — not on append-only event tables.
--
-- Proposed audit codes (root allocation 2026-09-08; root seeds):
--   ('action', 470, 'Record software product')
--   ('entity_type', 470, 'Software product')
--   ('action', 480, 'Record licence seat')
--   ('entity_type', 480, 'Licence seat')
-- Product writes use action 470 / entity 470. Seat writes use action 480 / entity 480.
-- Do not reuse 410–460 (GLM places reservation), 380 document (M27), 390 reconciliation (M28),
-- 400 policy (M29), 370 procurement (M26).
GRANT SELECT, INSERT ON itam.software_product_event, itam.software_operation TO itam_app;
GRANT SELECT, INSERT, UPDATE ON itam.software_product_current TO itam_app;
GRANT SELECT, INSERT ON itam.licence_product_term TO itam_app;
GRANT SELECT, INSERT, UPDATE ON itam.licence_product_pool TO itam_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON itam.licence_seat_current TO itam_app;
GRANT SELECT, INSERT ON itam.licence_seat_event TO itam_app;

-- Existing historical assignment provenance remains unknown; no default/backfill.
ALTER TABLE itam.licence_seat_event ADD COLUMN assignment_source_code SMALLINT NULL
  CHECK(assignment_source_code IS NULL OR assignment_source_code IN (10,20));

INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('action',470,'Record software product'),
 ('entity_type',470,'Software product'),
 ('action',480,'Record licence seat'),
 ('entity_type',480,'Licence seat'),
 ('software_product_state',1210,'proposed'),
 ('software_product_state',1220,'under_review'),
 ('software_product_state',1230,'approved'),
 ('software_product_state',1240,'active'),
 ('software_product_state',1250,'deprecated'),
 ('software_product_state',1260,'retired'),
 ('software_seat_state',1310,'free'),
 ('software_seat_state',1320,'assigned'),
 ('software_seat_state',1330,'inactive'),
 ('software_seat_state',1340,'suspended'),
 ('software_seat_state',1350,'reclaimed'),
 ('software_seat_state',1360,'dead'),
 ('seat_event_kind',10,'seat_assigned'),
 ('seat_event_kind',20,'assignment_blocked'),
 ('seat_event_kind',30,'reclaim_proposed'),
 ('seat_event_kind',40,'reclaim_confirmed'),
 ('seat_event_kind',50,'suspend_executed'),
 ('seat_event_kind',60,'token_revocation_executed'),
 ('seat_event_kind',70,'seat_reclaimed'),
 ('seat_event_kind',80,'reversal'),
 ('acquisition_lane',10,'bought_outright'),
 ('acquisition_lane',20,'subscription'),
 ('reclaim_state',10,'pending'),
 ('reclaim_state',20,'incomplete'),
 ('reclaim_state',30,'complete'),
 ('assignment_source',10,'approved_request'),
 ('assignment_source',20,'manual_no_admin_api');
-- >>> end C42

INSERT INTO migration (number, name) VALUES (31, 'software_operations');
COMMIT;
