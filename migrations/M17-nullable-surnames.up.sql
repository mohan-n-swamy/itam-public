-- M17 — hrms permits employees without a surname.
BEGIN;
ALTER TABLE itam.people_employee ALTER COLUMN last_name DROP NOT NULL;
INSERT INTO itam.migration (number, name) VALUES (17, 'nullable-surnames');
COMMIT;
