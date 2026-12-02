-- M08 — readers-and-watchers. Assembled by ops/assemble-wave.py from C23, C24, C25; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C23 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C23 — verbatim from specs/001-itam-phase1/components/C23.md
-- M08 (budget-and-forecast partition) — budget lines, breach evaluations,
-- forecast report rows, hiring-plan snapshots.
-- lld.md § 5 / lld-sections/12-tables-facts.md § 5; money.md §§ 2-3;
-- lld-services.md §§ budget, forecast (lld-sections/23-svc-money.md).
-- M08's other partitions (reminder-engine, reconciliation, sync-health) are
-- siblings and are NOT here.
--
-- NO BUDGET DATA IS SEEDED. N42 (owner of budget-line entry) and N43 (the
-- category_code vocabulary) are open; an unloaded quarter is a first-class
-- state, and empty tables are the honest state, not a gap.
-- NO THRESHOLD EXISTS ANYWHERE (E9): no column, no CHECK, no comparison.
-- The forecast's two waves are never blended: there is no total column on
-- forecast_report, and none may be added (gate 3.7, the single most
-- important refusal in the cluster).

-- Columns verbatim from lld.md § 5. category_code is bare SMALLINT (N43);
-- fy/quarter are bare SMALLINT — the LLD states no range and none is invented
-- (the India FY calendar and its quarter arithmetic live in the shared
-- Asia/Kolkata module, C23a's code, never in a CHECK here).
CREATE TABLE itam.budget_line (
    budget_line_id     UUID PRIMARY KEY,
    fy                 SMALLINT NOT NULL,
    quarter            SMALLINT NOT NULL,
    category_code      SMALLINT NOT NULL,
    location           TEXT NOT NULL,
    budget_paise       BIGINT NOT NULL,
    currency           CHAR(3) NOT NULL DEFAULT 'INR',
    loaded_by_actor_id UUID NOT NULL,
    valid_from         timestamptz NOT NULL,
    valid_to           timestamptz NULL
);

-- "superseding a line closes the old row's valid_to and inserts a new one"
-- (money.md § 2.3): at most one open row per key. location has no NULL
-- semantics to decide, so a partial unique index enforces exactly that
-- sentence.
CREATE UNIQUE INDEX budget_line_one_open_per_key_ix
    ON itam.budget_line (fy, quarter, category_code, location)
    WHERE valid_to IS NULL;

-- The one lawful UPDATE on budget_line is the supersede close: valid_to from
-- NULL to an instant, every other column unchanged. Deletion is refused
-- outright. "Nothing is edited in place, so 'what was the Q2 budget when
-- that approval was flagged' stays answerable years later" (money.md § 2.3).
CREATE FUNCTION itam.budget_line_supersede_only() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'itam.budget_line rows are never deleted: supersede by closing valid_to and inserting a new row (money.md 2.3 write contract)';
    END IF;
    IF NEW.valid_to IS NULL
       OR (to_jsonb(NEW) - 'valid_to') IS DISTINCT FROM (to_jsonb(OLD) - 'valid_to') THEN
        RAISE EXCEPTION 'itam.budget_line is never edited in place: only valid_to NULL->instant is lawful; everything else is a new effective row (money.md 2.3 write contract)';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER budget_line_supersede_only
    BEFORE UPDATE OR DELETE ON itam.budget_line
    FOR EACH ROW EXECUTE FUNCTION itam.budget_line_supersede_only();

-- Columns verbatim from lld.md § 5. would_breach "null when
-- sku_price_available is false — never a zero and never a breach": the CHECK
-- transcribes that parenthetical. The append-only refusal that makes the row
-- load-bearing — "if the append fails, the approval card is not sent" — is
-- C23a's transaction, not schema; here the row simply can never be modified.
CREATE TABLE itam.budget_breach_evaluation (
    evaluation_id          UUID PRIMARY KEY,
    request_id             UUID NOT NULL,
    evaluated_at           timestamptz NOT NULL,
    budget_line_id         UUID NOT NULL,
    sku_price_available    BOOLEAN NOT NULL,
    would_breach           BOOLEAN NULL,
    budget_paise           BIGINT,
    actual_paise           BIGINT,
    committed_paise        BIGINT,
    remaining_before_paise BIGINT,
    remaining_after_paise  BIGINT,
    currency               CHAR(3) NOT NULL DEFAULT 'INR',
    CONSTRAINT breach_unpriced_is_null CHECK (
        sku_price_available OR would_breach IS NULL
    )
);

-- Report rows per lld.md § 4's generic shape — "(grain keys, figure_paise
-- BIGINT, currency CHAR(3) NOT NULL DEFAULT 'INR', computed_at timestamptz
-- NOT NULL)" — with § 5's forecast additions. Grain keys (fy, quarter,
-- sku_code, location) are the read contract's own grouping (money.md § 3.2).
-- No PK: these rows are cleared and refilled by the scheduled compute job;
-- "deleting them and re-running must reproduce identical numbers" (E5) is the
-- report-table pattern, so forecast_report deliberately takes NO append-only
-- trigger — "loading a plan is an append, never an edit" attaches to
-- hiring_plan_snapshot below, not to the report rows.
-- No total column exists, by gate 3.7. wave_code is bare SMALLINT: the
-- replacement/joiner integers are enumerated nowhere (N53's family).
-- plan_loaded_on "required on the joiner series; absent => the series is
-- unavailable, never 0" — the NULL is meaningful, so the column is nullable
-- verbatim and no CHECK forces it present.
CREATE TABLE itam.forecast_report (
    fy                  SMALLINT NOT NULL,
    quarter             SMALLINT NOT NULL,
    sku_code            SMALLINT NOT NULL,
    location            TEXT NOT NULL,
    wave_code           SMALLINT NOT NULL,
    figure_paise        BIGINT,
    currency            CHAR(3) NOT NULL DEFAULT 'INR',
    computed_at         timestamptz NOT NULL,
    plan_loaded_on      DATE NULL,
    plan_source         TEXT NULL,
    sku_price_available BOOLEAN NOT NULL,
    CONSTRAINT forecast_unpriced_never_zero CHECK (
        sku_price_available OR figure_paise IS NULL
    )
);

-- Columns verbatim from lld.md § 5, and that is the entire list: "payload
-- columns per the plan artifact" — the artifact does not exist (PeopleLead;
-- NEEDS_LIVE_WIRE), so none land. Loading a plan is an append, never an edit.
CREATE TABLE itam.hiring_plan_snapshot (
    snapshot_id    UUID PRIMARY KEY,
    plan_loaded_on DATE NOT NULL,
    plan_source    TEXT NOT NULL,
    recorded_at    timestamptz NOT NULL
);

-- Append-only for the evaluation record and the snapshot: the raising-trigger
-- pattern that covers the superuser and migration paths a grant cannot reach
-- (the pattern lld.md states for the log tables; C0/C10/C16 apply it).
CREATE FUNCTION itam.budget_rows_never_modified() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.% rows are append-only: never updated, never deleted (money.md 2.3 / 3.3)', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER budget_breach_evaluation_append_only
    BEFORE UPDATE OR DELETE ON itam.budget_breach_evaluation
    FOR EACH ROW EXECUTE FUNCTION itam.budget_rows_never_modified();
CREATE TRIGGER hiring_plan_snapshot_append_only
    BEFORE UPDATE OR DELETE ON itam.hiring_plan_snapshot
    FOR EACH ROW EXECUTE FUNCTION itam.budget_rows_never_modified();

-- Each numbered migration owns its registration row (C0's M01 convention).
-- >>> end C23

-- <<< partition C24 — verbatim from specs/001-itam-phase1/components/C24.md
-- <<< partition C24 (reminder-engine) — M08, middle of three (budget/forecast
-- before, reconciliation after — lld-sections/16-migrations.md's M08 row).
-- Table shapes transcribed verbatim from design/services/watchers.md § 1.3's
-- write contract and § 1.2's getQueue read shape — the only sources in the pack
-- that name reminder-engine columns (R32e, prd.md). Cadence, exception-type
-- integers, non-snoozable flags, rung-to-recipient mapping and the
-- acknowledgement write path stay NEEDS_LIVE_WIRE (N16, N20, N21, N53-family,
-- N87) -- no value or table is invented for any of them. No India-calendar
-- date arithmetic appears below: 24-svc-watchers.md and C23.md:61 both place
-- that computation in the shared time module (C1, service code), never in a
-- CHECK or a generated column here.

-- The event-kind vocabulary. Directly named, closed, three values, stated
-- nowhere else ("Writes only its own append-only reminder_event rows (send,
-- snooze, cleared ...)" -- watchers.md § "reminder-engine" heading and the
-- 24-svc-watchers.md corpus). code_alias is applied (M02) and append-only; a
-- wholly new vocabulary arrives by a later numbered migration's INSERT. The
-- authority is 13-code-tables.md § "Reserved and open" ("Same migration, later
-- fold ... seeded by the seed migration under this same row shape when its
-- owning decision lands") and the precedent is M10, which seeds legality data
-- in a later numbered migration because M02/M03 are applied and append-only.
-- (An earlier draft cited M09 as the precedent -- false, M09 inserts no
-- code_alias rows; corrected against the file.) The three words are the
-- contract's own: watchers.md names the send row, "a snooze event type" and
-- "a cleared event type" (§ 1.3 write contract, rows 70-71).
INSERT INTO code_alias (vocabulary, code, alias) VALUES
  ('reminder_event_type', 10, 'Send'),
  ('reminder_event_type', 20, 'Snooze'),
  ('reminder_event_type', 30, 'Cleared');

-- reminder_event -- the service's only write surface ("It writes only into its
-- own append only tables, never into anyone else's state", watchers.md § 1.3).
-- Append-only, E5: every queue is "a projection derived from the underlying due
-- dates plus this log. There is no editable is_overdue column and no editable
-- queue_status field" (§ 1.3) -- no such columns exist below.
CREATE TABLE reminder_event (
  reminder_event_id  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    -- No source names this PK column. Follows the pack's own UUID-surrogate
    -- convention for an append-only log (movement.movement_id,
    -- service_identity.service_identity_id -- migrations/M04-spine.up.sql) --
    -- mechanical DDL bureaucracy every table in this pack already carries, not
    -- a fact any contract decides.
  event_type_code    SMALLINT    NOT NULL,
    -- 'reminder_event_type' above: 10 send, 20 snooze, 30 cleared.

  exception_row_id   UUID        NOT NULL,
    -- "exception row id" -- watchers.md § 1.3's send-row write contract; the
    -- same field getQueue returns as `exception_row_id` (§ "getQueue",
    -- 24-svc-watchers.md). NEEDS_LIVE_WIRE: what mints this id. The seven
    -- queues read six other services' tables that share no common surrogate
    -- key today (loaner movements, leaver status, wipe evidence, coverage/
    -- renewal dates, stale approvals, orphan seats); deriving one value per
    -- queue kind is C24a's decision, not this column's.

  rung                SMALLINT   NULL,
    -- "rung" (send-row contract) / "ladder_rung" (getQueue). Required on a
    -- send row only -- nothing in either source ties a rung to a snooze or a
    -- cleared row; the send-shape CHECK below is where that requirement lives.
  channel             TEXT       NULL,
    -- "channel" (send-row contract). "Sends go to notification as DMs, never
    -- channel posts" (24-svc-watchers.md) fixes the value's meaning, not the
    -- column's existence or type -- no enum is minted for it here.
  recipient           TEXT       NULL,
    -- "recipient" (send-row contract). No FK: a recipient may be a holder, a
    -- manager, or the Sysadmin role, and the rung-to-recipient mapping is
    -- N16 -- NEEDS_LIVE_WIRE, an admin-config policy dial, not a schema fact.

  actor_kind_code     SMALLINT   NULL,
  actor_id            TEXT       NULL,
    -- "Appends the snooze event with actor NOT NULL" (watchers.md § 1.3);
    -- snooze()'s own signature carries "actor: ActorRef" (24-svc-watchers.md).
    -- Shape matches the pack's existing ActorRef pair (movement.actor_kind_code
    -- / movement.actor_id, migrations/M04-spine.up.sql) rather than minting a
    -- second actor encoding. NOT NULL is enforced by the snooze-shape CHECK
    -- below, exactly as the corpus states it -- nothing requires an actor on a
    -- send or a cleared row, so nullable there.
  reason_code         SMALLINT   NULL,
  snooze_until        DATE       NULL,
    -- snooze()'s own signature: "reason_code: SMALLINT, snooze_until: date",
    -- and "throws SnoozeReasonMissingError without a reason code and a return
    -- date" (24-svc-watchers.md). reason_code's own vocabulary is
    -- NEEDS_LIVE_WIRE (N53-family, the admin-config snooze_permitted/reason
    -- table) -- the column is cited, its seed is not, exactly as C14a leaves
    -- its unseeded vocabularies uncoded.

  cleared_by_event_id UUID       NULL,
    -- "a cleared event naming the movement or seat event that removed the
    -- condition" (watchers.md § 1.3). No FK: the named event may be a row in
    -- itam.movement or a seat event inside licence-engine, a table this pack
    -- has not minted -- an FK to one target would decide a case the corpus
    -- leaves open (exactly C14a's "the amendment decides; this file does
    -- not" posture, applied here to which service owns the clearing event).
    -- Required on a cleared row by the CHECK below; resolving *which* table it
    -- points at is C24a's read, not this column's constraint.

  idempotency_key     TEXT       NULL,
    -- "idempotency key" -- send-row contract, verbatim. "Idempotency: one send
    -- row per (exception_row_id, rung, day)" (24-svc-watchers.md) names the
    -- rule; computing "day" is India-calendar arithmetic, which the pack
    -- places in the shared time module (C1), never in schema (C23.md:61:
    -- "Asia/Kolkata module, C23a's code, never in a CHECK here" -- the same
    -- rule binds a generated column equally). C24a computes the key from that
    -- module; this table only enforces the invariant once computed, via the
    -- unique index below -- required, so a null key on a send row cannot slip
    -- the idempotency floor.

  event_at            timestamptz NOT NULL,
  recorded_at         timestamptz NOT NULL DEFAULT now(),
    -- E4; both names appear verbatim in the send-row contract and match the
    -- pack's movement.event_at / movement.recorded_at pair.

  CONSTRAINT reminder_event_type_known CHECK (event_type_code IN (10, 20, 30)),
  CONSTRAINT reminder_event_send_shape CHECK (
    event_type_code <> 10
    OR (rung IS NOT NULL AND channel IS NOT NULL AND recipient IS NOT NULL
        AND idempotency_key IS NOT NULL)
  ),
  CONSTRAINT reminder_event_snooze_shape CHECK (
    event_type_code <> 20
    OR (actor_kind_code IS NOT NULL AND actor_id IS NOT NULL
        AND reason_code IS NOT NULL AND snooze_until IS NOT NULL)
  ),
  CONSTRAINT reminder_event_cleared_shape CHECK (
    event_type_code <> 30 OR cleared_by_event_id IS NOT NULL
  )
);

-- getQueue's own read shape: {exception_row_id, first_due_at, ladder_rung,
-- last_chase_at, last_chased_actor, snooze_until, snooze_reason_code} "from own
-- tables" (24-svc-watchers.md) -- this index is that projection's access path.
CREATE INDEX reminder_event_queue_ix ON reminder_event (exception_row_id, rung, event_at);

-- "Idempotency: one send row per (exception_row_id, rung, day)" enforced as a
-- constraint on the app-computed key, not left to convention -- "overlapping
-- runs cannot double-send" (24-svc-watchers.md).
CREATE UNIQUE INDEX reminder_event_send_idempotency_uq
  ON reminder_event (idempotency_key) WHERE event_type_code = 10;

-- E5, the C10 pattern named in this pack's own instructions: REVOKE, plus a
-- BEFORE UPDATE OR DELETE trigger that raises (components/C10.md:140-153).
-- "Snoozing never clears the underlying fact; only a cleared event ... does"
-- (watchers.md § 1.3) is the same append-only posture stated in words.
CREATE FUNCTION reminder_event_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'itam.reminder_event is append-only: a wrong row is retired by a cleared event, never an UPDATE or a DELETE (E5)';
END;
$$ LANGUAGE plpgsql;

REVOKE UPDATE, DELETE, TRUNCATE ON reminder_event FROM PUBLIC;
-- Belt-and-suspenders, matching movement's own explicit narrowing
-- (migrations/M04-spine.up.sql:290) -- M04's schema-wide default privilege
-- already limits itam_app to SELECT+INSERT on every table this pack creates
-- from that point forward (ALTER DEFAULT PRIVILEGES ... GRANT SELECT, INSERT
-- ON TABLES TO itam_app), so this line is defensive, not load-bearing; the
-- trigger below is what actually refuses the write, from any role.
REVOKE UPDATE, DELETE ON reminder_event FROM itam_app;

CREATE TRIGGER reminder_event_no_update_delete
  BEFORE UPDATE OR DELETE ON reminder_event
  FOR EACH ROW EXECUTE FUNCTION reminder_event_append_only();

-- NOT WRITTEN: the acknowledgement counter. "The acknowledgement counter
-- (sends per row per rung, acknowledgements against them) is a required
-- table, not a metric -- until it exists, ladder health is an opinion"
-- (getQueue's own doc, 24-svc-watchers.md). The "sends per row per rung" half
-- is already answerable as a projection over reminder_event (COUNT(*) WHERE
-- event_type_code = 10 GROUP BY exception_row_id, rung) -- no separate table
-- earns its keep for that half alone, under this pack's own E5 rule that
-- current/aggregate state is derived, never hand-kept, wherever a log already
-- carries the facts. The "acknowledgements against them" half has no write
-- path anywhere in the cited interface -- runReminderSweep, snooze and
-- getQueue are the whole surface (24-svc-watchers.md § reminder-engine), and
-- none of the three records an acknowledgement. Writing a column list for an
-- action the pack never defines would mint a write path nobody decided (THE
-- LAW, rule 5). Carried as an open wire, not silently dropped: an
-- acknowledge()-shaped method (or equivalent) must land in the service
-- contract before this table can be shaped, at which point it is C24c, not a
-- revision of this partition.
-- >>> end C24
-- >>> end C24

-- <<< partition C25 — verbatim from specs/001-itam-phase1/components/C25.md
-- M08 (reconciliation partition, C25) — cycle rows, the append-only observation
-- log, the discrepancy classification log, and the accuracy report.
-- gates-and-truth.md § 3 ("reconciliation"), §§ 3.1-3.3, 3.6-3.7;
-- lld-sections/24-svc-watchers.md § `reconciliation` (the four signatures,
-- verbatim field lists); lld-sections/16-migrations.md M08 row;
-- registry-and-movement.md §§ 1.3, 1.6, 1.7; SCREEN-LIST.md rows S21, H1;
-- 13-code-tables.md § "Reserved and open" (R32c).
-- M08's other partitions (budget/forecast — C23; reminder-engine — C24) are
-- siblings and are NOT here.
--
-- NOTHING PUBLISHES A NUMBER: no cadence (N26), no coverage floor (N27), no
-- fleet count (N47) is stored anywhere below — those stay policy dials and a
-- derived query, per gates-and-truth.md § 3.2/3.6. discrepancy_type_code
-- carries NO seed, NO FK, NO CHECK on its value space (R32c) — the six named
-- discrepancy kinds stay word aliases until a later numbered seed lands them.
-- No writer-identity column exists for observation_recorded or
-- accuracy_computed (both NEEDS_LIVE_WIRE, gates-and-truth.md § 3.3) — adding
-- one would resolve an open marker by insertion.

-- itam.reconciliation_cycle — the header a cycle is opened with.
-- "openCycle(scope: {sites, window, asset_filter}, actor: ITLead): CycleRef"
-- (24-svc-watchers.md § reconciliation). `window` is pulled into its own
-- typed instant columns because a window is unambiguously a time boundary
-- (E4); `sites` and `asset_filter` stay bundled in `scope`, exactly as C18's
-- `delta` and C10's payload columns carry an undecided-shape fact under a
-- named JSONB rather than inventing a decomposition nobody wrote — the
-- signature names them as members of one `scope` object and decides nothing
-- about either member's internal shape. `actor` is TEXT, matching
-- itam.movement.actor_id's own shape (no FK — the same pattern, because an
-- actor here may later be system as well as human, per movement's own
-- convention).
CREATE TABLE itam.reconciliation_cycle (
    cycle_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scope               JSONB NOT NULL,
    window_start        timestamptz NOT NULL,
    window_end          timestamptz NOT NULL,
    opened_by_actor_id  TEXT NOT NULL,
    opened_at           timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT reconciliation_cycle_window_order CHECK (window_end > window_start)
);

-- A cycle's header is never touched again after openCycle writes it; closure
-- is a separate append-only fact below, never an UPDATE here (E5).
CREATE FUNCTION itam.reconciliation_cycle_immutable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.reconciliation_cycle is append-only: scope and window are fixed at open; closure is a row in itam.reconciliation_cycle_closure, never an edit here (E5)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reconciliation_cycle_no_update
    BEFORE UPDATE OR DELETE ON itam.reconciliation_cycle
    FOR EACH ROW EXECUTE FUNCTION itam.reconciliation_cycle_immutable();

REVOKE UPDATE, DELETE ON itam.reconciliation_cycle FROM itam_app;

-- itam.reconciliation_cycle_closure — "closeCycle(cycle_id, actor): void".
-- One row per cycle: cycle_id IS the primary key, so a second close is a
-- primary-key violation, not a second event to reconcile — the schema itself
-- enforces "closes exactly once" rather than a CHECK re-deriving it. Whether
-- a cycle is currently open is DERIVED (E5): NOT EXISTS a closure row for it,
-- never a mutable status column on the header above.
CREATE TABLE itam.reconciliation_cycle_closure (
    cycle_id            UUID PRIMARY KEY REFERENCES itam.reconciliation_cycle (cycle_id),
    closed_by_actor_id  TEXT NOT NULL,
    closed_at           timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION itam.reconciliation_cycle_closure_immutable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.reconciliation_cycle_closure is append-only: a cycle closes exactly once, never reopened or edited (E5)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reconciliation_cycle_closure_no_update
    BEFORE UPDATE OR DELETE ON itam.reconciliation_cycle_closure
    FOR EACH ROW EXECUTE FUNCTION itam.reconciliation_cycle_closure_immutable();

REVOKE UPDATE, DELETE ON itam.reconciliation_cycle_closure FROM itam_app;

-- itam.reconciliation_observation — "recordObservation(cycle_id,
-- serial_normalised, location_code, custodian_person_id?, observed_at,
-- idempotency_key): ObservationResult" (24-svc-watchers.md § reconciliation),
-- transcribed column for column; nothing added, nothing dropped.
-- observation_kind distinguishes the two inputs SCREEN-LIST.md names for this
-- same word "reconciliation observation": S21's physical scan, and S2's
-- holder dispute ("I do not hold this", H1) — the two-value closed set
-- follows itam.request_event.event_kind's own convention (a small internal
-- marker, not a business vocabulary needing a code_alias seed).
-- serial_normalised reuses itam.normalise_serial() (created in M04, the same
-- function asset-registry's own intake path calls — gates-and-truth.md §3.5
-- names the shared capture path) rather than re-deriving normalisation here;
-- the CHECK below only asserts the stored value is already normalised, since
-- "Serial goes through normalise_serial() at the API layer" (§3.3) — the
-- normalising call is C25a's, not this table's.
-- observed_at is the physical-sighting instant; recorded_at is when the row
-- lands here. They can and do diverge: "an offline scan queue draining after
-- a reconnect" (§3.3) is offline-tolerant by design, so a row's observed_at
-- predates its recorded_at whenever the queue was offline when the sighting
-- happened — the same event_at/recorded_at split itam.movement already uses.
-- No writer-identity column: NEEDS_LIVE_WIRE per §3.3, not a column.
-- No discrepancy_type_code here: the write contract's own field list has
-- none; classification is derived on scan into its own table below.
CREATE TABLE itam.reconciliation_observation (
    observation_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cycle_id             UUID NOT NULL REFERENCES itam.reconciliation_cycle (cycle_id),
    observation_kind     TEXT NOT NULL CHECK (observation_kind IN ('scan', 'holder_dispute')),
    serial_normalised    TEXT NOT NULL
        CHECK (serial_normalised = itam.normalise_serial(serial_normalised)),
    location_code        TEXT NOT NULL,
    custodian_person_id  TEXT NULL REFERENCES itam.people_employee (person_id),
    observed_at          timestamptz NOT NULL,
    recorded_at          timestamptz NOT NULL DEFAULT now(),
    idempotency_key      TEXT NOT NULL
);

-- "Idempotency key per observation, so an offline scan queue draining after a
-- reconnect cannot double count" (§3.3) — a UNIQUE index is the mechanical
-- carrier, exactly as itam.request.idempotency_key enforces its own sentence.
CREATE UNIQUE INDEX reconciliation_observation_idempotency_uq
    ON itam.reconciliation_observation (idempotency_key);

CREATE INDEX reconciliation_observation_cycle_ix
    ON itam.reconciliation_observation (cycle_id, observed_at);
CREATE INDEX reconciliation_observation_serial_ix
    ON itam.reconciliation_observation (serial_normalised);

-- "One physical sighting, append-only … a re-scan is a second observation,
-- never an overwrite" (§3.3).
CREATE FUNCTION itam.reconciliation_observation_immutable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.reconciliation_observation is append-only: a re-scan or a repeated dispute is a second row, never an overwrite (gates-and-truth.md 3.3; E5)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reconciliation_observation_append_only
    BEFORE UPDATE OR DELETE ON itam.reconciliation_observation
    FOR EACH ROW EXECUTE FUNCTION itam.reconciliation_observation_immutable();

REVOKE UPDATE, DELETE ON itam.reconciliation_observation FROM itam_app;

-- itam.reconciliation_discrepancy_event — "Per asset discrepancy rows with a
-- discrepancy_type_code … " (§3.2 read contract) and "discrepancy_raised /
-- discrepancy_resolved | Derived on scan, resolved by a human referencing
-- the movement that fixed it" (§3.3 write contract), combined into one
-- append-only event log — the same shape itam.request_event gives a
-- two-sided lifecycle (here: raised, resolved), never a mutable status
-- column. discrepancy_type_code is bare SMALLINT, no FK, no CHECK on range,
-- NO seed (R32c/13-code-tables.md "Reserved and open") — set on a 'raised'
-- row only; a 'resolved' row carries none, because the classification does
-- not change on resolution, only the fact that it is now closed does.
-- observation_id is nullable: "found where the register does not say" and
-- duplicate-serial/tag discrepancies trace to the observation that surfaced
-- them, but "not found where the register says" (a Missing case) has no
-- observation to point to by definition — the absence itself is the fact.
-- asset_id is nullable for the same reason as "unknown asset found in the
-- field": there may be no register row to point at yet.
-- No actor column: the raising side is system-derived ("Derived on scan"),
-- and the resolving side's actor is the referenced movement's own actor_id —
-- duplicating it here would be a second, driftable copy of the same fact.
CREATE TABLE itam.reconciliation_discrepancy_event (
    discrepancy_event_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cycle_id                       UUID NOT NULL REFERENCES itam.reconciliation_cycle (cycle_id),
    event_kind                     TEXT NOT NULL CHECK (event_kind IN ('raised', 'resolved')),
    observation_id                 UUID NULL REFERENCES itam.reconciliation_observation (observation_id),
    asset_id                       UUID NULL REFERENCES itam.asset (asset_id),
    discrepancy_type_code          SMALLINT NULL,
    resolves_discrepancy_event_id  UUID NULL REFERENCES itam.reconciliation_discrepancy_event (discrepancy_event_id),
    resolved_by_movement_id        UUID NULL REFERENCES itam.movement (movement_id),
    event_at                       timestamptz NOT NULL,
    recorded_at                    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT reconciliation_discrepancy_event_shape CHECK (
        (event_kind = 'raised'
            AND discrepancy_type_code IS NOT NULL
            AND resolves_discrepancy_event_id IS NULL
            AND resolved_by_movement_id IS NULL)
        OR
        (event_kind = 'resolved'
            AND discrepancy_type_code IS NULL
            AND resolves_discrepancy_event_id IS NOT NULL
            AND resolved_by_movement_id IS NOT NULL)
    )
);

CREATE INDEX reconciliation_discrepancy_event_cycle_ix
    ON itam.reconciliation_discrepancy_event (cycle_id, event_kind);
CREATE INDEX reconciliation_discrepancy_event_asset_ix
    ON itam.reconciliation_discrepancy_event (asset_id) WHERE asset_id IS NOT NULL;

CREATE FUNCTION itam.reconciliation_discrepancy_event_immutable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.reconciliation_discrepancy_event is append-only: a resolution is a new row referencing resolves_discrepancy_event_id, never an edit of the raised row (E5)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reconciliation_discrepancy_event_append_only
    BEFORE UPDATE OR DELETE ON itam.reconciliation_discrepancy_event
    FOR EACH ROW EXECUTE FUNCTION itam.reconciliation_discrepancy_event_immutable();

REVOKE UPDATE, DELETE ON itam.reconciliation_discrepancy_event FROM itam_app;

-- itam.reconciliation_accuracy_report — "computeAccuracy(cycle_id):
-- AccuracyResult … matched over in-scope with the denominator stated
-- explicitly and computed_at shown, recomputation appending a new
-- accuracy_computed row" (§3.2-3.3). matched_count/in_scope_count are the
-- explicit denominator the contract insists on ("never the percentage
-- alone" — §3.6); the ratio itself is never stored, computed at read time
-- from the two counts, so no rounding convention is minted here. No
-- writer-identity column (NEEDS_LIVE_WIRE, §3.3, as above). No coverage
-- floor and no fleet-count default anywhere in this table: the floor
-- (N27) gates whether C25a calls INSERT at all, not a column here, and the
-- verified fleet count (N47) is this table's own in_scope_count read back
-- for the most recent cycle — no separate field.
CREATE TABLE itam.reconciliation_accuracy_report (
    report_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cycle_id        UUID NOT NULL REFERENCES itam.reconciliation_cycle (cycle_id),
    matched_count   INTEGER NOT NULL,
    in_scope_count  INTEGER NOT NULL,
    computed_at     timestamptz NOT NULL,
    CONSTRAINT reconciliation_accuracy_matched_within_scope CHECK (
        matched_count >= 0 AND matched_count <= in_scope_count
    )
);

CREATE INDEX reconciliation_accuracy_report_cycle_ix
    ON itam.reconciliation_accuracy_report (cycle_id, computed_at);

CREATE FUNCTION itam.reconciliation_accuracy_report_immutable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.reconciliation_accuracy_report is append-only: recomputation appends a new row so the KPI''s own history is auditable, never an edit (gates-and-truth.md 3.3; E5)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reconciliation_accuracy_report_append_only
    BEFORE UPDATE OR DELETE ON itam.reconciliation_accuracy_report
    FOR EACH ROW EXECUTE FUNCTION itam.reconciliation_accuracy_report_immutable();

REVOKE UPDATE, DELETE ON itam.reconciliation_accuracy_report FROM itam_app;

-- Grant layer, cited per components/C10.md:140-145's already-landed pattern:
-- ALTER DEFAULT PRIVILEGES FOR ROLE itam IN SCHEMA itam (M04/C1a) already
-- grants itam_app SELECT+INSERT on every table this migration creates — the
-- REVOKE UPDATE, DELETE statements above are this file's half of that same
-- floor, matching itam.movement's own explicit REVOKE (M04) rather than
-- relying on the default alone. No table in this partition grants UPDATE:
-- every one of the five is append-only by design, so no explicit GRANT
-- UPDATE is needed or written (contrast components/C12.md's itam.coverage,
-- which keeps UPDATE — nothing here does).
-- >>> end C25

INSERT INTO migration (number, name) VALUES (8, 'readers_and_watchers');
COMMIT;
