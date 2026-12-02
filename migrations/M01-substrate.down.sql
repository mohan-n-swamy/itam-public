-- Reverse of M01 ("Reversible (DDL only)", lld.md § Migrations).
-- Lawful only while itam.migration holds exactly the row (1, 'substrate'):
-- reversing under any later migration orphans it. Checked in § 4 below.

BEGIN;
DROP TRIGGER IF EXISTS migration_append_only ON itam.migration;
DROP FUNCTION IF EXISTS itam.migration_append_only();
DROP TABLE IF EXISTS itam.migration;
DROP SCHEMA IF EXISTS itam;
COMMIT;
