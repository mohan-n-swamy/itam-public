-- M66 — digest-schedule. Assembled by ops/assemble-wave.py from C76; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C76 — verbatim from specs/001-itam-phase1/components/C76.md
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('action',710,'Record digest run'),('entity_type',710,'Digest run'),('service_identity',710,'digest-engine'),
 ('digest_kind',10,'Weekly operations digest'),('digest_kind',20,'Monthly money and estate digest'),
 ('digest_outcome',6610,'Rendered, not sent: no digest sender exists and delivery is off'),
 ('digest_outcome',6690,'Build failed');
CREATE TABLE itam.digest_run (
 run_id UUID PRIMARY KEY,
 digest_kind_code SMALLINT NOT NULL CHECK(digest_kind_code IN(10,20)),
 period_key TEXT NOT NULL,
 as_at TIMESTAMPTZ NOT NULL,
 slice TEXT NOT NULL CHECK(length(btrim(slice))>0),
 outcome_code SMALLINT NOT NULL CHECK(outcome_code IN(6610,6690)),
 content JSONB NULL CHECK(content IS NULL OR jsonb_typeof(content)='object'),
 failure_reason TEXT NULL,
 audit_event_id UUID NOT NULL REFERENCES itam.audit_event(event_id),
 recorded_at TIMESTAMPTZ NOT NULL,
 CHECK((digest_kind_code=10 AND period_key ~ '^[0-9]{4}-W(0[1-9]|[1-4][0-9]|5[0-3])$') OR (digest_kind_code=20 AND period_key ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')),
 CHECK((outcome_code=6690)=(failure_reason IS NOT NULL AND length(btrim(failure_reason))>0)),
 CHECK((outcome_code=6690)=(content IS NULL))
);
-- One rendered row per digest and period: a re-run reads the row it would have written. Failures accumulate, each one visible.
CREATE UNIQUE INDEX digest_run_once ON itam.digest_run(digest_kind_code,period_key) WHERE outcome_code<>6690;
CREATE INDEX digest_run_history ON itam.digest_run(recorded_at DESC,run_id);
CREATE TRIGGER digest_run_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.digest_run
 FOR EACH STATEMENT EXECUTE FUNCTION itam.document_tables_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON itam.digest_run FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON itam.digest_run TO itam_app;
-- Legal moves under the bare INSERT grant: the period is the database's own reading of as_at in Asia/Kolkata, so no
-- writer can mint a second key for one real week or month; and every run, failures included, carries its own service
-- audit event 710/710 written by service identity 710. A failure row is insertable in any period.
CREATE FUNCTION itam.digest_run_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 IF NEW.period_key IS DISTINCT FROM to_char(NEW.as_at AT TIME ZONE 'Asia/Kolkata',
   CASE NEW.digest_kind_code WHEN 10 THEN 'IYYY-"W"IW' ELSE 'YYYY-MM' END)
 THEN RAISE EXCEPTION 'DigestPeriodMismatch'; END IF;
 IF NOT EXISTS(SELECT 1 FROM itam.audit_event e WHERE e.event_id=NEW.audit_event_id AND e.action_code=710 AND e.entity_type_code=710
   AND e.entity_id=NEW.run_id::text AND e.actor_kind_code=20 AND e.service_identity_code=710)
 THEN RAISE EXCEPTION 'DigestRunAuditBindingRequired'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER digest_run_guard BEFORE INSERT ON itam.digest_run
 FOR EACH ROW EXECUTE FUNCTION itam.digest_run_guard();
-- >>> end C76

INSERT INTO migration (number, name) VALUES (66, 'digest_schedule');
COMMIT;
