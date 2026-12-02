-- M23 — intake-compatibility. Assembled by ops/assemble-wave.py from C13b; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C13b — verbatim from specs/001-itam-phase1/components/C13b.md
-- C13b: transaction compatibility only; no business seed, backfill or route.
ALTER TABLE itam.document ALTER COLUMN uploaded_by_actor_id DROP NOT NULL;
ALTER TABLE itam.document ADD COLUMN uploaded_by_person_id TEXT NULL
  REFERENCES itam.people_employee(person_id);
ALTER TABLE itam.document ADD CONSTRAINT document_actor_pair CHECK (
  (uploaded_by_actor_id IS NOT NULL) <> (uploaded_by_person_id IS NOT NULL));
ALTER TABLE itam.coverage ALTER COLUMN confirmed_by_actor_id DROP NOT NULL;
ALTER TABLE itam.coverage ADD COLUMN confirmed_by_person_id TEXT NULL
  REFERENCES itam.people_employee(person_id);
ALTER TABLE itam.coverage ADD CONSTRAINT coverage_actor_pair CHECK (
  (confirmed_by_actor_id IS NOT NULL) <> (confirmed_by_person_id IS NOT NULL));

CREATE FUNCTION itam.intake_evidence_human() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, itam, pg_temp AS $$
DECLARE
  person_id TEXT;
  legacy_actor UUID;
BEGIN
  IF TG_TABLE_SCHEMA <> 'itam' OR TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'intake evidence trigger used outside its owning tables';
  END IF;
  CASE TG_TABLE_NAME
    WHEN 'document' THEN
      person_id := NEW.uploaded_by_person_id;
      legacy_actor := NEW.uploaded_by_actor_id;
    WHEN 'coverage' THEN
      person_id := NEW.confirmed_by_person_id;
      legacy_actor := NEW.confirmed_by_actor_id;
    ELSE RAISE EXCEPTION 'intake evidence trigger used outside its owning tables';
  END CASE;
  IF legacy_actor IS NOT NULL OR person_id IS NULL OR person_id !~ '[^[:space:]]' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_evidence_human',
      MESSAGE = 'new evidence requires an explicit human person ID, never a legacy UUID';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER document_new_human BEFORE INSERT ON itam.document
  FOR EACH ROW EXECUTE FUNCTION itam.intake_evidence_human();
CREATE TRIGGER coverage_new_human BEFORE INSERT ON itam.coverage
  FOR EACH ROW EXECUTE FUNCTION itam.intake_evidence_human();

CREATE OR REPLACE FUNCTION itam.coverage_update_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, itam, pg_temp AS $$
BEGIN
  IF OLD.valid_to IS NOT NULL THEN
    RAISE EXCEPTION 'itam.coverage row % is already closed: a closed row is never reopened or edited', OLD.coverage_id;
  END IF;
  IF NEW.valid_to IS NULL THEN
    RAISE EXCEPTION 'itam.coverage.valid_to may be stamped, never unstamped (C6)';
  END IF;
  IF to_jsonb(NEW) - 'valid_to' IS DISTINCT FROM to_jsonb(OLD) - 'valid_to' THEN
    RAISE EXCEPTION 'the one sanctioned UPDATE on itam.coverage is stamping valid_to; no other column is ever touched';
  END IF;
  RETURN NEW;
END
$$;
REVOKE UPDATE ON itam.coverage FROM PUBLIC, itam_app;
GRANT UPDATE (valid_to) ON itam.coverage TO itam_app;

-- Non-NULL means attribute history, never a custody transition or loan event.
ALTER TABLE itam.movement ADD COLUMN intake_confirmation_key UUID NULL;
ALTER TABLE itam.movement ADD CONSTRAINT movement_intake_operation_fk
  FOREIGN KEY (intake_confirmation_key, asset_id, actor_id)
  REFERENCES itam.intake_confirmation(idempotency_key, asset_id, confirmed_by_actor_id)
  DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE itam.movement ADD CONSTRAINT movement_intake_once UNIQUE (intake_confirmation_key);
ALTER TABLE itam.movement ADD CONSTRAINT movement_intake_shape CHECK (
  intake_confirmation_key IS NULL OR ((
    actor_kind_code = 10 AND origin_system_code = 10
    AND ((action_code = 140 AND movement_kind_code = 30)
      OR (action_code = 90 AND movement_kind_code = 40))
    AND from_state_code IS NOT NULL AND from_state_code = to_state_code
    AND event_at IS NOT NULL AND isfinite(event_at) AND event_at = recorded_at
    AND loaner_return_by IS NULL AND corrects_movement_id IS NULL
    AND trigger_code IS NULL AND external_id IS NULL AND record_hash IS NULL
    AND jsonb_typeof(attribute_delta) = 'object'
    AND attribute_delta ?& ARRAY['before','after']
    AND attribute_delta - ARRAY['before','after'] = '{}'::jsonb
    AND jsonb_typeof(attribute_delta->'before') = 'object'
    AND jsonb_typeof(attribute_delta->'after') = 'object'
    AND attribute_delta->'before' <> attribute_delta->'after'
  ) IS TRUE));
REVOKE INSERT ON itam.movement FROM PUBLIC, itam_app;

CREATE FUNCTION itam.intake_attribute_receipt_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, itam, pg_temp AS $$
DECLARE
  operation_key UUID;
  operation itam.intake_confirmation%ROWTYPE;
BEGIN
  IF TG_TABLE_NAME = 'movement' THEN
    operation_key := NEW.intake_confirmation_key;
  ELSE
    operation_key := NEW.idempotency_key;
  END IF;
  SELECT * INTO operation FROM itam.intake_confirmation WHERE idempotency_key = operation_key;
  IF NOT FOUND OR EXISTS (
    SELECT 1 FROM itam.movement m WHERE m.intake_confirmation_key = operation_key
      AND (NOT (operation.receipt->'movement_ids' ? m.movement_id::text)
        OR (m.action_code = 90) <> (operation.request_payload->>'operation' = 'correct_capture'))
  ) OR EXISTS (
    SELECT 1 FROM jsonb_array_elements_text(operation.receipt->'movement_ids') AS item(id)
    JOIN itam.movement m ON m.movement_id = id::uuid
    WHERE m.intake_confirmation_key IS NOT NULL AND m.intake_confirmation_key <> operation_key
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_attribute_receipt',
      MESSAGE = 'attribute movement must belong to and be included in its complete operation receipt';
  END IF;
  RETURN NULL;
END
$$;
CREATE CONSTRAINT TRIGGER movement_intake_receipt AFTER INSERT ON itam.movement
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.intake_confirmation_key IS NOT NULL)
  EXECUTE FUNCTION itam.intake_attribute_receipt_guard();
CREATE CONSTRAINT TRIGGER confirmation_attribute_receipt AFTER INSERT ON itam.intake_confirmation
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION itam.intake_attribute_receipt_guard();

CREATE FUNCTION itam.intake_custody_pointer_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, itam, pg_temp AS $$
BEGIN
  -- These FKs are immediate: require a visible custody row, not an unseen target
  -- that could acquire its attribute discriminator while the FK waits.
  IF NOT EXISTS (SELECT 1 FROM itam.movement m
    WHERE m.movement_id = NEW.as_of_movement_id AND m.intake_confirmation_key IS NULL) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_custody_pointer',
      MESSAGE = 'custody pointers and replay checkpoints require an existing custody event';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER custody_no_attribute_pointer BEFORE INSERT OR UPDATE ON itam.asset_current_state
  FOR EACH ROW EXECUTE FUNCTION itam.intake_custody_pointer_guard();
CREATE TRIGGER replay_no_attribute_pointer BEFORE INSERT OR UPDATE ON itam.projection_replay_checkpoint
  FOR EACH ROW EXECUTE FUNCTION itam.intake_custody_pointer_guard();

-- Preserve the M10 implementation/API; put shared locking ahead of its row locks.
ALTER FUNCTION itam.applyMovement(uuid,smallint,smallint,smallint,smallint,text,uuid,
  smallint,text,smallint,smallint,timestamptz,jsonb,uuid,smallint,date,text,text)
  RENAME TO applymovement_custody_private;
ALTER FUNCTION itam.applymovement_custody_private(uuid,smallint,smallint,smallint,smallint,text,uuid,
  smallint,text,smallint,smallint,timestamptz,jsonb,uuid,smallint,date,text,text)
  SET search_path = pg_catalog, itam, pg_temp;
REVOKE ALL ON FUNCTION itam.applymovement_custody_private(uuid,smallint,smallint,smallint,smallint,text,uuid,
  smallint,text,smallint,smallint,timestamptz,jsonb,uuid,smallint,date,text,text) FROM PUBLIC, itam_app;
CREATE FUNCTION itam.applyMovement(
  p_asset_id UUID, p_from_state_code SMALLINT, p_to_state_code SMALLINT, p_action_code SMALLINT,
  p_custodian_kind_code SMALLINT, p_custodian_person_id TEXT, p_custodian_location_id UUID,
  p_actor_kind_code SMALLINT, p_actor_id TEXT, p_origin_system_code SMALLINT,
  p_movement_kind_code SMALLINT, p_event_at TIMESTAMPTZ, p_attribute_delta JSONB,
  p_corrects_movement_id UUID DEFAULT NULL, p_trigger_code SMALLINT DEFAULT NULL,
  p_loaner_return_by DATE DEFAULT NULL, p_external_id TEXT DEFAULT NULL, p_record_hash TEXT DEFAULT NULL
) RETURNS TABLE (movement_id UUID, state_code SMALLINT, state_alias TEXT, as_of_movement_id UUID)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, itam, pg_temp AS $$
BEGIN
  IF p_asset_id IS NULL THEN RAISE EXCEPTION 'AssetMissingRefusedError'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('portal-custody:' || p_asset_id::text, 0));
  IF p_from_state_code IS NULL AND EXISTS (
    SELECT 1 FROM itam.asset_current_state WHERE asset_id = p_asset_id
  ) THEN
    RAISE EXCEPTION 'IllegalTransitionRefusedError';
  END IF;
  RETURN QUERY SELECT * FROM itam.applymovement_custody_private(
    p_asset_id,p_from_state_code,p_to_state_code,p_action_code,p_custodian_kind_code,
    p_custodian_person_id,p_custodian_location_id,p_actor_kind_code,p_actor_id,p_origin_system_code,
    p_movement_kind_code,p_event_at,p_attribute_delta,p_corrects_movement_id,p_trigger_code,
    p_loaner_return_by,p_external_id,p_record_hash);
END
$$;

CREATE OR REPLACE FUNCTION itam.intake_before_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, itam, pg_temp AS $$
BEGIN
  IF TG_TABLE_SCHEMA <> 'itam' OR TG_TABLE_NAME NOT IN ('intake_capture','intake_confirmation')
     OR TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'intake capture trigger used outside its owning tables';
  END IF;
  NEW.recorded_at := transaction_timestamp();
  IF TG_TABLE_NAME = 'intake_capture' THEN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
      RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_transaction_isolation',
        MESSAGE = 'capture writes require READ COMMITTED for fresh reads after asset locking';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('portal-custody:' || NEW.asset_id::text, 0));
    PERFORM 1 FROM itam.asset WHERE asset_id = NEW.asset_id FOR UPDATE;
    IF NEW.is_reversal THEN NEW.event_at := NEW.recorded_at; END IF;
  END IF;
  RETURN NEW;
END
$$;

-- Registration must wait for a serial repair before creating a unique-index
-- entry; waiting only in the later intake lock would invert those two locks.
CREATE FUNCTION itam.intake_asset_insert_lock() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, itam, pg_temp AS $$
DECLARE
  serial TEXT;
BEGIN
  IF TG_TABLE_SCHEMA <> 'itam' OR TG_TABLE_NAME <> 'asset' OR TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'intake asset lock trigger used outside its owning table';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('portal-custody:' || NEW.asset_id::text, 0));
  serial := itam.normalise_serial(NEW.serial_number);
  IF serial IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('intake-serial:' || serial, 0));
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER asset_intake_insert_lock BEFORE INSERT ON itam.asset
  FOR EACH ROW EXECUTE FUNCTION itam.intake_asset_insert_lock();

CREATE FUNCTION itam.intake_lock_asset(
  p_asset_id UUID, p_expected_serial TEXT, p_expected_capture_id UUID,
  p_expected_movement_id UUID, p_proposed_serial TEXT
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, itam, pg_temp AS $$
DECLARE
  locked_asset itam.asset%ROWTYPE;
  custody_id UUID;
  serial TEXT;
BEGIN
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_transaction_isolation',
      MESSAGE = 'intake writers require READ COMMITTED';
  END IF;
  IF p_asset_id IS NULL OR p_expected_serial IS NULL OR p_proposed_serial IS NULL
     OR length(p_expected_serial) NOT BETWEEN 1 AND 100 OR length(p_proposed_serial) NOT BETWEEN 1 AND 100
     OR p_expected_serial IS DISTINCT FROM itam.normalise_serial(p_expected_serial)
     OR p_proposed_serial IS DISTINCT FROM itam.normalise_serial(p_proposed_serial) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_serial_input',
      MESSAGE = 'intake lock requires an asset and canonical nonblank expected/proposed serials';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('portal-custody:' || p_asset_id::text, 0));
  FOR serial IN SELECT DISTINCT value FROM unnest(ARRAY[p_expected_serial,p_proposed_serial]) AS item(value)
    ORDER BY value LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended('intake-serial:' || serial, 0));
  END LOOP;
  SELECT * INTO locked_asset FROM itam.asset WHERE asset_id = p_asset_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'AssetMissingRefusedError'; END IF;
  IF NOT locked_asset.active OR locked_asset.merged_into_id IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_active_asset',
      MESSAGE = 'intake requires an active unmerged asset';
  END IF;
  SELECT as_of_movement_id INTO custody_id FROM itam.asset_current_state
    WHERE asset_id = p_asset_id FOR UPDATE;
  IF itam.normalise_serial(locked_asset.serial_number) IS DISTINCT FROM p_expected_serial
     OR locked_asset.current_capture_id IS DISTINCT FROM p_expected_capture_id
     OR custody_id IS DISTINCT FROM p_expected_movement_id THEN
    RAISE EXCEPTION USING ERRCODE = '23514', CONSTRAINT = 'intake_expected_version',
      MESSAGE = 'asset serial, capture or custody version changed';
  END IF;
  IF EXISTS (SELECT 1 FROM itam.asset a WHERE a.asset_id <> p_asset_id
    AND itam.normalise_serial(a.serial_number) = p_proposed_serial) THEN
    RAISE EXCEPTION USING ERRCODE = '23505', CONSTRAINT = 'asset_serial_uq',
      MESSAGE = 'DuplicateSerialRefusedError';
  END IF;
END
$$;

CREATE FUNCTION itam.intake_project_capture(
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
  IF NOT FOUND THEN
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
  IF before_config IS DISTINCT FROM after_config THEN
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

REVOKE ALL ON FUNCTION itam.intake_evidence_human(), itam.coverage_update_guard(),
  itam.intake_attribute_receipt_guard(), itam.intake_custody_pointer_guard(), itam.intake_before_insert(),
  itam.intake_asset_insert_lock(),
  itam.intake_lock_asset(uuid,text,uuid,uuid,text), itam.intake_project_capture(uuid,text,uuid,uuid)
  FROM PUBLIC, itam_app;
REVOKE ALL ON FUNCTION itam.applyMovement(uuid,smallint,smallint,smallint,smallint,text,uuid,
  smallint,text,smallint,smallint,timestamptz,jsonb,uuid,smallint,date,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION itam.applyMovement(uuid,smallint,smallint,smallint,smallint,text,uuid,
  smallint,text,smallint,smallint,timestamptz,jsonb,uuid,smallint,date,text,text),
  itam.intake_lock_asset(uuid,text,uuid,uuid,text), itam.intake_project_capture(uuid,text,uuid,uuid) TO itam_app;
-- >>> end C13b

INSERT INTO migration (number, name) VALUES (23, 'intake_compatibility');
COMMIT;
