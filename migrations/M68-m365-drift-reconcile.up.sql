-- M68 — m365-drift-reconcile. Assembled by ops/assemble-wave.py from C75; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C75 — verbatim from specs/001-itam-phase1/components/C75.md
-- One uncorrected row the pass files per (vendor, product, holder, seat, India day): the database backstop under the
-- store's own "no open drift for this seat" check. A pool row has no holder and no seat, hence the COALESCE.
CREATE UNIQUE INDEX licence_vendor_drift_observation_day ON itam.licence_vendor_drift_event
 (vendor_code,product_id,COALESCE(person_id,''),COALESCE(vendor_seat_external_id,''),((detected_at AT TIME ZONE 'Asia/Kolkata')::date))
 WHERE corrects_event_id IS NULL AND vendor_code IN ('microsoft_365','google_workspace');
CREATE UNIQUE INDEX licence_vendor_drift_one_correction ON itam.licence_vendor_drift_event(corrects_event_id) WHERE corrects_event_id IS NOT NULL;
REVOKE UPDATE,DELETE,TRUNCATE ON itam.licence_vendor_drift_event FROM PUBLIC,itam_app;
-- Under the app role a drift row needs its own audit event first: engine work (730, service actor) for an API vendor,
-- a named human (731) for a console count. No actor is defaulted.
CREATE FUNCTION itam.licence_vendor_drift_audited() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF current_user<>'itam_app' THEN RETURN NEW; END IF;
 IF NEW.vendor_code NOT IN ('microsoft_365','google_workspace','vendor_console') OR NEW.product_id IS NULL THEN
  RAISE EXCEPTION 'licence_vendor_drift_event needs a reconciled vendor and a product';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM itam.audit_event a WHERE a.entity_type_code=730 AND a.entity_id=NEW.event_id::text
   AND ((NEW.vendor_code='vendor_console' AND a.action_code=731 AND a.actor_kind_code=10 AND a.actor_person_id IS NOT NULL)
    OR (NEW.vendor_code<>'vendor_console' AND a.action_code=730 AND a.actor_kind_code=20))) THEN
  RAISE EXCEPTION 'licence_vendor_drift_event requires its correlated audit event';
 END IF;
 -- The one legal move on a drift row: an uncorrected original of the same subject, filed no later, is corrected once.
 -- A console row is bound to its count and is never corrected; a correction is never corrected.
 IF NEW.corrects_event_id IS NOT NULL AND (NEW.vendor_code='vendor_console' OR NOT EXISTS(SELECT 1 FROM itam.licence_vendor_drift_event t
   WHERE t.event_id=NEW.corrects_event_id AND t.corrects_event_id IS NULL AND t.vendor_code=NEW.vendor_code AND t.product_id=NEW.product_id
    AND t.person_id IS NOT DISTINCT FROM NEW.person_id AND t.vendor_seat_external_id IS NOT DISTINCT FROM NEW.vendor_seat_external_id
    AND t.detected_at<=NEW.detected_at)) THEN
  RAISE EXCEPTION 'licence_vendor_drift_event correction does not name an original of its own subject';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER licence_vendor_drift_audited BEFORE INSERT ON itam.licence_vendor_drift_event
 FOR EACH ROW EXECUTE FUNCTION itam.licence_vendor_drift_audited();

CREATE TABLE itam.licence_console_count (
 count_id UUID PRIMARY KEY,
 idempotency_key UUID NOT NULL UNIQUE,
 product_id TEXT NOT NULL REFERENCES itam.software_product_current(product_id),
 observed_assigned_count INTEGER NOT NULL CHECK(observed_assigned_count>=0),
 local_assigned_count INTEGER NOT NULL CHECK(local_assigned_count>=0),
 evidence_document_id UUID NOT NULL REFERENCES itam.document_blob(document_id),
 evidence_sha256 TEXT NOT NULL CHECK(evidence_sha256 ~ '^[0-9a-f]{64}$'),
 drift_event_id UUID UNIQUE REFERENCES itam.licence_vendor_drift_event(event_id),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL,
 -- A difference always files its drift row and an equal count never does.
 CHECK((drift_event_id IS NULL)=(observed_assigned_count=local_assigned_count))
);
CREATE INDEX licence_console_count_product ON itam.licence_console_count(product_id,recorded_at);
CREATE TRIGGER licence_console_count_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.licence_console_count FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON itam.licence_console_count FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON itam.licence_console_count TO itam_app;
-- A count is born with its named human's audit event and, where it differs, with a console drift row of this product.
CREATE FUNCTION itam.licence_console_count_bound() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF current_user<>'itam_app' THEN RETURN NEW; END IF;
 IF NOT EXISTS(SELECT 1 FROM itam.audit_event a WHERE a.event_id=NEW.audit_event_id AND a.actor_kind_code=10
   AND a.actor_person_id=NEW.actor_person_id AND a.action_code=731 AND a.entity_type_code=731 AND a.entity_id=NEW.count_id::text) THEN
  RAISE EXCEPTION 'licence_console_count requires its correlated human audit';
 END IF;
 IF NEW.drift_event_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM itam.licence_vendor_drift_event d WHERE d.event_id=NEW.drift_event_id
   AND d.vendor_code='vendor_console' AND d.product_id=NEW.product_id AND d.person_id IS NULL) THEN
  RAISE EXCEPTION 'licence_console_count drift row is not this product''s console row';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER licence_console_count_bound BEFORE INSERT ON itam.licence_console_count
 FOR EACH ROW EXECUTE FUNCTION itam.licence_console_count_bound();

INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('action',730,'Record vendor drift'),('entity_type',730,'Vendor drift event'),
 ('action',731,'Record console seat count'),('entity_type',731,'Console seat count'),
 ('vendor_drift_kind',7310,'Vendor lacks the licence of an active holder'),
 ('vendor_drift_kind',7320,'Vendor free count differs from the local pool'),
 ('vendor_drift_kind',7330,'Console seat count differs from the local count'),
 ('vendor_drift_kind',7340,'Vendor agrees with the local record again');
-- >>> end C75

INSERT INTO migration (number, name) VALUES (68, 'm365_drift_reconcile');
COMMIT;
