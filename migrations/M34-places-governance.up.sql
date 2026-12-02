-- M34 — places-governance. Assembled by ops/assemble-wave.py from C45; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C45 — verbatim from specs/001-itam-phase1/components/C45.md
-- 1. Sponsored people (entity A, sponsored half) — S28. Verbatim from
-- schema-proposal.sql § 1; state codes 10/20/30/50 are SCREEN-LIST's, not
-- minted here.
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('person_sponsored_state', 10, 'Provisional'),
  ('person_sponsored_state', 20, 'Active'),
  ('person_sponsored_state', 30, 'Inactive'),
  ('person_sponsored_state', 50, 'Archived');

CREATE TABLE itam.sponsored_person (
  sponsored_person_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name           TEXT NOT NULL CHECK (btrim(full_name) <> ''),
  company_email       TEXT NULL CHECK (company_email IS NULL OR btrim(company_email) <> ''),
  sponsor_person_id   TEXT NOT NULL REFERENCES itam.people_employee(person_id),
  cost_centre         TEXT NULL,
  end_date            DATE NOT NULL,
  state_code          SMALLINT NOT NULL,
  registered_by       TEXT NOT NULL REFERENCES itam.people_employee(person_id),
  registered_at       timestamptz NOT NULL,
  CONSTRAINT sponsored_state_check CHECK (state_code IN (10, 20, 30, 50))
);
GRANT SELECT, INSERT, UPDATE ON itam.sponsored_person TO itam_app;
CREATE UNIQUE INDEX sponsored_live_email
  ON itam.sponsored_person (lower(btrim(company_email)))
  WHERE state_code <> 50 AND company_email IS NOT NULL;

CREATE TABLE itam.sponsored_person_event (
  event_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sponsored_person_id  UUID NOT NULL REFERENCES itam.sponsored_person,
  event_kind           TEXT NOT NULL CHECK (event_kind IN ('register', 'activate', 'deactivate', 'manual_leaver')),
  from_state_code      SMALLINT NOT NULL,
  to_state_code        SMALLINT NOT NULL,
  reason               TEXT NULL,
  evidence_ref         TEXT NOT NULL,
  actor_person_id      TEXT NOT NULL REFERENCES itam.people_employee(person_id),
  event_at             timestamptz NOT NULL,
  recorded_at          timestamptz NOT NULL
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.sponsored_person_event FROM PUBLIC, itam_app;
CREATE INDEX sponsored_person_event_ix ON itam.sponsored_person_event (sponsored_person_id, recorded_at);
CREATE FUNCTION itam.sponsored_person_event_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '%.% is append-only: a sponsored-person state change is history; a wrong row is retired by a further row, never an UPDATE or a DELETE (E5)', TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER sponsored_person_event_append_only
    BEFORE UPDATE OR DELETE ON itam.sponsored_person_event
    FOR EACH ROW EXECUTE FUNCTION itam.sponsored_person_event_append_only();

-- 2. Location governance (entity C) — S30. Verbatim from schema-proposal.sql
-- § 2. event_kind is the service's actual four-value vocabulary, matching
-- GOVERNANCE_READ in src/db/adapters/people-place-adapters.ts:219-231.
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('location_state', 10, 'Provisional'),
  ('location_state', 20, 'Active'),
  ('location_state', 30, 'Inactive'),
  ('location_state', 50, 'Archived');

CREATE TABLE itam.location_governance_event (
  event_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id        UUID NOT NULL REFERENCES itam.asset_location(location_id),
  event_kind         TEXT NOT NULL CHECK (event_kind IN ('set_accountable_owner', 'activate', 'deactivate', 'close')),
  from_value         TEXT NULL,
  to_value           TEXT NOT NULL,
  provenance_source  TEXT NOT NULL CHECK (provenance_source IN ('occ_master_sheet', 'facilities_register', 'it_observation')),
  provenance_ref     TEXT NOT NULL,
  evidence_ref       TEXT NOT NULL,
  actor_person_id    TEXT NOT NULL REFERENCES itam.people_employee(person_id),
  event_at           timestamptz NOT NULL,
  recorded_at        timestamptz NOT NULL
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.location_governance_event FROM PUBLIC, itam_app;
CREATE INDEX location_governance_event_ix ON itam.location_governance_event (location_id, recorded_at);
CREATE FUNCTION itam.location_governance_event_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '%.% is append-only: a location governance change is history; a wrong row is retired by a further row, never an UPDATE or a DELETE (E5)', TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER location_governance_event_append_only
    BEFORE UPDATE OR DELETE ON itam.location_governance_event
    FOR EACH ROW EXECUTE FUNCTION itam.location_governance_event_append_only();

-- itam.set_location_active: proposal's function plus root's two additions —
-- (a) revoke PUBLIC execution of this SECURITY DEFINER function outright
-- (root rejects any definer function left executable by PUBLIC), and
-- (b) refuse deactivation while the location still holds any asset, so a
-- location cannot be closed out from under live custody.
CREATE FUNCTION itam.set_location_active(p_location_id UUID, p_active BOOLEAN, p_actor_person_id TEXT)
RETURNS VOID AS $$
DECLARE
  latest_kind TEXT;
BEGIN
  SELECT event_kind INTO latest_kind FROM itam.location_governance_event
    WHERE location_id = p_location_id AND event_kind IN ('activate', 'deactivate', 'close')
    ORDER BY recorded_at DESC, event_id DESC LIMIT 1;
  IF p_active AND latest_kind IS DISTINCT FROM 'activate' THEN
    RAISE EXCEPTION 'set_location_active refusal: location % has no activate event as its latest lifecycle event (found %)', p_location_id, latest_kind;
  END IF;
  IF NOT p_active AND latest_kind IS DISTINCT FROM 'close' THEN
    RAISE EXCEPTION 'set_location_active refusal: location % has no close event as its latest lifecycle event (found %)', p_location_id, latest_kind;
  END IF;
  IF NOT p_active AND EXISTS (SELECT 1 FROM itam.asset_current_state WHERE custodian_location_id = p_location_id) THEN
    RAISE EXCEPTION 'set_location_active refusal: location % still holds assets', p_location_id;
  END IF;
  UPDATE itam.asset_location SET active = p_active WHERE location_id = p_location_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = itam;
REVOKE EXECUTE ON FUNCTION itam.set_location_active(UUID, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION itam.set_location_active(UUID, BOOLEAN, TEXT) TO itam_app;

-- 4a. itam.connection revision column (root-feedback #8: state_code alone
-- cannot detect a stale reader across a rate/holder edit that leaves state
-- untouched; a monotonic per-row counter is the version token). The adapter
-- already writes revision = revision + 1 on all four connection UPDATEs
-- (people-place-adapters.ts:404-416).
ALTER TABLE itam.connection ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;

-- 4b. Narrow connection_rate close trigger, replacing M09's unconditional
-- connection_rate_append_only on itam.connection_rate only (M09's identical
-- trigger on itam.connection_sim_swap is untouched). Column list verified
-- against migrations/M09-satellites.up.sql: itam.connection_rate has exactly
-- rate_id, connection_id, from_paise, to_paise, actor_id, recorded_at,
-- valid_from, valid_to — no columns beyond those named below, so only
-- valid_to may change.
CREATE FUNCTION itam.connection_rate_close_only() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'itam.connection_rate rows are never deleted (E5)';
  END IF;
  IF OLD.valid_to IS NOT NULL
     OR NEW.valid_to IS NULL
     OR NEW.valid_to < OLD.valid_from
     OR NEW.rate_id       IS DISTINCT FROM OLD.rate_id
     OR NEW.connection_id IS DISTINCT FROM OLD.connection_id
     OR NEW.from_paise    IS DISTINCT FROM OLD.from_paise
     OR NEW.to_paise      IS DISTINCT FROM OLD.to_paise
     OR NEW.actor_id      IS DISTINCT FROM OLD.actor_id
     OR NEW.recorded_at   IS DISTINCT FROM OLD.recorded_at
     OR NEW.valid_from    IS DISTINCT FROM OLD.valid_from
  THEN
    RAISE EXCEPTION 'itam.connection_rate rows may only be closed once (set valid_to on an open row; every other column and DELETE are forbidden) (E5)';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER connection_rate_append_only ON itam.connection_rate;
CREATE TRIGGER connection_rate_close_only
    BEFORE UPDATE OR DELETE ON itam.connection_rate
    FOR EACH ROW EXECUTE FUNCTION itam.connection_rate_close_only();

-- 5. Audit codes. entity_type/action 410-460 exactly as proposed and
-- accepted by the review; no code minted beyond this reservation.
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('entity_type', 410, 'sponsored_person'),
  ('entity_type', 420, 'connection'),
  ('entity_type', 430, 'integration'),
  ('action', 410, 'Register sponsored person'),
  ('action', 420, 'Change sponsored person state'),
  ('action', 430, 'Record sponsored manual leaver'),
  ('action', 440, 'Change location governance'),
  ('action', 450, 'Record connection change'),
  ('action', 460, 'Record integration operation');
-- >>> end C45

INSERT INTO migration (number, name) VALUES (34, 'places_governance');
COMMIT;
