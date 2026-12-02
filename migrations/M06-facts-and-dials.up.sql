-- M06 — facts-and-dials. Assembled by ops/assemble-wave.py from C10, C11, C12, C14a; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C10, C11, C12 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C10 — verbatim from specs/001-itam-phase1/components/C10.md
-- M06 (invoice-store partition) — documents and their tags.
-- lld.md § 1 "invoice-store"; provenance-and-service-history.md § 2; lld.md § Migrations M06.
--
-- PARTITION NOTE, carried not resolved: M06 as a whole is gated on N91 (the entity-P
-- dial/version table shape). This file is M06's first partition only — "invoice-store
-- first, then service-history and warranty ... then security-gate" (lld.md § Migrations).
-- The gated and sibling partitions are NOT here. Nothing in this file depends on the
-- P/version shape.
--
-- NOT SEEDED, BY MARKER (N53's family, unnumbered): document_type_code,
-- entity_type_code, tag_role_code, spend_class_code — no code value or alias is minted
-- here; the columns are bare SMALLINT exactly as lld.md § 1 writes them, with no FK to
-- code_alias. The vocabulary seed is a later numbered migration.
--
-- TOMBSTONE MARKER: document_tag has no column that distinguishes a tombstone row from
-- a live tag, and none is added here — the contract's column list is transcribed
-- verbatim. Removal-as-tombstone therefore cannot be recognised until the LLD decides
-- the representation; only tag additions exist meanwhile.
--
-- N44 carried: currency/fx columns exist per contract; the rate source is data, never
-- hardcoded. No conversion, no default rate, appears anywhere in this file.

-- The document row. Columns verbatim from lld.md § 1 / lld-sections/12-tables-facts.md § 1.
-- E3: every money column integer paise with the _paise suffix; fx_rate is NUMERIC because
-- it is a rate, not money, exactly as the source writes it. E4: recorded_at timestamptz;
-- invoice_date is a calendar fact, DATE. No blob column — the file lives outside the
-- database ("filesystem/blob per config, no document DB"; gotcha 9.2: volume or DB bytea,
-- and this rung picks the volume).
CREATE TABLE itam.document (
    document_id         UUID PRIMARY KEY,
    document_type_code  SMALLINT NOT NULL,          -- alias row in the per-domain lookup; vocabulary unseeded (marker above)
    invoice_number      TEXT,
    invoice_date        DATE,
    vendor_name         TEXT NOT NULL,
    vendor_gstin        TEXT,
    taxable_value_paise INTEGER,
    cgst_paise          INTEGER,
    sgst_paise          INTEGER,
    igst_paise          INTEGER,
    other_tax_paise     INTEGER,
    total_paise         INTEGER NOT NULL,
    currency            CHAR(3) NOT NULL DEFAULT 'INR',
    fx_rate             NUMERIC,
    fx_date             DATE,
    uploaded_by_actor_id UUID NOT NULL,             -- no FK: the actor table belongs to the spine (M04/C6) and no key shape has been seen
    recorded_at         TIMESTAMPTZ NOT NULL,
    -- Gotcha 3.3 / lld.md § 1: components sum to total within a one-paise tolerance.
    -- Binds when all five components are present — the full Indian component set the
    -- gotcha names. The four tax columns are nullable by the source's own column list
    -- (receipts and imports); a row with an absent component is not judged by this
    -- constraint, and no midpoint or guess is stored for it.
    CONSTRAINT document_gst_components_sum CHECK (
        taxable_value_paise IS NULL OR cgst_paise IS NULL OR sgst_paise IS NULL
        OR igst_paise IS NULL OR other_tax_paise IS NULL
        OR ABS((taxable_value_paise + cgst_paise + sgst_paise + igst_paise + other_tax_paise)
               - total_paise) <= 1
    )
);

-- Tags: many-to-many across assets, locations and connections (entity S tags land here
-- via the bill stream). NO primary key and NO unique constraint, deliberately: tag rows
-- append (each addition its own row with recorded_at), so the same (document, entity,
-- role) must be able to appear more than once across time. Inventing a key here would
-- break the append contract.
CREATE TABLE itam.document_tag (
    document_id      UUID NOT NULL REFERENCES itam.document (document_id),
    entity_type_code SMALLINT NOT NULL,   -- asset, location, connection; vocabulary unseeded (marker above)
    entity_id        UUID NOT NULL,
    tag_role_code    SMALLINT NOT NULL,   -- vocabulary unseeded (marker above)
    recorded_at      TIMESTAMPTZ NOT NULL
);

-- Line items behind a PO covering many devices. sku_code carries no FK: the catalog
-- tables land in M07, after this migration; the column is transcribed as the source
-- writes it. No PK invented for the same reason as document_tag.
CREATE TABLE itam.document_line (
    document_id      UUID NOT NULL REFERENCES itam.document (document_id),
    line_no          SMALLINT NOT NULL,
    description      TEXT,
    sku_code         SMALLINT,
    quantity         INTEGER NOT NULL,
    unit_price_paise INTEGER NOT NULL,
    line_total_paise INTEGER NOT NULL,
    spend_class_code SMALLINT NOT NULL    -- capex/opex, policy rule at line level, finance-overridable; vocabulary unseeded (marker above)
);

-- The gate, as schema: "A document upload with no linked entity is refused: upload and
-- at least one document_tag land in one transaction" (lld.md § 1; the service throws
-- UntaggedDocumentRefusedError). Deferred to COMMIT so the one-transaction shape is
-- legal and the tagless commit is not.
CREATE FUNCTION itam.document_must_be_tagged() RETURNS trigger AS $$
DECLARE
    n integer;
BEGIN
    SELECT count(*) INTO n FROM itam.document_tag WHERE document_id = NEW.document_id;
    IF n = 0 THEN
        RAISE EXCEPTION 'untagged document refused: % — upload and at least one document_tag land in one transaction', NEW.document_id;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER document_tagged_at_commit
    AFTER INSERT ON itam.document
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION itam.document_must_be_tagged();

-- E5 and the contract's "no DELETE" grant rule, as schema: log tables are append-only.
-- REVOKE FROM PUBLIC plus a raising trigger, the C0 pattern, so the refusal also covers
-- the paths a grant cannot reach. A wrong upload is retired by an append-only correction
-- row, never deleted. No app-role name is minted here (C0: none is decided in the pack;
-- the grant layer is the spine component's) — when that layer is written it must grant
-- INSERT and SELECT only on these three tables, never UPDATE, DELETE or TRUNCATE.
CREATE FUNCTION itam.document_tables_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '%.% is append-only: a wrong row is retired by a correction row, never an UPDATE or a DELETE (E5)', TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

REVOKE UPDATE, DELETE, TRUNCATE ON itam.document, itam.document_tag, itam.document_line FROM PUBLIC;

CREATE TRIGGER document_append_only
    BEFORE UPDATE OR DELETE ON itam.document
    FOR EACH ROW EXECUTE FUNCTION itam.document_tables_append_only();
CREATE TRIGGER document_tag_append_only
    BEFORE UPDATE OR DELETE ON itam.document_tag
    FOR EACH ROW EXECUTE FUNCTION itam.document_tables_append_only();
CREATE TRIGGER document_line_append_only
    BEFORE UPDATE OR DELETE ON itam.document_line
    FOR EACH ROW EXECUTE FUNCTION itam.document_tables_append_only();

-- The contracted read "every document for an asset" resolves through the tag table.
CREATE INDEX document_tag_entity_idx ON itam.document_tag (entity_type_code, entity_id);

-- M06's first partition registers itself, in the same transaction (C0's convention).
-- >>> end C10

-- <<< partition C11 — verbatim from specs/001-itam-phase1/components/C11.md
-- M06 (service-history partition) — the asset's medical file and known issues.
-- lld.md § 2 "service-history"; provenance-and-service-history.md § 3; lld-services.md § service-history.
--
-- PARTITION NOTE, carried not resolved: M06 as a whole is gated on N91. This file is
-- the service-history partition only: invoice-store lands first, then service-history,
-- then warranty and security-gate. Entity-P dial/version tables are NOT here.
--
-- NOT SEEDED: event_type_code, issue_type_code, severity_code, status_code and
-- source_code. No integer, alias, CHECK range or FK is minted here.
--
-- KNOWN-ISSUE CLOSURE MARKER: the sources name only the known_issue table columns.
-- They say closure is derived from issue-open and issue-resolve rows, but name no
-- resolution table or columns. This migration therefore makes known_issue append-only
-- and status insert-only; the runtime closure path is C11a and must require a recorded
-- inspection service_event when closure is the sole evidence permitting re-issue.

CREATE TABLE itam.service_event (
    event_id          UUID PRIMARY KEY,
    asset_id          UUID NOT NULL,
    event_type_code   SMALLINT NOT NULL,
    event_at          TIMESTAMPTZ NOT NULL,
    recorded_at       TIMESTAMPTZ NOT NULL,
    actor_id          UUID NOT NULL,
    vendor_name       TEXT,
    cost_paise        INTEGER,
    currency          CHAR(3) NOT NULL DEFAULT 'INR',
    description       TEXT,
    ticket_id         UUID,
    document_id       UUID,
    corrects_event_id UUID NULL REFERENCES itam.service_event (event_id)
);

CREATE TABLE itam.known_issue (
    issue_id           UUID PRIMARY KEY,
    asset_id           UUID NOT NULL,
    issue_type_code    SMALLINT NOT NULL,
    severity_code      SMALLINT NOT NULL,
    status_code        SMALLINT NOT NULL,
    opened_at          TIMESTAMPTZ NOT NULL,
    opened_by_actor_id UUID NOT NULL,
    source_code        SMALLINT NOT NULL
);

CREATE FUNCTION itam.service_history_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '%.% is append-only: corrections are reversal rows referencing corrects_event_id plus the corrected event; known issues close by projection, never by UPDATE or DELETE', TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

REVOKE UPDATE, DELETE, TRUNCATE ON itam.service_event, itam.known_issue FROM PUBLIC;

CREATE TRIGGER service_event_append_only
    BEFORE UPDATE OR DELETE ON itam.service_event
    FOR EACH ROW EXECUTE FUNCTION itam.service_history_append_only();

CREATE TRIGGER known_issue_append_only
    BEFORE UPDATE OR DELETE ON itam.known_issue
    FOR EACH ROW EXECUTE FUNCTION itam.service_history_append_only();

CREATE INDEX service_event_asset_time_idx ON itam.service_event (asset_id, event_at DESC);
CREATE INDEX service_event_corrects_idx ON itam.service_event (corrects_event_id) WHERE corrects_event_id IS NOT NULL;
CREATE INDEX service_event_document_idx ON itam.service_event (document_id) WHERE document_id IS NOT NULL;
CREATE INDEX service_event_ticket_idx ON itam.service_event (ticket_id) WHERE ticket_id IS NOT NULL;
CREATE INDEX known_issue_asset_status_idx ON itam.known_issue (asset_id, status_code);
-- >>> end C11

-- <<< partition C12 — verbatim from specs/001-itam-phase1/components/C12.md
-- M06 (warranty partition) — three staggered clocks and the check before money.
-- lld.md § 3 "warranty"; provenance-and-service-history.md § 4; lld.md § Migrations M06.
--
-- PARTITION NOTE, carried not resolved: M06 as a whole is gated on N91 (the entity-P
-- dial/version table shape). This file is M06's warranty partition only — "invoice-store
-- first, then service-history and warranty (both reference document_id), then
-- security-gate" (lld.md § Migrations). The gated and sibling partitions are NOT here.
--
-- NOT SEEDED, BY MARKER: coverage_type_code and verdict_code. lld.md:890 claims M02
-- seeds the coverage vocabulary; the landed M02 seed contains neither it nor any
-- verdict vocabulary. No code value or alias is minted here; both columns are bare
-- SMALLINT exactly as lld.md § 3 writes them, with no FK to code_alias. UNKNOWN IS A
-- DISTINCT VERDICT CODE FROM NOT-COVERED (lld.md § 3) — the values do not exist yet;
-- unknown blocks automatic authorisation and routes to a human (C12a), never defaults.
--
-- FX carried: currency/fx columns exist per contract; the rate source is data, never
-- hardcoded. No conversion, no default rate, appears anywhere in this file.

-- The effective-dated dimension. Columns verbatim from lld.md § 3 /
-- lld-sections/12-tables-facts.md § 3. C6's resolution, consumed as written: coverage is
-- an effective-dated dimension, NOT an append-only log — it cannot take the revoke,
-- because closing a row IS an UPDATE of valid_to. cost_paise is null where the cost
-- resolves only through document_id into an invoice line; the read states which of the
-- two it used (C12a). No FKs are minted: the source's column list writes asset_id,
-- document_id and confirmed_by_actor_id plain. E4: coverage_until is a DATE, a calendar
-- fact; recorded_at/valid_from/valid_to are timestamptz instants.
CREATE TABLE itam.coverage (
    coverage_id              UUID PRIMARY KEY,
    asset_id                 UUID NOT NULL,
    coverage_type_code       SMALLINT NOT NULL,       -- manufacturer, AppleCare/extended, insurance; separate staggered clocks; vocabulary unseeded (marker above)
    provider_name            TEXT,
    policy_or_contract_number TEXT,
    starts_on                DATE,
    coverage_until           DATE NOT NULL,
    scope_note               TEXT,
    cost_paise               INTEGER,                 -- null where cost resolves through document_id; never a guessed number
    currency                 CHAR(3) NOT NULL DEFAULT 'INR',
    fx_rate                  NUMERIC,                 -- a rate, not money; exactly as the source writes it
    fx_date                  DATE,
    document_id              UUID,                    -- proof document in invoice-store (M06 partition 6)
    source_code              SMALLINT NOT NULL,
    confirmed_by_actor_id    UUID NOT NULL,           -- the human confirm is the write; vendor output is never written as confirmed
    recorded_at              TIMESTAMPTZ NOT NULL,
    valid_from               TIMESTAMPTZ NOT NULL,
    valid_to                 TIMESTAMPTZ NULL
);

-- The one sanctioned UPDATE, as schema: stamping valid_to on the current row, and nothing
-- else. Every other column change is refused, a closed row is never reopened or edited,
-- and valid_to is never unstamped. "Nobody moves a warranty date to make a repair payable.
-- There is no such path" (provenance-and-service-history.md § 4, the gate) — this trigger
-- IS that sentence. A correction is coverage_close plus an INSERT, in one transaction.
CREATE FUNCTION itam.coverage_update_guard() RETURNS trigger AS $$
BEGIN
    IF OLD.valid_to IS NOT NULL THEN
        RAISE EXCEPTION 'itam.coverage row % is already closed: a closed row is never reopened or edited — a correction closes the current row and inserts the corrected row with valid_from = now() in one transaction (C6)', OLD.coverage_id;
    END IF;
    IF NEW.valid_to IS NULL THEN
        RAISE EXCEPTION 'itam.coverage.valid_to may be stamped, never unstamped (C6)';
    END IF;
    IF NEW.coverage_id               IS DISTINCT FROM OLD.coverage_id
       OR NEW.asset_id               IS DISTINCT FROM OLD.asset_id
       OR NEW.coverage_type_code     IS DISTINCT FROM OLD.coverage_type_code
       OR NEW.provider_name          IS DISTINCT FROM OLD.provider_name
       OR NEW.policy_or_contract_number IS DISTINCT FROM OLD.policy_or_contract_number
       OR NEW.starts_on              IS DISTINCT FROM OLD.starts_on
       OR NEW.coverage_until         IS DISTINCT FROM OLD.coverage_until
       OR NEW.scope_note             IS DISTINCT FROM OLD.scope_note
       OR NEW.cost_paise             IS DISTINCT FROM OLD.cost_paise
       OR NEW.currency               IS DISTINCT FROM OLD.currency
       OR NEW.fx_rate                IS DISTINCT FROM OLD.fx_rate
       OR NEW.fx_date                IS DISTINCT FROM OLD.fx_date
       OR NEW.document_id            IS DISTINCT FROM OLD.document_id
       OR NEW.source_code            IS DISTINCT FROM OLD.source_code
       OR NEW.confirmed_by_actor_id  IS DISTINCT FROM OLD.confirmed_by_actor_id
       OR NEW.recorded_at            IS DISTINCT FROM OLD.recorded_at
       OR NEW.valid_from             IS DISTINCT FROM OLD.valid_from
    THEN
        RAISE EXCEPTION 'the one sanctioned UPDATE on itam.coverage is stamping valid_to on the current row, behind the single writer function itam.coverage_close — no other column is ever touched (C6); nobody moves a coverage date to make a repair payable';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER coverage_only_valid_to_update
    BEFORE UPDATE ON itam.coverage
    FOR EACH ROW EXECUTE FUNCTION itam.coverage_update_guard();

-- No delete path. Retention is at least 7 years on every row in this cluster; the prior
-- belief stays readable.
CREATE FUNCTION itam.coverage_never_deleted() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.coverage rows are never deleted: corrections close and insert (C6); retention is at least 7 years on every row in this cluster';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER coverage_no_delete
    BEFORE DELETE ON itam.coverage
    FOR EACH ROW EXECUTE FUNCTION itam.coverage_never_deleted();

-- The single writer function the contract names ("restricted to a single writer
-- function"; the record decides the rule and names no function — this is the minimal
-- mechanical carrier). It stamps valid_to = now() on the current row and nothing else.
-- A correction calls this and inserts the corrected row with valid_from = now(), in one
-- transaction. Note for the grant layer: unlike a log table, coverage KEEPS its UPDATE
-- privilege — closing a row is an UPDATE — and this trigger pair, not the grant, is the
-- guard on its shape.
CREATE FUNCTION itam.coverage_close(p_coverage_id UUID) RETURNS void AS $$
BEGIN
    UPDATE itam.coverage SET valid_to = now()
     WHERE coverage_id = p_coverage_id AND valid_to IS NULL;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'itam.coverage % has no open row to close — absent or already closed', p_coverage_id;
    END IF;
END;
$$ LANGUAGE plpgsql;

REVOKE DELETE, TRUNCATE ON itam.coverage FROM PUBLIC;

-- The check is the record. Append-only log: a check is an event, so it takes the revoke
-- (C6). Columns verbatim from lld.md § 3. checked_for_event_id references
-- service-history's service_event (M06 partition 7 — hence this file's ordering);
-- the source writes it plain, so no FK is minted.
CREATE TABLE itam.warranty_check (
    check_id                UUID PRIMARY KEY,
    asset_id                UUID NOT NULL,
    checked_at              TIMESTAMPTZ NOT NULL,
    checked_for_event_id    UUID,
    coverage_in_force_codes SMALLINT[],
    verdict_code            SMALLINT NOT NULL,        -- unknown is a DISTINCT code from not-covered; unknown blocks automatic authorisation and routes to a human. Vocabulary unseeded (marker above).
    actor_id                UUID NOT NULL,
    override_reason         TEXT NULL,
    override_actor_id       UUID NULL,
    -- "An override is a recorded event with a named human actor and a reason" — the two
    -- travel together or not at all. The human-not-service-identity half cannot be
    -- checked here (no actor-table FK in the source column list); it is C12a's
    -- OverrideWithoutHumanActorRefusedError.
    CONSTRAINT warranty_check_override_complete CHECK (
        (override_reason IS NULL) = (override_actor_id IS NULL)
    )
);

CREATE FUNCTION itam.warranty_check_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.warranty_check is append-only: the check is the record, so "we checked and it was out of warranty" is provable later rather than asserted (E5)';
END;
$$ LANGUAGE plpgsql;

REVOKE UPDATE, DELETE, TRUNCATE ON itam.warranty_check FROM PUBLIC;

CREATE TRIGGER warranty_check_append_only
    BEFORE UPDATE OR DELETE ON itam.warranty_check
    FOR EACH ROW EXECUTE FUNCTION itam.warranty_check_append_only();

-- The contracted reads, as indexes: the current clocks per asset (isInWarrantyToday,
-- getCoverageAsOf), the expiry window (coverageExpiringIn, read by reminder-engine's
-- ladder), and the per-asset check trail ("has a check been performed", and audit).
CREATE INDEX coverage_asset_current_idx ON itam.coverage (asset_id) WHERE valid_to IS NULL;
CREATE INDEX coverage_expiry_idx ON itam.coverage (coverage_until);
CREATE INDEX warranty_check_asset_idx ON itam.warranty_check (asset_id, checked_at);

-- M06's warranty partition registers itself, in the same transaction (C0/C10's
-- convention).
-- >>> end C12

-- <<< partition C14a — verbatim from specs/001-itam-phase1/components/C14a.md
-- M06 (security-gate partition) — bar, compatibility, wipe/disposal, force
-- replacement and lost-or-stolen event tables. lld.md § Migrations M06;
-- gates-and-truth.md §§ 1.1-1.3; transcribed verbatim from the LLD amendment
-- lld-sections/17-security-gate-tables.md, which this migration does not
-- re-derive.
--
-- GRAIN, decided by the amendment: one table per gate family (five tables),
-- not one table per named event and not one table for the whole service.
-- 17-security-gate-tables.md's opening paragraph carries the reasoning.
--
-- NOT SEEDED, BY MARKER (N53's family): bar_event.reason_code,
-- compat_verdict_event.compat_verdict_code / verdict_source_code, and every
-- event_kind_code column below carry no CHECK and no FK to code_alias -- no
-- code value is minted here. trigger_code is the one exception: already
-- seeded by M02, transcribed with the same closed CHECK migrations/M07 uses
-- on itam.request.trigger_code.
--
-- N55 (with N4): no custody code is minted for lost-or-stolen anywhere below.
-- N91: the entity-P dial/version tables M06 also names are NOT in this file.
--
-- Grants: none explicit. itam_app's default privileges (migrations/M04-spine
-- .up.sql, ALTER DEFAULT PRIVILEGES ... GRANT SELECT, INSERT ON TABLES) --
-- the floor components/C10.md:140-145 states in words -- already cover every
-- table below; none needs more than the floor.

-- Shared append-only enforcement (E5), the M01/C10 pattern: REVOKE from
-- PUBLIC plus a raising trigger, so the refusal also covers paths a grant
-- cannot reach. One function, five tables.
CREATE FUNCTION itam.security_gate_event_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '%.% is append-only: a wrong row is retired by a correction row referencing corrects_event_id, never an UPDATE or a DELETE (E5)', TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

-- 1. bar_event -- family 3, "Bar from re-issue" (gates-and-truth.md § 1.1).
-- 17-security-gate-tables.md § 1.
CREATE TABLE itam.bar_event (
    event_id          UUID PRIMARY KEY,
    asset_id          UUID NOT NULL REFERENCES itam.asset (asset_id),
    event_kind_code   SMALLINT NOT NULL,      -- bar_placed / bar_lifted; unseeded (N53)
    reason_code       SMALLINT,               -- unseeded (N53)
    actor_kind_code   SMALLINT NOT NULL,      -- 10 human / 20 service, itam.movement's own shape (migrations/M04-spine.up.sql:238-239)
    actor_id          TEXT NOT NULL,
    event_at          TIMESTAMPTZ NOT NULL,
    recorded_at       TIMESTAMPTZ NOT NULL,
    corrects_event_id UUID REFERENCES itam.bar_event (event_id)
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.bar_event FROM PUBLIC;
CREATE TRIGGER bar_event_append_only
    BEFORE UPDATE OR DELETE ON itam.bar_event
    FOR EACH ROW EXECUTE FUNCTION itam.security_gate_event_append_only();
CREATE INDEX bar_event_asset_ix ON itam.bar_event (asset_id, event_at);

-- 2. compat_verdict_event -- family 1, "Compatibility flag". § 2.
CREATE TABLE itam.compat_verdict_event (
    event_id            UUID PRIMARY KEY,
    asset_id            UUID NOT NULL REFERENCES itam.asset (asset_id),
    compat_verdict_code SMALLINT NOT NULL,    -- unseeded (N53)
    verdict_source_code SMALLINT NOT NULL,    -- human attestation vs computed; unseeded (N53)
    captured_on         DATE NOT NULL,         -- E4: a calendar fact, never a live feed
    actor_kind_code     SMALLINT NOT NULL,     -- whether 20 (service) may write this is NEEDS_LIVE_WIRE (N8/N9); no CHECK either way
    actor_id            TEXT NOT NULL,
    event_at            TIMESTAMPTZ NOT NULL,
    recorded_at         TIMESTAMPTZ NOT NULL,
    corrects_event_id   UUID REFERENCES itam.compat_verdict_event (event_id)
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.compat_verdict_event FROM PUBLIC;
CREATE TRIGGER compat_verdict_event_append_only
    BEFORE UPDATE OR DELETE ON itam.compat_verdict_event
    FOR EACH ROW EXECUTE FUNCTION itam.security_gate_event_append_only();
CREATE INDEX compat_verdict_event_asset_ix ON itam.compat_verdict_event (asset_id, event_at);

-- 3. wipe_disposal_event -- family 4, "Wipe and disposal evidence". § 3.
CREATE TABLE itam.wipe_disposal_event (
    event_id          UUID PRIMARY KEY,
    asset_id          UUID NOT NULL REFERENCES itam.asset (asset_id),
    event_kind_code   SMALLINT NOT NULL,      -- backup_confirmed / wipe_attested / wipe_verified / itad_certificate_attached; unseeded (N53)
    method            TEXT,                   -- wipe_attested's method; no closed vocabulary named
    document_id       UUID REFERENCES itam.document (document_id),  -- itad_certificate_attached; the reason M06 orders invoice-store first
    actor_kind_code   SMALLINT NOT NULL,      -- no CHECK restricts actor by event_kind_code -- would need an un-minted code literal; carried to C14b
    actor_id          TEXT NOT NULL,
    event_at          TIMESTAMPTZ NOT NULL,
    recorded_at       TIMESTAMPTZ NOT NULL,
    corrects_event_id UUID REFERENCES itam.wipe_disposal_event (event_id)
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.wipe_disposal_event FROM PUBLIC;
CREATE TRIGGER wipe_disposal_event_append_only
    BEFORE UPDATE OR DELETE ON itam.wipe_disposal_event
    FOR EACH ROW EXECUTE FUNCTION itam.security_gate_event_append_only();
CREATE INDEX wipe_disposal_event_asset_ix ON itam.wipe_disposal_event (asset_id, event_at);

-- 4. force_replacement_event -- family 2, "Force replacement". § 4.
CREATE TABLE itam.force_replacement_event (
    event_id          UUID PRIMARY KEY,
    asset_id          UUID NOT NULL REFERENCES itam.asset (asset_id),
    request_id        UUID NOT NULL,          -- no FK: itam.request lands in M07, after this partition (components/C10.md's document_line.sku_code is the same precedent)
    trigger_code      SMALLINT NOT NULL CHECK (trigger_code IN (10,20,30,40,50)),  -- seeded by M02; which of the five is N29, not decided by this CHECK
    actor_kind_code   SMALLINT NOT NULL,
    actor_id          TEXT NOT NULL,
    event_at          TIMESTAMPTZ NOT NULL,
    recorded_at       TIMESTAMPTZ NOT NULL,
    corrects_event_id UUID REFERENCES itam.force_replacement_event (event_id)
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.force_replacement_event FROM PUBLIC;
CREATE TRIGGER force_replacement_event_append_only
    BEFORE UPDATE OR DELETE ON itam.force_replacement_event
    FOR EACH ROW EXECUTE FUNCTION itam.security_gate_event_append_only();
CREATE INDEX force_replacement_event_asset_ix ON itam.force_replacement_event (asset_id, event_at);

-- 5. loss_event -- family 5, "The lost or stolen incident record". § 5.
CREATE TABLE itam.loss_event (
    event_id            UUID PRIMARY KEY,
    asset_id            UUID NOT NULL REFERENCES itam.asset (asset_id),
    event_kind_code     SMALLINT NOT NULL,     -- loss_reported / loss_investigated / loss_closed_unrecovered; unseeded (N53)
    circumstances       TEXT,                  -- loss_reported's last known circumstances
    findings            TEXT,                  -- loss_investigated's findings
    external_reference  TEXT,                  -- loss_investigated's police-or-insurance reference; free text, no code
    actor_kind_code     SMALLINT NOT NULL,
    actor_id            TEXT NOT NULL,
    event_at            TIMESTAMPTZ NOT NULL,
    recorded_at         TIMESTAMPTZ NOT NULL,
    corrects_event_id   UUID REFERENCES itam.loss_event (event_id)
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.loss_event FROM PUBLIC;
CREATE TRIGGER loss_event_append_only
    BEFORE UPDATE OR DELETE ON itam.loss_event
    FOR EACH ROW EXECUTE FUNCTION itam.security_gate_event_append_only();
CREATE INDEX loss_event_asset_ix ON itam.loss_event (asset_id, event_at);
-- >>> end C14a

INSERT INTO migration (number, name) VALUES (6, 'facts_and_dials');
COMMIT;
