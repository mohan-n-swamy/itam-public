-- M57 — provider-assignment-resolution. Assembled by ops/assemble-wave.py from C66; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C66 — verbatim from specs/001-itam-phase1/components/C66.md
ALTER TABLE itam.provider_assignment DROP CONSTRAINT provider_assignment_state_code_check,
 ADD CONSTRAINT provider_assignment_state_code_check CHECK(state_code IN(1510,1520,1530,1540,1550,1560));
ALTER TABLE itam.provider_assignment_attempt DROP CONSTRAINT provider_assignment_attempt_state_code_check,
 ADD CONSTRAINT provider_assignment_attempt_state_code_check CHECK(state_code IN(1510,1520,1530,1540,1550,1560));
-- Provenance of rows recorded before M31 stays unknown (NULL); 30 is minted here.
ALTER TABLE itam.licence_seat_event DROP CONSTRAINT licence_seat_event_assignment_source_code_check,
 ADD CONSTRAINT licence_seat_event_assignment_source_code_check CHECK(assignment_source_code IS NULL OR assignment_source_code IN (10,20,30));
-- Every terminal state is 1550 or above. An ended operation holds no capacity and no person/product obligation.
DROP INDEX itam.provider_assignment_obligation;
CREATE UNIQUE INDEX provider_assignment_obligation ON itam.provider_assignment(product_id,person_id) WHERE state_code<1550;
CREATE TABLE itam.provider_assignment_resolution (
 resolution_id UUID PRIMARY KEY,
 operation_id UUID NOT NULL UNIQUE REFERENCES itam.provider_assignment(operation_id),
 resolution_code SMALLINT NOT NULL CHECK(resolution_code IN (10)),
 mapping_id UUID NOT NULL REFERENCES itam.provider_mapping(mapping_id),
 evidence_document_id UUID NOT NULL REFERENCES itam.document_blob(document_id),
 evidence_sha256 TEXT NOT NULL CHECK(evidence_sha256 ~ '^[0-9a-f]{64}$'),
 seat_event_id UUID NOT NULL UNIQUE REFERENCES itam.licence_seat_event(event_id),
 reason TEXT NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 command JSONB NOT NULL CHECK(jsonb_typeof(command)='object'),
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL
);
CREATE TRIGGER provider_assignment_resolution_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.provider_assignment_resolution FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON itam.provider_assignment_resolution FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON itam.provider_assignment_resolution TO itam_app;
-- The legal-move table again, with one addition: 1540 leaves only to 1560, and only beside its resolution row.
-- 1550 and 1560 are terminal. The refusal text for a move out of 1540 is unchanged.
CREATE OR REPLACE FUNCTION itam.provider_assignment_legal_move() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 -- Binds the app role, the only runtime writer. The owner can drop a trigger anyway; rehearsals use it to move time.
 IF current_user<>'itam_app' THEN RETURN NEW; END IF;
 IF OLD.state_code IN (1550,1560) OR (OLD.state_code=1540 AND NEW.state_code<>1560) THEN RAISE EXCEPTION 'provider_assignment % is terminal',OLD.state_code; END IF;
 IF NEW.attempt_count<OLD.attempt_count THEN RAISE EXCEPTION 'provider_assignment attempt_count never decreases'; END IF;
 IF NOT ((OLD.state_code=1510 AND NEW.state_code IN (1520,1540))
  OR (OLD.state_code=1520 AND NEW.state_code=1520 AND NEW.lease_token IS DISTINCT FROM OLD.lease_token)
  OR (OLD.state_code=1520 AND NEW.state_code IN (1530,1540,1550))
  OR (OLD.state_code=1530 AND NEW.state_code IN (1520,1540))
  OR (OLD.state_code=1540 AND NEW.state_code=1560)) THEN
  RAISE EXCEPTION 'provider_assignment move % to % is not legal',OLD.state_code,NEW.state_code;
 END IF;
 IF NEW.state_code IN (1550,1560) AND NOT EXISTS(SELECT 1 FROM itam.licence_seat_current s
   WHERE s.product_id=NEW.product_id AND s.person_id=NEW.person_id) THEN
  RAISE EXCEPTION 'provider_assignment % requires the recorded seat',NEW.state_code;
 END IF;
 IF NEW.state_code=1560 AND NOT EXISTS(SELECT 1 FROM itam.provider_assignment_resolution r
   WHERE r.operation_id=NEW.operation_id AND r.resolution_code=10) THEN
  RAISE EXCEPTION 'provider_assignment 1560 requires the recorded resolution';
 END IF;
 RETURN NEW;
END $$;
-- The move table binds UPDATE only. Under the bare INSERT grant an operation is born reserved, never at a later or ended state.
CREATE FUNCTION itam.provider_assignment_born_reserved() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF current_user='itam_app' AND (NEW.state_code<>1510 OR NEW.attempt_count<>0) THEN
  RAISE EXCEPTION 'provider_assignment is born at 1510 with no attempt';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER provider_assignment_born_reserved BEFORE INSERT ON itam.provider_assignment
 FOR EACH ROW EXECUTE FUNCTION itam.provider_assignment_born_reserved();
-- The reverse binding: under the bare INSERT grant a resolution row commits only beside its ended operation,
-- a mapping of the same product and person, its own human seat event, and the exact stored evidence blob
-- tagged to that request and recorded after the operation entered 1540. Deferred: the row precedes the move.
-- 1540 is entered once, so its first observation is the entry; a late stale-lease observation is also written at 1540.
CREATE FUNCTION itam.provider_assignment_resolution_binding() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.provider_assignment o
   JOIN itam.provider_mapping m ON m.mapping_id=NEW.mapping_id AND m.product_id=o.product_id AND m.person_id=o.person_id
   JOIN itam.licence_seat_event e ON e.event_id=NEW.seat_event_id AND e.event_kind_code=10 AND e.request_id=o.request_id
    AND e.product_id=o.product_id AND e.person_id=o.person_id AND e.assignment_source_code=30 AND e.actor_kind_code=10
    AND e.actor_id=NEW.actor_person_id AND e.vendor_seat_external_id=m.expected_identity AND e.idempotency_key=o.operation_id::text
   JOIN itam.document_blob b ON b.document_id=NEW.evidence_document_id AND b.sha256=NEW.evidence_sha256
   JOIN itam.document d ON d.document_id=b.document_id AND d.document_type_code=40 AND NOT d.is_financial
   WHERE o.operation_id=NEW.operation_id AND o.state_code=1560
    AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=b.document_id AND t.entity_type_code=30 AND t.entity_id=o.request_id)
    AND d.recorded_at>=(SELECT min(a.recorded_at) FROM itam.provider_assignment_attempt a WHERE a.operation_id=o.operation_id AND a.state_code=1540))
 THEN RAISE EXCEPTION 'ProviderAssignmentResolutionBindingRequired'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER provider_assignment_resolution_binding AFTER INSERT ON itam.provider_assignment_resolution
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION itam.provider_assignment_resolution_binding();
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('provider_execution_state',1560,'reconciled_assigned'),
 ('provider_resolution',10,'accepted_as_assigned'),
 ('assignment_source',30,'reconciled_with_evidence'),
 ('action',650,'Resolve provider assignment'),('entity_type',650,'Provider assignment resolution');
-- >>> end C66

INSERT INTO migration (number, name) VALUES (57, 'provider_assignment_resolution');
COMMIT;
