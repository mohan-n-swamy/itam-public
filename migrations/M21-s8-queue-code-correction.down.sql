-- M21 — s8-queue-code-correction. Assembled by ops/assemble-wave.py from C32; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C32 — verbatim from specs/001-itam-phase1/components/C32.md
-- Reverse of M21's code-correction partition, lawful only while 21 is the
-- highest applied number: itam.migration is append-only so this file cannot
-- and does not remove the register row. Note what "reverse" means here: it
-- returns 0801-0806 to the M16 text and drops 0807-0812, i.e. it restores the
-- repurpose this wave exists to correct. Run it only to unwind a wave that was
-- never meant to land, never as a way back to the M16 bindings.
DO $$
BEGIN
    IF (SELECT max(number) FROM itam.migration) <> 21 THEN
        RAISE EXCEPTION 'cannot reverse M21 s8-queue-code-correction partition: a later migration is applied';
    END IF;
END
$$;

DELETE FROM itam.code_alias
WHERE vocabulary = 'exception_queue' AND code BETWEEN 807 AND 812;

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
-- >>> end C32

COMMIT;
