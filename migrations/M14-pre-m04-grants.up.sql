-- M14 — pre-m04-grants. Assembled by ops/assemble-wave.py from C1b; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C1b — verbatim from specs/001-itam-phase1/components/C1b.md
-- M14 (pre-M04 grants partition, C1b) — the three tables itam_app cannot read.
--
-- M04 sets ALTER DEFAULT PRIVILEGES ... GRANT SELECT, INSERT ON TABLES TO itam_app.
-- Default privileges apply only to tables created AFTER that statement, so every table
-- from M04 onward is reachable and the three created by M01, M02 and M03 are not.
-- Found by the first deploy: /readyz answered 42501, permission denied for table
-- migration, while the served commit was correct and the process was healthy.
--
-- SELECT only, deliberately. All three are seeded reference data whose only writer is a
-- migration: code_alias retirement is active = false in a later numbered seed,
-- state_transition is seeded by M03 and M10, and migration is append-only by trigger
-- with its row written by the wave envelope. The application reads all three and writes
-- none of them, so INSERT here would grant a write with no contract behind it.

-- itam.migration — M01. Read by the readiness probe (src/http/server.ts § /readyz) to
-- report which waves the connected database actually holds.
GRANT SELECT ON itam.migration TO itam_app;

-- itam.code_alias — M02. Every code lookup in the register, including the audit path's
-- lookupServiceIdentityCode (src/db/adapters/spine-adapters.ts).
GRANT SELECT ON itam.code_alias TO itam_app;

-- itam.state_transition — M03, extended by M10. What applyMovement() validates every
-- custody move against.
GRANT SELECT ON itam.state_transition TO itam_app;
-- >>> end C1b

INSERT INTO migration (number, name) VALUES (14, 'pre_m04_grants');
COMMIT;
