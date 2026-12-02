-- M18 — audit entity type vocabulary needed by hrms sync.
BEGIN;
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('entity_type', 10, 'people_employee');
INSERT INTO itam.migration (number, name) VALUES (18, 'entity-type-seed');
COMMIT;
