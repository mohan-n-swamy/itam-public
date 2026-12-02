-- M30 — security-vocabulary. Assembled by ops/assemble-wave.py from C41; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C41 — verbatim from specs/001-itam-phase1/components/C41.md
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('loss_event_kind',10,'Loss reported'),
 ('loss_event_kind',20,'Loss investigated'),
 ('loss_event_kind',30,'Loss closed unrecovered'),
 ('bar_reason',10,'Data incident under investigation'),
 ('bar_reason',20,'Security baseline cannot be applied'),
 ('bar_reason',30,'Legal or audit hold'),
 ('bar_reason',40,'Held for disposal, evidence outstanding'),
 ('action',200,'Bar placed'),
 ('action',210,'Bar lifted'),
 ('action',220,'Loss reported'),
 ('action',230,'Loss investigated'),
 ('action',240,'Loss closed unrecovered');
-- >>> end C41

INSERT INTO migration (number, name) VALUES (30, 'security_vocabulary');
COMMIT;
