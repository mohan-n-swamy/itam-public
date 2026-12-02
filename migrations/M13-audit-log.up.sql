-- M13 — audit-log. Assembled by ops/assemble-wave.py from C6a; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C6a — verbatim from specs/001-itam-phase1/components/C6a.md
-- M13 (audit-log partition, C6a) — itam.audit_event, the insert-only witness.
-- C6.md named this split and did not build it; C6b shipped first as
-- src/services/audit-log.ts, whose header records the gap this closes:
-- "No itam.audit_event migration exists yet (C6a)". PATH-TO-PRODUCTION.md § 2.1
-- calls it "the largest silent hole in the schema".
--
-- The column list is AuditEventInsert in src/services/audit-log.ts, which is
-- itself lld-ui.md § S24's read list. The two agree field for field and this
-- migration re-derives neither.
--
-- NOT SEEDED, BY MARKER: entity_type_code. M02 seeds no 'entity_type'
-- vocabulary. itam.document_tag.entity_type_code (M06) stands the same way and
-- for the same reason -- bare SMALLINT, no CHECK, no FK. No code value is
-- minted here; do not "fix" the gap by inventing one.
--
-- NOT WRITTEN, BY MARKER: retention (N36) -- no retention column, no partition
-- scheme, no TTL. Employee audit-read scope (N33) -- no RLS policy and no
-- per-role grant; scope filtering lives in the data access layer
-- (24-svc-watchers.md), never in this schema.

-- The append-only backstop. Grants alone do not cover the migration and
-- superuser paths, which is why watchers.md § 3.1 asks for a raising trigger as
-- well: "the app role holds INSERT and nothing else, UPDATE/DELETE revoked,
-- with a BEFORE UPDATE/DELETE raising trigger as the backstop covering the
-- migration and superuser paths (gotcha 4.1)". Its own function rather than a
-- reuse of itam.security_gate_event_append_only(): that one names the security
-- gate in its message, and an audit refusal must say audit.
CREATE FUNCTION itam.audit_event_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'itam.audit_event is insert-only: audit rows are never edited or deleted. A correction is a new row referencing the corrected one (24-svc-watchers.md); deleting audit rows requires explicit sign-off and a numbered migration.';
END;
$$ LANGUAGE plpgsql;

CREATE TABLE itam.audit_event (
    -- The row identity a correction points back at, carried in the delta
    -- payload's corrects_event_id key (src/services/audit-log.ts
    -- DELTA_KEY_ALLOWLIST), never in a column of its own.
    event_id              UUID        PRIMARY KEY,

    -- 10 human (from the SSO OAuth session) / 20 service identity.
    -- M02 lines 109-111: ('actor_kind', 10, 'Human'), ('actor_kind', 20,
    -- 'Service identity'). Both codes are minted, so the pairing CHECK below
    -- can name them -- unlike M06's actor columns, whose event_kind vocabulary
    -- is unseeded and therefore carries no CHECK.
    actor_kind_code       SMALLINT    NOT NULL,

    -- Split actor, not a single actor_id: lld-ui.md § S24 and
    -- AuditEventInsert both read "actor_person_id OR service_identity_code",
    -- and S24 faceting depends on "human actors faceted apart from service
    -- identities via the seeded identity lookup". FK to the people spine is
    -- expressible and therefore taken (M04 people_employee.person_id TEXT).
    actor_person_id       TEXT        NULL REFERENCES itam.people_employee (person_id),

    -- Resolved against code_alias ('service_identity', code), seeded by M02
    -- lines 118-123 and "extensible by seed row, never a closed set". No FK:
    -- code_alias is keyed (vocabulary, code) and no migration in this repo
    -- carries a FK into it -- a single-column reference cannot express the
    -- vocabulary half. src/services/audit-log.ts resolves it through
    -- lookupServiceIdentityCode() and rejects an unresolvable identity.
    service_identity_code SMALLINT    NULL,

    -- code_alias ('action', code), M02 lines 100-108. Same no-FK reason.
    action_code           SMALLINT    NOT NULL,

    -- Vocabulary UNSEEDED -- see the marker in this file's header.
    entity_type_code      SMALLINT    NOT NULL,

    -- TEXT, not UUID, and deliberately: the audit log points at rows across
    -- every entity, and those keys are not one type. person_id is TEXT and
    -- asset_id is UUID (24-svc-watchers.md's own notation line). M06's
    -- document_tag.entity_id is UUID because it tags only asset, location and
    -- connection; the audit log has no such restriction, and
    -- AuditEventInsert.entity_id is `string`. TEXT is the only type that holds
    -- the union without lying about it.
    entity_id             TEXT        NOT NULL,

    -- Both instants, always: "Every write carries both event_at and
    -- recorded_at so a backfilled row cannot silently reorder history"
    -- (24-svc-watchers.md § audit-log). E4: UTC timestamptz.
    event_at              TIMESTAMPTZ NOT NULL,
    recorded_at           TIMESTAMPTZ NOT NULL,

    -- Optional: recordAuditEvent's request_id? parameter, null when absent.
    -- The getActionPair(request_id) read pairs approver against
    -- receipt-confirmer across two rows carrying the same value.
    request_id            TEXT        NULL,

    -- Produced only by serializeAuditDelta(), which passes an allowlist and
    -- redacts PII wrappers in toJSON. A raw request-body stringify is refused
    -- in the service and forbidden by lint (gotchas 9.1).
    delta                 JSONB       NOT NULL,

    -- "a null actor is impossible, not discouraged" (lld-ui.md § S24) and
    -- "never defaulted to system and never attributed to the last known human"
    -- (24-svc-watchers.md). The schema, not only the application type, makes it
    -- impossible: exactly one actor column is populated, chosen by the kind.
    CONSTRAINT audit_event_actor_pairing CHECK (
        (actor_kind_code = 10 AND actor_person_id IS NOT NULL AND service_identity_code IS NULL)
     OR (actor_kind_code = 20 AND service_identity_code IS NOT NULL AND actor_person_id IS NULL)
    )
);

-- Insert-only, by grant and by trigger. M04 lines 68-77 already set the
-- database default privileges to SELECT, INSERT for itam_app, so this table
-- arrives readable and insertable; what is left is to take the rest away and
-- back it with the raising trigger.
REVOKE UPDATE, DELETE, TRUNCATE ON itam.audit_event FROM PUBLIC;
REVOKE UPDATE, DELETE, TRUNCATE ON itam.audit_event FROM itam_app;
CREATE TRIGGER audit_event_append_only
    BEFORE UPDATE OR DELETE ON itam.audit_event
    FOR EACH ROW EXECUTE FUNCTION itam.audit_event_append_only();

-- Keyset indexes, never OFFSET (lld-ui.md § S24 "keyset pagination, never
-- OFFSET"). Each of the three named reads gets exactly one, and event_id is the
-- tiebreaker so a page boundary inside one instant is stable.

-- getAssetStory(asset_id) -- and every other entity's story: the entity is
-- identified by the pair, never by entity_id alone.
CREATE INDEX audit_event_entity_ix
    ON itam.audit_event (entity_type_code, entity_id, event_at DESC, event_id DESC);

-- getActorHistory(person_id, event_at range). Human actors only; a service
-- identity's history is not a named read, and an index for it would be a
-- guess. Partial, so service rows do not carry the cost.
CREATE INDEX audit_event_actor_ix
    ON itam.audit_event (actor_person_id, event_at DESC, event_id DESC)
    WHERE actor_person_id IS NOT NULL;

-- getActionPair(request_id) -- the separation-of-duties assertion, "run as a
-- scheduled query filing violations into S8". Partial: request_id is null on
-- every row that did not arrive through a request.
CREATE INDEX audit_event_request_ix
    ON itam.audit_event (request_id, event_at DESC, event_id DESC)
    WHERE request_id IS NOT NULL;
-- >>> end C6a

INSERT INTO migration (number, name) VALUES (13, 'audit_log');
COMMIT;
