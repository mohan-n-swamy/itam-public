-- M15 — S8 exception queue vocabulary.
-- Codes are stored as integers; comments show the zero-padded S8 namespace.
-- This migration adds labels only. Queue rows remain derived from source facts.

BEGIN;

INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
  ('exception_queue', 801, 'Approval overdue'),                 -- 0801
  ('exception_queue', 802, 'Asset state exception'),            -- 0802
  ('exception_queue', 803, 'Rental return due or overdue'),      -- 0803
  ('exception_queue', 804, 'Idle rented asset'),                 -- 0804
  ('exception_queue', 805, 'Consent missing'),                   -- 0805
  ('exception_queue', 806, 'Payroll confirmation missing');      -- 0806

INSERT INTO itam.migration (number, name) VALUES (15, 's8-exception-queue-seed');

COMMIT;
