-- M44 — finance-budget-publication. Assembled by ops/assemble-wave.py from C53; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C53 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C53 — verbatim from specs/001-itam-phase1/components/C53.md
SET LOCAL search_path=itam;
INSERT INTO code_alias(vocabulary,code,alias) VALUES
 ('document_entity_type',70,'Finance source'),
 ('action',540,'Publish Finance source'),('entity_type',540,'Finance source'),
 ('action',550,'Load Finance budget'),('entity_type',550,'Finance budget');
ALTER TABLE budget_line ALTER COLUMN loaded_by_actor_id TYPE TEXT USING loaded_by_actor_id::text;

CREATE TABLE finance_source (
 source_id UUID PRIMARY KEY,
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 180),
 created_by_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE finance_source_publication (
 publication_id UUID PRIMARY KEY,
 publication_number BIGSERIAL NOT NULL UNIQUE,
 previous_publication_id UUID UNIQUE REFERENCES finance_source_publication(publication_id),
 source_id UUID NOT NULL REFERENCES finance_source(source_id),
 document_id UUID NOT NULL REFERENCES document_blob(document_id),
 source_sha256 TEXT NOT NULL CHECK(source_sha256 ~ '^[0-9a-f]{64}$'),
 categories JSONB NOT NULL CHECK(jsonb_typeof(categories)='array' AND jsonb_array_length(categories)>0),
 locations JSONB NOT NULL CHECK(jsonb_typeof(locations)='array' AND jsonb_array_length(locations)>0),
 published_by_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 published_at TIMESTAMPTZ NOT NULL,
 audit_event_id UUID NOT NULL REFERENCES audit_event(event_id)
);
CREATE UNIQUE INDEX finance_source_one_root ON finance_source_publication((previous_publication_id IS NULL)) WHERE previous_publication_id IS NULL;
CREATE TABLE finance_budget_operation (
 operation_id UUID PRIMARY KEY,
 operation_kind TEXT NOT NULL CHECK(operation_kind IN('prepare_source','publish_categories','load_budget_line')),
 actor_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 receipt JSONB NOT NULL CHECK(jsonb_typeof(receipt)='object'),
 source_id UUID NOT NULL REFERENCES finance_source(source_id),
 publication_id UUID REFERENCES finance_source_publication(publication_id),
 budget_line_id UUID REFERENCES budget_line(budget_line_id),
 audit_event_id UUID NOT NULL REFERENCES audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL,
 CHECK((operation_kind='prepare_source')=(publication_id IS NULL)),
 CHECK((operation_kind='load_budget_line')=(budget_line_id IS NOT NULL))
);
CREATE TRIGGER finance_source_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON finance_source FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
CREATE TRIGGER finance_source_publication_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON finance_source_publication FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
CREATE TRIGGER finance_budget_operation_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON finance_budget_operation FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON finance_source,finance_source_publication,finance_budget_operation FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON finance_source,finance_source_publication,finance_budget_operation TO itam_app;
GRANT USAGE,SELECT ON SEQUENCE finance_source_publication_publication_number_seq TO itam_app;
GRANT SELECT,INSERT ON budget_line TO itam_app;
GRANT UPDATE(valid_to) ON budget_line TO itam_app;
-- >>> end C53

INSERT INTO migration (number, name) VALUES (44, 'finance_budget_publication');
COMMIT;
