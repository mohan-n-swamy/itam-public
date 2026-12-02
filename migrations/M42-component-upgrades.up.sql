-- M42 — component-upgrades. Assembled by ops/assemble-wave.py from C51; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C51 — verbatim from specs/001-itam-phase1/components/C51.md
INSERT INTO code_alias(vocabulary,code,alias) VALUES
  ('request_state',265,'Component upgrade completed'),
  ('service_event_type',40,'RAM upgrade completed');
INSERT INTO state_transition(domain_code,from_state_code,to_state_code,actor_role,guard)
VALUES ('request',250,265,'system','Finance approved the component quote; IT confirmed matching serial, approved RAM and cost, functional check, and committed configuration capture, service event and audit atomically without changing custody');
UPDATE state_transition SET guard='No ready stock, or an IT-attested component upgrade requires Finance approval of its recorded quote'
WHERE domain_code='request' AND from_state_code=230 AND to_state_code=240 AND actor_role='system';
-- >>> end C51

INSERT INTO migration (number, name) VALUES (42, 'component_upgrades');
COMMIT;
