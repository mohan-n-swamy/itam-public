-- M11 — promised-tables. Assembled by ops/assemble-wave.py from C20b, C21b; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C20b — verbatim from specs/001-itam-phase1/components/C20b.md
-- M11 (notification delivery-state partition) — the append-only delivery_event
-- table. lld.md § Migrations M07 named the promise; M11 lands it
-- (lld-sections/16-migrations.md M11 row; repo-root DECISIONS-OPEN item 16).
-- Transcribed verbatim from the LLD amendment
-- lld-sections/18-notification-delivery-tables.md, which this migration does
-- not re-derive.
--
-- GRAIN, decided by the amendment: one table of delivery events, not a parent
-- notification row plus a child event table. 18-notification-delivery-tables.md
-- opening paragraph carries the reasoning (write contract § 2.3 + the built
-- module's insertDeliveryEvent / listDeliveryEvents surface).
--
-- NOT SEEDED, BY MARKER (R32c / later-fold / N53's family):
-- delivery_state_code and destination_type_code carry no CHECK and no FK to
-- code_alias -- no code value is minted here. C2 asserts zero delivery_state
-- rows; do not "fix" the recorded M02-prose tension by seeding.
--
-- NOT WRITTEN: the raw inbound-payload store / event-id dedupe index
-- (18-notification-delivery-tables.md § "What this amendment does not decide").
--
-- Grants: none explicit. itam_app's default privileges (migrations/M04-spine
-- .up.sql, ALTER DEFAULT PRIVILEGES ... GRANT SELECT, INSERT ON TABLES) --
-- the floor components/C10.md:140-145 states in words -- already cover this
-- table; it needs no more than the floor.

-- Append-only enforcement (E5), the M01/M04 pattern: REVOKE from PUBLIC plus
-- a raising trigger, so the refusal also covers paths a grant cannot reach.
CREATE FUNCTION itam.delivery_event_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '%.% is append-only: a delivery attempt is history; a wrong row is retired by a further event row, never an UPDATE or a DELETE (E5)', TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

-- delivery_event -- one append per delivery-state transition.
-- 18-notification-delivery-tables.md § 1.
CREATE TABLE itam.delivery_event (
    delivery_event_id         UUID PRIMARY KEY,
    notification_id           UUID NOT NULL,
    destination_type_code     SMALLINT NOT NULL,   -- unseeded (R32c / later-fold)
    slack_channel_or_user_id  TEXT NOT NULL,
    delivery_state_code       SMALLINT NOT NULL,   -- unseeded (R32c; C2 asserts zero rows)
    sent_at                   TIMESTAMPTZ,         -- null until a 'sent' event; E4
    last_error                TEXT,
    retry_count               INTEGER NOT NULL,
    event_at                  TIMESTAMPTZ NOT NULL  -- E4; latest-by-event_at is current state
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.delivery_event FROM PUBLIC;
CREATE TRIGGER delivery_event_append_only
    BEFORE UPDATE OR DELETE ON itam.delivery_event
    FOR EACH ROW EXECUTE FUNCTION itam.delivery_event_append_only();
CREATE INDEX delivery_event_notification_ix ON itam.delivery_event (notification_id, event_at);
-- >>> end C20b

-- <<< partition C21b — verbatim from specs/001-itam-phase1/components/C21b.md
-- M11 (licence-engine partition) -- licence pool, seat event, current
-- projection, vendor drift and product-term tables. lld-sections/16-migrations.md
-- M11; lld-sections/19-licence-tables.md.
--
-- NOT SEEDED (N53 family): acquisition_lane_code, seat_state_code,
-- reclaim_state_code, renewal_type_code, assignment_source_code and every
-- event_kind_code value. Bare SMALLINT columns only: no CHECK with literal
-- values, no code_alias rows.
--
-- NEEDS_LIVE_WIRE carried: vendor API fields/endpoints/responses/rates (N6/N7),
-- seats_owned (N39), unit prices/currency/FX facts (N40), product-term values
-- (N41), reclaim confirmation semantics (N54), people-feed max age (N17 family).
-- Vendor identifiers and responses are opaque TEXT.

CREATE FUNCTION itam.licence_engine_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION '%.% is append-only: wrong rows are retired by correction rows, never UPDATE or DELETE (E5)', TG_TABLE_SCHEMA, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE itam.licence_product_pool (
    product_id            TEXT PRIMARY KEY,
    acquisition_lane_code SMALLINT NOT NULL,
    seats_owned           INTEGER NOT NULL,
    unit_price_paise      BIGINT,
    currency              CHAR(3),
    fx_date               DATE,
    computed_at           TIMESTAMPTZ NOT NULL
);
-- Not stored: seats_assigned and seats_free are computed from
-- licence_seat_current. Not stored: fx_rate, because no source assigns a SQL
-- type or precision.

CREATE TABLE itam.licence_seat_event (
    event_id                  UUID PRIMARY KEY,
    event_kind_code           SMALLINT NOT NULL,
    request_id                UUID REFERENCES itam.request (request_id),
    product_id                TEXT,
    person_id                 TEXT REFERENCES itam.people_employee (person_id),
    vendor_seat_external_id   TEXT,
    actor_kind_code           SMALLINT,
    actor_id                  TEXT,
    origin_system_code        SMALLINT,
    vendor_call_outcome       TEXT,
    pool_position_at_refusal  INTEGER,
    leaver_signal_id          TEXT,
    snapshot_id               TEXT,
    proposal_expires_at       TIMESTAMPTZ,
    confirmed_by              TEXT,
    vendor_response           TEXT,
    revoked                   TEXT,
    resulting_pool_position   INTEGER,
    reclaim_state_code        SMALLINT,
    outstanding_steps         TEXT[],
    idempotency_key           TEXT,
    event_at                  TIMESTAMPTZ NOT NULL,
    recorded_at               TIMESTAMPTZ NOT NULL,
    corrects_event_id         UUID REFERENCES itam.licence_seat_event (event_id)
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.licence_seat_event FROM PUBLIC;
CREATE TRIGGER licence_seat_event_append_only
    BEFORE UPDATE OR DELETE ON itam.licence_seat_event
    FOR EACH ROW EXECUTE FUNCTION itam.licence_engine_append_only();
CREATE INDEX licence_seat_event_person_ix ON itam.licence_seat_event (person_id, event_at);
CREATE INDEX licence_seat_event_product_ix ON itam.licence_seat_event (product_id, event_at);
CREATE UNIQUE INDEX licence_seat_event_idempotency_ix
    ON itam.licence_seat_event (idempotency_key)
    WHERE idempotency_key IS NOT NULL;

CREATE TABLE itam.licence_seat_current (
    product_id              TEXT NOT NULL,
    person_id               TEXT NOT NULL REFERENCES itam.people_employee (person_id),
    vendor_seat_external_id TEXT NOT NULL,
    assigned_at             TIMESTAMPTZ NOT NULL,
    assignment_source_code  SMALLINT NOT NULL,
    seat_state_code         SMALLINT NOT NULL,
    reclaim_state_code      SMALLINT,
    last_event_id           UUID NOT NULL REFERENCES itam.licence_seat_event (event_id),
    PRIMARY KEY (product_id, person_id, vendor_seat_external_id)
);
CREATE INDEX licence_seat_current_person_ix ON itam.licence_seat_current (person_id);
CREATE INDEX licence_seat_current_product_ix ON itam.licence_seat_current (product_id);

CREATE TABLE itam.licence_vendor_drift_event (
    event_id                UUID PRIMARY KEY,
    vendor_code             TEXT NOT NULL,
    product_id              TEXT,
    person_id               TEXT REFERENCES itam.people_employee (person_id),
    vendor_seat_external_id TEXT,
    diff_description        TEXT NOT NULL,
    detected_at             TIMESTAMPTZ NOT NULL,
    event_at                TIMESTAMPTZ NOT NULL,
    recorded_at             TIMESTAMPTZ NOT NULL,
    corrects_event_id       UUID REFERENCES itam.licence_vendor_drift_event (event_id)
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.licence_vendor_drift_event FROM PUBLIC;
CREATE TRIGGER licence_vendor_drift_event_append_only
    BEFORE UPDATE OR DELETE ON itam.licence_vendor_drift_event
    FOR EACH ROW EXECUTE FUNCTION itam.licence_engine_append_only();
CREATE INDEX licence_vendor_drift_vendor_ix ON itam.licence_vendor_drift_event (vendor_code, detected_at);

CREATE TABLE itam.licence_product_term (
    product_term_id   UUID PRIMARY KEY,
    product_id        TEXT NOT NULL,
    term_start        DATE NOT NULL,
    term_end          DATE NOT NULL,
    renewal_type_code SMALLINT NOT NULL,
    auto_renew        BOOLEAN NOT NULL,
    notice_period_days INTEGER NOT NULL,
    seats_contracted  INTEGER NOT NULL,
    document_id       UUID REFERENCES itam.document (document_id),
    valid_from        TIMESTAMPTZ NOT NULL,
    valid_to          TIMESTAMPTZ,
    event_at          TIMESTAMPTZ NOT NULL,
    recorded_at       TIMESTAMPTZ NOT NULL,
    corrects_term_id  UUID REFERENCES itam.licence_product_term (product_term_id)
);
REVOKE UPDATE, DELETE, TRUNCATE ON itam.licence_product_term FROM PUBLIC;
CREATE TRIGGER licence_product_term_append_only
    BEFORE UPDATE OR DELETE ON itam.licence_product_term
    FOR EACH ROW EXECUTE FUNCTION itam.licence_engine_append_only();
CREATE INDEX licence_product_term_product_ix ON itam.licence_product_term (product_id, term_start, term_end);
-- >>> end C21b

INSERT INTO migration (number, name) VALUES (11, 'promised_tables');
COMMIT;
