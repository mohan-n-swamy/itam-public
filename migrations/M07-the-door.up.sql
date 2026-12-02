-- M07 — the-door. Assembled by ops/assemble-wave.py from C16, C18; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C16, C18 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C16 — verbatim from specs/001-itam-phase1/components/C16.md
-- M07 (catalog partition) — the SKU config, effective-dated.
-- lld.md § 6 / lld-sections/11-tables-door.md § 6; the-door.md § 3 (catalog).
-- M07's other partitions (request tables, request event log, licence-engine,
-- notification) are siblings and are NOT here.
--
-- NO SKU DATA IS SEEDED. No migration in the pack populates these tables:
-- M07 is "Reversible DDL" and only M02/M03 seed. The four rows, the grade
-- rules and every price are Sysadmin configuration via S15 — and each blocked
-- today by a named wire: N37 (all four prices — NULL is the only lawful
-- value), N5 (developer/fixed-desk mapping, PeopleLead), and the unnumbered
-- choice-branch / resolution_reason_code encodings. Empty is the honest state.
--
-- resolution_reason_code: bare SMALLINT NOT NULL, no FK to code_alias, no
-- range CHECK — the vocabulary is enumerated nowhere (N53's family).

-- The LLD's exclusion constraint needs gist over a scalar (sku_code WITH =),
-- which core Postgres provides only via btree_gist. IF NOT EXISTS: a sibling
-- that already created it is fine, and the down file deliberately does not
-- drop it for exactly that reason.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Four SKUs, codes permanent, retirement active = false, never deletion.
-- "There is no fifth category" (lld.md § 6). No effective dating on this
-- table — the LLD's own column list carries none; see C16's recorded tension
-- on spec_text.
CREATE TABLE itam.catalog_sku (
    sku_code                SMALLINT PRIMARY KEY
                            CHECK (sku_code IN (1,2,3,4)),
    active                  BOOLEAN NOT NULL DEFAULT TRUE,
    spec_text               TEXT    NOT NULL,
    platform_choice_allowed BOOLEAN NOT NULL
);

-- The effective-dated attribute rows. unit_price_paise NULL is NEEDS_LIVE_WIRE
-- N37 (CHECK transcribed verbatim from lld.md § 6). The exclusion constraint is
-- the LLD's own text: sku_code WITH =, daterange(effective_from,
-- COALESCE(superseded_on,'infinity')) WITH &&.
CREATE TABLE itam.catalog_sku_version (
    sku_code         SMALLINT NOT NULL REFERENCES itam.catalog_sku (sku_code),
    effective_from   DATE     NOT NULL,
    sku_alias        TEXT     NOT NULL,
    unit_price_paise BIGINT
                     CHECK (unit_price_paise IS NULL OR unit_price_paise > 0),
    superseded_on    DATE,
    PRIMARY KEY (sku_code, effective_from),
    EXCLUDE USING gist
        (sku_code WITH =,
         daterange(effective_from, COALESCE(superseded_on, 'infinity')) WITH &&)
);

-- "same effective-dated shape" (lld.md § 6): same PK, same exclusion, same
-- date pair. The four attribute columns are transcribed as bare types — the
-- source states no NOT NULL on them.
CREATE TABLE itam.catalog_sku_upgradeability (
    sku_code            SMALLINT NOT NULL REFERENCES itam.catalog_sku (sku_code),
    effective_from      DATE     NOT NULL,
    superseded_on       DATE,
    memory_upgradeable  BOOLEAN,
    max_memory_gb       SMALLINT,
    storage_upgradeable BOOLEAN,
    max_storage_gb      SMALLINT,
    PRIMARY KEY (sku_code, effective_from),
    EXCLUDE USING gist
        (sku_code WITH =,
         daterange(effective_from, COALESCE(superseded_on, 'infinity')) WITH &&)
);

-- The resolution rule, grade-gated per R27. grade_code is hrms's
-- canonical string; nothing here evaluates designation — R27 makes designation
-- explanation, never the rule. The qualifying grades (3A,3B,3C,4A,4B,5A,5B)
-- are seeded by nobody today (see header): rows land as Sysadmin config, and
-- the choice-branch encoding is an open wire.
-- NOTE: no exclusion constraint here. The LLD states the exclusion for
-- catalog_sku_version's key (sku_code). The rule table's overlap dimension —
-- grade_code, role_class, or both, with their NULLs — is stated nowhere, and
-- writing one would silently decide NULL semantics nobody chose.
CREATE TABLE itam.catalog_grade_sku_rule (
    rule_id                BIGSERIAL PRIMARY KEY,
    grade_code             TEXT,
    role_class             TEXT,
    resolved_sku_code      SMALLINT NOT NULL REFERENCES itam.catalog_sku (sku_code),
    resolution_reason_code SMALLINT NOT NULL,
    effective_from         DATE     NOT NULL,
    superseded_on          DATE
);

-- "Today-or-forward only; no back-dated effective date" (lld.md § 6, applying
-- admin-config.md § 1.4 to config). Enforced on INSERT only, never as a CHECK
-- against CURRENT_DATE: the supersede operation is itself an UPDATE that sets
-- superseded_on on the old row, and a CHECK would refuse that UPDATE — the
-- constraint would contradict the contract's own supersede path.
CREATE FUNCTION itam.catalog_effective_from_today_forward() RETURNS trigger AS $$
BEGIN
    IF NEW.effective_from < CURRENT_DATE THEN
        RAISE EXCEPTION 'catalog config effective_from % is back-dated: today-or-forward only (admin-config.md 1.4)', NEW.effective_from;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER catalog_sku_version_effective_from_gf
    BEFORE INSERT ON itam.catalog_sku_version
    FOR EACH ROW EXECUTE FUNCTION itam.catalog_effective_from_today_forward();
CREATE TRIGGER catalog_sku_upgradeability_effective_from_gf
    BEFORE INSERT ON itam.catalog_sku_upgradeability
    FOR EACH ROW EXECUTE FUNCTION itam.catalog_effective_from_today_forward();
CREATE TRIGGER catalog_grade_sku_rule_effective_from_gf
    BEFORE INSERT ON itam.catalog_grade_sku_rule
    FOR EACH ROW EXECUTE FUNCTION itam.catalog_effective_from_today_forward();

-- "never in-place edits: a price change or an alias rename inserts a new
-- effective row" (the-door.md § 3 write contract; lld.md § 6). The one lawful
-- UPDATE on a version/rule row is the supersede — superseded_on from NULL to a
-- date, every other column unchanged — and deletion is refused outright.
-- Row comparison via to_jsonb minus superseded_on keeps the rule table-generic.
CREATE FUNCTION itam.catalog_version_rows_append_only() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'itam.% rows are never deleted: supersede with a new effective row, or set active = false (catalog write contract)', TG_TABLE_NAME;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF OLD.superseded_on IS NOT NULL THEN
            RAISE EXCEPTION 'itam.% row is already superseded: append a new effective row, never edit (catalog write contract)', TG_TABLE_NAME;
        END IF;
        IF NEW.superseded_on IS NULL
           OR (to_jsonb(NEW) - 'superseded_on') IS DISTINCT FROM (to_jsonb(OLD) - 'superseded_on') THEN
            RAISE EXCEPTION 'itam.% rows are never edited in place: only superseded_on NULL->date is lawful; everything else is a new effective row (catalog write contract)', TG_TABLE_NAME;
        END IF;
        RETURN NEW;
    END IF;
    RETURN NULL;  -- unreachable: trigger is BEFORE UPDATE OR DELETE
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER catalog_sku_version_append_only
    BEFORE UPDATE OR DELETE ON itam.catalog_sku_version
    FOR EACH ROW EXECUTE FUNCTION itam.catalog_version_rows_append_only();
CREATE TRIGGER catalog_sku_upgradeability_append_only
    BEFORE UPDATE OR DELETE ON itam.catalog_sku_upgradeability
    FOR EACH ROW EXECUTE FUNCTION itam.catalog_version_rows_append_only();
CREATE TRIGGER catalog_grade_sku_rule_append_only
    BEFORE UPDATE OR DELETE ON itam.catalog_grade_sku_rule
    FOR EACH ROW EXECUTE FUNCTION itam.catalog_version_rows_append_only();

-- "Codes 1 through 4 are permanent" — the parent rows are never deleted.
-- UPDATE stays lawful: retirement is exactly active = false.
CREATE FUNCTION itam.catalog_sku_never_deleted() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.catalog_sku rows are permanent: retirement is active = false, never deletion (the-door.md § 3)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER catalog_sku_never_deleted
    BEFORE DELETE ON itam.catalog_sku
    FOR EACH ROW EXECUTE FUNCTION itam.catalog_sku_never_deleted();

-- Each numbered migration owns its registration row (C0's M01 convention).
-- >>> end C16

-- <<< partition C18 — verbatim from specs/001-itam-phase1/components/C18.md
-- M07 (request-tables partition) — the door's own tables.
-- lld.md "Tables: the door and fulfilment" §§ 1-5 (lld-sections/11-tables-door.md);
-- the-door.md § 1 (request-workflow). Catalog (C16), licence-engine and
-- notification partitions are siblings and are NOT here.
--
-- NO DATA IS SEEDED. M07 is "Reversible DDL"; only M02/M03 seed permanent
-- integers. actor_role_code and origin_system_code land as bare SMALLINT NOT
-- NULL with no FK and no range CHECK — their vocabularies are enumerated
-- nowhere this component may mint them (N53's family).
--
-- State codes: stored as plain integers (205, not 0205 — lld.md "Code tables,
-- seeded", E1a); PostgreSQL parses the literal 0205 as 205, so the LLD's
-- verbatim "BETWEEN 0205 AND 0290" checks the 205..290 band. The four-digit
-- form is the canonical citation, kept in comments.

-- lld.md § 1: the request record. No threshold column exists on this table or
-- any other (Q8, E9). No custody, no price, no approver identity — approvers
-- are resolved live by approval-router.
CREATE TABLE itam.request (
    request_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idempotency_key       TEXT NOT NULL UNIQUE,      -- "a double tap on a phone on ServiceHub wifi creates one request, not two"
    request_ref           TEXT UNIQUE
                          CHECK (request_ref ~ '^REQ-[0-9]{4}-[0-9]{5}$'),  -- NULL until 0210; REQ-YYYY-NNNNN, never reused (R10)
    requester_employee_id TEXT NOT NULL REFERENCES itam.people_employee (person_id),
    trigger_code          SMALLINT NOT NULL
                          CHECK (trigger_code IN (10,20,30,40,50)),  -- closed set; aliases live in a code table, never here
    sku_code              SMALLINT REFERENCES itam.catalog_sku (sku_code),  -- NULL where catalog returned unmapped; no default SKU, ever
    platform_choice       BOOLEAN,                   -- set only where the resolved rule permits a choice
    created_at            timestamptz NOT NULL       -- draft creation, UTC
);

-- lld.md § 2: the append-only log, the spine of the door. "Append-only is
-- enforced as schema, not convention." ON DELETE CASCADE exists because
-- "a draft carries no child event rows and cascade deletes cleanly" — the
-- cascade is vacuous for a lawful draft and the raising trigger below refuses
-- any event delete that is not.
CREATE TABLE itam.request_event (
    event_id           BIGSERIAL PRIMARY KEY,
    request_id         UUID NOT NULL REFERENCES itam.request (request_id) ON DELETE CASCADE,
    event_kind         TEXT NOT NULL CHECK (event_kind IN
                       ('transition','approval','rejection','execution_attempt','reversal','evidence_attestation')),
    approval_leg       TEXT CHECK (approval_leg IN ('manager','security','finance')),
    from_state_code    SMALLINT CHECK (from_state_code BETWEEN 0205 AND 0290),
    to_state_code      SMALLINT CHECK (to_state_code BETWEEN 0205 AND 0290),
    actor_employee_id  TEXT REFERENCES itam.people_employee (person_id),  -- NULL for system/timer events
    actor_role_code    SMALLINT NOT NULL,            -- vocabulary unseeded (N53 family); bare by design
    origin_system_code SMALLINT NOT NULL,            -- web, Slack card, timer; bare by design
    event_at           timestamptz NOT NULL,         -- UTC
    corrects_event_id  BIGINT REFERENCES itam.request_event (event_id),   -- set on reversal rows; the corrected row is never edited
    delta              JSONB NOT NULL,               -- what changed; shape carried open (cancellation-guard wire)
    CHECK (NOT (event_kind IN ('approval','rejection') AND approval_leg IS NULL)),  -- "NOT NULL when event_kind IN ('approval','rejection')"
    CHECK (NOT (event_kind = 'transition' AND to_state_code IS NULL))               -- "NOT NULL when event_kind = 'transition'"
);

-- lld.md § 3: the derived projection. A cache with a primary key, not a
-- second source of truth; written inside the same transaction as the event
-- insert, rebuildable by replay. There is no editable status column anywhere
-- in this service — request_state_code here is the derived value, and the
-- next_action_text / current_approver_employee_id of S6 are computed live
-- from approval-router, never columns.
CREATE TABLE itam.request_current (
    request_id          UUID PRIMARY KEY REFERENCES itam.request (request_id) ON DELETE CASCADE,
    request_state_code  SMALLINT NOT NULL CHECK (request_state_code BETWEEN 0205 AND 0290),
    submitted_at        timestamptz,                 -- NULL until 0210; derived from the log
    last_transition_at  timestamptz NOT NULL         -- what the escalation ladder and the expiry timer read
);

-- lld.md § 4: the trigger gate. "The attestation is a separate write by a
-- separate human, not a checkbox on the requester's form." One row per
-- request (PK); trigger 50 always requires it, trigger 20 only where the
-- repairs did not pass through a ticket (that basis is an open wire — C18a).
CREATE TABLE itam.request_attested_evidence (
    request_id           UUID PRIMARY KEY REFERENCES itam.request (request_id) ON DELETE CASCADE,
    trigger_code         SMALLINT NOT NULL CHECK (trigger_code IN (20,50)),
    it_actor_employee_id TEXT NOT NULL REFERENCES itam.people_employee (person_id),
    evidence_ref         JSONB NOT NULL,             -- the measurement artifact or repair-count basis
    attested_at          timestamptz NOT NULL        -- UTC
);

-- lld.md § 5: the recorded ladder verdict. fulfilment-resolver owns nothing
-- and writes nothing; request-workflow records the verdict in its own
-- transaction. One row per rung evaluated, cheapest first, stopping at the
-- first rung that works.
CREATE TABLE itam.request_fulfilment_rung (
    request_id     UUID NOT NULL REFERENCES itam.request (request_id) ON DELETE CASCADE,
    evaluated_at   timestamptz NOT NULL,             -- UTC
    rung           SMALLINT NOT NULL CHECK (rung BETWEEN 0 AND 9),
    outcome        TEXT NOT NULL CHECK (outcome IN ('selected','refused')),
    refusal_reason TEXT,                             -- NOT NULL when 'refused', NULL otherwise
    PRIMARY KEY (request_id, evaluated_at, rung),
    CHECK ((outcome = 'refused' AND refusal_reason IS NOT NULL)
        OR (outcome = 'selected' AND refusal_reason IS NULL))
);

-- "The ladder stops at the first selected; at most one selected row per
-- evaluation" (lld.md § 5), as a partial unique index.
CREATE UNIQUE INDEX request_fulfilment_one_selected_ix
    ON itam.request_fulfilment_rung (request_id, evaluated_at)
    WHERE outcome = 'selected';

-- "Append-only is enforced as schema, not convention: REVOKE UPDATE, DELETE ON
-- request_event FROM every role including the owner app role except the
-- migration role" (lld.md § 2). Grants cannot reach the superuser or
-- migration paths, so the raising trigger covers them — the pattern M01/M04
-- apply and C0 states. Corrections are new reversal rows referencing
-- corrects_event_id (E5).
CREATE FUNCTION itam.request_event_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.request_event is append-only: corrections are new reversal rows referencing corrects_event_id, never an edit or a delete (E5)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER request_event_append_only
    BEFORE UPDATE OR DELETE ON itam.request_event
    FOR EACH ROW EXECUTE FUNCTION itam.request_event_append_only();

REVOKE UPDATE, DELETE ON itam.request_event FROM PUBLIC;
-- The app role's name is C0's to have landed (the seam's own example uses
-- itam_app); revoke from it too if it exists. Re-anchor to the on-disk role.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'itam_app') THEN
        EXECUTE 'REVOKE UPDATE, DELETE ON itam.request_event FROM itam_app';
    END IF;
END
$$;

-- lld.md § 4: "The distinct-from-requester rule is cross-table, so it is a
-- BEFORE trigger, not a CHECK." Self-supplied evidence does not leave 0210
-- (the-door.md gate 1).
CREATE FUNCTION itam.request_attestation_distinct_actor() RETURNS trigger AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM itam.request r
               WHERE r.request_id = NEW.request_id
                 AND r.requester_employee_id = NEW.it_actor_employee_id) THEN
        RAISE EXCEPTION 'attested evidence: the IT actor must be NOT NULL and distinct from the requester — a separate write by a separate human (the-door.md gate 1)';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER request_attestation_distinct_actor
    BEFORE INSERT OR UPDATE ON itam.request_attested_evidence
    FOR EACH ROW EXECUTE FUNCTION itam.request_attestation_distinct_actor();

-- The finance-row guard, as the log-level backstop. the-door.md gate 3: "A
-- request may not reach state 0270 without a finance-approval row in its own
-- event log. … This is the transition guard, not a convention, and it is the
-- single most important refusal in this service." There is no 0230->0270 row
-- at all (C3's seed), and no 0250->0270 for a request with no 0240 in its
-- history; this trigger makes the invariant hold in the log itself, whatever
-- the caller. assertTransition (C18a) still owns the (from, to, actor)
-- tuple legality against state_transition.
CREATE FUNCTION itam.request_finance_row_guard() RETURNS trigger AS $$
BEGIN
    IF NEW.event_kind = 'transition' AND NEW.to_state_code = 270 THEN
        IF NOT EXISTS (SELECT 1 FROM itam.request_event e
                       WHERE e.request_id = NEW.request_id
                         AND e.event_kind = 'approval'
                         AND e.approval_leg = 'finance') THEN
            RAISE EXCEPTION 'no committed spend without finance: a transition to 0270 requires an event_kind=approval, approval_leg=finance row in the request''s own event log (the-door.md gate 3)';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER request_finance_row_guard
    BEFORE INSERT ON itam.request_event
    FOR EACH ROW EXECUTE FUNCTION itam.request_finance_row_guard();

-- The rung-9 guard, verbatim form: "a row with rung = 9 AND outcome =
-- 'selected' is refused (deferred constraint trigger) unless rungs 0-8 of the
-- same evaluation each exist with outcome = 'refused' and a non-NULL
-- refusal_reason" (lld.md § 5). Deferred so one evaluation's rows land in one
-- transaction and are judged at commit. Note the schema's closed vocabulary
-- is ('selected','refused') — fulfilment-resolver's 'unevaluable' outcome is
-- the resolver's own return shape; an unevaluable rung is recorded here as a
-- refused row whose reason cites the open wire (N73/N74), never as a quiet
-- pass, and assertRungNineReachable (C18a) refuses rung 9 on any
-- unevaluable input.
CREATE FUNCTION itam.request_rung_nine_guard() RETURNS trigger AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM itam.request_fulfilment_rung r
               WHERE r.request_id = NEW.request_id
                 AND r.evaluated_at = NEW.evaluated_at
                 AND r.rung = 9 AND r.outcome = 'selected') THEN
        IF (SELECT count(*) FROM itam.request_fulfilment_rung r
            WHERE r.request_id = NEW.request_id
              AND r.evaluated_at = NEW.evaluated_at
              AND r.rung BETWEEN 0 AND 8
              AND r.outcome = 'refused'
              AND r.refusal_reason IS NOT NULL) <> 9 THEN
            RAISE EXCEPTION 'rung-9 guard: a request may not reach rung 9 without every rung 0-8 recorded as tried and failed, with a reason (the-door.md § 2, the gate)';
        END IF;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER request_rung_nine_guard
    AFTER INSERT OR UPDATE ON itam.request_fulfilment_rung
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION itam.request_rung_nine_guard();

-- Each numbered migration owns its registration row (C0's M01 convention).
-- >>> end C18

INSERT INTO migration (number, name) VALUES (7, 'the_door');
COMMIT;
