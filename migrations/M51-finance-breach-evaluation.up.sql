-- M51 — finance-breach-evaluation. Assembled by ops/assemble-wave.py from C60; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C60 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C60 — verbatim from specs/001-itam-phase1/components/C60.md
SET LOCAL search_path=itam;
INSERT INTO code_alias(vocabulary,code,alias) VALUES
 ('action',630,'Evaluate Finance breach'),('entity_type',630,'Finance breach evaluation'),
 ('finance_breach_outcome',5110,'Within budget'),('finance_breach_outcome',5120,'Breach'),('finance_breach_outcome',5130,'Budget unavailable');
CREATE TABLE finance_breach_evaluation (
 evaluation_id UUID PRIMARY KEY,
 idempotency_key UUID NOT NULL UNIQUE,
 request_id UUID NOT NULL REFERENCES request(request_id),
 leg_event_id BIGINT NOT NULL REFERENCES request_event(event_id),
 outcome_code SMALLINT NOT NULL CHECK(outcome_code IN(5110,5120,5130)),
 missing_inputs JSONB NOT NULL CHECK(jsonb_typeof(missing_inputs)='array'),
 publication_id UUID REFERENCES finance_source_publication(publication_id),
 fy SMALLINT NOT NULL,
 quarter SMALLINT NOT NULL CHECK(quarter BETWEEN 1 AND 4),
 category_code SMALLINT,
 location TEXT,
 budget_line_id UUID REFERENCES budget_line(budget_line_id),
 sku_code SMALLINT REFERENCES catalog_sku(sku_code),
 unit_price_paise BIGINT CHECK(unit_price_paise>0),
 budget_paise BIGINT,
 actual_paise BIGINT,
 committed_paise BIGINT,
 remaining_before_paise BIGINT,
 remaining_after_paise BIGINT,
 currency CHAR(3) NOT NULL CHECK(currency='INR'),
 actor_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 receipt JSONB NOT NULL CHECK(jsonb_typeof(receipt)='object'),
 audit_event_id UUID NOT NULL REFERENCES audit_event(event_id),
 evaluated_at TIMESTAMPTZ NOT NULL,
 CHECK((outcome_code=5130)=(jsonb_array_length(missing_inputs)>0)),
 CHECK(outcome_code=5130 OR (publication_id IS NOT NULL AND category_code IS NOT NULL AND location IS NOT NULL AND budget_line_id IS NOT NULL
  AND sku_code IS NOT NULL AND unit_price_paise IS NOT NULL AND budget_paise IS NOT NULL AND actual_paise IS NOT NULL AND committed_paise IS NOT NULL
  AND remaining_before_paise IS NOT NULL AND remaining_after_paise IS NOT NULL AND actual_paise>=0 AND committed_paise>=0
  AND remaining_before_paise=budget_paise-actual_paise-committed_paise AND remaining_after_paise=remaining_before_paise-unit_price_paise
  AND (outcome_code=5120)=(remaining_after_paise<0))),
 CHECK(outcome_code<>5130 OR (remaining_before_paise IS NULL AND remaining_after_paise IS NULL))
);
CREATE INDEX finance_breach_evaluation_request ON finance_breach_evaluation(request_id,evaluated_at DESC);
CREATE TRIGGER finance_breach_evaluation_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON finance_breach_evaluation FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON finance_breach_evaluation FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON finance_breach_evaluation TO itam_app;
-- >>> end C60

INSERT INTO migration (number, name) VALUES (51, 'finance_breach_evaluation');
COMMIT;
