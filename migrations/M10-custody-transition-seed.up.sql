-- M10 — custody-transition-seed. Assembled by ops/assemble-wave.py from C3b, C8a; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C3b — verbatim from specs/001-itam-phase1/components/C3b.md
-- M10 — the custody transition seed (R33). lld-sections/14-transitions.md
-- § "The custody set — flow 01": 23 rows, each edge cited there to its source.
-- Same shape and vocabulary as M03's flow-02 rows. Stored integers are plain
-- (110), written four-digit (0110) per 0.1z. actor_role words are M03's own:
-- 'IT' and 'system'. Guards carry the contract's wording where one binds.

INSERT INTO state_transition (domain_code, from_state_code, to_state_code, actor_role, guard) VALUES
  -- out of Available (0110) — the diagram's fan-out
  ('custody', 110, 120, 'IT',     'issue to person; S10 single, S9 bulk'),
  ('custody', 110, 130, 'IT',     'issue to location'),
  ('custody', 110, 140, 'IT',     'into loaner pool; loaner attributes per 0.1a'),
  ('custody', 110, 160, 'IT',     'reserve against a named joiner'),
  ('custody', 110, 170, 'IT',     'dispatch inter-city; courier reference on the movement'),
  -- out of Issued to person (0120)
  ('custody', 120, 190, 'IT',     'return lands in inspection, never directly in stock'),
  ('custody', 120, 140, 'IT',     'loan return to pool; kind loan-return'),
  ('custody', 120, 170, 'IT',     'dispatch while held'),
  ('custody', 120, 180, 'system', 'automatic on the leaver signal; reversible, per 2.7'),
  -- out of Issued to location (0130)
  ('custody', 130, 190, 'IT',     'return lands in inspection'),
  ('custody', 130, 170, 'IT',     'dispatch while held'),
  -- out of Loaner pool (0140)
  ('custody', 140, 120, 'IT',     'loan issue; kind loan; loaner_return_by on the movement'),
  ('custody', 140, 120, 'system', 'auto-issue on approval, per 2.7'),
  ('custody', 140, 170, 'IT',     'pool stock dispatched inter-city'),
  -- out of Reserved (0160)
  ('custody', 160, 120, 'IT',     'issue on day one'),
  ('custody', 160, 170, 'IT',     'ship ahead of the joiner'),
  -- out of In Transit (0170)
  ('custody', 170, 110, 'IT',     'receive into destination stock'),
  ('custody', 170, 130, 'IT',     'receive at office or ServiceHub'),
  ('custody', 170, 150, 'IT',     'arrival at repair vendor'),
  -- out of In repair (0150)
  ('custody', 150, 190, 'IT',     'repair done; inspect before anything else'),
  -- out of Pending Inspection (0190)
  ('custody', 190, 110, 'IT',     'no re-issue until wiped; the three gates bind here'),
  ('custody', 190, 150, 'IT',     'inspection says repair'),
  -- out of Pending Retrieval (0180)
  ('custody', 180, 190, 'IT',     'device recovered; into inspection and wipe');

-- The seed defends its own count and its own closed world, as M03 does.
DO $$
DECLARE n integer;
BEGIN
    SELECT count(*) INTO n FROM state_transition WHERE domain_code = 'custody';
    IF n <> 23 THEN
        RAISE EXCEPTION 'M10: expected 23 custody rows, found %', n;
    END IF;
    SELECT count(*) INTO n FROM state_transition
        WHERE domain_code = 'custody'
          AND (from_state_code NOT BETWEEN 101 AND 199 OR to_state_code NOT BETWEEN 101 AND 199);
    IF n <> 0 THEN
        RAISE EXCEPTION 'M10: a custody row leaves the flow-01 band';
    END IF;
    SELECT count(*) INTO n FROM state_transition
        WHERE domain_code = 'custody' AND from_state_code = 120 AND to_state_code = 110;
    IF n <> 0 THEN
        RAISE EXCEPTION 'M10: 0120 -> 0110 is illegal by omission; returns go through inspection';
    END IF;
END $$;
-- >>> end C3b

-- <<< partition C8a — verbatim from specs/001-itam-phase1/components/C8a.md
-- C8a (R33): applyMovement re-issued with the birth branch. Verbatim from the
-- applied M04 function except the transition check, which now distinguishes a
-- first movement. See the component spec for why the table cannot carry birth.
CREATE OR REPLACE FUNCTION applyMovement(
  p_asset_id UUID,
  p_from_state_code SMALLINT,
  p_to_state_code SMALLINT,
  p_action_code SMALLINT,
  p_custodian_kind_code SMALLINT,
  p_custodian_person_id TEXT,
  p_custodian_location_id UUID,
  p_actor_kind_code SMALLINT,
  p_actor_id TEXT,
  p_origin_system_code SMALLINT,
  p_movement_kind_code SMALLINT,
  p_event_at TIMESTAMPTZ,
  p_attribute_delta JSONB,
  p_corrects_movement_id UUID DEFAULT NULL,
  p_trigger_code SMALLINT DEFAULT NULL,
  p_loaner_return_by DATE DEFAULT NULL,
  p_external_id TEXT DEFAULT NULL,
  p_record_hash TEXT DEFAULT NULL
)
RETURNS TABLE (
  movement_id UUID,
  state_code SMALLINT,
  state_alias TEXT,
  as_of_movement_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current asset_current_state%ROWTYPE;
  v_inserted_movement_id UUID;
  v_existing movement%ROWTYPE;
  v_transition_ok BOOLEAN;
  v_actor_role TEXT;
BEGIN
  IF p_asset_id IS NULL THEN
    RAISE EXCEPTION 'AssetMissingRefusedError';
  END IF;

  IF p_to_state_code NOT BETWEEN 101 AND 199 THEN
    RAISE EXCEPTION 'IllegalTransitionRefusedError';
  END IF;

  IF p_from_state_code IS NOT NULL AND p_from_state_code NOT BETWEEN 101 AND 199 THEN
    RAISE EXCEPTION 'IllegalTransitionRefusedError';
  END IF;

  IF p_custodian_kind_code = 10 THEN
    IF p_custodian_person_id IS NULL OR p_custodian_location_id IS NOT NULL THEN
      RAISE EXCEPTION 'DeadCustodianRefusedError';
    END IF;
    IF NOT EXISTS (
      SELECT 1
      FROM people_employee
      WHERE person_id = p_custodian_person_id
        AND status IN ('active', 'pending')
    ) THEN
      RAISE EXCEPTION 'DeadCustodianRefusedError';
    END IF;
  ELSIF p_custodian_kind_code = 20 THEN
    IF p_custodian_location_id IS NULL OR p_custodian_person_id IS NOT NULL THEN
      RAISE EXCEPTION 'DeadCustodianRefusedError';
    END IF;
  ELSE
    RAISE EXCEPTION 'DeadCustodianRefusedError';
  END IF;

  IF p_actor_kind_code NOT IN (10, 20) THEN
    RAISE EXCEPTION 'ActorMissingError';
  END IF;

  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'ActorMissingError';
  END IF;

  IF p_actor_kind_code = 20
     AND p_action_code = 80 THEN
    RAISE EXCEPTION 'ServiceActorOnWipeRefusedError';
  END IF;

  IF p_origin_system_code <> 40
     AND p_event_at IS NULL THEN
    RAISE EXCEPTION 'EventAtMissingRefusedError';
  END IF;

  IF p_origin_system_code IN (20, 30, 50)
     AND (p_external_id IS NULL OR p_record_hash IS NULL) THEN
    RAISE EXCEPTION 'ExternalIdMissingRefusedError';
  END IF;

  SELECT *
  INTO v_current
  FROM asset_current_state
  WHERE asset_id = p_asset_id
  FOR UPDATE;

  IF NOT FOUND THEN
    IF p_from_state_code IS NOT NULL THEN
      RAISE EXCEPTION 'IllegalTransitionRefusedError';
    END IF;
  ELSIF v_current.state_code <> p_from_state_code THEN
    RAISE EXCEPTION 'IllegalTransitionRefusedError';
  END IF;

  -- C8a: the function receives an actor KIND (10 Human / 20 Service identity),
  -- the transition table stores an actor ROLE ('IT' / 'system'). Resolving kind
  -- through code_alias yields 'Human', which matches no seeded row -- proved by
  -- probe: a legal 0110 -> 0120 issue was refused. The mapping below is citable,
  -- not invented: every custody-writing screen (S9, S10, S17, S18, S19) is an IT
  -- surface (SCREEN-LIST § 3b), so a human actor on a custody movement acts as
  -- IT; the only non-human custody actors are the two automatic edges, seeded
  -- 'system' (registry-and-movement.md § 2.7). A finer role model is the
  -- authorization layer's, not this function's.
  v_actor_role := CASE p_actor_kind_code WHEN 10 THEN 'IT' WHEN 20 THEN 'system' END;

  IF p_from_state_code IS NULL THEN
    -- Birth (C8a, R33). The transition table cannot carry this edge: its PRIMARY KEY
    -- includes from_state_code, so a NULL-from row is structurally impossible, and
    -- the lookup below matches nothing for a first movement -- proved by executing:
    -- every birth raised IllegalTransitionRefusedError and no asset could ever enter
    -- the machine. The lifecycle draws exactly one entry, "Delivered and captured ->
    -- Available" (LIFECYCLES.md, the F lifecycle), so birth is legal into 0110 alone.
    IF p_to_state_code <> 110 THEN
      RAISE EXCEPTION 'IllegalTransitionRefusedError';
    END IF;
  ELSE
    SELECT true
    INTO v_transition_ok
    FROM state_transition
    WHERE domain_code = 'custody'
      AND from_state_code = p_from_state_code
      AND to_state_code = p_to_state_code
      AND actor_role = v_actor_role
    LIMIT 1;

    IF COALESCE(v_transition_ok, false) IS NOT TRUE THEN
      RAISE EXCEPTION 'IllegalTransitionRefusedError';
    END IF;
  END IF;

  IF p_external_id IS NOT NULL THEN
    SELECT *
    INTO v_existing
    FROM movement
    WHERE origin_system_code = p_origin_system_code
      AND external_id = p_external_id;

    IF FOUND THEN
      IF v_existing.record_hash = p_record_hash THEN
        movement_id := v_existing.movement_id;
        state_code := v_current.state_code;
        SELECT alias
        INTO state_alias
        FROM code_alias
        WHERE vocabulary = 'custody_state'
          AND code = v_current.state_code;
        as_of_movement_id := v_current.as_of_movement_id;
        RETURN NEXT;
        RETURN;
      END IF;

      RAISE EXCEPTION 'ExternalCorrectionRequiredRefusedError';
    END IF;
  END IF;

  v_inserted_movement_id := gen_random_uuid();

  INSERT INTO movement (
    movement_id,
    asset_id,
    from_state_code,
    to_state_code,
    action_code,
    custodian_kind_code,
    custodian_person_id,
    custodian_location_id,
    actor_kind_code,
    actor_id,
    origin_system_code,
    movement_kind_code,
    event_at,
    recorded_at,
    loaner_return_by,
    attribute_delta,
    corrects_movement_id,
    trigger_code,
    external_id,
    record_hash
  ) VALUES (
    v_inserted_movement_id,
    p_asset_id,
    p_from_state_code,
    p_to_state_code,
    p_action_code,
    p_custodian_kind_code,
    p_custodian_person_id,
    p_custodian_location_id,
    p_actor_kind_code,
    p_actor_id,
    p_origin_system_code,
    p_movement_kind_code,
    p_event_at,
    now(),
    p_loaner_return_by,
    p_attribute_delta,
    p_corrects_movement_id,
    p_trigger_code,
    p_external_id,
    p_record_hash
  )
  ON CONFLICT (origin_system_code, external_id) WHERE external_id IS NOT NULL
  DO NOTHING;

  IF NOT FOUND THEN
    SELECT *
    INTO v_existing
    FROM movement
    WHERE origin_system_code = p_origin_system_code
      AND external_id = p_external_id;

    movement_id := v_existing.movement_id;
    state_code := v_current.state_code;
    SELECT alias
    INTO state_alias
    FROM code_alias
    WHERE vocabulary = 'custody_state'
      AND code = v_current.state_code;
    as_of_movement_id := v_current.as_of_movement_id;
    RETURN NEXT;
    RETURN;
  END IF;

  INSERT INTO asset_current_state (
    asset_id,
    state_code,
    custodian_kind_code,
    custodian_person_id,
    custodian_location_id,
    as_of_movement_id,
    updated_at
  ) VALUES (
    p_asset_id,
    p_to_state_code,
    p_custodian_kind_code,
    p_custodian_person_id,
    p_custodian_location_id,
    v_inserted_movement_id,
    now()
  )
  ON CONFLICT (asset_id) DO UPDATE
  SET state_code = EXCLUDED.state_code,
      custodian_kind_code = EXCLUDED.custodian_kind_code,
      custodian_person_id = EXCLUDED.custodian_person_id,
      custodian_location_id = EXCLUDED.custodian_location_id,
      as_of_movement_id = EXCLUDED.as_of_movement_id,
      updated_at = EXCLUDED.updated_at
  WHERE asset_current_state.as_of_movement_id = v_current.as_of_movement_id
     OR v_current.as_of_movement_id IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'IllegalTransitionRefusedError';
  END IF;

  movement_id := v_inserted_movement_id;
  state_code := p_to_state_code;
  SELECT alias
  INTO state_alias
  FROM code_alias
  WHERE vocabulary = 'custody_state'
    AND code = p_to_state_code;
  as_of_movement_id := v_inserted_movement_id;
  RETURN NEXT;
END
$$;
-- >>> end C8a

INSERT INTO migration (number, name) VALUES (10, 'custody_transition_seed');
COMMIT;
