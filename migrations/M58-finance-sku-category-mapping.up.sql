-- M58 — finance-sku-category-mapping. Assembled by ops/assemble-wave.py from C72; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C72 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C72 — verbatim from specs/001-itam-phase1/components/C72.md
SET LOCAL search_path=itam;
INSERT INTO code_alias(vocabulary,code,alias) VALUES ('action',660,'Publish Finance SKU category mapping'),('entity_type',660,'Finance SKU category mapping');
CREATE TABLE finance_sku_category_publication (
 mapping_id UUID PRIMARY KEY,
 idempotency_key UUID NOT NULL UNIQUE,
 mapping_number BIGSERIAL NOT NULL UNIQUE,
 previous_mapping_id UUID UNIQUE REFERENCES finance_sku_category_publication(mapping_id),
 publication_id UUID NOT NULL REFERENCES finance_source_publication(publication_id),
 source_id UUID NOT NULL REFERENCES finance_source(source_id),
 document_id UUID NOT NULL REFERENCES document_blob(document_id),
 source_sha256 TEXT NOT NULL CHECK(source_sha256 ~ '^[0-9a-f]{64}$'),
 actor_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 recorded_at TIMESTAMPTZ NOT NULL,
 audit_event_id UUID NOT NULL REFERENCES audit_event(event_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 receipt JSONB NOT NULL CHECK(jsonb_typeof(receipt)='object')
);
-- One root and a unique predecessor make the chain linear: a publication can only follow the current head.
CREATE UNIQUE INDEX finance_sku_category_one_root ON finance_sku_category_publication((previous_mapping_id IS NULL)) WHERE previous_mapping_id IS NULL;
CREATE TABLE finance_sku_category_row (
 mapping_id UUID NOT NULL REFERENCES finance_sku_category_publication(mapping_id),
 sku_code SMALLINT NOT NULL REFERENCES catalog_sku(sku_code),
 category_code SMALLINT NOT NULL,
 PRIMARY KEY(mapping_id,sku_code)
);
-- A mapping is recorded only against the category publication that is the head at that moment.
CREATE FUNCTION finance_sku_category_publication_guard() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.publication_id IS DISTINCT FROM (SELECT p.publication_id FROM itam.finance_source_publication p ORDER BY p.publication_number DESC LIMIT 1) THEN
  RAISE EXCEPTION 'FinanceSkuCategoryPublicationNotHead'; END IF;
 RETURN NEW;
END $$;
-- Rows land only in the transaction that records their mapping, and only under a category its bound publication carries.
CREATE FUNCTION finance_sku_category_row_guard() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.finance_sku_category_publication m WHERE m.mapping_id=NEW.mapping_id AND m.xmin=pg_current_xact_id()::xid) THEN
  RAISE EXCEPTION 'FinanceSkuCategoryMappingSealed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM itam.finance_sku_category_publication m JOIN itam.finance_source_publication p USING(publication_id)
   CROSS JOIN LATERAL jsonb_array_elements(p.categories) c WHERE m.mapping_id=NEW.mapping_id AND (c->>'category_code')::int=NEW.category_code) THEN
  RAISE EXCEPTION 'FinanceSkuCategoryNotPublished'; END IF;
 RETURN NEW;
END $$;
-- Checked at commit: a mapping with no row would read as "every SKU unmapped by Finance", which nobody published.
CREATE FUNCTION finance_sku_category_nonempty() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.finance_sku_category_row r WHERE r.mapping_id=NEW.mapping_id) THEN
  RAISE EXCEPTION 'FinanceSkuCategoryMappingEmpty'; END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER finance_sku_category_publication_head BEFORE INSERT ON finance_sku_category_publication FOR EACH ROW EXECUTE FUNCTION finance_sku_category_publication_guard();
CREATE TRIGGER finance_sku_category_row_sealed BEFORE INSERT ON finance_sku_category_row FOR EACH ROW EXECUTE FUNCTION finance_sku_category_row_guard();
CREATE CONSTRAINT TRIGGER finance_sku_category_publication_nonempty AFTER INSERT ON finance_sku_category_publication
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION finance_sku_category_nonempty();
CREATE TRIGGER finance_sku_category_publication_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON finance_sku_category_publication FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
CREATE TRIGGER finance_sku_category_row_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON finance_sku_category_row FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON finance_sku_category_publication,finance_sku_category_row FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON finance_sku_category_publication,finance_sku_category_row TO itam_app;
GRANT USAGE,SELECT ON SEQUENCE finance_sku_category_publication_mapping_number_seq TO itam_app;
-- >>> end C72

INSERT INTO migration (number, name) VALUES (58, 'finance_sku_category_mapping');
COMMIT;
