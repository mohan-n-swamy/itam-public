-- M20 — google-auth. Assembled by ops/assemble-wave.py from C34; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C34 — verbatim from specs/001-itam-phase1/components/C34.md
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('action', 110, 'Role grant'),
  ('action', 120, 'Register asset'),
  ('action', 130, 'Merge asset'),
  ('action', 140, 'Intake'),
  ('entity_type', 20, 'auth_role_member'),
  ('entity_type', 30, 'asset');
CREATE TABLE itam.auth_google_identity (
  google_sub TEXT PRIMARY KEY,
  person_id TEXT NOT NULL UNIQUE REFERENCES itam.people_employee(person_id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE itam.auth_oauth_state (
  state_hash TEXT PRIMARY KEY CHECK (state_hash ~ '^[0-9a-f]{64}$'),
  verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX auth_oauth_state_expiry ON itam.auth_oauth_state(expires_at);
CREATE TABLE itam.auth_session (
  token_hash TEXT PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
  google_sub TEXT NOT NULL REFERENCES itam.auth_google_identity(google_sub),
  email TEXT NOT NULL,
  csrf_token TEXT NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_session_expiry ON itam.auth_session(expires_at);
CREATE TABLE itam.auth_role_member (
  person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
  role_code SMALLINT NOT NULL CHECK (role_code IN (10, 40, 50, 60, 70, 80, 90, 100, 110, 120)),
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz NULL,
  PRIMARY KEY (person_id, role_code, granted_at)
);
CREATE UNIQUE INDEX auth_role_member_active ON itam.auth_role_member(person_id, role_code) WHERE revoked_at IS NULL;
REVOKE ALL ON itam.auth_google_identity, itam.auth_oauth_state, itam.auth_session, itam.auth_role_member FROM PUBLIC, itam_app;
GRANT SELECT, INSERT ON itam.auth_google_identity TO itam_app;
GRANT SELECT, INSERT, DELETE ON itam.auth_oauth_state, itam.auth_session TO itam_app;
GRANT SELECT ON itam.auth_role_member TO itam_app;
-- >>> end C34

INSERT INTO migration (number, name) VALUES (20, 'google_auth');
COMMIT;
