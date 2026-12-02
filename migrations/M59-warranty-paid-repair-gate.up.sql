-- M59 — warranty-paid-repair-gate. Assembled by ops/assemble-wave.py from C67; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C67 — verbatim from specs/001-itam-phase1/components/C67.md
SET LOCAL search_path=itam;
INSERT INTO code_alias(vocabulary,code,alias) VALUES
 ('warranty_verdict',5910,'Covered'),('warranty_verdict',5920,'Not covered'),('warranty_verdict',5930,'Unknown'),
 ('service_event_type',670,'Repair cost recorded'),
 ('action',670,'Record warranty check'),('entity_type',670,'Warranty check'),
 ('action',671,'Record repair cost'),('entity_type',671,'Repair cost record');
-- No writer existed before this wave (findLatestWarrantyCheck halted on the unseeded vocabulary). Fail loud rather than reinterpret a stored code.
DO $$ BEGIN IF EXISTS(SELECT 1 FROM warranty_check) THEN RAISE EXCEPTION 'WarrantyCheckRowsPredateVocabulary'; END IF; END $$;
-- person_id is TEXT (M04); M25 made the same change on service_event.actor_id. An override actor is a person, so a service identity cannot override.
ALTER TABLE warranty_check ALTER COLUMN actor_id TYPE TEXT USING actor_id::text,
 ALTER COLUMN override_actor_id TYPE TEXT USING override_actor_id::text,
 ADD CONSTRAINT warranty_check_actor_nonblank CHECK(btrim(actor_id)<>''),
 ADD CONSTRAINT warranty_check_verdict_known CHECK(verdict_code IN(5910,5920,5930)),
 ADD CONSTRAINT warranty_check_override_reason CHECK(override_reason IS NULL OR length(btrim(override_reason)) BETWEEN 1 AND 2000),
 -- An override pays despite coverage or answers an unknown; a not-covered repair needs none.
 ADD CONSTRAINT warranty_check_override_applies CHECK(override_actor_id IS NULL OR verdict_code IN(5910,5930)),
 ADD CONSTRAINT warranty_check_actor_person FOREIGN KEY(actor_id) REFERENCES people_employee(person_id),
 ADD CONSTRAINT warranty_check_override_person FOREIGN KEY(override_actor_id) REFERENCES people_employee(person_id),
 ADD CONSTRAINT warranty_check_asset FOREIGN KEY(asset_id) REFERENCES asset(asset_id),
 ADD CONSTRAINT warranty_check_event FOREIGN KEY(checked_for_event_id) REFERENCES service_event(event_id);
REVOKE UPDATE,DELETE,TRUNCATE ON warranty_check FROM itam_app;
-- M06 guards UPDATE and DELETE per row; TRUNCATE had no guard.
CREATE TRIGGER warranty_check_no_truncate BEFORE TRUNCATE ON warranty_check FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
CREATE TABLE warranty_check_receipt (
 check_id UUID PRIMARY KEY REFERENCES warranty_check(check_id),
 idempotency_key UUID NOT NULL UNIQUE,
 actor_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 audit_event_id UUID NOT NULL REFERENCES audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE repair_cost_record (
 record_id UUID PRIMARY KEY,
 idempotency_key UUID NOT NULL UNIQUE,
 asset_id UUID NOT NULL REFERENCES asset(asset_id),
 repair_event_id UUID NOT NULL REFERENCES service_event(event_id),
 check_id UUID NOT NULL REFERENCES warranty_check(check_id),
 vendor_name TEXT NOT NULL CHECK(length(btrim(vendor_name)) BETWEEN 1 AND 500),
 cost_paise INTEGER NOT NULL CHECK(cost_paise>=0),
 currency CHAR(3) NOT NULL CHECK(currency='INR'),
 evidence_document_id UUID NOT NULL REFERENCES document_blob(document_id),
 evidence_sha256 TEXT NOT NULL CHECK(evidence_sha256 ~ '^[0-9a-f]{64}$'),
 actor_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 service_event_id UUID NOT NULL UNIQUE REFERENCES service_event(event_id) DEFERRABLE INITIALLY DEFERRED,
 audit_event_id UUID NOT NULL REFERENCES audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX repair_cost_record_repair ON repair_cost_record(repair_event_id,recorded_at,record_id);
DO $$ DECLARE tab text; BEGIN
 FOREACH tab IN ARRAY ARRAY['warranty_check_receipt','repair_cost_record'] LOOP
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.%I FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only()',tab||'_immutable',tab);
  EXECUTE format('REVOKE UPDATE,DELETE,TRUNCATE ON itam.%I FROM PUBLIC,itam_app',tab);
  EXECUTE format('GRANT SELECT,INSERT ON itam.%I TO itam_app',tab);
 END LOOP;
END $$;
-- The one derivation, in the database: a current clock in force on today's India date is Covered5910; current clocks with none in force
-- is Not covered5920; no current clock is Unknown5930. Same rule as getCoverageAsOf + isInCoverageToday + deriveVerdict.
CREATE FUNCTION warranty_verdict_now(p_asset_id UUID) RETURNS SMALLINT LANGUAGE sql SET search_path=pg_catalog,itam,pg_temp AS $$
 SELECT (CASE WHEN count(c.coverage_id) FILTER(WHERE (c.starts_on IS NULL OR c.starts_on<=t.today) AND c.coverage_until>=t.today)>0 THEN 5910
  WHEN count(c.coverage_id)>0 THEN 5920 ELSE 5930 END)::smallint
 FROM (SELECT clock_timestamp() AS now,(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date AS today) t
 LEFT JOIN itam.coverage c ON c.asset_id=p_asset_id AND c.valid_from<=t.now AND (c.valid_to IS NULL OR c.valid_to>t.now)
$$;
-- itam_app holds a bare INSERT here (M04 default privileges): a typed verdict is refused, whoever writes it.
-- An unseeded code falls through to warranty_check_verdict_known (BEFORE ROW triggers fire ahead of CHECK constraints).
CREATE FUNCTION warranty_check_verdict_derived() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NEW.verdict_code IN(5910,5920,5930) AND NEW.verdict_code<>itam.warranty_verdict_now(NEW.asset_id) THEN RAISE EXCEPTION 'WarrantyVerdictNotDerived'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER warranty_check_verdict_derived BEFORE INSERT ON warranty_check FOR EACH ROW EXECUTE FUNCTION warranty_check_verdict_derived();
-- A check commits only with its receipt, which names the human and the audit event.
CREATE FUNCTION warranty_check_receipt_required() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.warranty_check_receipt r WHERE r.check_id=NEW.check_id) THEN RAISE EXCEPTION 'WarrantyCheckReceiptRequired'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER warranty_check_receipt_required AFTER INSERT ON warranty_check
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION warranty_check_receipt_required();
-- The gate, in the database: a cost row commits only against the latest receipted check made for that exact repair,
-- and only while that check's verdict is still what the clocks derive now (PRD:298: checked before payment is authorised).
CREATE FUNCTION repair_cost_gate() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
DECLARE chk itam.warranty_check%ROWTYPE;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.service_event e WHERE e.event_id=NEW.repair_event_id AND e.asset_id=NEW.asset_id AND e.event_type_code=20
   AND e.corrects_event_id IS NULL AND NOT EXISTS(SELECT 1 FROM itam.service_event r WHERE r.corrects_event_id=e.event_id))
 THEN RAISE EXCEPTION 'RepairEventRequired'; END IF;
 SELECT * INTO chk FROM itam.warranty_check c WHERE c.asset_id=NEW.asset_id AND c.checked_for_event_id=NEW.repair_event_id
  ORDER BY c.checked_at DESC,c.check_id DESC LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION 'NoWarrantyCheckPerformed'; END IF;
 IF chk.check_id<>NEW.check_id THEN RAISE EXCEPTION 'WarrantyCheckSuperseded'; END IF;
 IF NOT EXISTS(SELECT 1 FROM itam.warranty_check_receipt r WHERE r.check_id=chk.check_id) THEN RAISE EXCEPTION 'WarrantyCheckReceiptRequired'; END IF;
 IF chk.verdict_code<>itam.warranty_verdict_now(NEW.asset_id) THEN RAISE EXCEPTION 'WarrantyCheckStale'; END IF;
 IF chk.verdict_code=5930 AND chk.override_actor_id IS NULL THEN RAISE EXCEPTION 'WarrantyVerdictUnknown'; END IF;
 IF chk.verdict_code=5910 AND NEW.cost_paise>0 AND chk.override_actor_id IS NULL THEN RAISE EXCEPTION 'CoveredRepairNeedsOverride'; END IF;
 IF NOT EXISTS(SELECT 1 FROM itam.document_blob b JOIN itam.document d USING(document_id)
   WHERE b.document_id=NEW.evidence_document_id AND b.sha256=NEW.evidence_sha256 AND d.document_type_code IN(10,60)
    AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=b.document_id AND t.entity_type_code=10 AND t.entity_id=NEW.asset_id))
 THEN RAISE EXCEPTION 'RepairCostEvidenceRequired'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER repair_cost_gate BEFORE INSERT ON repair_cost_record FOR EACH ROW EXECUTE FUNCTION repair_cost_gate();
-- Both directions: a costed event of this family needs its gated record, and the record needs its exact event.
-- A cost on Repair sent20 or Repair received30 would enter service history ungated, so it is refused; RAM upgrade40 costs stay legal.
CREATE FUNCTION repair_cost_event_proof() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NEW.event_type_code IN(20,30) AND NEW.cost_paise IS NOT NULL THEN RAISE EXCEPTION 'RepairCostProofRequired'; END IF;
 IF NEW.event_type_code=670 AND NOT EXISTS(SELECT 1 FROM itam.repair_cost_record r WHERE r.service_event_id=NEW.event_id
   AND r.asset_id=NEW.asset_id AND r.actor_person_id=NEW.actor_id AND r.vendor_name=NEW.vendor_name AND r.cost_paise=NEW.cost_paise
   AND r.currency=NEW.currency AND r.evidence_document_id=NEW.document_id AND NEW.corrects_event_id IS NULL)
 THEN RAISE EXCEPTION 'RepairCostProofRequired'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER repair_cost_event_proof BEFORE INSERT ON service_event FOR EACH ROW EXECUTE FUNCTION repair_cost_event_proof();
CREATE FUNCTION repair_cost_event_binding() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.service_event e WHERE e.event_id=NEW.service_event_id AND e.event_type_code=670 AND e.asset_id=NEW.asset_id)
 THEN RAISE EXCEPTION 'RepairCostEventBindingRequired'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER repair_cost_event_binding AFTER INSERT ON repair_cost_record
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION repair_cost_event_binding();
-- A receipt under the bare INSERT grant must name a real check by the same human and that human's own audit event for it.
CREATE FUNCTION warranty_check_receipt_binding() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.warranty_check c WHERE c.check_id=NEW.check_id AND c.actor_id=NEW.actor_person_id)
  OR NOT EXISTS(SELECT 1 FROM itam.audit_event a WHERE a.event_id=NEW.audit_event_id AND a.action_code=670 AND a.entity_type_code=670
   AND a.entity_id=NEW.check_id::text AND a.actor_kind_code=10 AND a.actor_person_id=NEW.actor_person_id)
 THEN RAISE EXCEPTION 'WarrantyCheckReceiptBindingRequired'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER warranty_check_receipt_binding BEFORE INSERT ON warranty_check_receipt FOR EACH ROW EXECUTE FUNCTION warranty_check_receipt_binding();
-- >>> end C67

INSERT INTO migration (number, name) VALUES (59, 'warranty_paid_repair_gate');
COMMIT;
