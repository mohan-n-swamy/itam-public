-- M62 — location-source-import. Assembled by ops/assemble-wave.py from C70; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C70 — verbatim from specs/001-itam-phase1/components/C70.md
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('action',690,'Import location source snapshot'),('entity_type',690,'Location source snapshot'),
 ('location_source_proposal_kind',6910,'New site in source'),
 ('location_source_proposal_kind',6920,'Renamed in source'),
 ('location_source_proposal_kind',6930,'City changed in source'),
 ('location_source_proposal_kind',6940,'Source status is not Live'),
 ('location_source_proposal_kind',6950,'Absent from source'),
 ('location_source_proposal_kind',6960,'Live in source, inactive in master');
-- Registered with no run: S23 shows both red-from-registration until a real load lands (watchers.md § 2.7).
INSERT INTO itam.sync_state(source) VALUES('occ_master_sheet'),('facilities_register');
-- One row per accepted file. The chain (previous_snapshot_id) makes "latest" a fact, not a timestamp comparison.
CREATE TABLE itam.location_source_snapshot (
 snapshot_id UUID PRIMARY KEY,
 source TEXT NOT NULL CHECK(source IN ('occ_master_sheet','facilities_register')),
 previous_snapshot_id UUID NULL REFERENCES itam.location_source_snapshot(snapshot_id),
 content_sha256 TEXT NOT NULL CHECK(content_sha256 ~ '^[0-9a-f]{64}$'),
 file_name TEXT NOT NULL CHECK(length(btrim(file_name)) BETWEEN 1 AND 255),
 row_count INTEGER NOT NULL CHECK(row_count > 0),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 loaded_at TIMESTAMPTZ NOT NULL
);
CREATE UNIQUE INDEX location_source_snapshot_first ON itam.location_source_snapshot(source) WHERE previous_snapshot_id IS NULL;
CREATE UNIQUE INDEX location_source_snapshot_next ON itam.location_source_snapshot(previous_snapshot_id) WHERE previous_snapshot_id IS NOT NULL;
CREATE FUNCTION itam.location_source_snapshot_chain() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NEW.previous_snapshot_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM itam.location_source_snapshot p
   WHERE p.snapshot_id=NEW.previous_snapshot_id AND p.source=NEW.source) THEN RAISE EXCEPTION 'LocationSourceChainSourceMismatch'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER location_source_snapshot_chain BEFORE INSERT ON itam.location_source_snapshot FOR EACH ROW EXECUTE FUNCTION itam.location_source_snapshot_chain();
-- natural_id is the source's own site id (ServiceHub ID). location_id is the durable link: set on first exact-name sight,
-- carried forward by natural_id from the latest linked row anywhere on the chain, so a rename is detectable even
-- after the site skipped files. asset_location carries no source id.
CREATE TABLE itam.location_source_row (
 row_id UUID PRIMARY KEY,
 snapshot_id UUID NOT NULL REFERENCES itam.location_source_snapshot(snapshot_id),
 natural_id TEXT NOT NULL CHECK(length(btrim(natural_id)) BETWEEN 1 AND 128),
 name TEXT NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 300),
 city TEXT NOT NULL CHECK(length(btrim(city)) BETWEEN 1 AND 120),
 status TEXT NOT NULL CHECK(length(btrim(status)) BETWEEN 1 AND 120),
 raw JSONB NOT NULL CHECK(jsonb_typeof(raw)='object'),
 location_id UUID NULL REFERENCES itam.asset_location(location_id),
 UNIQUE(snapshot_id,natural_id),
 UNIQUE(snapshot_id,row_id,natural_id)
);
CREATE UNIQUE INDEX location_source_row_one_link ON itam.location_source_row(snapshot_id,location_id) WHERE location_id IS NOT NULL;
-- A proposal is the as-of-load record of what the file's snapshot found. The open set is never read from here: it is
-- derived at read time from the head snapshot's rows, the chain's links and the current location master.
CREATE TABLE itam.location_source_proposal (
 proposal_id UUID PRIMARY KEY,
 snapshot_id UUID NOT NULL REFERENCES itam.location_source_snapshot(snapshot_id),
 row_id UUID NULL,
 kind_code SMALLINT NOT NULL CHECK(kind_code IN (6910,6920,6930,6940,6950,6960)),
 natural_id TEXT NOT NULL,
 location_id UUID NULL REFERENCES itam.asset_location(location_id),
 from_value TEXT NULL,
 to_value TEXT NULL,
 CHECK((kind_code=6950)=(row_id IS NULL)),
 CHECK((kind_code=6910)=(location_id IS NULL)),
 UNIQUE(snapshot_id,natural_id,kind_code),
 -- The cited row is a row of the same snapshot carrying the same ServiceHub ID (MATCH SIMPLE: 6950 cites no row).
 FOREIGN KEY(snapshot_id,row_id,natural_id) REFERENCES itam.location_source_row(snapshot_id,row_id,natural_id)
);
-- A snapshot is sealed when its transaction commits: rows and proposals land only in the transaction that records it.
CREATE FUNCTION itam.location_source_snapshot_sealed() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.location_source_snapshot s WHERE s.snapshot_id=NEW.snapshot_id AND s.xmin=pg_current_xact_id()::xid) THEN
  RAISE EXCEPTION 'LocationSourceSnapshotSealed'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER location_source_row_sealed BEFORE INSERT ON itam.location_source_row FOR EACH ROW EXECUTE FUNCTION itam.location_source_snapshot_sealed();
CREATE TRIGGER location_source_proposal_sealed BEFORE INSERT ON itam.location_source_proposal FOR EACH ROW EXECUTE FUNCTION itam.location_source_snapshot_sealed();
DO $$ DECLARE tab text; BEGIN
 FOREACH tab IN ARRAY ARRAY['location_source_snapshot','location_source_row','location_source_proposal'] LOOP
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.%I FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only()',tab||'_immutable',tab);
  EXECUTE format('REVOKE UPDATE,DELETE,TRUNCATE ON itam.%I FROM PUBLIC,itam_app',tab);
  EXECUTE format('GRANT SELECT,INSERT ON itam.%I TO itam_app',tab);
 END LOOP;
END $$;
-- >>> end C70

INSERT INTO migration (number, name) VALUES (62, 'location_source_import');
COMMIT;
