-- M03 — the state_transition seed: flow 02 (request), verbatim.
-- Source of record: design/services/the-door.md § 1 "The legal transition set",
-- transcribed row by row in specs/001-itam-phase1/lld-sections/14-transitions.md.
-- Guard text is the contract's own wording, carried not paraphrased.
-- Flow 01 (custody) is NOT seeded here: no source enumerates that set.
-- NEEDS_LIVE_WIRE — until one does, applyMovement() refuses every custody
-- transition inside the transaction. That is the safe direction of the unknown.

BEGIN;

CREATE TABLE itam.state_transition (
    domain_code     TEXT     NOT NULL,
    from_state_code SMALLINT NOT NULL,
    to_state_code   SMALLINT NOT NULL,
    actor_role      TEXT     NOT NULL,
    guard           TEXT     NOT NULL,
    PRIMARY KEY (domain_code, from_state_code, to_state_code, actor_role)
);

-- Column names are the sources' own: domain_code (13-code-tables.md,
-- "state_transition (domain_code = request)"), from_state_code / to_state_code
-- (registry-and-movement.md § 2.2), actor_role and guard (10-tables-core.md:
-- "rows of (flow, from, to, actor role, guard)"). actor_role is part of the
-- primary key because "the actor role is part of the key" (14-transitions.md).
-- Codes are stored as plain integers (205, not 0205 — 13-code-tables.md, E1a);
-- the four-digit form is the canonical way a code is cited, kept in comments.

INSERT INTO itam.state_transition
    (domain_code, from_state_code, to_state_code, actor_role, guard)
VALUES
    -- 0205 -> 0210 (row 1)
    ('request', 205, 210, 'requester', 'Questionnaire complete and trigger validated. The only way out of draft other than deletion.'),
    -- 0210 -> 0220 (row 2)
    ('request', 210, 220, 'system', 'Trigger validated and IT attestation present where the trigger requires one'),
    -- 0210 -> 0280 (row 3)
    ('request', 210, 280, 'system', 'Trigger invalid, or a named non-trigger'),
    -- 0210 -> 0285 (row 4): the contract names two actors; stored as either, never a wildcard (14-transitions.md)
    ('request', 210, 285, 'requester', 'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    ('request', 210, 285, 'IT',       'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    -- 0220 -> 0225 (row 5)
    ('request', 220, 225, 'manager', 'Manager approved and the request is a policy exception'),
    -- 0220 -> 0230 (row 6)
    ('request', 220, 230, 'manager', 'Manager approved and it is not a policy exception'),
    -- 0220 -> 0280 (row 7)
    ('request', 220, 280, 'manager', 'Manager rejected'),
    -- 0220 -> 0285 (row 8)
    ('request', 220, 285, 'requester', 'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    ('request', 220, 285, 'IT',       'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    -- 0220 -> 0290 (row 9): actor string is the contract's own, "system (timer)"
    ('request', 220, 290, 'system (timer)', 'No approver action for N days (P policy dial), and the reminder ladder has already run. Only approval-pending states expire; 0230 and 0250 are system states and expiring them would hide a stuck job.'),
    -- 0225 -> 0230 (row 10)
    ('request', 225, 230, 'security', 'Security approved the exception'),
    -- 0225 -> 0280 (row 11)
    ('request', 225, 280, 'security', 'Security refused'),
    -- 0225 -> 0285 (row 12)
    ('request', 225, 285, 'requester', 'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    ('request', 225, 285, 'IT',       'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    -- 0225 -> 0290 (row 13)
    ('request', 225, 290, 'system (timer)', 'No approver action for N days (P policy dial), and the reminder ladder has already run. Only approval-pending states expire; 0230 and 0250 are system states and expiring them would hide a stuck job.'),
    -- 0230 -> 0240 (row 14)
    ('request', 230, 240, 'system', 'Pool check found nothing'),
    -- 0230 -> 0250 (row 15)
    ('request', 230, 250, 'system', 'Pool check found stock. Finance is not asked'),
    -- 0230 -> 0285 (row 16)
    ('request', 230, 285, 'requester', 'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    ('request', 230, 285, 'IT',       'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    -- 0240 -> 0250 (row 17)
    ('request', 240, 250, 'finance', 'FinanceLead approved the spend'),
    -- 0240 -> 0280 (row 18)
    ('request', 240, 280, 'finance', 'FinanceLead rejected'),
    -- 0240 -> 0285 (row 19)
    ('request', 240, 285, 'requester', 'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    ('request', 240, 285, 'IT',       'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    -- 0240 -> 0290 (row 20)
    ('request', 240, 290, 'system (timer)', 'No approver action for N days (P policy dial), and the reminder ladder has already run. Only approval-pending states expire; 0230 and 0250 are system states and expiring them would hide a stuck job.'),
    -- 0250 -> 0240 (row 21)
    ('request', 250, 240, 'system', 'The execution-time pool re-check missed on a request that never visited 0240. It goes to finance, not to a purchase'),
    -- 0250 -> 0260 (row 22)
    ('request', 250, 260, 'system', 'The movement or seat assignment committed'),
    -- 0250 -> 0270 (row 23)
    ('request', 250, 270, 'system', 'The request was finance-approved and the pool re-check missed, so the approved purchase is committed to the vendor'),
    -- 0250 -> 0285 (row 24)
    ('request', 250, 285, 'requester', 'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    ('request', 250, 285, 'IT',       'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.'),
    -- 0270 -> 0250 (row 25)
    ('request', 270, 250, 'system', 'The PO was invoiced and received; execution resumes to issue the unit');

-- Deliberately NOT seeded, per 14-transitions.md "Two contract rows that are
-- not seed rows" and "Notably absent":
--   * 0205 -> deletion: no To state, so no row; enforced in the request-write path.
--   * 0230 -> 0270: the absence IS the pool-miss guard.
--   * any withdrawal/hold/escalation state: the PRD names none.
--   * flow-01 custody rows: enumerated by no source. NEEDS_LIVE_WIRE.

DO $$
DECLARE
    n int;
BEGIN
    SELECT count(*) INTO n FROM itam.state_transition;
    IF n <> 31 THEN
        RAISE EXCEPTION 'M03: expected 31 rows, found %', n;
    END IF;
    SELECT count(*) INTO n FROM itam.state_transition
        WHERE from_state_code NOT BETWEEN 205 AND 290
           OR to_state_code   NOT BETWEEN 205 AND 290;
    IF n <> 0 THEN
        RAISE EXCEPTION 'M03: % row(s) outside the flow-02 band', n;
    END IF;
    SELECT count(*) INTO n FROM itam.state_transition
        WHERE to_state_code = 285 AND actor_role IN ('requester', 'IT');
    IF n <> 12 THEN
        RAISE EXCEPTION 'M03: cancellation rows must exist under both named actors; expected 12, found %', n;
    END IF;
    SELECT count(*) INTO n FROM itam.state_transition WHERE to_state_code = 290;
    IF n <> 3 THEN
        RAISE EXCEPTION 'M03: expected 3 expiry rows, found %', n;
    END IF;
    IF EXISTS (SELECT 1 FROM itam.state_transition
               WHERE from_state_code = 230 AND to_state_code = 270) THEN
        RAISE EXCEPTION 'M03: 0230->0270 must not exist (the pool-miss guard)';
    END IF;
    SELECT count(DISTINCT to_state_code) INTO n FROM itam.state_transition
        WHERE from_state_code = 205;
    IF n <> 1 THEN
        RAISE EXCEPTION 'M03: 0205 must have exactly one exit; draft deletion is not a transition';
    END IF;
END $$;

-- Amendment 2026-08-24 (C3-1, the same correction C2 carries as C2-1):
-- M03 registers itself, inside the same transaction, as M01 does. This file
-- was written against a runner-maintained ledger; N-STACK is open, so no
-- runner exists and C0's M01 landed the ledger as schema instead --
-- "Each numbered migration owns its registration row; nothing outside a
-- migration writes here." Without this line M03 applies but never appears in
-- itam.migration, and the register stops being the record of what is applied.
INSERT INTO itam.migration (number, name) VALUES (3, 'state_transition_seed');

COMMIT;
