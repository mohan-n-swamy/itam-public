-- M40 — append-only source-row confirmation for the ItOpsLead reconciliation view.
BEGIN;
SET LOCAL search_path = itam;

CREATE TABLE itam.source_reconciliation_confirmation (
  confirmation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staging_row_id UUID NOT NULL REFERENCES itam.legacy_import_staging(staging_row_id),
  asset_id UUID NULL REFERENCES itam.asset(asset_id),
  confirmed_by_actor_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
  idempotency_key UUID NOT NULL UNIQUE,
  observed_at TIMESTAMPTZ NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  corrects_confirmation_id UUID NULL REFERENCES itam.source_reconciliation_confirmation(confirmation_id),
  verified_fields JSONB NOT NULL CHECK (jsonb_typeof(verified_fields) = 'object'),
  evidence_reference TEXT NULL
);

CREATE INDEX source_reconciliation_confirmation_row_ix
  ON itam.source_reconciliation_confirmation(staging_row_id, recorded_at DESC, confirmation_id DESC);

CREATE FUNCTION itam.source_reconciliation_confirmation_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'itam.source_reconciliation_confirmation is append-only; corrections are new rows';
END;
$$;
CREATE TRIGGER source_reconciliation_confirmation_immutable
  BEFORE UPDATE OR DELETE ON itam.source_reconciliation_confirmation
  FOR EACH ROW EXECUTE FUNCTION itam.source_reconciliation_confirmation_append_only();

REVOKE UPDATE, DELETE, TRUNCATE ON itam.source_reconciliation_confirmation FROM PUBLIC, itam_app;
GRANT SELECT, INSERT ON itam.source_reconciliation_confirmation TO itam_app;

INSERT INTO migration (number, name) VALUES (40, 'source_reconciliation_confirmation');
COMMIT;
