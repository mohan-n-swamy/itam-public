-- M04 — spine. Assembled by ops/assemble-wave.py from C1a, C4a, C7, C8; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C1a — verbatim from specs/001-itam-phase1/components/C1a.md
-- C1a — application role itam_app, the first partition of M04.
-- Closes lld-sections/16-migrations.md lines 149-153 ("gap 2": C4/C7/C8/C18
-- all REVOKE/GRANT against itam_app; no CREATE ROLE exists anywhere in the
-- pack). Mohan named the role and decided non-superuser; nothing else here
-- is a new decision — every table-specific privilege (INSERT-only on
-- movement, SELECT-only on asset_current_state, UPDATE on coverage, and so
-- on) stays coded inline in that table's own migration, per components/C4.md,
-- C7.md, C8.md, C18.md, and per the instruction components/C10.md:140-145
-- and components/C12.md:135-141 already give "the grant layer" for the
-- tables that follow. This partition sets only the floor those files narrow.
--
-- NEEDS_LIVE_WIRE: itam_app's credential. No source in this pack names a
-- password, a cert-auth path, or a secret-store binding — G-12a forbids a
-- build-inlined per-environment value, so none is set here. The role is
-- created LOGIN with no password; ops sets one out-of-band
-- (ALTER ROLE itam_app WITH PASSWORD '...'), never inside a migration file,
-- before any service connects as this role.

-- Amendment 2026-08-24 (C1a-1): created only if absent, because a role is
-- CLUSTER-scoped while a migration is database-scoped. Postgres has no
-- CREATE ROLE IF NOT EXISTS, and the two scopes collide in practice: applying
-- this wave to a scratch database creates itam_app for the whole cluster, and
-- dropping that scratch database does not remove it. The next apply -- to the
-- real database, in the same cluster -- then fails with "role itam_app already
-- exists" and rolls the whole wave back. Found exactly that way: M04 applied
-- cleanly to a scratch database, the scratch database was dropped, and the live
-- apply aborted on the role that outlived it.
--
-- This is the one statement in the pack that is idempotent by necessity rather
-- than by preference. It does NOT weaken the append-only convention: the wave
-- still registers once, and re-running the wave still fails on its register row.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'itam_app') THEN
    CREATE ROLE itam_app WITH
      LOGIN
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE
      NOINHERIT
      NOREPLICATION;
  END IF;
END
$$;

-- Connective tissue: not itself a privilege any component's REVOKE narrows,
-- but every one of those REVOKEs is meaningless without it. GRANT CONNECT
-- and GRANT USAGE are the minimum for the role to reach the itam schema at
-- all; nothing here reaches into a single table.
GRANT CONNECT ON DATABASE itam TO itam_app;
GRANT USAGE ON SCHEMA itam TO itam_app;

-- The schema-wide floor for every table this pack has not yet migrated.
-- components/C12.md:135-141 states the exception in words ("unlike a log
-- table, coverage KEEPS its UPDATE privilege" — implying every other table
-- does not keep it by default) and components/C10.md:140-145 states the
-- floor directly ("INSERT and SELECT only ... never UPDATE, DELETE or
-- TRUNCATE"). SELECT + INSERT, nothing more, on every table role itam
-- creates in schema itam from this point forward. A table that needs UPDATE
-- (coverage) grants it in its own migration; a table that needs no app
-- write at all (asset_current_state, a pure projection) revokes INSERT
-- there instead — both already do, in C12 and C7/C8 respectively.
ALTER DEFAULT PRIVILEGES FOR ROLE itam IN SCHEMA itam
  GRANT SELECT, INSERT ON TABLES TO itam_app;

-- Sequence-backed PKs (e.g. people_event_outcome.outcome_row_id BIGSERIAL,
-- C4.md:203) need USAGE+SELECT on their sequence to INSERT at all; SELECT
-- alone on the sequence is never enough to advance it.
ALTER DEFAULT PRIVILEGES FOR ROLE itam IN SCHEMA itam
  GRANT USAGE, SELECT ON SEQUENCES TO itam_app;

-- Deliberately absent: no default-privilege grant on FUNCTIONS. Postgres
-- already defaults EXECUTE to PUBLIC on a new function; components/C8.md
-- (313-316) already codes the pattern every function must follow —
-- REVOKE ALL ... FROM PUBLIC, then GRANT EXECUTE ... TO itam_app, at that
-- function's own site. A default-privilege EXECUTE grant here would hand
-- itam_app (and, until each function revokes PUBLIC, everyone) blanket
-- EXECUTE on every function this pack ever adds — broader than any source
-- asks for.
-- >>> end C1a

-- <<< partition C4a — verbatim from specs/001-itam-phase1/components/C4a.md
CREATE TABLE people_employee (
  person_id             TEXT PRIMARY KEY,
  hrms_employee_id TEXT NOT NULL,
  first_name            TEXT NOT NULL,
  last_name             TEXT NOT NULL,
  company_email         TEXT NULL,
  status                TEXT NOT NULL CHECK (status IN ('active','pending','missing','exited')),
  employee_status       TEXT NULL,
  absent_syncs          INTEGER NOT NULL DEFAULT 0,
  date_of_joining       DATE NULL,
  date_of_exit          DATE NULL,
  departments_hierarchy TEXT NULL,
  sub_function          TEXT NULL,
  designation           TEXT NULL,
  office_city           TEXT NULL,
  office_state          TEXT NULL,
  manager_hrms_id  TEXT NULL,
  l2_manager_employee_id TEXT NULL,
  hod_employee_id       TEXT NULL
);

CREATE INDEX people_status_ix ON people_employee (status);
CREATE INDEX people_email_ix ON people_employee (company_email) WHERE company_email IS NOT NULL;
CREATE INDEX people_exit_ix  ON people_employee (date_of_exit) WHERE date_of_exit IS NOT NULL;

CREATE TABLE people_movement_event (
  event_id    UUID   PRIMARY KEY,
  person_id   TEXT   NOT NULL REFERENCES people_employee(person_id),
  event_type  TEXT   NOT NULL CHECK (event_type IN
    ('joiner','leaver','manager_change','dept_change','designation_change','location_change','scope_change')),
  payload     JSONB  NOT NULL,
  detected_at timestamptz NOT NULL
);

CREATE TABLE external_identity (
  person_id    TEXT   NOT NULL REFERENCES people_employee(person_id),
  system_code  SMALLINT NOT NULL,
  external_id  TEXT   NOT NULL,
  valid_from   timestamptz NOT NULL,
  valid_to     timestamptz NULL,
  PRIMARY KEY (person_id, system_code, valid_from)
);
CREATE INDEX external_identity_open_ix ON external_identity (person_id, system_code)
  WHERE valid_to IS NULL;

CREATE TABLE people_event_consumed (
  event_id          UUID PRIMARY KEY REFERENCES people_movement_event(event_id),
  person_id         TEXT NOT NULL,
  event_type        TEXT NOT NULL,
  leaver_source_code SMALLINT NULL,
  detected_at       timestamptz NOT NULL,
  consumed_at       timestamptz NOT NULL DEFAULT now()
);
REVOKE UPDATE, DELETE ON people_event_consumed FROM itam_app;

CREATE TABLE people_event_outcome (
  outcome_row_id BIGSERIAL PRIMARY KEY,
  event_id       UUID NOT NULL REFERENCES people_movement_event(event_id),
  outcome_code   SMALLINT NOT NULL,
  recorded_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX people_event_outcome_ix ON people_event_outcome (event_id, recorded_at, outcome_row_id);

CREATE TABLE sync_state (
  source          TEXT PRIMARY KEY,
  last_synced_at  timestamptz NULL,
  status          TEXT NULL,
  error           TEXT NULL,
  records_synced  INTEGER NULL
);
-- >>> end C4a

-- <<< partition C7 — verbatim from specs/001-itam-phase1/components/C7.md
-- M04 — spine tables + asset-registry substrate.
-- Sources: lld.md § "Core tables: the spine"; design/services/registry-and-movement.md
-- §§ 0.1, 0.1z, 0.3, 1.1-1.7, 2.1-2.3; lld-services.md § asset-registry.
-- State codes are flow 01, stored as plain integers: 0110 is stored as 110.
-- Money is absent by contract. Instants are UTC timestamptz. History is append-only.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE FUNCTION itam.normalise_serial(p_serial text) RETURNS text
LANGUAGE sql
IMMUTABLE
RETURNS NULL ON NULL INPUT
AS $$
  SELECT NULLIF(regexp_replace(upper(trim(p_serial)), '[^A-Z0-9]', '', 'g'), '')
$$;

CREATE TABLE itam.asset (
  asset_id         UUID   PRIMARY KEY DEFAULT gen_random_uuid(),
  serial_number    TEXT   NULL,
  asset_tag        TEXT   NULL,

  asset_class_code SMALLINT NOT NULL,
  person_issuable  BOOLEAN  NOT NULL,
  location_bound   BOOLEAN  NOT NULL,
  data_bearing     BOOLEAN  NOT NULL,

  vendor_or_seller TEXT    NULL,
  invoice_number   TEXT    NULL,
  po_reference     TEXT    NULL,
  purchase_date    DATE    NULL,
  warranty_until   DATE    NULL,
  applecare_until  DATE    NULL,
  insurance_until  DATE    NULL,

  cpu              TEXT    NULL,
  ram              TEXT    NULL,
  disk             TEXT    NULL,
  os               TEXT    NULL,
  model            TEXT    NULL,
  config_source_code SMALLINT NULL,
  config_captured_at  timestamptz NULL,

  merged_into_id   UUID    NULL REFERENCES itam.asset(asset_id),
  active           BOOLEAN NOT NULL DEFAULT true,

  created_at       timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT config_dated CHECK (
    (cpu IS NULL AND ram IS NULL AND disk IS NULL AND os IS NULL
     AND model IS NULL AND config_captured_at IS NULL AND config_source_code IS NULL)
    OR (config_captured_at IS NOT NULL AND config_source_code IS NOT NULL)
  )
);

CREATE UNIQUE INDEX asset_serial_uq ON itam.asset (itam.normalise_serial(serial_number))
  WHERE serial_number IS NOT NULL;
CREATE UNIQUE INDEX asset_tag_uq ON itam.asset (asset_tag) WHERE asset_tag IS NOT NULL;
CREATE INDEX asset_class_ix ON itam.asset (asset_class_code) WHERE active;
CREATE INDEX asset_merged_ix ON itam.asset (merged_into_id) WHERE merged_into_id IS NOT NULL;

-- asset_tag prefix and start are NEEDS_LIVE_WIRE N51. Create the sequence only.
CREATE SEQUENCE itam.asset_tag_seq;

CREATE TABLE itam.movement (
  movement_id     UUID   PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id        UUID   NOT NULL REFERENCES itam.asset(asset_id),

  from_state_code SMALLINT NULL,
  to_state_code   SMALLINT NOT NULL,
  action_code     SMALLINT NOT NULL,

  custodian_kind_code    SMALLINT NOT NULL,
  custodian_person_id    TEXT NULL REFERENCES itam.people_employee(person_id),
  custodian_location_id  UUID NULL,

  actor_kind_code SMALLINT NOT NULL,
  actor_id        TEXT   NOT NULL,

  origin_system_code SMALLINT NOT NULL,
  movement_kind_code SMALLINT NOT NULL,

  event_at     timestamptz NULL,
  recorded_at  timestamptz NOT NULL DEFAULT now(),

  loaner_return_by DATE NULL,
  attribute_delta   JSONB  NULL,
  corrects_movement_id UUID NULL REFERENCES itam.movement(movement_id),
  trigger_code       SMALLINT NULL,

  external_id   TEXT NULL,
  record_hash   TEXT NULL,

  CONSTRAINT event_at_origin CHECK (
    event_at IS NOT NULL OR origin_system_code = 40
  ),
  CONSTRAINT custodian_exactly_one CHECK (
    (custodian_kind_code = 10 AND custodian_person_id IS NOT NULL AND custodian_location_id IS NULL)
    OR (custodian_kind_code = 20 AND custodian_location_id IS NOT NULL AND custodian_person_id IS NULL)
  ),
  CONSTRAINT to_state_flow01 CHECK (to_state_code BETWEEN 101 AND 199),
  CONSTRAINT from_state_flow01 CHECK (from_state_code IS NULL OR from_state_code BETWEEN 101 AND 199)
);

CREATE INDEX movement_asset_history_ix ON itam.movement (asset_id, event_at, movement_id);
CREATE INDEX movement_to_state_ix ON itam.movement (to_state_code, event_at);
CREATE INDEX movement_custodian_ix ON itam.movement (custodian_person_id) WHERE custodian_person_id IS NOT NULL;
CREATE INDEX movement_loan_due_ix ON itam.movement (to_state_code, loaner_return_by)
  WHERE movement_kind_code = 20 AND loaner_return_by IS NOT NULL;
CREATE INDEX movement_corrects_ix ON itam.movement (corrects_movement_id) WHERE corrects_movement_id IS NOT NULL;
CREATE UNIQUE INDEX movement_external_uq ON itam.movement (origin_system_code, external_id)
  WHERE external_id IS NOT NULL;

CREATE TABLE itam.service_identity (
  service_identity_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_identity_code SMALLINT NOT NULL UNIQUE,
  active                BOOLEAN NOT NULL DEFAULT true
);

CREATE FUNCTION itam.movement_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'movement is append-only';
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER movement_no_update BEFORE UPDATE OR DELETE ON itam.movement
  FOR EACH ROW EXECUTE FUNCTION itam.movement_immutable();

REVOKE UPDATE, DELETE ON itam.movement FROM itam_app;

CREATE TABLE itam.asset_current_state (
  asset_id              UUID PRIMARY KEY REFERENCES itam.asset(asset_id),
  state_code            SMALLINT NOT NULL,
  custodian_kind_code   SMALLINT NOT NULL,
  custodian_person_id   TEXT NULL REFERENCES itam.people_employee(person_id),
  custodian_location_id UUID NULL,
  as_of_movement_id     UUID NOT NULL UNIQUE REFERENCES itam.movement(movement_id),
  updated_at            timestamptz NOT NULL,
  CONSTRAINT proj_custodian_exactly_one CHECK (
    (custodian_kind_code = 10 AND custodian_person_id IS NOT NULL AND custodian_location_id IS NULL)
    OR (custodian_kind_code = 20 AND custodian_location_id IS NOT NULL AND custodian_person_id IS NULL)
  ),
  CONSTRAINT proj_state_flow01 CHECK (state_code BETWEEN 101 AND 199)
);

CREATE INDEX proj_state_ix ON itam.asset_current_state (state_code);
CREATE INDEX proj_custodian_ix ON itam.asset_current_state (custodian_person_id)
  WHERE custodian_person_id IS NOT NULL;

REVOKE INSERT, UPDATE, DELETE ON itam.asset_current_state FROM itam_app;

CREATE TABLE itam.projection_replay_checkpoint (
  checkpoint_id     BOOLEAN PRIMARY KEY DEFAULT true CHECK (checkpoint_id),
  as_of_movement_id UUID NOT NULL REFERENCES itam.movement(movement_id),
  created_at        timestamptz NOT NULL DEFAULT now()
);
-- >>> end C7

-- <<< partition C8 — verbatim from specs/001-itam-phase1/components/C8.md
-- C8 / M04 spine writer: applyMovement() is the only custody writer.
-- Sources: lld-sections/15-applymovement.md; lld-sections/10-tables-core.md;
-- design/services/registry-and-movement.md §§ 2.1-2.7; architecture.md § 4.
-- Codes are stored as integers. Custody flow 01 is written 0110-0190 in
-- comments and display, never as strings in columns.
-- NEEDS_LIVE_WIRE carried: N4/N55 no Retired or lost/stolen custody code;
-- N50 replay/watermark cadences; N49 S10 history latency budget.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Amendment 2026-08-24 (C8-1): the append-only guard is C7's, not this file's.
-- C7 creates itam.movement_immutable() and the movement_no_update trigger
-- (components/C7.md:146,153). This file used to re-create both, bare. That was
-- harmless while a component was its own file; under R29 both partitions land in
-- one wave under a single SET LOCAL search_path = itam, so the two definitions
-- collide -- proved by assembling M04 and applying it:
--   ERROR: function "movement_immutable" already exists with same argument types
-- The guard is not weakened by removing it here; it is created once, by its owner.

REVOKE UPDATE, DELETE ON movement FROM itam_app;
REVOKE INSERT, UPDATE, DELETE ON asset_current_state FROM itam_app;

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

  v_actor_role := (SELECT alias FROM code_alias
                   WHERE vocabulary = 'actor_kind' AND code = p_actor_kind_code);

  SELECT true
  INTO v_transition_ok
  FROM state_transition
  WHERE domain_code = 'custody'
    AND (from_state_code IS NOT DISTINCT FROM p_from_state_code)
    AND to_state_code = p_to_state_code
    AND actor_role = v_actor_role
  LIMIT 1;

  IF COALESCE(v_transition_ok, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'IllegalTransitionRefusedError';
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

REVOKE ALL ON FUNCTION applyMovement(
  UUID, SMALLINT, SMALLINT, SMALLINT, SMALLINT, TEXT, UUID, SMALLINT, TEXT,
  SMALLINT, SMALLINT, TIMESTAMPTZ, JSONB, UUID, SMALLINT, DATE, TEXT, TEXT
) FROM PUBLIC;

-- Amendment 2026-08-24 (C8-2 and C8-3, both taken as engineering calls under R32).
--
-- C8-3, identity is TEXT. This function used to take p_custodian_person_id and
-- p_actor_id as UUID and cast one back to text. The table it inserts into settles it:
-- C7 declares movement.custodian_person_id TEXT REFERENCES people_employee(person_id)
-- and movement.actor_id TEXT. people_employee.person_id is TEXT because hrms
-- employee ids are strings, not UUIDs. The GRANT below now matches the CREATE, which
-- it did not -- it named position 9 TEXT while the CREATE said UUID, and applying an
-- assembled M04 failed with "function applymovement(uuid, ..., text, ...) does not
-- exist". asset_id and custodian_location_id stay UUID; those are ours to mint.
--
-- C8-2, read the columns the table has. This query used to read flow_code,
-- actor_role_code and active. M03 created state_transition(domain_code TEXT,
-- from_state_code SMALLINT, to_state_code SMALLINT, actor_role TEXT, guard TEXT) and
-- is applied and append-only, so the consumer moves, not the table. domain_code
-- 'custody' is the flow-01 counterpart of the 'request' rows M03 seeded, and
-- actor_role is resolved through code_alias rather than compared as an integer.
--
-- WHAT THIS DOES NOT FIX, and must not be read as fixing: M03 seeds NO custody rows,
-- because no source enumerates the flow-01 transition set. This query therefore
-- matches nothing and every custody transition is refused. That is C3's stated safe
-- direction of the unknown, and it means custody is inert until that set is written --
-- tracked as item 15 in the repo-root open-decisions list.

GRANT EXECUTE ON FUNCTION applyMovement(
  UUID, SMALLINT, SMALLINT, SMALLINT, SMALLINT, TEXT, UUID, SMALLINT, TEXT,
  SMALLINT, SMALLINT, TIMESTAMPTZ, JSONB, UUID, SMALLINT, DATE, TEXT, TEXT
) TO itam_app;
-- >>> end C8

INSERT INTO migration (number, name) VALUES (4, 'spine');
COMMIT;
