-- M48 — provider-assignment. Assembled by ops/assemble-wave.py from C57; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C57 — verbatim from specs/001-itam-phase1/components/C57.md
CREATE TABLE itam.provider_mapping (
 mapping_id UUID PRIMARY KEY,
 previous_mapping_id UUID UNIQUE REFERENCES itam.provider_mapping(mapping_id),
 product_id TEXT NOT NULL REFERENCES itam.software_product_current(product_id),
 person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 target JSONB NOT NULL CHECK(jsonb_typeof(target)='object'),
 expected_identity TEXT NOT NULL CHECK(length(expected_identity)>0),
 source_request_id UUID NOT NULL REFERENCES itam.request(request_id),
 source_document_id UUID NOT NULL REFERENCES itam.document_blob(document_id),
 source_sha256 TEXT NOT NULL CHECK(source_sha256 ~ '^[0-9a-f]{64}$'),
 reason TEXT NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 command JSONB NOT NULL,
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL,
 UNIQUE(mapping_id,product_id,person_id),
 FOREIGN KEY(previous_mapping_id,product_id,person_id) REFERENCES itam.provider_mapping(mapping_id,product_id,person_id)
);
CREATE UNIQUE INDEX provider_mapping_root ON itam.provider_mapping(product_id,person_id) WHERE previous_mapping_id IS NULL;
CREATE TABLE itam.provider_assignment (
 operation_id UUID PRIMARY KEY,
 request_id UUID NOT NULL UNIQUE REFERENCES itam.request(request_id),
 product_id TEXT NOT NULL,
 person_id TEXT NOT NULL,
 mapping_id UUID NOT NULL,
 binding JSONB NOT NULL CHECK(jsonb_typeof(binding)='object'),
 reserved_by_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 state_code SMALLINT NOT NULL CHECK(state_code IN(1510,1520,1530,1540,1550)),
 attempt_count INTEGER NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
 lease_token UUID,
 lease_until TIMESTAMPTZ,
 next_attempt_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL,
 updated_at TIMESTAMPTZ NOT NULL,
 FOREIGN KEY(mapping_id,product_id,person_id) REFERENCES itam.provider_mapping(mapping_id,product_id,person_id),
 CHECK((state_code=1520)=(lease_token IS NOT NULL AND lease_until IS NOT NULL))
);
-- An unresolved dispatch never returns capacity, including cancelled requests.
CREATE UNIQUE INDEX provider_assignment_obligation ON itam.provider_assignment(product_id,person_id) WHERE state_code<>1550;
CREATE TABLE itam.provider_assignment_attempt (
 attempt_id UUID PRIMARY KEY,
 operation_id UUID NOT NULL REFERENCES itam.provider_assignment(operation_id),
 attempt_number INTEGER NOT NULL CHECK(attempt_number>=0),
 state_code SMALLINT NOT NULL CHECK(state_code IN(1510,1520,1530,1540,1550)),
 lease_token UUID,
 observation JSONB NOT NULL CHECK(jsonb_typeof(observation)='object'),
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL
);
CREATE TRIGGER provider_mapping_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.provider_mapping FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only();
CREATE TRIGGER provider_assignment_attempt_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.provider_assignment_attempt FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON itam.provider_mapping,itam.provider_assignment_attempt FROM PUBLIC,itam_app;
REVOKE DELETE,TRUNCATE ON itam.provider_assignment FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON itam.provider_mapping,itam.provider_assignment,itam.provider_assignment_attempt TO itam_app;
GRANT UPDATE(state_code,attempt_count,lease_token,lease_until,next_attempt_at,updated_at) ON itam.provider_assignment TO itam_app;
-- The column grant is wide. This trigger is the legal-move table: 1540 and 1550 are terminal,
-- a lease is re-taken only under a new token, attempts never rewind, and 1550 needs the local seat.
CREATE FUNCTION itam.provider_assignment_legal_move() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 -- Binds the app role, the only runtime writer. The owner can drop a trigger anyway; rehearsals use it to move time.
 IF current_user<>'itam_app' THEN RETURN NEW; END IF;
 IF OLD.state_code IN (1540,1550) THEN RAISE EXCEPTION 'provider_assignment % is terminal',OLD.state_code; END IF;
 IF NEW.attempt_count<OLD.attempt_count THEN RAISE EXCEPTION 'provider_assignment attempt_count never decreases'; END IF;
 IF NOT ((OLD.state_code=1510 AND NEW.state_code IN (1520,1540))
  OR (OLD.state_code=1520 AND NEW.state_code=1520 AND NEW.lease_token IS DISTINCT FROM OLD.lease_token)
  OR (OLD.state_code=1520 AND NEW.state_code IN (1530,1540,1550))
  OR (OLD.state_code=1530 AND NEW.state_code IN (1520,1540))) THEN
  RAISE EXCEPTION 'provider_assignment move % to % is not legal',OLD.state_code,NEW.state_code;
 END IF;
 IF NEW.state_code=1550 AND NOT EXISTS(SELECT 1 FROM itam.licence_seat_current s
   WHERE s.product_id=NEW.product_id AND s.person_id=NEW.person_id) THEN
  RAISE EXCEPTION 'provider_assignment 1550 requires the recorded seat';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER provider_assignment_legal_move BEFORE UPDATE ON itam.provider_assignment
 FOR EACH ROW EXECUTE FUNCTION itam.provider_assignment_legal_move();
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('request_actor_role',150,'Licence engine'),
 ('provider_execution_state',1510,'reserved'),('provider_execution_state',1520,'running'),
 ('provider_execution_state',1530,'retry'),('provider_execution_state',1540,'reconciliation'),
 ('provider_execution_state',1550,'verified'),
 ('action',580,'Publish provider mapping'),('entity_type',580,'Provider mapping'),
 ('action',590,'Execute provider assignment'),('entity_type',590,'Provider assignment');
-- >>> end C57

INSERT INTO migration (number, name) VALUES (48, 'provider_assignment');
COMMIT;
