-- M64 — asset-tag-reprint. Assembled by ops/assemble-wave.py from C74; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C74 — verbatim from specs/001-itam-phase1/components/C74.md
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('action',700,'Request asset tag label reprint'),('entity_type',700,'Asset tag label reprint request');
CREATE TABLE itam.asset_tag_reprint (
 reprint_id UUID PRIMARY KEY,
 idempotency_key UUID NOT NULL UNIQUE,
 asset_id UUID NOT NULL REFERENCES itam.asset(asset_id),
 asset_tag TEXT NOT NULL CHECK(length(btrim(asset_tag))>0),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX asset_tag_reprint_asset ON itam.asset_tag_reprint(asset_id,recorded_at,reprint_id);
CREATE TRIGGER asset_tag_reprint_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.asset_tag_reprint
 FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON itam.asset_tag_reprint FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON itam.asset_tag_reprint TO itam_app;
-- Under the bare INSERT grant a receipt still commits only for the tag the active asset carries now,
-- with its own human audit event 700/700 for this receipt by the same person.
CREATE FUNCTION itam.asset_tag_reprint_binding() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.asset a WHERE a.asset_id=NEW.asset_id AND a.asset_tag=NEW.asset_tag AND a.active)
 THEN RAISE EXCEPTION 'AssetTagReprintTagBindingRequired'; END IF;
 IF NOT EXISTS(SELECT 1 FROM itam.audit_event e WHERE e.event_id=NEW.audit_event_id AND e.action_code=700
   AND e.entity_type_code=700 AND e.entity_id=NEW.reprint_id::text AND e.actor_person_id=NEW.actor_person_id)
 THEN RAISE EXCEPTION 'AssetTagReprintAuditBindingRequired'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER asset_tag_reprint_binding BEFORE INSERT ON itam.asset_tag_reprint
 FOR EACH ROW EXECUTE FUNCTION itam.asset_tag_reprint_binding();
-- >>> end C74

INSERT INTO migration (number, name) VALUES (64, 'asset_tag_reprint');
COMMIT;
