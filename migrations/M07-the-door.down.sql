-- M07 — the-door. Assembled by ops/assemble-wave.py from C18, C16; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C18 — verbatim from specs/001-itam-phase1/components/C18.md
-- Reverse of M07's request-tables partition ("Reversible DDL", lld.md §
-- Migrations M07). Lawful only while 8 (or this file's re-anchored number) is
-- the highest applied number: itam.migration is append-only (C0's raising
-- trigger) so this file cannot and does not remove the register row.

DO $$
BEGIN
    IF (SELECT max(number) FROM itam.migration) <> 8 THEN
        RAISE EXCEPTION 'cannot reverse the request-tables partition: a later migration is applied';
    END IF;
END
$$;

DROP TRIGGER IF EXISTS request_rung_nine_guard ON itam.request_fulfilment_rung;
DROP TRIGGER IF EXISTS request_finance_row_guard ON itam.request_event;
DROP TRIGGER IF EXISTS request_attestation_distinct_actor ON itam.request_attested_evidence;
DROP TRIGGER IF EXISTS request_event_append_only ON itam.request_event;
DROP FUNCTION IF EXISTS itam.request_rung_nine_guard();
DROP FUNCTION IF EXISTS itam.request_finance_row_guard();
DROP FUNCTION IF EXISTS itam.request_attestation_distinct_actor();
DROP FUNCTION IF EXISTS itam.request_event_append_only();
DROP TABLE IF EXISTS itam.request_fulfilment_rung;
DROP TABLE IF EXISTS itam.request_attested_evidence;
DROP TABLE IF EXISTS itam.request_current;
DROP TABLE IF EXISTS itam.request_event;
DROP TABLE IF EXISTS itam.request;
-- >>> end C18

-- <<< partition C16 — verbatim from specs/001-itam-phase1/components/C16.md
-- Reverse of M07's catalog partition ("Reversible DDL", lld.md § Migrations M07).
-- Lawful only while 7 (or this file's re-anchored number) is the highest applied
-- number: itam.migration is append-only (C0's raising trigger) so this file
-- cannot and does not remove the register row — reversing under a later
-- migration would orphan that row's claim.
-- btree_gist is deliberately NOT dropped: IF NOT EXISTS means a sibling may
-- share it.

DO $$
BEGIN
    IF (SELECT max(number) FROM itam.migration) <> 7 THEN
        RAISE EXCEPTION 'cannot reverse M07 catalog: a later migration is applied';
    END IF;
END
$$;

DROP TRIGGER IF EXISTS catalog_sku_never_deleted ON itam.catalog_sku;
DROP TRIGGER IF EXISTS catalog_sku_version_append_only ON itam.catalog_sku_version;
DROP TRIGGER IF EXISTS catalog_sku_upgradeability_append_only ON itam.catalog_sku_upgradeability;
DROP TRIGGER IF EXISTS catalog_grade_sku_rule_append_only ON itam.catalog_grade_sku_rule;
DROP TRIGGER IF EXISTS catalog_sku_version_effective_from_gf ON itam.catalog_sku_version;
DROP TRIGGER IF EXISTS catalog_sku_upgradeability_effective_from_gf ON itam.catalog_sku_upgradeability;
DROP TRIGGER IF EXISTS catalog_grade_sku_rule_effective_from_gf ON itam.catalog_grade_sku_rule;
DROP FUNCTION IF EXISTS itam.catalog_sku_never_deleted();
DROP FUNCTION IF EXISTS itam.catalog_version_rows_append_only();
DROP FUNCTION IF EXISTS itam.catalog_effective_from_today_forward();
DROP TABLE IF EXISTS itam.catalog_grade_sku_rule;
DROP TABLE IF EXISTS itam.catalog_sku_upgradeability;
DROP TABLE IF EXISTS itam.catalog_sku_version;
DROP TABLE IF EXISTS itam.catalog_sku;
-- >>> end C16

COMMIT;
