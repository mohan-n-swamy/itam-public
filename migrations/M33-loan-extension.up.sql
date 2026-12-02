-- M33 — loan-extension. Assembled by ops/assemble-wave.py from C44; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C44 — verbatim from specs/001-itam-phase1/components/C44.md
-- 1. loan_extension_request — one row per raised extension.
-- Astra correction: people_employee.person_id is TEXT (migrations/M04-spine.up.sql:91),
-- never UUID. minimum_days_policy_version_id FKs to policy_publication(version_id)
-- (migrations/M29-policy-publication.up.sql:13), which is UUID.
CREATE TABLE loan_extension_request (
  extension_id                UUID PRIMARY KEY,
  idempotency_key              TEXT NOT NULL UNIQUE,
  asset_id                     UUID NOT NULL REFERENCES asset(asset_id),
  requester_employee_id        TEXT NOT NULL REFERENCES people_employee(person_id),
  current_loan_movement_id     UUID NOT NULL REFERENCES movement(movement_id),
  current_return_by            DATE NOT NULL,
  requested_return_by          DATE NOT NULL,
  reason                       TEXT NOT NULL,
  minimum_days_policy_version_id UUID NOT NULL REFERENCES policy_publication(version_id),
  created_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT extension_dates_forward CHECK (requested_return_by > current_return_by)
);

-- 2. loan_extension_event — append-only, same shape discipline as request_event
-- (M07:200-219): approval_leg NOT NULL exactly when event_kind is
-- approval/rejection, immutable via the same grant/trigger pattern M04 uses
-- for `movement`. actor_employee_id is TEXT (Astra correction, same reason
-- as above). Flow 14 band (1410-1440), Astra's replacement for the earlier,
-- wrong reuse of flow 02's 0291-0299 tail: registry-and-movement.md reserves
-- 99 flows; 14 is unused by any seeded state_transition row (swept every
-- migrations/*.up.sql INSERT INTO state_transition).
CREATE TABLE loan_extension_event (
  event_id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  extension_id       UUID NOT NULL REFERENCES loan_extension_request(extension_id),
  event_kind         TEXT NOT NULL CHECK (event_kind IN ('transition','approval','rejection','execution_attempt')),
  approval_leg       TEXT CHECK (approval_leg IN ('loaner_extension')),
  from_state_code    SMALLINT,
  to_state_code      SMALLINT,
  actor_employee_id  TEXT REFERENCES people_employee(person_id),
  actor_role_code    SMALLINT NOT NULL,
  origin_system_code SMALLINT NOT NULL,
  event_at           TIMESTAMPTZ NOT NULL,
  delta              JSONB NOT NULL,
  CONSTRAINT approval_leg_matches_kind CHECK (
    (event_kind IN ('approval','rejection') AND approval_leg IS NOT NULL) OR
    (event_kind NOT IN ('approval','rejection') AND approval_leg IS NULL)
  ),
  CONSTRAINT extension_flow_band CHECK (
    (from_state_code IS NULL OR from_state_code BETWEEN 1410 AND 1499) AND
    (to_state_code IS NULL OR to_state_code BETWEEN 1410 AND 1499)
  )
);
CREATE INDEX loan_extension_event_ix ON loan_extension_event (extension_id, event_at, event_id);

-- Immutability, same three DB-level mechanisms as `movement` (lld-sections/15-applymovement.md
-- "What structurally prevents anything else writing custody" § 1-2): grants
-- revoke UPDATE/DELETE for the app role, and a trigger backstops the superuser path.
REVOKE UPDATE, DELETE ON loan_extension_event FROM itam_app;
CREATE OR REPLACE FUNCTION loan_extension_event_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'loan_extension_event is append-only';
END;
$$;
CREATE TRIGGER loan_extension_event_no_write BEFORE UPDATE OR DELETE ON loan_extension_event
  FOR EACH ROW EXECUTE FUNCTION loan_extension_event_immutable();

-- 3. loan_extension_current — derived projection, rebuildable by replay,
-- same shape discipline as request_current (M07's ON CONFLICT DO UPDATE pattern).
CREATE TABLE loan_extension_current (
  extension_id          UUID PRIMARY KEY REFERENCES loan_extension_request(extension_id),
  extension_state_code  SMALLINT NOT NULL CHECK (extension_state_code BETWEEN 1410 AND 1499),
  last_transition_at    TIMESTAMPTZ NOT NULL
);

-- 4. state_transition rows, domain_code = 'loan_extension', flow 14
-- (1410 requested, 1420 approved, 1430 executed, 1440 rejected). New
-- actor_role word 'loaner_extension_approver' — the request domain already
-- mints its own actor_role words per row (M03: 'requester','manager',
-- 'security','finance','system','system (timer)'); this is the same
-- pattern, naming the access-policy role-110 decision explicitly rather
-- than overloading 'manager' or inventing an unnamed check.
--
-- Astra's correction, stated plainly: this seed row makes the edge LEGAL.
-- It does NOT by itself enforce that a specific approved extension's asset,
-- deadline, approval event, holder and executor all match — that binding
-- lives in the movement's own attribute_delta (item 5 below) and in
-- whatever additional SQL guard root chooses to assemble around it. This
-- proposal does not claim the state_transition row alone is sufficient
-- enforcement.
INSERT INTO state_transition (domain_code, from_state_code, to_state_code, actor_role, guard) VALUES
  ('loan_extension', 1410, 1420, 'loaner_extension_approver', 'approved by an explicit, live access-policy role-110 holder (ItOpsLead or Mohan); requester cannot self-approve'),
  ('loan_extension', 1410, 1440, 'loaner_extension_approver', 'rejected by the same role-110 holder'),
  ('loan_extension', 1420, 1430, 'IT', 'IT executes the approved extension; writes the 120->120 movement');

-- 5. Custody transition: the 120->120 administrative edge. This is a NEW
-- migration, not an edit to M10 — M10's own DO block (lines 49-67) asserts
-- an exact row count of 23 for domain_code='custody' and would fail loudly
-- if a row were added there; the assertion is correctly load-bearing and
-- this lane does not touch M10. actor_role 'IT' matches applyMovement's own
-- v_actor_role derivation (M10 C8a: actor_kind_code=10 -> 'IT'), so the
-- existing function needs no change — only this seed row.
INSERT INTO state_transition (domain_code, from_state_code, to_state_code, actor_role, guard) VALUES
  ('custody', 120, 120, 'IT', 'approved loan extension; kind 20 retained; loaner_return_by revised; corrects_movement_id = superseded due-date row (registry-and-movement.md § 0.1a)');

-- 6. action_code 490 / entity_type_code 490 'Loan extension' — Astra's
-- correction: 110 is already 'Role grant' (migrations/M20-google-auth.up.sql:9);
-- using it here would misattribute every loan-extension audit row as a role
-- grant. Both vocabularies were swept across every migrations/*.up.sql
-- INSERT INTO code_alias row; 490 is unused in 'action' (used: 10-90, 100,
-- 110-140, 150, 160, 170-190, 200-230, 370, 380, 390, 400) and in
-- 'entity_type' (used: 10, 20, 30, 40, 50, 370, 380, 400). Deliberately not
-- 90 'Correct' either: an approved extension is not fixing a wrong prior
-- write, the exact distinction applyMovement()'s own contract draws between
-- a correction and every other row (lld-sections/15-applymovement.md:71,
-- "Anything pretending to be an edit... a wrong movement is corrected by
-- supersession"). One alias serves both the custody movement's action_code
-- and the shared audit_event's entity_type_code, following the same
-- one-code-two-vocabularies pattern as M26 (('entity_type',370,'Procurement'),
-- ('action',370,'Record procurement')) and M29 (400, 'Publish policy version'/
-- 'Policy version').
INSERT INTO code_alias (vocabulary, code, alias) VALUES
  ('action', 490, 'Loan extension'),
  ('entity_type', 490, 'Loan extension');

-- 7. Grants. Same posture as M04's default (SELECT/INSERT only) plus the
-- UPDATE the _current projection needs for its ON CONFLICT DO UPDATE path
-- (mirrors request_current's own grant, M07).
GRANT SELECT, INSERT ON loan_extension_request TO itam_app;
GRANT SELECT, INSERT ON loan_extension_event TO itam_app;
GRANT SELECT, INSERT, UPDATE ON loan_extension_current TO itam_app;

-- No down migration (same posture as M18/M19 forward-seed-only additions).
-- No BEGIN/COMMIT ownership assumption beyond this file's own wrapper —
-- root assembles the actual numbered migration and its register row (R29).

-- 8. Executable guard for the 120->120 administrative edge (root, 2026-09-08).
-- The state_transition row above makes the edge LEGAL; this trigger makes it
-- BOUND: a same-state loan movement must cite one approved, still-unused
-- extension whose asset, holder, superseded due-date row, approved deadline,
-- approval event and live IT executor all match the row being written. Any
-- mismatch refuses before the row lands. applyMovement() (M04, SECURITY
-- DEFINER) is the only writer, so this fires on every path.
CREATE FUNCTION loan_extension_movement_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  d JSONB;
  r loan_extension_request%ROWTYPE;
  st SMALLINT;
BEGIN
  IF NEW.from_state_code IS DISTINCT FROM 120 OR NEW.to_state_code <> 120 THEN
    RETURN NEW;
  END IF;
  -- Other same-state rows (an observation while issued, an intake correction)
  -- stay legal, but none of them may move a loan's due date: that change is
  -- only ever an approved extension.
  IF NEW.action_code <> 490 AND NEW.attribute_delta -> 'loan_extension' IS NULL THEN
    IF NEW.loaner_return_by IS NOT NULL AND EXISTS (
         SELECT 1 FROM asset_current_state s JOIN movement m ON m.movement_id = s.as_of_movement_id
          WHERE s.asset_id = NEW.asset_id AND m.loaner_return_by IS NOT NULL
            AND m.loaner_return_by <> NEW.loaner_return_by) THEN
      RAISE EXCEPTION 'LoanExtensionGuardRefused: a loan due date changes only through an approved loan extension (action 490)';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.action_code <> 490 OR NEW.attribute_delta -> 'loan_extension' IS NULL OR NEW.movement_kind_code <> 20
     OR NEW.custodian_kind_code <> 10 OR NEW.corrects_movement_id IS NULL OR NEW.loaner_return_by IS NULL
     OR NEW.actor_kind_code <> 10 THEN
    RAISE EXCEPTION 'LoanExtensionGuardRefused: a loan extension row needs action 490, its binding, kind 20, a person holder, the superseded due-date row and the new due date';
  END IF;
  d := NEW.attribute_delta -> 'loan_extension';
  IF d IS NULL OR jsonb_typeof(d) <> 'object' THEN
    RAISE EXCEPTION 'LoanExtensionGuardRefused: attribute_delta.loan_extension binding is missing';
  END IF;
  SELECT * INTO r FROM loan_extension_request WHERE extension_id = (d ->> 'extension_id')::uuid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'LoanExtensionGuardRefused: extension % does not exist', d ->> 'extension_id';
  END IF;
  SELECT extension_state_code INTO st FROM loan_extension_current WHERE extension_id = r.extension_id;
  IF st IS DISTINCT FROM 1420 THEN
    RAISE EXCEPTION 'LoanExtensionGuardRefused: extension % is not in the approved state (found %)', r.extension_id, st;
  END IF;
  IF r.asset_id <> NEW.asset_id
     OR r.current_loan_movement_id <> NEW.corrects_movement_id
     OR r.requested_return_by <> NEW.loaner_return_by
     OR (d ->> 'approved_return_by')::date <> NEW.loaner_return_by
     OR (d ->> 'previous_movement_id')::uuid <> NEW.corrects_movement_id
     OR d ->> 'holder_person_id' IS DISTINCT FROM NEW.custodian_person_id
     OR d ->> 'executor_person_id' IS DISTINCT FROM NEW.actor_id
     OR (d ->> 'policy_version_id')::uuid <> r.minimum_days_policy_version_id THEN
    RAISE EXCEPTION 'LoanExtensionGuardRefused: movement binding does not match approved extension %', r.extension_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM loan_extension_event e
                  WHERE e.extension_id = r.extension_id AND e.event_kind = 'approval'
                    AND e.event_id = (d ->> 'approval_event_id')::bigint) THEN
    RAISE EXCEPTION 'LoanExtensionGuardRefused: approval event % is not this extension''s approval', d ->> 'approval_event_id';
  END IF;
  -- The superseded row must be the asset's CURRENT loan movement, same holder.
  IF NOT EXISTS (SELECT 1 FROM asset_current_state s JOIN movement m ON m.movement_id = s.as_of_movement_id
                  WHERE s.asset_id = NEW.asset_id AND s.as_of_movement_id = NEW.corrects_movement_id
                    AND s.state_code = 120 AND m.movement_kind_code = 20
                    AND s.custodian_person_id = NEW.custodian_person_id) THEN
    RAISE EXCEPTION 'LoanExtensionGuardRefused: corrects_movement_id is not the asset''s current loan movement for this holder';
  END IF;
  -- One approval, one execution: an extension already cited by a movement is spent.
  IF EXISTS (SELECT 1 FROM movement m WHERE m.attribute_delta -> 'loan_extension' ->> 'extension_id' = r.extension_id::text) THEN
    RAISE EXCEPTION 'LoanExtensionGuardRefused: extension % has already been executed', r.extension_id;
  END IF;
  -- The executor must hold IT right now, not at request time.
  IF NOT EXISTS (SELECT 1 FROM auth_role_member a JOIN people_employee p USING (person_id)
                  WHERE a.person_id = NEW.actor_id AND a.role_code = 10 AND a.revoked_at IS NULL AND p.status = 'active') THEN
    RAISE EXCEPTION 'LoanExtensionGuardRefused: executor % does not currently hold IT', NEW.actor_id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER loan_extension_movement_guard BEFORE INSERT ON movement
  FOR EACH ROW EXECUTE FUNCTION loan_extension_movement_guard();
-- >>> end C44

INSERT INTO migration (number, name) VALUES (33, 'loan_extension');
COMMIT;
