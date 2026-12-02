-- M49 — local-fault-capture. Assembled by ops/assemble-wave.py from C58; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C58 — verbatim from specs/001-itam-phase1/components/C58.md
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('service_event_type',50,'Local fault reported'),('service_event_type',60,'External ticket linked'),
 ('action',600,'Record local fault report'),('entity_type',600,'Local fault report'),
 ('action',610,'Link external ticket evidence'),('entity_type',610,'External ticket link'),
 ('document_entity_type',80,'Fault report');
CREATE TABLE itam.fault_report (
 report_id UUID PRIMARY KEY,
 idempotency_key UUID NOT NULL UNIQUE,
 asset_id UUID NOT NULL REFERENCES itam.asset(asset_id),
 reporter_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 description TEXT NOT NULL CHECK(length(btrim(description)) BETWEEN 1 AND 4000),
 asset_snapshot JSONB NOT NULL CHECK(jsonb_typeof(asset_snapshot)='object'),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 service_event_id UUID NOT NULL UNIQUE REFERENCES itam.service_event(event_id),
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX fault_report_reporter ON itam.fault_report(reporter_person_id,recorded_at,report_id);
CREATE INDEX fault_report_asset ON itam.fault_report(asset_id,recorded_at,report_id);
CREATE TABLE itam.external_ticket_reference (
 ticket_id UUID PRIMARY KEY,
 source_system TEXT NOT NULL CHECK(source_system='osticket'),
 source_base_url TEXT NOT NULL,
 ticket_no TEXT NOT NULL CHECK(length(btrim(ticket_no)) BETWEEN 1 AND 128),
 recorded_at TIMESTAMPTZ NOT NULL,
 UNIQUE(source_system,source_base_url,ticket_no)
);
CREATE TABLE itam.fault_ticket_link (
 link_id UUID PRIMARY KEY,
 idempotency_key UUID NOT NULL UNIQUE,
 report_id UUID NOT NULL REFERENCES itam.fault_report(report_id),
 ticket_id UUID NOT NULL REFERENCES itam.external_ticket_reference(ticket_id),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 evidence_document_id UUID NOT NULL REFERENCES itam.document_blob(document_id),
 evidence_sha256 TEXT NOT NULL CHECK(evidence_sha256 ~ '^[0-9a-f]{64}$'),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 service_event_id UUID NOT NULL UNIQUE REFERENCES itam.service_event(event_id) DEFERRABLE INITIALLY DEFERRED,
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL,
 UNIQUE(report_id,ticket_id)
);
DO $$ DECLARE tab text; BEGIN
 FOREACH tab IN ARRAY ARRAY['fault_report','external_ticket_reference','fault_ticket_link'] LOOP
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.%I FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only()',tab||'_immutable',tab);
  EXECUTE format('REVOKE UPDATE,DELETE,TRUNCATE ON itam.%I FROM PUBLIC,itam_app',tab);
  EXECUTE format('GRANT SELECT,INSERT ON itam.%I TO itam_app',tab);
 END LOOP;
END $$;
-- Only the new external-link event family is bound to this local UUID namespace.
-- Existing historic service_event.ticket_id values remain untouched.
CREATE FUNCTION itam.fault_ticket_link_proof() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NEW.event_type_code=50 AND NEW.ticket_id IS NOT NULL THEN RAISE EXCEPTION 'LocalFaultHasNoExternalTicket'; END IF;
 IF NEW.event_type_code=60 AND NOT EXISTS(
  SELECT 1 FROM itam.fault_ticket_link link JOIN itam.fault_report report USING(report_id)
  WHERE link.service_event_id=NEW.event_id AND link.ticket_id=NEW.ticket_id AND report.asset_id=NEW.asset_id
   AND link.actor_person_id=NEW.actor_id AND link.evidence_document_id=NEW.document_id
 ) THEN RAISE EXCEPTION 'ExternalTicketLinkProofRequired'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER fault_ticket_link_proof BEFORE INSERT ON itam.service_event FOR EACH ROW EXECUTE FUNCTION itam.fault_ticket_link_proof();
-- The reverse binding: a receipt or link row under the bare INSERT grant must commit with its own matching
-- service event and, for a link, the exact evidence blob. Deferred because the link row precedes its event.
CREATE FUNCTION itam.fault_report_event_binding() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.service_event e WHERE e.event_id=NEW.service_event_id AND e.event_type_code=50
   AND e.asset_id=NEW.asset_id AND e.actor_id=NEW.reporter_person_id AND e.ticket_id IS NULL AND e.corrects_event_id IS NULL)
 THEN RAISE EXCEPTION 'FaultReportEventBindingRequired'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER fault_report_event_binding AFTER INSERT ON itam.fault_report
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION itam.fault_report_event_binding();
CREATE FUNCTION itam.fault_ticket_link_binding() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.service_event e JOIN itam.fault_report report ON report.report_id=NEW.report_id
   WHERE e.event_id=NEW.service_event_id AND e.event_type_code=60 AND e.ticket_id=NEW.ticket_id
    AND e.document_id=NEW.evidence_document_id AND e.actor_id=NEW.actor_person_id AND e.asset_id=report.asset_id
    AND e.corrects_event_id IS NULL)
  OR NOT EXISTS(SELECT 1 FROM itam.document_blob b JOIN itam.document d USING(document_id)
   WHERE b.document_id=NEW.evidence_document_id AND b.sha256=NEW.evidence_sha256 AND d.document_type_code=40 AND NOT d.is_financial
    AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=b.document_id AND t.entity_type_code=80 AND t.entity_id=NEW.report_id))
 THEN RAISE EXCEPTION 'FaultTicketLinkBindingRequired'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER fault_ticket_link_binding AFTER INSERT ON itam.fault_ticket_link
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION itam.fault_ticket_link_binding();
-- >>> end C58

INSERT INTO migration (number, name) VALUES (49, 'local_fault_capture');
COMMIT;
