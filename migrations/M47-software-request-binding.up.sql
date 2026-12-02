-- M47 — software-request-binding. Assembled by ops/assemble-wave.py from C56; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C56 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C56 — verbatim from specs/001-itam-phase1/components/C56.md
SET LOCAL search_path=itam;
ALTER TABLE request ADD COLUMN software_product_id TEXT REFERENCES software_product_current(product_id);
ALTER TABLE request ALTER COLUMN trigger_code DROP NOT NULL;
ALTER TABLE request ADD CONSTRAINT request_exclusive_product CHECK (
 (software_product_id IS NULL AND trigger_code IS NOT NULL) OR
 (software_product_id IS NOT NULL AND trigger_code IS NULL AND sku_code IS NULL AND platform_choice IS NULL));
CREATE TABLE software_request_context (
 request_id UUID PRIMARY KEY REFERENCES request(request_id),
 product_id TEXT NOT NULL REFERENCES software_product_current(product_id),
 product_event_id UUID NOT NULL,
 product_snapshot JSONB NOT NULL CHECK(jsonb_typeof(product_snapshot)='object'),
 policy_snapshot JSONB NOT NULL CHECK(jsonb_typeof(policy_snapshot)='object'),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 recorded_at TIMESTAMPTZ NOT NULL,
 FOREIGN KEY(product_event_id,product_id) REFERENCES software_product_event(event_id,product_id)
);
CREATE TRIGGER software_request_context_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON software_request_context FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
CREATE FUNCTION software_request_binding_immutable() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.software_product_id IS DISTINCT FROM NEW.software_product_id OR
    (OLD.software_product_id IS NOT NULL AND (OLD.trigger_code IS DISTINCT FROM NEW.trigger_code OR OLD.beneficiary_provisional_id IS DISTINCT FROM NEW.beneficiary_provisional_id OR OLD.requester_employee_id IS DISTINCT FROM NEW.requester_employee_id)) THEN
   RAISE EXCEPTION 'software request product and recipient binding are immutable';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER software_request_binding_immutable BEFORE UPDATE ON request FOR EACH ROW EXECUTE FUNCTION software_request_binding_immutable();
CREATE FUNCTION software_request_context_pair() RETURNS TRIGGER LANGUAGE plpgsql SET search_path=itam AS $$
DECLARE target UUID; product TEXT; context_product TEXT;
BEGIN
 target:=NEW.request_id;
 SELECT software_product_id INTO product FROM request WHERE request_id=target;
 SELECT product_id INTO context_product FROM software_request_context WHERE request_id=target;
 IF product IS DISTINCT FROM context_product THEN RAISE EXCEPTION 'software request requires its matching immutable source context'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER software_request_context_pair_request AFTER INSERT OR UPDATE ON request DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION software_request_context_pair();
CREATE CONSTRAINT TRIGGER software_request_context_pair_context AFTER INSERT ON software_request_context DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION software_request_context_pair();
REVOKE UPDATE,DELETE,TRUNCATE ON software_request_context FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON software_request_context TO itam_app;
-- >>> end C56

INSERT INTO migration (number, name) VALUES (47, 'software_request_binding');
COMMIT;
