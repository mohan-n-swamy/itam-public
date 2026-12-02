-- M35 — provisional-joiners. Assembled by ops/assemble-wave.py from C46; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C46 — verbatim from specs/001-itam-phase1/components/C46.md
-- 1. Provisional joiner (R24). Quarantine shape per M05: verbatim capture of the
-- six typed fields, NULL-until-explicit-act confirmation columns, FKs pointing
-- into register truth only. No email column, ever (R26). No request FK: the
-- request points here, never the reverse (no circular FK). The six confirmation
-- columns are the durable receipt: original audit id, exact submitted hrms
-- id, confirmer, instant and idempotency key
-- (`docs/verification/2026-09-08-r24/core-review.md` item 1).
CREATE TABLE itam.provisional_person (
  provisional_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name                TEXT NOT NULL CHECK (length(btrim(full_name)) BETWEEN 1 AND 200),
  start_date               DATE NOT NULL,
  role_text                TEXT NULL,
  level_text               TEXT NULL,
  location_text            TEXT NULL,
  hiring_manager_person_id TEXT NOT NULL REFERENCES itam.people_employee (person_id),
  created_by_person_id     TEXT NOT NULL REFERENCES itam.people_employee (person_id),
  reconciled_person_id     TEXT NULL REFERENCES itam.people_employee (person_id),
  confirmed_by_person_id   TEXT NULL REFERENCES itam.people_employee (person_id),
  confirmed_at             timestamptz NULL,
  confirmation_key         TEXT NULL,
  confirmed_hrms_employee_id TEXT NULL,
  confirm_audit_event_id   UUID NULL,
  created_at               timestamptz NOT NULL,
  CONSTRAINT provisional_person_confirmation_sextet CHECK (
    (reconciled_person_id IS NULL AND confirmed_by_person_id IS NULL
       AND confirmed_at IS NULL AND confirmation_key IS NULL
       AND confirmed_hrms_employee_id IS NULL AND confirm_audit_event_id IS NULL)
    OR (reconciled_person_id IS NOT NULL AND confirmed_by_person_id IS NOT NULL
       AND confirmed_at IS NOT NULL AND confirmation_key IS NOT NULL
       AND confirmed_hrms_employee_id IS NOT NULL AND confirm_audit_event_id IS NOT NULL))
);

-- Replay-safe confirmation receipt: the confirming write's idempotency key,
-- unique where present. Lookup index on the reconciled link is deliberately
-- NOT unique (`docs/verification/2026-09-08-r24/core-review.md` item 5:
-- one real employee, several provisional requests).
CREATE UNIQUE INDEX provisional_person_confirmation_key_uq
  ON itam.provisional_person (confirmation_key) WHERE confirmation_key IS NOT NULL;
CREATE INDEX provisional_person_reconciled_ix
  ON itam.provisional_person (reconciled_person_id) WHERE reconciled_person_id IS NOT NULL;
CREATE INDEX provisional_person_pending_ix
  ON itam.provisional_person (start_date) WHERE reconciled_person_id IS NULL;

-- 2. The request names its beneficiary (R24: "Requester and beneficiary become
-- two different people on the request"). requester_employee_id stays the
-- raiser, NOT NULL, unchanged — the door rule is unchanged.
ALTER TABLE itam.request
  ADD beneficiary_provisional_id UUID NULL REFERENCES itam.provisional_person (provisional_id);
CREATE INDEX request_beneficiary_ix
  ON itam.request (beneficiary_provisional_id) WHERE beneficiary_provisional_id IS NOT NULL;

-- 3. Audit vocabulary pair for the confirmation write, one-pair-per-feature
-- convention (M26 370, M29 400, M33 490). 500 unused as of this wave.
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('action', 500, 'Confirm provisional joiner reconciliation'),
  ('entity_type', 500, 'Provisional person');

-- 4. Grants. M04's default privileges cover SELECT/INSERT for the app role;
-- the confirmation write UPDATEs the row, so UPDATE is granted explicitly.
-- Guarded exactly as M07 guards its role-dependent statements.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'itam_app') THEN
        EXECUTE 'GRANT SELECT, INSERT, UPDATE ON itam.provisional_person TO itam_app';
    END IF;
END
$$;

-- 5. Narrow role-grant read-lock helper
-- (`docs/verification/2026-09-08-r24/core-review.md` item 12, M26
-- pattern). itam_app holds SELECT ONLY on itam.auth_role_member (M20), and
-- FOR UPDATE needs UPDATE privilege; this SECURITY DEFINER function locks the
-- caller-named person's unrevoked grant rows under owner privilege and
-- returns their role codes. It cannot grant, revoke or mutate anything. Lock
-- order stays people_employee rows first, role-grant rows second — the only
-- caller is the confirmation transaction, which takes them in that order.
CREATE FUNCTION itam.provisional_actor_roles_locked(p_person_id TEXT) RETURNS SETOF SMALLINT
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 RETURN QUERY SELECT m.role_code FROM itam.auth_role_member m
  WHERE m.person_id = p_person_id AND m.revoked_at IS NULL
  ORDER BY m.role_code
  FOR UPDATE OF m;
END $$;
REVOKE ALL ON FUNCTION itam.provisional_actor_roles_locked(TEXT) FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'itam_app') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION itam.provisional_actor_roles_locked(TEXT) TO itam_app';
    END IF;
END
$$;
-- >>> end C46

INSERT INTO migration (number, name) VALUES (35, 'provisional_joiners');
COMMIT;
