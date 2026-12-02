-- M39 — canonical ServiceHub, lab and office locations (synthetic seed).
-- Seeds starter site master rows across five operating cities; live deployments import via M62.
BEGIN;
SET LOCAL search_path = itam;

WITH locations(name, city) AS (VALUES
('ServiceHub Central North','Bangalore'),('ServiceHub Metro East','Bangalore'),('ServiceHub Southgate','Bangalore'),
('ServiceHub Westpark','Hyderabad'),('ServiceHub Hillcrest','Hyderabad'),
('ServiceHub Metro North','Gurugram'),('ServiceHub Sector Central','Noida'),
('ServiceHub Harborside','Mumbai'),
('Central Lab 1','Bangalore'),('Central Lab 2','Hyderabad'),
('HQ Tower','Bangalore'),('Operations Command Center','Bangalore')
), inserted AS (
  INSERT INTO asset_location(name, city)
  SELECT name, city FROM locations
  ON CONFLICT (name) DO UPDATE SET city = EXCLUDED.city
  RETURNING location_id
)
SELECT count(*) FROM inserted;

INSERT INTO migration (number, name) VALUES (39, 'canonical_location_master');
COMMIT;
