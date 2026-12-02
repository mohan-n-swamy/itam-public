-- M27 — document-files. Assembled by ops/assemble-wave.py from C38; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C38 — verbatim from specs/001-itam-phase1/components/C38.md
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('document_type',10,'Invoice'), ('document_type',20,'Quote'),
 ('document_type',30,'Purchase order'), ('document_type',40,'Approval'),
 ('document_type',50,'Contract'), ('document_type',60,'Receipt proof'),
 ('document_type',70,'Security evidence'),
 ('document_entity_type',10,'Asset'), ('document_entity_type',20,'Location'),
 ('document_entity_type',30,'Request'), ('document_entity_type',40,'Vendor'),
 ('document_entity_type',50,'Contract'), ('document_entity_type',60,'Purchase order'),
 ('document_tag_role',10,'Supporting evidence'),
 ('action',380,'Upload document'), ('entity_type',380,'Document');

ALTER TABLE itam.document DROP CONSTRAINT document_gst_components_sum;
ALTER TABLE itam.document
 ALTER COLUMN taxable_value_paise TYPE BIGINT,
 ALTER COLUMN cgst_paise TYPE BIGINT,
 ALTER COLUMN sgst_paise TYPE BIGINT,
 ALTER COLUMN igst_paise TYPE BIGINT,
 ALTER COLUMN other_tax_paise TYPE BIGINT,
 ALTER COLUMN total_paise TYPE BIGINT,
 ALTER COLUMN total_paise DROP NOT NULL,
 ALTER COLUMN currency DROP NOT NULL,
 ADD COLUMN is_financial BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE itam.document_line
 ALTER COLUMN unit_price_paise TYPE BIGINT,
 ALTER COLUMN line_total_paise TYPE BIGINT;
ALTER TABLE itam.document ADD CONSTRAINT document_financial_classification CHECK (
 (is_financial AND document_type_code NOT IN (40,50,60,70)
  AND total_paise IS NOT NULL AND currency IS NOT NULL)
 OR (NOT is_financial AND document_type_code IN (40,50,60,70)
  AND total_paise IS NULL AND currency IS NULL AND taxable_value_paise IS NULL
  AND cgst_paise IS NULL AND sgst_paise IS NULL AND igst_paise IS NULL
  AND other_tax_paise IS NULL AND fx_rate IS NULL AND fx_date IS NULL));
ALTER TABLE itam.document ADD CONSTRAINT document_gst_components_sum CHECK (
 taxable_value_paise IS NULL OR cgst_paise IS NULL OR sgst_paise IS NULL
 OR igst_paise IS NULL OR other_tax_paise IS NULL
 OR ABS((taxable_value_paise::numeric+cgst_paise::numeric+sgst_paise::numeric
         +igst_paise::numeric+other_tax_paise::numeric)-total_paise::numeric)<=1);

CREATE TABLE itam.document_blob (
 document_id UUID PRIMARY KEY REFERENCES itam.document(document_id),
 upload_key UUID NOT NULL UNIQUE,
 input_hash TEXT NOT NULL CHECK(input_hash ~ '^[0-9a-f]{64}$'),
 sha256 TEXT NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
 byte_length INTEGER NOT NULL CHECK(byte_length BETWEEN 1 AND 5242880),
 content_type TEXT NOT NULL CHECK(content_type IN ('application/pdf','image/png','image/jpeg')),
 file_name TEXT NOT NULL CHECK(length(file_name) BETWEEN 1 AND 180),
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER document_blob_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.document_blob
 FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON itam.document_blob FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON itam.document_blob TO itam_app;
-- >>> end C38

INSERT INTO migration (number, name) VALUES (27, 'document_files');
COMMIT;
