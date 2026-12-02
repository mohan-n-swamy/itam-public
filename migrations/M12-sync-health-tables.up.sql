-- M12 — sync-health-tables. Assembled by ops/assemble-wave.py from C5b; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C5b — verbatim from specs/001-itam-phase1/components/C5b.md
-- M12 (sync-health run/breaker partition) — the append-only sync_run and
-- breaker_transition tables. lld.md § Migrations M08 named the promise; M12
-- lands it (repo-root DECISIONS-OPEN item 18). Transcribed verbatim from the
-- LLD amendment lld-sections/20-sync-health-tables.md, which this migration
-- does not re-derive.
--
-- GRAIN, decided by the amendment: two append-only tables, not a parent health
-- row plus children and not an editable current-state table.
-- 20-sync-health-tables.md opening paragraph carries the reasoning (write
-- contract § 2.3 + the built module's insertSyncRun / insertBreakerTransition
-- surface).
--
-- NOT SEEDED, BY MARKER (later-fold / N53's family):
-- outcome_code, breaker_verdict_code, error_code, breaker_state_code and
-- breaker_reason_code carry no CHECK and no FK to code_alias -- no code value
-- is minted here. M02 seeds none of these vocabularies; do not "fix" the gap
-- by seeding.
--
-- NOT WRITTEN: registered-source / entity R inventory, per-source max-age
-- policy table (dials, never columns with defaults), alert-snooze store
-- (20-sync-health-tables.md § "What this amendment does not decide").
-- NOT TOUCHED: M04's people-seam table (already landed; not these logs).
--
-- Grants: none explicit. itam_app's default privileges (migrations/M04-spine
-- .up.sql, ALTER DEFAULT PRIVILEGES ... GRANT SELECT, INSERT ON TABLES) --
-- the floor components/C10.md:140-145 states in words -- already cover these
-- tables; they need no more than the floor.

-- Append-only enforcement (E5), the M01/M04 pattern: REVOKE from PUBLIC plus
-- a raising trigger, so the refusal also covers paths a grant cannot reach.
CREATE FUNCTION itam.sync_health_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '%.% is append-only: a sync attempt or breaker transition is history; a wrong row is retired by a further row, never an UPDATE or a DELETE (E5)', TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

-- sync_run -- one append per sync attempt.
-- 20-sync-health-tables.md § 1.
CREATE TABLE itam.sync_run (
    sync_run_id           UUID PRIMARY KEY,
    source_code           TEXT NOT NULL,
    started_at            TIMESTAMPTZ NOT NULL,   -- E4
    finished_at           TIMESTAMPTZ NOT NULL,   -- E4
    outcome_code          SMALLINT NOT NULL,     -- unseeded (sync_outcome; N53 family)
    rows_seen             INTEGER NOT NULL,
    breaker_verdict_code  SMALLINT,              -- unseeded (breaker_state); null when source publishes none
    error_code            SMALLINT,              -- unseeded; null on success
    idempotency_key       TEXT NOT NULL
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.sync_run FROM PUBLIC;
CREATE TRIGGER sync_run_append_only
    BEFORE UPDATE OR DELETE ON itam.sync_run
    FOR EACH ROW EXECUTE FUNCTION itam.sync_health_append_only();
CREATE UNIQUE INDEX sync_run_idempotency_ix ON itam.sync_run (idempotency_key);
CREATE INDEX sync_run_source_started_ix ON itam.sync_run (source_code, started_at);

-- breaker_transition -- one append per mirrored breaker state change.
-- 20-sync-health-tables.md § 2.
CREATE TABLE itam.breaker_transition (
    breaker_transition_id UUID PRIMARY KEY,
    source_code           TEXT NOT NULL,
    sync_run_id           UUID NOT NULL REFERENCES itam.sync_run (sync_run_id),  -- source-run-id trace
    breaker_state_code    SMALLINT NOT NULL,     -- unseeded (breaker_state; N53 family)
    breaker_reason_code   SMALLINT,              -- unseeded (breaker_reason); null when none published
    transitioned_at       TIMESTAMPTZ NOT NULL   -- E4; newest-by-transitioned_at is current state
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.breaker_transition FROM PUBLIC;
CREATE TRIGGER breaker_transition_append_only
    BEFORE UPDATE OR DELETE ON itam.breaker_transition
    FOR EACH ROW EXECUTE FUNCTION itam.sync_health_append_only();
CREATE INDEX breaker_transition_source_ix ON itam.breaker_transition (source_code, transitioned_at);
-- >>> end C5b

INSERT INTO migration (number, name) VALUES (12, 'sync_health_tables');
COMMIT;
