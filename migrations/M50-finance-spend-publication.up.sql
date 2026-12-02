-- M50 — finance-spend-publication. Assembled by ops/assemble-wave.py from C59; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C59 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C59 — verbatim from specs/001-itam-phase1/components/C59.md
SET LOCAL search_path=itam;
INSERT INTO code_alias(vocabulary,code,alias) VALUES ('action',620,'Publish Finance spend manifest'),('entity_type',620,'Finance spend manifest');
CREATE TABLE finance_spend_manifest (
 manifest_id UUID PRIMARY KEY,
 idempotency_key UUID NOT NULL UNIQUE,
 manifest_number BIGSERIAL NOT NULL UNIQUE,
 previous_manifest_id UUID UNIQUE REFERENCES finance_spend_manifest(manifest_id),
 publication_id UUID NOT NULL REFERENCES finance_source_publication(publication_id),
 source_id UUID NOT NULL REFERENCES finance_source(source_id),
 document_id UUID NOT NULL REFERENCES document_blob(document_id),
 source_sha256 TEXT NOT NULL CHECK(source_sha256 ~ '^[0-9a-f]{64}$'),
 source_digest TEXT NOT NULL CHECK(source_digest ~ '^[0-9a-f]{64}$'),
 external_manifest_reference TEXT NOT NULL CHECK(length(btrim(external_manifest_reference)) BETWEEN 1 AND 500),
 completeness_statement TEXT NOT NULL CHECK(length(btrim(completeness_statement)) BETWEEN 1 AND 2000),
 exclusions JSONB NOT NULL CHECK(jsonb_typeof(exclusions)='array'),
 actor_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 recorded_at TIMESTAMPTZ NOT NULL,
 audit_event_id UUID NOT NULL REFERENCES audit_event(event_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 receipt JSONB NOT NULL CHECK(jsonb_typeof(receipt)='object')
);
CREATE UNIQUE INDEX finance_spend_manifest_one_root ON finance_spend_manifest((previous_manifest_id IS NULL)) WHERE previous_manifest_id IS NULL;
CREATE TABLE finance_spend_attribution (
 manifest_id UUID NOT NULL REFERENCES finance_spend_manifest(manifest_id),
 external_record_id TEXT NOT NULL CHECK(length(btrim(external_record_id)) BETWEEN 1 AND 200),
 invoice_document_id UUID REFERENCES document_blob(document_id),
 order_id UUID REFERENCES procurement_approval(order_id),
 category_code SMALLINT NOT NULL,
 location TEXT NOT NULL CHECK(length(btrim(location)) BETWEEN 1 AND 180),
 fy SMALLINT NOT NULL CHECK(fy BETWEEN 2000 AND 2100),
 quarter SMALLINT NOT NULL CHECK(quarter BETWEEN 1 AND 4),
 amount_paise BIGINT NOT NULL CHECK(amount_paise>0),
 currency CHAR(3) NOT NULL CHECK(currency='INR'),
 PRIMARY KEY(manifest_id,external_record_id),
 UNIQUE(manifest_id,invoice_document_id), UNIQUE(manifest_id,order_id),
 CHECK((invoice_document_id IS NULL)<>(order_id IS NULL))
);
CREATE TABLE finance_invoice_settlement (
 manifest_id UUID NOT NULL REFERENCES finance_spend_manifest(manifest_id),
 invoice_document_id UUID NOT NULL,
 order_id UUID NOT NULL REFERENCES procurement_approval(order_id),
 PRIMARY KEY(manifest_id,invoice_document_id), UNIQUE(manifest_id,order_id),
 FOREIGN KEY(manifest_id,invoice_document_id) REFERENCES finance_spend_attribution(manifest_id,invoice_document_id)
);
-- Evidence rows land only in the transaction that records their manifest, and one order is never both committed and settled.
CREATE FUNCTION finance_spend_entry_guard() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.finance_spend_manifest m WHERE m.manifest_id=NEW.manifest_id AND m.xmin=pg_current_xact_id()::xid) THEN
  RAISE EXCEPTION 'FinanceSpendManifestSealed'; END IF;
 IF NEW.order_id IS NOT NULL AND (EXISTS(SELECT 1 FROM itam.finance_spend_attribution a WHERE a.manifest_id=NEW.manifest_id AND a.order_id=NEW.order_id)
  OR EXISTS(SELECT 1 FROM itam.finance_invoice_settlement s WHERE s.manifest_id=NEW.manifest_id AND s.order_id=NEW.order_id)) THEN
  RAISE EXCEPTION 'FinanceSpendOrderCountedTwice'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER finance_spend_attribution_guard BEFORE INSERT ON finance_spend_attribution FOR EACH ROW EXECUTE FUNCTION finance_spend_entry_guard();
CREATE TRIGGER finance_invoice_settlement_guard BEFORE INSERT ON finance_invoice_settlement FOR EACH ROW EXECUTE FUNCTION finance_spend_entry_guard();
CREATE TRIGGER finance_spend_manifest_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON finance_spend_manifest FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
CREATE TRIGGER finance_spend_attribution_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON finance_spend_attribution FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
CREATE TRIGGER finance_invoice_settlement_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON finance_invoice_settlement FOR EACH STATEMENT EXECUTE FUNCTION document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON finance_spend_manifest,finance_spend_attribution,finance_invoice_settlement FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON finance_spend_manifest,finance_spend_attribution,finance_invoice_settlement TO itam_app;
GRANT USAGE,SELECT ON SEQUENCE finance_spend_manifest_manifest_number_seq TO itam_app;
-- >>> end C59

INSERT INTO migration (number, name) VALUES (50, 'finance_spend_publication');
COMMIT;
