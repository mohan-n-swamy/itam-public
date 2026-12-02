-- M09 — satellites. Assembled by ops/assemble-wave.py from C27, C28, C30, C31; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C27, C28, C30, C31 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C27 — verbatim from specs/001-itam-phase1/components/C27.md
-- M09 (connection-service partition) — entity S: the connection row, the
-- superseding rate rows, and the append-only SIM card-swap history.
-- design/services/connection-service.md (contract of record, 2026-08-23);
-- lld.md § "Entity S — connections and services" (lld-sections/12-tables-facts.md
-- § 6); lld.md § Migrations M09 (lld-sections/16-migrations.md).
-- M09's other partitions (work-profile, recovery-case, bulk-runner job
-- records, report-engine saved slices) are siblings, NOT here.
--
-- Carried markers, never resolved:
--   N76 — service-class vocabulary unclosed: service_class_code is bare
--         SMALLINT, no CHECK, no FK, no seed. The class list is data from the
--         resolved vocabulary, never a hardcoded set.
--   N88 — no S state codes exist: state_code is bare SMALLINT NOT NULL, no
--         seed, no alias. Unlabeled before invented.
--   N89 — the termination override's grant is unnamed; nothing here grants.
--   N90 — leaver reclamation's disposition is undecided; no column for it.
--   Unnumbered — no null-holder backfill and no queue host screen: "No
--         migration seeds entity S"; these tables land EMPTY.
--
-- Column nullability rule: the LLD's column list marks NULL explicitly where a
-- column is nullable; unmarked columns are NOT NULL here, transcribed as
-- written. bill_stream_key is UUID: invoice-store's document_tag attaches by
-- entity_id UUID (lld-sections/12-tables-facts.md § document_tag) and the bill
-- stream is the key it attaches to for connection tags. Reference columns are
-- bare UUID with NO FK: entity D and entity E have no contract-layer owner
-- (named gap), and the people/location/asset seams are other components'.

-- One row per connection or service line; connection-service is the sole
-- writer of every attribute (§ 1.1). The SIM is an ATTRIBUTE of this row
-- (R23): current_iccid plus the append-only swap history below, never an F
-- asset. monthly_cost_paise is the RATE as integer paise (E3) -- never a
-- float, never a derived total; every O record belongs to finance-rollup.
-- current_iccid is DERIVED from the latest swap (§ 1.1): the swap write moves
-- it (C27a), so this table takes NO blanket append-only trigger -- one would
-- contradict the contract's own "the current-ICCID attribute moves with it".
-- The holder-change-is-superseding rule is the sole writer's write path
-- (C27a); the schema's half of the rule is the CHECK.
CREATE TABLE itam.connection (
    connection_id          UUID PRIMARY KEY,
    provider_ref           UUID NOT NULL,
    service_class_code     SMALLINT NOT NULL,
    provider_identifier    TEXT NOT NULL,
    plan_name              TEXT NOT NULL,
    holder_kind_code       SMALLINT NULL,
    holder_person_ref      UUID NULL,
    holder_location_ref    UUID NULL,
    accountable_person_ref UUID NULL,
    asset_ref              UUID NULL,
    bill_stream_key        UUID NOT NULL,
    contract_ref           UUID NULL,
    renewal_date           DATE NOT NULL,
    monthly_cost_paise     BIGINT NOT NULL,
    currency               CHAR(3) NOT NULL DEFAULT 'INR',
    current_iccid          TEXT NULL,
    state_code             SMALLINT NOT NULL,
    recorded_at            timestamptz NOT NULL,
    -- The holder rule is a CHECK CONSTRAINT, not an application convention
    -- (§ 1.2): exactly one holder reference populated, decided by the kind.
    -- Kind 30 is NOT a null holder: it carries a mandatory accountable person
    -- ("the field is the difference between an owned cost and a forgotten
    -- one"), and the field is meaningless on kinds 10 and 20, so those kinds
    -- carry it NULL. The constraint ADMITS THE NULL kind (both holder refs
    -- null): null means "we do not know who holds this" -- an exception queue
    -- item, never merged with kind 30.
    CONSTRAINT holder_exactly_one_by_kind CHECK (
        (holder_kind_code = 10 AND holder_person_ref IS NOT NULL
             AND holder_location_ref IS NULL AND accountable_person_ref IS NULL)
        OR (holder_kind_code = 20 AND holder_location_ref IS NOT NULL
             AND holder_person_ref IS NULL AND accountable_person_ref IS NULL)
        OR (holder_kind_code = 30 AND holder_person_ref IS NULL
             AND holder_location_ref IS NULL AND accountable_person_ref IS NOT NULL)
        OR (holder_kind_code IS NULL AND holder_person_ref IS NULL
             AND holder_location_ref IS NULL)
    )
);

-- Superseding rate rows (§ 1.7): "A rate quietly changed is a monthly figure
-- every downstream report inherits with no explanation, and E5 forbids the
-- overwrite."
CREATE TABLE itam.connection_rate (
    rate_id       UUID PRIMARY KEY,
    connection_id UUID NOT NULL REFERENCES itam.connection (connection_id),
    from_paise    BIGINT NOT NULL,
    to_paise      BIGINT NOT NULL,
    actor_id      UUID NOT NULL,
    recorded_at   timestamptz NOT NULL,
    valid_from    timestamptz NOT NULL,
    valid_to      timestamptz NULL
);

-- SIM card-swap history (R23, § 1.1): append-only, "takes REVOKE UPDATE,
-- DELETE". Old ICCID, new ICCID, actor, date. Never an F insert, never a
-- custody transfer: there is no SIM row in F to receive one.
CREATE TABLE itam.connection_sim_swap (
    swap_id       UUID PRIMARY KEY,
    connection_id UUID NOT NULL REFERENCES itam.connection (connection_id),
    old_iccid     TEXT NOT NULL,
    new_iccid     TEXT NOT NULL,
    actor_id      UUID NOT NULL,
    swapped_on    DATE NOT NULL,
    recorded_at   timestamptz NOT NULL
);

-- Append-only for the two history tables: the raising-trigger pattern that
-- covers the superuser and migration paths a grant cannot reach (the pattern
-- lld.md states for the log tables; C0/C10/C16/C23/C28 apply it). Plus the
-- REVOKE the LLD names verbatim for the swap table. The app role's grants are
-- N-STACK's; PUBLIC is the role-free half of the sentence.
CREATE FUNCTION itam.connection_history_never_modified() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.% rows are append-only: never updated, never deleted (connection-service.md 1.1/1.7; E5)', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER connection_rate_append_only
    BEFORE UPDATE OR DELETE ON itam.connection_rate
    FOR EACH ROW EXECUTE FUNCTION itam.connection_history_never_modified();
CREATE TRIGGER connection_sim_swap_append_only
    BEFORE UPDATE OR DELETE ON itam.connection_sim_swap
    FOR EACH ROW EXECUTE FUNCTION itam.connection_history_never_modified();

REVOKE UPDATE, DELETE ON itam.connection_sim_swap FROM PUBLIC;

-- Each numbered migration owns its registration row (C0's M01 convention).
-- M09 is shared across five partitions; the first to land inserts the row
-- under lld.md's own name for it ("The tier-6 satellites") and later
-- partitions must NOT insert again -- hence the guard. If this file was
-- re-anchored to a fresh number (§ 1), the name is 'connection_service'.
-- >>> end C27

-- <<< partition C28 — verbatim from specs/001-itam-phase1/components/C28.md
-- M09 (work-profile partition) — the person work-profile attribute (five facts
-- on entity A) and the interview's answer rows.
-- design/services/work-profile.md (contract of record, 2026-08-23);
-- lld.md § Migrations M09; lld-services.md § work-profile
-- (lld-sections/24-svc-watchers.md lines 153-169).
-- M09's other partitions (connection-service S tables, recovery-case,
-- bulk-runner job records, report-engine saved slices) are siblings, NOT here.
--
-- Basis is a WORD ALIAS (N83): 'declared'|'evidenced', never a code, no
-- code_alias row. No memory measurement exists (N79): nothing here can settle
-- a memory claim as evidenced; corroborator_ref carries the config read or the
-- ticket-history reference. Stale is a display state computed at read (E5) --
-- no column, no code. The seven bands are seeded VERBATIM from work-profile.md
-- § 3; the vocabulary's owner is open (N77) and changes nothing here. There is
-- NO write path to a trigger: no trigger column, no request FK, and none may
-- be added (write contract, last row).

-- The five facts of § 1, one append-only row per classification act.
-- The prior profile row stays: "Append-only: the prior profile row stays, and
-- history is the whole point of the profile view" (§ 9). work_profile_code is
-- the closed seven-band set verbatim (§ 3) -- retirement of a band is
-- active = false on its code_alias row, never a renumber, so the CHECK lists
-- exactly the seeded set and a new band is a new migration.
-- classifying_hod_person_id is who classified ON THIS DATE, a fact of the
-- row; the live current-HOD check ("a cached HOD id is refused") is C28a's,
-- against people.hierarchy_v, never against this column.
CREATE TABLE itam.work_profile_row (
    profile_row_id            UUID   PRIMARY KEY,
    person_id                 TEXT   NOT NULL,
    work_profile_code         SMALLINT NOT NULL,
    basis                     TEXT   NOT NULL,
    corroborator_ref          TEXT   NULL,
    classifying_hod_person_id TEXT   NOT NULL,
    established_on            DATE   NOT NULL,
    recorded_at               timestamptz NOT NULL,
    CONSTRAINT work_profile_code_closed_set CHECK (
        work_profile_code IN (10, 20, 30, 40, 50, 60, 70)
    ),
    CONSTRAINT basis_word_alias_only CHECK (
        basis IN ('declared', 'evidenced')
    ),
    CONSTRAINT evidenced_requires_corroborator CHECK (
        basis <> 'evidenced' OR corroborator_ref IS NOT NULL
    )
);

-- Re-validation acts. date last validated is DERIVED at read (E5) as the
-- person's newest validated_on -- never a column on the person, never an
-- editable field. classify() writes a validation row in the same transaction
-- (C28a), so one derivation covers classification and every refresh; a
-- like-for-like refresh appends here with no approval round-trip (§ 9).
CREATE TABLE itam.work_profile_validation (
    validation_id    UUID   PRIMARY KEY,
    person_id        TEXT   NOT NULL,
    validated_on     DATE   NOT NULL,
    actor_person_id  TEXT   NOT NULL,
    recorded_at      timestamptz NOT NULL
);

-- Interview answers: "Stored as the evidence base behind the basis: dated,
-- attributable to the person, behavioural. Never edited; a re-interview is a
-- new set of rows" (§ 9). question_ref is TEXT, not a code: the verbatim
-- question text is stated nowhere in the pack (unnumbered marker, § header of
-- this file) and no question registry exists to key against.
CREATE TABLE itam.interview_answer (
    answer_id    UUID   PRIMARY KEY,
    person_id    TEXT   NOT NULL,
    question_ref TEXT   NOT NULL,
    answer_value TEXT   NOT NULL,
    answered_on  DATE   NOT NULL,
    recorded_at  timestamptz NOT NULL
);

-- Append-only for all three: the raising-trigger pattern that covers the
-- superuser and migration paths a grant cannot reach (the pattern lld.md
-- states for the log tables; C0/C10/C16/C23 apply it).
CREATE FUNCTION itam.work_profile_rows_never_modified() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.% rows are append-only: never updated, never deleted (work-profile.md 9 write contract; answers are never edited -- a re-interview is new rows)', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER work_profile_row_append_only
    BEFORE UPDATE OR DELETE ON itam.work_profile_row
    FOR EACH ROW EXECUTE FUNCTION itam.work_profile_rows_never_modified();
CREATE TRIGGER work_profile_validation_append_only
    BEFORE UPDATE OR DELETE ON itam.work_profile_validation
    FOR EACH ROW EXECUTE FUNCTION itam.work_profile_rows_never_modified();
CREATE TRIGGER interview_answer_append_only
    BEFORE UPDATE OR DELETE ON itam.interview_answer
    FOR EACH ROW EXECUTE FUNCTION itam.work_profile_rows_never_modified();

-- The seven-band vocabulary, aliases VERBATIM from work-profile.md § 3's own
-- table. E1: integers with mutable aliases resolved at display time. The
-- vocabulary name 'work_profile' is minted here once, per the alias rule's
-- convention. NO basis rows follow: N83 keeps every basis reference a word
-- alias, and this migration seeds no code for it.
INSERT INTO itam.code_alias (vocabulary, code, alias) VALUES
    ('work_profile', 10, 'Light office'),
    ('work_profile', 20, 'Heavy analyst'),
    ('work_profile', 30, 'Creative'),
    ('work_profile', 40, 'Builder'),
    ('work_profile', 50, 'AI-assisted builder'),
    ('work_profile', 60, 'Lab and clinical'),
    ('work_profile', 70, 'Field and mobile');

-- Each numbered migration owns its registration row (C0's M01 convention).
-- M09 is shared across five partitions; the first to land inserts the row
-- under lld.md's own name for it ("The tier-6 satellites") and later
-- partitions must NOT insert again -- hence the guard. If this file was
-- re-anchored to a fresh number (§ 1), the name is 'work_profile'.
-- >>> end C28

-- <<< partition C30 — verbatim from specs/001-itam-phase1/components/C30.md
-- M09 (bulk-runner partition) -- the job record: the only thing standing
-- between the feature and an unattributed mass write. design/services/
-- bulk-runner.md (contract of record); lld-services.md 7 bulk-runner
-- (lld-sections/24-svc-watchers.md lines 117-135); lld.md 7 Migrations M09.
-- M09's other partitions (connection-service S tables, work-profile,
-- recovery-case, report-engine saved slices) are siblings, NOT here.
--
-- Stages are POSITIONS, not states (S39's own discipline): NO flow band, NO
-- integer state codes, NO code_alias rows -- no flow-07 table is seeded here
-- or anywhere. Every stage, operation and outcome reference is a word alias.
--
-- E5: history append-only, current stage a projection derived by replay --
-- there is no editable status column on any table in this file. E4: every
-- instant is UTC timestamptz. No money column exists in this partition.
--
-- Carried markers, named not defaulted: N58 (the bar's value and the override
-- grant -- no bar column exists), N59 (the bulk-action executor), N60 (upload
-- bounds), N61 (the sync-bad-write reversal surface -- absent from the
-- operation CHECK by construction), N33 (the scope matrix), N47 (no fleet
-- count -- the blast radius divides by the ADDRESSED SCOPE, recomputed and
-- stamped per dry run).

-- The job record, from the write contract's "Job insert at upload" row and
-- section 0.1: file and digest, declared operation, declared target scope,
-- the natural key its rows match on, the actor, client-supplied idempotency
-- ("a double tap creates one job, not two"). Immutable once raised except
-- stage advancement -- and stage advancement lives in the stamp table, so
-- this table is fully append-only. drive_class is the three-way discriminator
-- of contradiction 3 (the drive, the import, the standing job); an ordinary
-- upload is none of the three and carries NULL. job_id is minted by C30a as
-- BJ-YYYY-NNNNN like R10's REQ reference; uniqueness here is what "never
-- reused" means at this layer. actor / confirmer refs are TEXT with no FK:
-- C6's and C8's landed shapes are unread by this component.
CREATE TABLE itam.bulk_job (
    job_id             TEXT PRIMARY KEY,
    file_digest        TEXT NOT NULL,
    operation_type     TEXT NOT NULL,
    declared_scope     TEXT NOT NULL,
    natural_key_column TEXT NOT NULL,
    drive_class        TEXT NULL,
    actor              TEXT NOT NULL,
    idempotency_key    TEXT NOT NULL UNIQUE,
    created_at         timestamptz NOT NULL,
    recorded_at        timestamptz NOT NULL,
    CONSTRAINT bulk_operation_permitted_only CHECK (
        operation_type IN (
            'Asset intake against a PO',
            'Invoice and document attachment',
            'Reconciliation scan results',
            'Seat assignment for a team',
            'Seat reclaim after a restructure',
            'Budget lines for a quarter',
            'Sponsored non-HR people',
            'Asset transfer between sites',
            'SKU and catalogue definitions',
            'Vendor and contract records')
    ),
    CONSTRAINT bulk_drive_class_word_alias CHECK (
        drive_class IS NULL OR drive_class IN (
            'reconciliation drive', 'legacy import', 'standing job')
    )
);

-- Stage stamps: "Parse, validate, dry run, confirm, execute, result each
-- stamp the job as reached. Positions, not state codes." Plus 'halted' --
-- the one red on S39, "partial execution is a real state, not an error."
-- Append-only; a fresh dry run on resume is a NEW stamp ('halted' ->
-- 'dry_run'), never an edit. The legal-advancement trigger below is the
-- "no stage is skippable" gate as structure.
CREATE TABLE itam.bulk_job_stage (
    stage_id      UUID PRIMARY KEY,
    job_id        TEXT NOT NULL REFERENCES itam.bulk_job,
    from_stage    TEXT NULL,
    to_stage      TEXT NOT NULL,
    actor         TEXT NOT NULL,
    stamped_at    timestamptz NOT NULL,
    recorded_at   timestamptz NOT NULL,
    CONSTRAINT bulk_to_stage_word_alias CHECK (
        to_stage IN ('upload', 'parse', 'validate', 'dry_run',
                     'confirm', 'execute', 'result', 'halted')
    ),
    CONSTRAINT bulk_from_stage_word_alias CHECK (
        from_stage IS NULL OR from_stage IN (
            'upload', 'parse', 'validate', 'dry_run',
            'confirm', 'execute', 'result', 'halted')
    )
);

-- The projection: current stage derived by replay, maintained inside the
-- stamp-insert trigger, never by an UPDATE from any caller. The one table
-- in this file without an append-only trigger because it is derived, and
-- DELETE-and-replay reproduces it exactly. A stage not yet reached carries
-- NO row and therefore no counts -- the mock's grey discipline.
CREATE TABLE itam.bulk_job_stage_current (
    job_id        TEXT PRIMARY KEY REFERENCES itam.bulk_job,
    stage         TEXT NOT NULL,
    projected_at  timestamptz NOT NULL,
    CONSTRAINT bulk_current_stage_word_alias CHECK (
        stage IN ('upload', 'parse', 'validate', 'dry_run',
                  'confirm', 'execute', 'result', 'halted')
    )
);

-- Stage 2's artifact: "Columns map to fields against a schema known in
-- advance; the natural key column is named. Never guessed." One parse per
-- job (a resume re-runs from a fresh dry run, not from parse), hence the
-- job_id primary key. The parse bounds (size, rows, timeout) are N60 --
-- stated before build, asserted by C30a's stage-2 tests, not a column here.
CREATE TABLE itam.bulk_job_parse (
    job_id             TEXT PRIMARY KEY REFERENCES itam.bulk_job,
    column_mapping     JSONB NOT NULL,
    natural_key_column TEXT NOT NULL,
    recorded_at        timestamptz NOT NULL
);

-- Stage 4's retained diff -- "the stage that earns the feature": plain
-- counts plus the blast radius as a count and a share against the ADDRESSED
-- SCOPE, "recomputed per dry run, stamped with its own as-at" -- NEVER the
-- fleet (N47). row_diff holds the row-level diff. Append-only: a resume's
-- fresh dry run is a new row; the accepted diff stays readable as the thing
-- the executor was authorised against. "Writes nothing to any entity" --
-- this row is this service's own record of a read-only computation. The
-- bar refusal (BlastRadiusBarRefusedError) is C30a's against the N58 dial;
-- no bar column exists here.
CREATE TABLE itam.bulk_job_dry_run (
    dry_run_id            UUID PRIMARY KEY,
    job_id                TEXT NOT NULL REFERENCES itam.bulk_job,
    n_created             INTEGER NOT NULL,
    n_updated             INTEGER NOT NULL,
    n_unchanged           INTEGER NOT NULL,
    n_skipped             INTEGER NOT NULL,
    n_rejected            INTEGER NOT NULL,
    blast_radius_count    INTEGER NOT NULL,
    addressed_scope_count INTEGER NOT NULL,
    scope_as_at           timestamptz NOT NULL,
    row_diff              JSONB NOT NULL,
    computed_at           timestamptz NOT NULL,
    recorded_at           timestamptz NOT NULL
);

-- Stage 5, the one human checkpoint: "the accepted diff, the confirmer
-- identity, and a written reason -- all three, or stage 6 does not open."
-- All three are NOT NULL; the execute-guard trigger below is "stage 6 does
-- not open" as structure. The accepted diff is a REFERENCE to the retained
-- dry run, never a copy -- the diff the confirmer read is the diff on record.
-- NOT unique per job: a resume re-runs confirm against the fresh dry run.
CREATE TABLE itam.bulk_job_confirm (
    confirm_id     UUID PRIMARY KEY,
    job_id         TEXT NOT NULL REFERENCES itam.bulk_job,
    dry_run_id     UUID NOT NULL REFERENCES itam.bulk_job_dry_run,
    confirmer      TEXT NOT NULL,
    written_reason TEXT NOT NULL,
    recorded_at    timestamptz NOT NULL
);

-- The override act: "an explicit act by the IT operations lead with a
-- reason, retained with the job. Absent unless requested." Actor and reason
-- NOT NULL -- "not a checkbox, not a second click on the same button."
-- Whether the actor HOLDS the grant is N58 (the S22 decision); this table
-- records the act, it does not authorise it.
CREATE TABLE itam.bulk_job_override (
    override_id  UUID PRIMARY KEY,
    job_id       TEXT NOT NULL REFERENCES itam.bulk_job,
    actor        TEXT NOT NULL,
    reason       TEXT NOT NULL,
    recorded_at  timestamptz NOT NULL
);

-- Per-row outcomes across the three row-processing stages: validation
-- (stage 3), the dry run (stage 4) and execution (stage 6). The vocabulary
-- is the mock's: created / updated / unchanged / skipped / rejected at dry
-- run, passed / rejected at validate, applied / failed to write /
-- not attempted at execute. "Skipped with reason, rejected with reason" --
-- the reason is mandatory by CHECK. "A natural key that resolves to nothing
-- is a rejection, never a creation." Rows never abort the batch; a re-upload
-- of the failures file is a NEW JOB, never an amendment -- nothing here
-- updates an outcome row. movement_row_id / audit_row_id are TEXT with no
-- FK: the movement and audit rows are written by the owning services and
-- their ids are recorded back here; C6's shapes are unseen.
CREATE TABLE itam.bulk_job_row_outcome (
    outcome_id        UUID PRIMARY KEY,
    job_id            TEXT NOT NULL REFERENCES itam.bulk_job,
    produced_by_stage TEXT NOT NULL,
    natural_key_value TEXT NOT NULL,
    outcome           TEXT NOT NULL,
    reason            TEXT NULL,
    movement_row_id   TEXT NULL,
    audit_row_id      TEXT NULL,
    recorded_at       timestamptz NOT NULL,
    CONSTRAINT bulk_outcome_stage_word_alias CHECK (
        produced_by_stage IN ('validate', 'dry_run', 'execute')
    ),
    CONSTRAINT bulk_outcome_word_alias CHECK (
        outcome IN ('created', 'updated', 'unchanged', 'skipped', 'rejected',
                    'passed', 'applied', 'failed to write', 'not attempted')
    ),
    CONSTRAINT bulk_outcome_reason_mandatory CHECK (
        outcome NOT IN ('skipped', 'rejected', 'failed to write')
        OR reason IS NOT NULL
    )
);

-- Append-only for all seven fact tables: the raising-trigger pattern that
-- covers the superuser and migration paths a grant cannot reach (lld.md's
-- stated pattern; C0/C10/C16/C23/C28/C29 apply it). "Jobs are immutable
-- once raised except for stage advancement" -- and stage advancement is an
-- INSERT into the stamp table, so even it never updates. The projection
-- table is exempt because it is derived and rebuildable.
CREATE FUNCTION itam.bulk_rows_never_modified() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.% rows are append-only: never updated, never deleted (bulk-runner.md write contract; a failures file re-uploads as a new job, never an amendment; corrections are new rows)', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER bulk_job_append_only
    BEFORE UPDATE OR DELETE ON itam.bulk_job
    FOR EACH ROW EXECUTE FUNCTION itam.bulk_rows_never_modified();
CREATE TRIGGER bulk_job_stage_append_only
    BEFORE UPDATE OR DELETE ON itam.bulk_job_stage
    FOR EACH ROW EXECUTE FUNCTION itam.bulk_rows_never_modified();
CREATE TRIGGER bulk_job_parse_append_only
    BEFORE UPDATE OR DELETE ON itam.bulk_job_parse
    FOR EACH ROW EXECUTE FUNCTION itam.bulk_rows_never_modified();
CREATE TRIGGER bulk_job_dry_run_append_only
    BEFORE UPDATE OR DELETE ON itam.bulk_job_dry_run
    FOR EACH ROW EXECUTE FUNCTION itam.bulk_rows_never_modified();
CREATE TRIGGER bulk_job_confirm_append_only
    BEFORE UPDATE OR DELETE ON itam.bulk_job_confirm
    FOR EACH ROW EXECUTE FUNCTION itam.bulk_rows_never_modified();
CREATE TRIGGER bulk_job_override_append_only
    BEFORE UPDATE OR DELETE ON itam.bulk_job_override
    FOR EACH ROW EXECUTE FUNCTION itam.bulk_rows_never_modified();
CREATE TRIGGER bulk_job_row_outcome_append_only
    BEFORE UPDATE OR DELETE ON itam.bulk_job_row_outcome
    FOR EACH ROW EXECUTE FUNCTION itam.bulk_rows_never_modified();

-- The legal advancement set, transcribed from the pipeline table and the
-- partial-failure rule: the seven forward moves in order, 'execute' ->
-- 'halted' ("a halt mid-execute... the job is recorded as halted"), and the
-- resume's 'halted' -> 'dry_run' ("a fresh dry run over the unattempted
-- remainder through all seven stages... the pipeline does not shorten
-- because the job has a history"). Gate 1 as structure: "No stage is
-- skippable, including for a two-row file" -- no diagonal pair exists, so
-- no caller can perform one. A halt at any other stage is not in the
-- contract and is refused here by construction; adding one is a dated
-- decision plus a new migration. The from-stage must match the job's
-- current projected stage, so no stamp teleports.
CREATE FUNCTION itam.bulk_stage_applies_legal_advancement() RETURNS trigger AS $$
DECLARE
    current_stage TEXT;
BEGIN
    IF NOT (
           (TG_NEW.from_stage IS NULL      AND TG_NEW.to_stage = 'upload')
        OR (TG_NEW.from_stage = 'upload'   AND TG_NEW.to_stage = 'parse')
        OR (TG_NEW.from_stage = 'parse'    AND TG_NEW.to_stage = 'validate')
        OR (TG_NEW.from_stage = 'validate' AND TG_NEW.to_stage = 'dry_run')
        OR (TG_NEW.from_stage = 'dry_run'  AND TG_NEW.to_stage = 'confirm')
        OR (TG_NEW.from_stage = 'confirm'  AND TG_NEW.to_stage = 'execute')
        OR (TG_NEW.from_stage = 'execute'  AND TG_NEW.to_stage = 'result')
        OR (TG_NEW.from_stage = 'execute'  AND TG_NEW.to_stage = 'halted')
        OR (TG_NEW.from_stage = 'halted'   AND TG_NEW.to_stage = 'dry_run')
    ) THEN
        RAISE EXCEPTION 'illegal bulk stage advancement % -> %: no stage is skippable, including for a two-row file (bulk-runner.md gate 1; positions, not state codes)', TG_NEW.from_stage, TG_NEW.to_stage;
    END IF;

    SELECT stage INTO current_stage
      FROM itam.bulk_job_stage_current WHERE job_id = TG_NEW.job_id;
    IF current_stage IS DISTINCT FROM TG_NEW.from_stage THEN
        RAISE EXCEPTION 'stage advancement does not start from the job''s current stage: projected %, stamp claims %', current_stage, TG_NEW.from_stage;
    END IF;

    INSERT INTO itam.bulk_job_stage_current (job_id, stage, projected_at)
    VALUES (TG_NEW.job_id, TG_NEW.to_stage, TG_NEW.recorded_at)
    ON CONFLICT (job_id) DO UPDATE
        SET stage = EXCLUDED.stage, projected_at = EXCLUDED.projected_at;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER bulk_stage_legal_advancement
    BEFORE INSERT ON itam.bulk_job_stage
    FOR EACH ROW EXECUTE FUNCTION itam.bulk_stage_applies_legal_advancement();

-- Gate 5's checkpoint as structure: "the accepted diff, the confirmer
-- identity, and a written reason -- all three, or stage 6 does not open."
-- An 'execute' stamp is refused unless a confirm row exists for THIS job
-- whose accepted diff IS the job's most recent retained dry run -- a
-- confirm against a superseded diff (a resume's fresh dry run replaced it)
-- does not open stage 6, because "the confirm authorises the rules, not a
-- frozen snapshot" and the authorisation must name the diff the confirmer
-- read. A confirm with no reason cannot exist (NOT NULL); a diff accepted
-- unread is at least attributable -- the history view retains both.
CREATE FUNCTION itam.bulk_execute_refuses_unconfirmed() RETURNS trigger AS $$
BEGIN
    IF TG_NEW.to_stage = 'execute' AND NOT EXISTS (
        SELECT 1 FROM itam.bulk_job_confirm c
         WHERE c.job_id = TG_NEW.job_id
           AND c.dry_run_id = (
               SELECT d.dry_run_id FROM itam.bulk_job_dry_run d
                WHERE d.job_id = TG_NEW.job_id
                ORDER BY d.recorded_at DESC LIMIT 1)
    ) THEN
        RAISE EXCEPTION 'stage 6 does not open: no confirm row accepts this job''s latest retained dry run (bulk-runner.md write contract, stage 5 -- accepted diff, confirmer and written reason, all three)';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER bulk_execute_confirm_gate
    BEFORE INSERT ON itam.bulk_job_stage
    FOR EACH ROW EXECUTE FUNCTION itam.bulk_execute_refuses_unconfirmed();

-- Each numbered migration owns its registration row (C0's M01 convention).
-- M09 is shared across five partitions; the first to land inserts the row
-- under lld.md's own name for it ("The tier-6 satellites") and later
-- partitions must NOT insert again -- hence the guard. If this file was
-- re-anchored to a fresh number (7 1), the name is 'bulk_runner'.
-- >>> end C30

-- <<< partition C31 — verbatim from specs/001-itam-phase1/components/C31.md
-- M09 (report-engine partition) -- the saved slice: the ONE fact this service
-- owns, and it is a user preference about a view, never a domain fact and
-- never a stored number. design/services/report-engine.md (contract of
-- record) 1.1; lld-services.md report-engine (lld-sections/24-svc-watchers.md
-- lines 107-115); lld.md Migrations M09; design/S37 Reports And
-- Exports.dc.html ("A slice, saved with a name. It saves the question, never
-- the answer."). M09's other partitions (connection-service S tables,
-- work-profile, recovery-case, bulk-runner job records) are siblings, NOT
-- here.
--
-- N98: NO sharing, visibility, retention, expiry or purge column exists and
-- none may be added until N98 closes -- interim is private to the creator by
-- default-of-silence, so owner_person_id is the only audience the schema
-- knows.
-- N97: no digest schedule, delivery, window or send-history table exists
-- here; cadence, audience and delivery are notification's, and the
-- compute/render split is undecided.
-- No report store, figure cache or report table: "any precomputed table is a
-- cache belonging to the computing service" (report-engine.md 3.1). The
-- absence of any money, figure, count or computed_at column IS the
-- "stores the question, never the answer" rule; a CHECK cannot say it, so
-- this component's postconditions assert it.
--
-- The ten dimensions are report-engine.md 1.3's verbatim set, word aliases
-- lowercased from its table (no source assigns integers). Values are TEXT:
-- they belong to other services' vocabularies and are resolved against the
-- owning service at run time -- the same move as "recomputes from the owning
-- services; it never replays a cached figure". One row per value: the
-- vendored S37 design shows within-dimension lists ("held or issued",
-- "tablets and phones", "lab locations only").
-- E4: created_at is UTC timestamptz.

-- The slice itself: identity, the name the design requires ("A slice, saved
-- with a name"), the creator ("Saved by <person>, <date>"; N98's interim
-- privacy makes the owner the only audience), and the saved instant.
-- owner_person_id is TEXT with no FK, per the LLD's person_id TEXT convention
-- and the unseen people-read shape. No report_code column: the design's
-- "Applies to N reports" is a computed display, and a saved slice is a
-- combination of dimensions applicable across the catalogue, not a binding
-- to one report.
CREATE TABLE itam.saved_slice (
    saved_slice_id  UUID PRIMARY KEY,
    owner_person_id TEXT NOT NULL,
    name            TEXT NOT NULL,
    created_at      timestamptz NOT NULL
);

-- One row per (slice, dimension, value). The UNIQUE refuses a duplicate
-- identical constraint row -- integrity, not semantics. ON DELETE CASCADE is
-- mechanical child cleanup when the owning slice is removed; the retention
-- question of WHEN a slice may be swept is N98's and is undecided -- nothing
-- here encodes it.
CREATE TABLE itam.saved_slice_dimension (
    saved_slice_id UUID NOT NULL REFERENCES itam.saved_slice ON DELETE CASCADE,
    dimension      TEXT NOT NULL,
    value          TEXT NOT NULL,
    CONSTRAINT saved_slice_dimension_word_alias CHECK (
        dimension IN ('city', 'location', 'department', 'cost_centre',
                      'asset_class', 'model_sku', 'software_product',
                      'status', 'time', 'vendor')
    ),
    CONSTRAINT saved_slice_dimension_one_row_per_value
        UNIQUE (saved_slice_id, dimension, value)
);

-- Edit is an ordinary row update: the vendored S37 design carries an Edit
-- action per slice and rules saving a slice "not a write in the sense this
-- screen forbids: nothing about the estate changes". No source demands
-- version history for a user preference, so NO append-only trigger is minted
-- -- minting one would decide a retention question N98 leaves open.

-- Each numbered migration owns its registration row (C0's M01 convention).
-- Name is 'satellites' iff this partition lands as register 9 (the C29
-- convention), else 'report_engine'.
-- >>> end C31

INSERT INTO migration (number, name) VALUES (9, 'satellites');
COMMIT;
