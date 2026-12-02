-- M24 — operational-inventory. Assembled by ops/assemble-wave.py from C35, C35b; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C35 — verbatim from specs/001-itam-phase1/components/C35.md
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('asset_class', 10, 'Laptop'),
  ('asset_class', 20, 'Software licence'),
  ('asset_class', 30, 'Desktop'),
  ('asset_class', 40, 'Tablet'),
  ('asset_class', 50, 'Printer'),
  ('intake_source', 10, 'Manual entry'),
  ('config_source', 10, 'Human observation'),
  ('config_source', 20, 'Supplied workbook; observation date unknown'),
  ('enrichment_status', 10, 'Manual capture without vendor data'),
  ('action', 150, 'Configure catalogue'),
  ('entity_type', 40, 'catalog_sku'),
  ('action', 160, 'Configure location'),
  ('entity_type', 50, 'asset_location'),
  ('request_actor_role', 10, 'IT'),
  ('request_actor_role', 20, 'Employee'),
  ('request_actor_role', 30, 'Manager'),
  ('request_actor_role', 40, 'Finance'),
  ('request_actor_role', 50, 'Security');

CREATE TABLE itam.asset_import_row (
  staging_row_id UUID PRIMARY KEY REFERENCES itam.legacy_import_staging(staging_row_id),
  asset_id UUID NULL REFERENCES itam.asset(asset_id),
  issues JSONB NOT NULL CHECK (jsonb_typeof(issues) = 'array'),
  imported_by TEXT NOT NULL REFERENCES itam.people_employee(person_id),
  imported_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX asset_import_row_asset ON itam.asset_import_row(asset_id) WHERE asset_id IS NOT NULL;
REVOKE UPDATE, DELETE, TRUNCATE ON itam.asset_import_row FROM PUBLIC, itam_app;

CREATE FUNCTION itam.asset_import_row_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'asset import provenance is append-only';
END;
$$;
CREATE TRIGGER asset_import_row_immutable
  BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.asset_import_row
  FOR EACH STATEMENT EXECUTE FUNCTION itam.asset_import_row_immutable();

ALTER TABLE itam.asset DROP CONSTRAINT config_dated;
ALTER TABLE itam.asset ADD CONSTRAINT config_dated CHECK (
  (cpu IS NULL AND ram IS NULL AND disk IS NULL AND os IS NULL AND model IS NULL
    AND config_captured_at IS NULL AND config_source_code IS NULL)
  OR (config_captured_at IS NOT NULL AND config_source_code IS NOT NULL)
  OR (config_source_code IS NOT NULL AND config_source_code = 20
    AND config_captured_at IS NULL AND current_capture_id IS NULL)
);
CREATE FUNCTION itam.asset_workbook_provenance_required() RETURNS trigger
LANGUAGE plpgsql SET search_path = itam, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM itam.asset a WHERE a.asset_id = NEW.asset_id
      AND a.config_source_code = 20 AND a.config_captured_at IS NULL)
    AND NOT EXISTS (SELECT 1 FROM itam.asset_import_row i WHERE i.asset_id = NEW.asset_id) THEN
    RAISE EXCEPTION 'undated workbook configuration requires import provenance';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER asset_workbook_provenance_required
  AFTER INSERT OR UPDATE ON itam.asset DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION itam.asset_workbook_provenance_required();

CREATE TABLE itam.asset_location (
  location_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (btrim(name) <> ''),
  city TEXT NOT NULL CHECK (btrim(city) <> ''),
  active BOOLEAN NOT NULL DEFAULT true
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.asset_location FROM PUBLIC, itam_app;

ALTER TABLE itam.request_fulfilment_rung
  DROP CONSTRAINT request_fulfilment_rung_outcome_check,
  DROP CONSTRAINT request_fulfilment_rung_check;
ALTER TABLE itam.request_fulfilment_rung
  ADD CONSTRAINT request_fulfilment_rung_outcome_check CHECK (outcome IN ('selected','refused','unevaluable')),
  ADD CONSTRAINT request_fulfilment_rung_check CHECK (
    (outcome IN ('refused','unevaluable') AND refusal_reason IS NOT NULL AND btrim(refusal_reason) <> '')
    OR (outcome = 'selected' AND refusal_reason IS NULL));

-- Request facts remain append-only. The portal owns reference/SKU resolution
-- and the current-state projection, composing their updates with event inserts.
GRANT SELECT, INSERT ON itam.request, itam.request_event,
  itam.request_current, itam.request_attested_evidence,
  itam.request_fulfilment_rung TO itam_app;
GRANT UPDATE (request_ref, sku_code) ON itam.request TO itam_app;
GRANT UPDATE ON itam.request_current TO itam_app;
GRANT USAGE, SELECT ON SEQUENCE itam.request_event_event_id_seq TO itam_app;
REVOKE UPDATE, DELETE, TRUNCATE ON itam.request_event,
  itam.request_attested_evidence, itam.request_fulfilment_rung FROM PUBLIC, itam_app;
-- >>> end C35

-- <<< partition C35b — verbatim from specs/001-itam-phase1/components/C35b.md
CREATE OR REPLACE FUNCTION itam.intake_project_capture(
  p_confirmation_key UUID, p_expected_serial TEXT, p_expected_capture_id UUID, p_expected_movement_id UUID
) RETURNS TABLE (capture_id UUID, current_capture_id UUID, movement_id UUID)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, itam, pg_temp AS $$
DECLARE
  fact itam.intake_capture%ROWTYPE;
  reversal itam.intake_capture%ROWTYPE;
  target itam.intake_capture%ROWTYPE;
  winner itam.intake_capture%ROWTYPE;
  prior itam.intake_capture%ROWTYPE;
  current_asset itam.asset%ROWTYPE;
  custody itam.asset_current_state%ROWTYPE;
  desired_serial TEXT;
  before_config JSONB;
  after_config JSONB;
  attribute_id UUID;
BEGIN
  SELECT c.* INTO fact FROM itam.intake_capture c
    WHERE c.confirmation_key = p_confirmation_key AND NOT c.is_reversal;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_project_operation',
      MESSAGE = 'projection requires its persisted operation fact';
  END IF;
  -- Serialize before deciding identity intent. A historical correction can
  -- retain its target's old serial while the asset keeps its current serial.
  PERFORM pg_advisory_xact_lock(hashtextextended('portal-custody:' || fact.asset_id::text, 0));
  SELECT c.* INTO reversal FROM itam.intake_capture c
    WHERE c.confirmation_key = p_confirmation_key AND c.is_reversal;
  desired_serial := p_expected_serial;
  IF reversal.capture_id IS NOT NULL THEN
    SELECT c.* INTO target FROM itam.intake_capture c
      WHERE c.capture_id = reversal.corrects_capture_id AND c.asset_id = fact.asset_id AND NOT c.is_reversal;
    IF NOT FOUND OR target.confirmation_key = p_confirmation_key THEN
      RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_correction_target',
        MESSAGE = 'correction requires another operation''s fact on this asset';
    END IF;
    IF fact.serial_number IS DISTINCT FROM target.serial_number THEN
      desired_serial := fact.serial_number;
    END IF;
  END IF;
  PERFORM itam.intake_lock_asset(fact.asset_id, p_expected_serial, p_expected_capture_id,
    p_expected_movement_id, desired_serial);
  SELECT a.* INTO current_asset FROM itam.asset a WHERE a.asset_id = fact.asset_id;
  SELECT s.* INTO custody FROM itam.asset_current_state s WHERE s.asset_id = fact.asset_id;
  IF NOT FOUND AND NOT EXISTS (SELECT 1 FROM itam.asset_import_row i WHERE i.asset_id = fact.asset_id) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_custody_context',
      MESSAGE = 'projection requires existing permitted custody; first receipt must perform birth first';
  END IF;
  SELECT c.* INTO winner FROM itam.intake_capture c
    WHERE c.asset_id = fact.asset_id AND NOT c.is_reversal
      AND NOT EXISTS (SELECT 1 FROM itam.intake_capture r WHERE r.corrects_capture_id = c.capture_id)
    ORDER BY c.event_at DESC, c.capture_id DESC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_current_projection',
      MESSAGE = 'capture history requires an unreversed fact projection';
  END IF;
  IF reversal.capture_id IS NULL THEN
    IF fact.serial_number IS DISTINCT FROM p_expected_serial THEN
      RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_serial_correction',
        MESSAGE = 'ordinary capture cannot change asset serial';
    END IF;
  ELSE
    IF fact.serial_number IS DISTINCT FROM target.serial_number THEN
      IF target.capture_id IS DISTINCT FROM p_expected_capture_id
         OR target.serial_number IS DISTINCT FROM p_expected_serial
         OR winner.capture_id IS DISTINCT FROM fact.capture_id THEN
        RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_serial_correction',
          MESSAGE = 'serial correction must replace the current winning serial and remain the winner';
      END IF;
    END IF;
  END IF;
  IF winner.serial_number IS DISTINCT FROM desired_serial THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_serial_correction',
      MESSAGE = 'winning capture must retain the permitted asset serial';
  END IF;

  SELECT c.* INTO prior FROM itam.intake_capture c WHERE c.capture_id = current_asset.current_capture_id;
  before_config := jsonb_build_object(
    'serial_number', p_expected_serial,
    'confirmed_fields', COALESCE(prior.confirmed_fields, jsonb_build_object(
      'cpu',current_asset.cpu,'ram',current_asset.ram,'disk',current_asset.disk,'os',current_asset.os,
      'model',current_asset.model,'os_name',NULL,'os_version',NULL,'cpu_family',NULL,'is_intel_mac',NULL)),
    'config_source_code', current_asset.config_source_code, 'source_code', prior.source_code,
    'captured_on', COALESCE(prior.captured_on, (current_asset.config_captured_at AT TIME ZONE 'Asia/Kolkata')::date));
  after_config := jsonb_build_object(
    'serial_number', winner.serial_number, 'confirmed_fields', winner.confirmed_fields,
    'config_source_code', winner.config_source_code, 'source_code', winner.source_code,
    'captured_on', winner.captured_on);
  UPDATE itam.asset a SET serial_number = desired_serial,
    cpu = winner.confirmed_fields->>'cpu', ram = winner.confirmed_fields->>'ram',
    disk = winner.confirmed_fields->>'disk', os = winner.confirmed_fields->>'os',
    model = winner.confirmed_fields->>'model', config_source_code = winner.config_source_code,
    config_captured_at = winner.captured_on::timestamp AT TIME ZONE 'Asia/Kolkata',
    current_capture_id = winner.capture_id
    WHERE a.asset_id = fact.asset_id;
  IF before_config IS DISTINCT FROM after_config AND custody.asset_id IS NOT NULL THEN
    attribute_id := gen_random_uuid();
    INSERT INTO itam.movement (movement_id, asset_id, from_state_code, to_state_code, action_code,
      custodian_kind_code, custodian_person_id, custodian_location_id, actor_kind_code, actor_id,
      origin_system_code, movement_kind_code, event_at, recorded_at, attribute_delta, intake_confirmation_key)
    VALUES (attribute_id, fact.asset_id, custody.state_code, custody.state_code,
      CASE WHEN reversal.capture_id IS NULL THEN 140 ELSE 90 END,
      custody.custodian_kind_code, custody.custodian_person_id, custody.custodian_location_id,
      10, fact.confirmed_by_actor_id, 10, CASE WHEN reversal.capture_id IS NULL THEN 30 ELSE 40 END,
      transaction_timestamp(), transaction_timestamp(),
      jsonb_build_object('before',before_config,'after',after_config), p_confirmation_key);
  END IF;
  PERFORM itam.intake_assert_projection(fact.asset_id);
  RETURN QUERY SELECT fact.capture_id, winner.capture_id, attribute_id;
END
$$;
-- >>> end C35b

INSERT INTO migration (number, name) VALUES (24, 'operational_inventory');
COMMIT;
