-- M01 — Substrate (lld.md § Migrations, M01)
-- Creates the ITAM schema and the numbered-migrations convention itself.
-- No domain data. Reversible: DDL only.
-- The shared modules (money utility, Asia/Kolkata/FY, job runner) are code,
-- not schema, and land outside this migration.

BEGIN;

CREATE SCHEMA itam;

-- The numbered-migrations convention, as schema: one row per applied
-- migration, append-only ("Numbered, append-only", lld.md § Migrations).
-- M02 and M03 seed permanent integers and "a re-run is not merely unsafe,
-- it is a contradiction of the convention" — so the register itself refuses
-- edits, the same pattern lld.md enforces for request_event: append-only as
-- schema, not convention.
CREATE TABLE itam.migration (
    number     INTEGER PRIMARY KEY CHECK (number > 0),
    name       TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()  -- E4: instants UTC timestamptz
);

REVOKE UPDATE, DELETE, TRUNCATE ON itam.migration FROM PUBLIC;

CREATE FUNCTION itam.migration_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.migration is append-only: migrations are never edited, renumbered or removed';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER migration_append_only
    BEFORE UPDATE OR DELETE ON itam.migration
    FOR EACH ROW EXECUTE FUNCTION itam.migration_append_only();

-- M01 registers itself, in the same transaction. Each numbered migration
-- owns its registration row; nothing outside a migration writes here.
INSERT INTO itam.migration (number, name) VALUES (1, 'substrate');

COMMIT;
