-- M16 — align S8 queue aliases with the six queues in the locked screen design.
-- Codes remain stable; aliases are mutable by contract.

BEGIN;

UPDATE itam.code_alias
SET alias = CASE code
  WHEN 801 THEN 'Failed syncs'
  WHEN 802 THEN 'Overdue loaners'
  WHEN 803 THEN 'Pending retrieval'
  WHEN 804 THEN 'Orphan seats'
  WHEN 805 THEN 'Wipe pending'
  WHEN 806 THEN 'Security forced replacements'
END
WHERE vocabulary = 'exception_queue' AND code BETWEEN 801 AND 806;

INSERT INTO itam.migration (number, name) VALUES (16, 's8-exception-queue-aliases');

COMMIT;
