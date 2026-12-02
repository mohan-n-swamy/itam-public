-- M41 — owner-first-upgrades. Assembled by ops/assemble-wave.py from C50; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C50 — verbatim from specs/001-itam-phase1/components/C50.md
UPDATE state_transition SET guard = 'Legacy: trigger validated and IT attestation present where required. named-org-owner-v1: owned asset and written reason snapshotted; named organisation owner or CoFounder must decide before IT evidence.'
WHERE domain_code='request' AND from_state_code=210 AND to_state_code=220 AND actor_role='system';
INSERT INTO state_transition(domain_code,from_state_code,to_state_code,actor_role,guard)
VALUES ('request',230,225,'system','named-org-owner-v1 only: owner approval and separate IT asset evidence recorded; Security must approve before fulfilment');
-- >>> end C50

INSERT INTO migration (number, name) VALUES (41, 'owner_first_upgrades');
COMMIT;
