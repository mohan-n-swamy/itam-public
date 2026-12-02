-- M63 — serial-enrichment-seam. Assembled by ops/assemble-wave.py from C73; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C73 — verbatim from specs/001-itam-phase1/components/C73.md
-- vendor_system: exactly the four names prd.md:168 gives. config_source 30 is the fact provenance this slice's brief
-- grants: a vendor prefill that a human confirmed. NO enrichment_status is seeded: the specs name only M24's manual 10
-- ('no vendor data was obtained', provenance-and-service-history.md:115), and 21-svc-spine.md:176 assigns no integer.
-- The vendor-obtained outcome code is NEEDS_LIVE_WIRE until the owner names it in a later migration.
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('vendor_system', 10, 'Dell'),
  ('vendor_system', 20, 'Lenovo'),
  ('vendor_system', 30, 'HP'),
  ('vendor_system', 40, 'Apple Business Manager'),
  ('config_source', 30, 'Vendor lookup confirmed by a human');
-- M22 refuses a response without a vendor; it admits a vendor without a response. Close the tuple both ways, under
-- every role: a vendor code, its raw response and config_source 30 exist together or not at all. The outcome code is
-- not fixed here; the one thing refused is a vendor row wearing 10, whose alias says no vendor data was obtained.
-- Every row written before this migration carries a NULL vendor with codes 10, or is an all-NULL reversal.
ALTER TABLE itam.intake_capture ADD CONSTRAINT intake_vendor_evidence CHECK ((
  (vendor_system_code IS NULL) = (raw_vendor_response IS NULL)
  AND (vendor_system_code IS NULL OR vendor_system_code IN (10, 20, 30, 40))
  AND (vendor_system_code IS NOT NULL) = (config_source_code IS NOT DISTINCT FROM 30)
  AND (vendor_system_code IS NULL OR enrichment_status_code IS DISTINCT FROM 10)
) IS TRUE);
-- >>> end C73

INSERT INTO migration (number, name) VALUES (63, 'serial_enrichment_seam');
COMMIT;
