-- M22 — intake-capture. Assembled by ops/assemble-wave.py from C13a; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C13a — verbatim from specs/001-itam-phase1/components/C13a.md
-- C13a: structure and transaction integrity only. C13b owns authentication,
-- source-backed vocabularies, receipt/ownership authority and replay responses.
-- No business codes, capture backfill, custody transitions or tag policy here.

CREATE FUNCTION itam.intake_fields_valid(fields JSONB) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, itam AS $$
  SELECT COALESCE(CASE WHEN jsonb_typeof(fields) = 'object' THEN
    fields ?& ARRAY['cpu','ram','disk','os','model','os_name','os_version','cpu_family','is_intel_mac']
    AND fields - ARRAY['cpu','ram','disk','os','model','os_name','os_version','cpu_family','is_intel_mac'] = '{}'::jsonb
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_each(fields) AS item(key, value)
      WHERE NOT (jsonb_typeof(value) = 'null'
        OR (key = 'is_intel_mac' AND jsonb_typeof(value) = 'boolean')
        OR (key <> 'is_intel_mac' AND jsonb_typeof(value) = 'string'
            AND (value #>> '{}') ~ '[^[:space:]]'))
    ) ELSE false END, false)
$$;

CREATE FUNCTION itam.intake_uuid_array_valid(ids JSONB) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, itam AS $$
  SELECT COALESCE(CASE WHEN jsonb_typeof(ids) = 'array' THEN
    NOT EXISTS (SELECT 1 FROM jsonb_array_elements(ids) AS item(value)
      WHERE jsonb_typeof(value) <> 'string'
      OR (value #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    AND (SELECT count(*) = count(DISTINCT value) FROM jsonb_array_elements(ids) AS item(value))
    ELSE false END, false)
$$;

CREATE TABLE itam.intake_confirmation (
  idempotency_key UUID PRIMARY KEY,
  asset_id UUID NOT NULL REFERENCES itam.asset(asset_id),
  confirmed_by_actor_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
  request_payload JSONB NOT NULL,
  receipt JSONB NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT transaction_timestamp(),
  UNIQUE (idempotency_key, asset_id, confirmed_by_actor_id),
  CONSTRAINT intake_request_shape CHECK ((
    jsonb_typeof(request_payload) = 'object'
    AND request_payload->>'operation' IN ('first_receipt','recapture','correct_capture')
    AND jsonb_typeof(request_payload->'serial_number') = 'string'
    AND CASE WHEN request_payload->>'operation' = 'correct_capture' THEN
      jsonb_typeof(request_payload->'corrects_capture_id') = 'string'
      AND (request_payload->>'corrects_capture_id') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND jsonb_typeof(request_payload->'correction_reason') = 'string'
      AND length(request_payload->>'correction_reason') BETWEEN 1 AND 240
      AND (request_payload->>'correction_reason') ~ '[^[:space:]]'
    ELSE NOT (request_payload ?| ARRAY['corrects_capture_id','correction_reason']) END
  ) IS TRUE),
  CONSTRAINT intake_receipt_shape CHECK ((
    jsonb_typeof(receipt) = 'object'
    AND receipt ?& ARRAY['idempotency_key','asset_id','capture_id','reversal_capture_id','movement_ids','coverage_ids','document_links','audit_event_ids']
    AND receipt - ARRAY['idempotency_key','asset_id','capture_id','reversal_capture_id','movement_ids','coverage_ids','document_links','audit_event_ids'] = '{}'::jsonb
    AND receipt->>'idempotency_key' = idempotency_key::text
    AND receipt->>'asset_id' = asset_id::text
    AND itam.intake_uuid_array_valid(receipt->'movement_ids')
    AND itam.intake_uuid_array_valid(receipt->'coverage_ids')
    AND itam.intake_uuid_array_valid(receipt->'audit_event_ids')
    AND jsonb_typeof(receipt->'document_links') = 'array'
  ) IS TRUE)
);

CREATE TABLE itam.intake_capture (
  capture_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  confirmation_key UUID NOT NULL,
  asset_id UUID NOT NULL REFERENCES itam.asset(asset_id),
  confirmed_by_actor_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
  is_reversal BOOLEAN NOT NULL,
  corrects_capture_id UUID NULL,
  serial_number TEXT NULL,
  source_code SMALLINT NULL,
  config_source_code SMALLINT NULL,
  vendor_system_code SMALLINT NULL,
  enrichment_status_code SMALLINT NULL,
  raw_vendor_response JSONB NULL,
  confirmed_fields JSONB NULL,
  captured_on DATE NULL,
  event_at TIMESTAMPTZ NOT NULL,
  event_time_is_date_only BOOLEAN NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT transaction_timestamp(),
  UNIQUE (capture_id, asset_id),
  UNIQUE (confirmation_key, is_reversal),
  UNIQUE (corrects_capture_id),
  CONSTRAINT intake_operation_actor_fk FOREIGN KEY (confirmation_key, asset_id, confirmed_by_actor_id)
    REFERENCES itam.intake_confirmation(idempotency_key, asset_id, confirmed_by_actor_id)
    DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT intake_correction_asset_fk FOREIGN KEY (corrects_capture_id, asset_id)
    REFERENCES itam.intake_capture(capture_id, asset_id) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT intake_capture_shape CHECK ((
    CASE WHEN is_reversal THEN
      corrects_capture_id IS NOT NULL AND corrects_capture_id <> capture_id
      AND serial_number IS NULL AND source_code IS NULL AND config_source_code IS NULL
      AND vendor_system_code IS NULL AND enrichment_status_code IS NULL
      AND raw_vendor_response IS NULL AND confirmed_fields IS NULL AND captured_on IS NULL
      AND NOT event_time_is_date_only
    ELSE
      corrects_capture_id IS NULL AND serial_number IS NOT NULL
      AND length(serial_number) BETWEEN 1 AND 100
      AND serial_number = itam.normalise_serial(serial_number)
      AND source_code IS NOT NULL AND config_source_code IS NOT NULL
      AND enrichment_status_code IS NOT NULL
      AND (raw_vendor_response IS NULL OR (vendor_system_code IS NOT NULL AND jsonb_typeof(raw_vendor_response) = 'object'))
      AND itam.intake_fields_valid(confirmed_fields) AND captured_on IS NOT NULL
      AND isfinite(captured_on) AND isfinite(event_at)
      AND (event_at AT TIME ZONE 'Asia/Kolkata')::date = captured_on
      AND (NOT event_time_is_date_only OR event_at = captured_on::timestamp AT TIME ZONE 'Asia/Kolkata')
    END
  ) IS TRUE)
);
CREATE INDEX intake_capture_history_ix ON itam.intake_capture(asset_id, event_at DESC, capture_id DESC)
  WHERE NOT is_reversal;

ALTER TABLE itam.asset ADD COLUMN current_capture_id UUID NULL;
ALTER TABLE itam.asset ADD CONSTRAINT intake_current_capture_asset_fk
  FOREIGN KEY (current_capture_id, asset_id) REFERENCES itam.intake_capture(capture_id, asset_id)
  DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE itam.audit_event ADD COLUMN intake_confirmation_key UUID NULL;
ALTER TABLE itam.audit_event ADD CONSTRAINT intake_audit_operation_fk
  FOREIGN KEY (intake_confirmation_key) REFERENCES itam.intake_confirmation(idempotency_key)
  DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX intake_audit_operation_ix ON itam.audit_event(intake_confirmation_key)
  WHERE intake_confirmation_key IS NOT NULL;

CREATE FUNCTION itam.intake_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, itam AS $$
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_append_only',
    MESSAGE = TG_TABLE_NAME || ' is append-only; correction is a new operation';
END
$$;
CREATE TRIGGER intake_confirmation_append_only BEFORE UPDATE OR DELETE OR TRUNCATE
  ON itam.intake_confirmation FOR EACH STATEMENT EXECUTE FUNCTION itam.intake_append_only();
CREATE TRIGGER intake_capture_append_only BEFORE UPDATE OR DELETE OR TRUNCATE
  ON itam.intake_capture FOR EACH STATEMENT EXECUTE FUNCTION itam.intake_append_only();
CREATE TRIGGER intake_audit_no_truncate BEFORE TRUNCATE ON itam.audit_event
  FOR EACH STATEMENT EXECUTE FUNCTION itam.intake_append_only();
REVOKE UPDATE, DELETE, TRUNCATE ON itam.intake_confirmation, itam.intake_capture FROM PUBLIC, itam_app;

CREATE FUNCTION itam.intake_before_insert() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, itam AS $$
BEGIN
  NEW.recorded_at := transaction_timestamp();
  IF TG_TABLE_NAME = 'intake_capture' THEN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
      RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_transaction_isolation',
        MESSAGE = 'capture writes require READ COMMITTED for fresh reads after asset locking';
    END IF;
    -- Lock exists even before the first capture/projection. Keep it until commit.
    PERFORM 1 FROM itam.asset WHERE asset_id = NEW.asset_id FOR UPDATE;
    IF NEW.is_reversal THEN
      NEW.event_at := NEW.recorded_at;
    END IF;
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER intake_confirmation_recorded BEFORE INSERT ON itam.intake_confirmation
  FOR EACH ROW EXECUTE FUNCTION itam.intake_before_insert();
CREATE TRIGGER intake_capture_recorded BEFORE INSERT ON itam.intake_capture
  FOR EACH ROW EXECUTE FUNCTION itam.intake_before_insert();

CREATE FUNCTION itam.intake_assert_projection(p_asset UUID) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog, itam AS $$
DECLARE
  winner itam.intake_capture%ROWTYPE;
  current_asset itam.asset%ROWTYPE;
BEGIN
  SELECT * INTO current_asset FROM itam.asset WHERE asset_id = p_asset;
  SELECT c.* INTO winner FROM itam.intake_capture c
    WHERE c.asset_id = p_asset AND NOT c.is_reversal
      AND NOT EXISTS (SELECT 1 FROM itam.intake_capture r WHERE r.corrects_capture_id = c.capture_id)
    ORDER BY c.event_at DESC, c.capture_id DESC LIMIT 1;
  IF winner.capture_id IS NOT NULL AND current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_transaction_isolation',
      MESSAGE = 'writes to an asset with capture history require READ COMMITTED';
  END IF;
  IF winner.capture_id IS NULL THEN
    IF current_asset.current_capture_id IS NOT NULL
       OR EXISTS (SELECT 1 FROM itam.intake_capture WHERE asset_id = p_asset) THEN
      RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_current_projection',
        MESSAGE = 'capture history requires an unreversed fact projection';
    END IF;
    RETURN; -- legacy/no-capture asset: preserve its existing configuration
  END IF;
  IF current_asset.current_capture_id IS DISTINCT FROM winner.capture_id
     OR current_asset.serial_number IS DISTINCT FROM winner.serial_number
     OR current_asset.config_source_code IS DISTINCT FROM winner.config_source_code
     OR current_asset.config_captured_at IS DISTINCT FROM (winner.captured_on::timestamp AT TIME ZONE 'Asia/Kolkata')
     OR current_asset.cpu IS DISTINCT FROM (winner.confirmed_fields->>'cpu')
     OR current_asset.ram IS DISTINCT FROM (winner.confirmed_fields->>'ram')
     OR current_asset.disk IS DISTINCT FROM (winner.confirmed_fields->>'disk')
     OR current_asset.os IS DISTINCT FROM (winner.confirmed_fields->>'os')
     OR current_asset.model IS DISTINCT FROM (winner.confirmed_fields->>'model') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_current_projection',
      MESSAGE = 'asset configuration must match its winning unreversed capture';
  END IF;
END
$$;

CREATE FUNCTION itam.intake_assert_operation(p_key UUID) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog, itam AS $$
DECLARE
  operation itam.intake_confirmation%ROWTYPE;
  fact itam.intake_capture%ROWTYPE;
  reversal itam.intake_capture%ROWTYPE;
  target itam.intake_capture%ROWTYPE;
  ids JSONB;
  link JSONB;
BEGIN
  SELECT * INTO operation FROM itam.intake_confirmation WHERE idempotency_key = p_key;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_complete_operation',
      MESSAGE = 'capture/audit requires its complete operation receipt';
  END IF;
  SELECT * INTO fact FROM itam.intake_capture WHERE confirmation_key = p_key AND NOT is_reversal;
  SELECT * INTO reversal FROM itam.intake_capture WHERE confirmation_key = p_key AND is_reversal;
  IF fact.capture_id IS NULL
     OR (operation.request_payload->>'operation' = 'correct_capture') <> (reversal.capture_id IS NOT NULL)
     OR operation.receipt->>'capture_id' IS DISTINCT FROM fact.capture_id::text
     OR operation.receipt->'reversal_capture_id' IS DISTINCT FROM COALESCE(to_jsonb(reversal.capture_id), 'null'::jsonb)
     OR operation.request_payload->>'serial_number' IS DISTINCT FROM fact.serial_number THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_complete_operation',
      MESSAGE = 'receipt/request must match the complete capture or correction pair';
  END IF;
  IF reversal.capture_id IS NOT NULL THEN
    SELECT * INTO target FROM itam.intake_capture WHERE capture_id = reversal.corrects_capture_id;
    IF target.capture_id IS NULL OR target.is_reversal OR target.asset_id <> operation.asset_id
       OR target.confirmation_key = p_key
       OR operation.request_payload->>'corrects_capture_id' IS DISTINCT FROM target.capture_id::text THEN
      RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_correction_target',
        MESSAGE = 'correction must target another operation''s fact of this asset';
    END IF;
  END IF;
  SELECT COALESCE(jsonb_agg(event_id::text ORDER BY event_id::text), '[]'::jsonb) INTO ids
    FROM itam.audit_event WHERE intake_confirmation_key = p_key;
  IF ids = '[]'::jsonb
     OR ids IS DISTINCT FROM (SELECT jsonb_agg(value ORDER BY value) FROM jsonb_array_elements(operation.receipt->'audit_event_ids') AS item(value))
     OR EXISTS (SELECT 1 FROM itam.audit_event WHERE intake_confirmation_key = p_key
       AND (actor_kind_code <> 10 OR actor_person_id IS DISTINCT FROM operation.confirmed_by_actor_id
         -- M20 establishes entity_type 30 = asset; do not mint an audit code.
         OR (entity_type_code = 30 AND entity_id IS DISTINCT FROM operation.asset_id::text))) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_correlated_audit',
      MESSAGE = 'receipt must name exactly its correlated human audit rows';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements_text(operation.receipt->'movement_ids') AS item(id)
      WHERE NOT EXISTS (SELECT 1 FROM itam.movement m WHERE m.movement_id = id::uuid AND m.asset_id = operation.asset_id))
     OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(operation.receipt->'coverage_ids') AS item(id)
      WHERE NOT EXISTS (SELECT 1 FROM itam.coverage c WHERE c.coverage_id = id::uuid AND c.asset_id = operation.asset_id)) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_receipt_reference',
      MESSAGE = 'receipt movement/coverage references must exist on this asset';
  END IF;
  FOR link IN SELECT value FROM jsonb_array_elements(operation.receipt->'document_links') AS item(value) LOOP
    IF jsonb_typeof(link) <> 'object'
       OR NOT (link ?& ARRAY['document_id','entity_type_code','entity_id','tag_role_code','recorded_at'])
       OR link - ARRAY['document_id','entity_type_code','entity_id','tag_role_code','recorded_at'] <> '{}'::jsonb
       OR link->>'entity_id' IS DISTINCT FROM operation.asset_id::text
       OR NOT EXISTS (SELECT 1 FROM itam.document_tag d
         WHERE d.document_id = (link->>'document_id')::uuid
           AND d.entity_type_code = (link->>'entity_type_code')::smallint
           AND d.entity_id = (link->>'entity_id')::uuid
           AND d.tag_role_code = (link->>'tag_role_code')::smallint
           AND d.recorded_at = (link->>'recorded_at')::timestamptz) THEN
      RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_receipt_reference',
        MESSAGE = 'receipt document-link tuple must exist on this asset';
    END IF;
  END LOOP;
  PERFORM itam.intake_assert_projection(operation.asset_id);
END
$$;

CREATE FUNCTION itam.intake_commit_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, itam AS $$
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'intake_capture' THEN PERFORM itam.intake_assert_operation(NEW.confirmation_key);
    WHEN 'intake_confirmation' THEN PERFORM itam.intake_assert_operation(NEW.idempotency_key);
    WHEN 'audit_event' THEN PERFORM itam.intake_assert_operation(NEW.intake_confirmation_key);
    WHEN 'asset' THEN PERFORM itam.intake_assert_projection(NEW.asset_id);
  END CASE;
  RETURN NULL;
END
$$;
CREATE CONSTRAINT TRIGGER intake_capture_complete AFTER INSERT ON itam.intake_capture
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION itam.intake_commit_guard();
CREATE CONSTRAINT TRIGGER intake_confirmation_complete AFTER INSERT ON itam.intake_confirmation
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION itam.intake_commit_guard();
CREATE CONSTRAINT TRIGGER intake_audit_complete AFTER INSERT ON itam.audit_event
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.intake_confirmation_key IS NOT NULL)
  EXECUTE FUNCTION itam.intake_commit_guard();
CREATE CONSTRAINT TRIGGER intake_asset_projection AFTER INSERT OR UPDATE ON itam.asset
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION itam.intake_commit_guard();

REVOKE ALL ON FUNCTION itam.intake_fields_valid(jsonb), itam.intake_uuid_array_valid(jsonb),
  itam.intake_append_only(), itam.intake_before_insert(), itam.intake_assert_projection(uuid),
  itam.intake_assert_operation(uuid), itam.intake_commit_guard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION itam.intake_fields_valid(jsonb), itam.intake_uuid_array_valid(jsonb),
  itam.intake_append_only(), itam.intake_before_insert(), itam.intake_assert_projection(uuid),
  itam.intake_assert_operation(uuid), itam.intake_commit_guard() TO itam_app;
-- >>> end C13a

INSERT INTO migration (number, name) VALUES (22, 'intake_capture');
COMMIT;
