-- M55 — reminder-runtime. Assembled by ops/assemble-wave.py from C64; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C64 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C64 — verbatim from specs/001-itam-phase1/components/C64.md
-- C64: reminder/escalation outbox and Slack interaction receipts, disabled until operator configuration.

SET LOCAL search_path=itam;
INSERT INTO code_alias(vocabulary,code,alias) VALUES
 ('action',640,'Record reminder notification'),('entity_type',640,'Reminder notification');

CREATE TABLE reminder_notification_outbox (
 notification_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 exception_row_id UUID NOT NULL,
 exception_type_code SMALLINT NOT NULL CHECK(exception_type_code IN(801,808)),
 rung INTEGER NOT NULL CHECK(rung>=1),
 reminder_day DATE NOT NULL,
 first_due_at TIMESTAMPTZ NOT NULL,
 pending_since TIMESTAMPTZ NOT NULL,
 recipient_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 request_id UUID REFERENCES request(request_id),
 asset_id UUID REFERENCES asset(asset_id),
 policy_version_id UUID NOT NULL REFERENCES policy_publication(version_id),
 escalation_hours INTEGER NOT NULL CHECK(escalation_hours>0),
 created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(exception_row_id,pending_since,rung),
 CHECK((exception_type_code=801)=(request_id IS NOT NULL)),
 CHECK((exception_type_code=808)=(asset_id IS NOT NULL)),
 CHECK(exception_type_code<>801 OR exception_row_id=request_id)
);
CREATE TABLE reminder_notification_attempt (
 attempt_id BIGSERIAL PRIMARY KEY,
 notification_id UUID NOT NULL REFERENCES reminder_notification_outbox(notification_id),
 state_code SMALLINT NOT NULL CHECK(state_code IN(20,40,50,70,80,90)),
 attempt_number INTEGER NOT NULL CHECK(attempt_number BETWEEN 1 AND 3),
 event_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 error_code TEXT,
 provider_channel TEXT,
 provider_ts TEXT,
 retry_at TIMESTAMPTZ,
 CHECK((state_code=20)=(provider_channel IS NOT NULL AND provider_ts IS NOT NULL)),
 CHECK(provider_channel IS NULL OR provider_channel LIKE 'D%'),
 CHECK((state_code=50)=(retry_at IS NOT NULL)),
 UNIQUE(notification_id,attempt_number)
);
CREATE INDEX reminder_notification_attempt_latest ON reminder_notification_attempt(notification_id,attempt_id DESC);
-- Legal moves. No sender exists in C64, so the only reachable attempt is a skipped (90) first attempt on a
-- notification with no attempt yet. The migration that adds a sender replaces this function with its own moves.
CREATE FUNCTION reminder_notification_attempt_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.state_code<>90 OR NEW.attempt_number<>1 THEN
  RAISE EXCEPTION 'reminder attempt refused: no reminder sender exists, only a skipped (90) first attempt is a legal move'; END IF;
 IF EXISTS(SELECT 1 FROM reminder_notification_attempt a WHERE a.notification_id=NEW.notification_id) THEN
  RAISE EXCEPTION 'reminder attempt refused: notification % is already closed',NEW.notification_id; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER reminder_notification_attempt_legal_move BEFORE INSERT ON reminder_notification_attempt
 FOR EACH ROW EXECUTE FUNCTION reminder_notification_attempt_guard();
CREATE TRIGGER reminder_notification_outbox_append_only BEFORE UPDATE OR DELETE ON reminder_notification_outbox
 FOR EACH ROW EXECUTE FUNCTION delivery_event_append_only();
CREATE TRIGGER reminder_notification_attempt_append_only BEFORE UPDATE OR DELETE ON reminder_notification_attempt
 FOR EACH ROW EXECUTE FUNCTION delivery_event_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON reminder_notification_outbox,reminder_notification_attempt FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON reminder_notification_outbox,reminder_notification_attempt TO itam_app;
GRANT USAGE,SELECT ON SEQUENCE reminder_notification_attempt_attempt_id_seq TO itam_app;

CREATE FUNCTION reminder_notification_record() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE intent reminder_notification_outbox; state SMALLINT; instant TIMESTAMPTZ;
 destination TEXT; failure TEXT; retries INTEGER:=0;
BEGIN
 IF TG_TABLE_NAME='reminder_notification_outbox' THEN intent:=NEW; state:=10; instant:=NEW.created_at;
 ELSE SELECT * INTO STRICT intent FROM reminder_notification_outbox WHERE notification_id=NEW.notification_id;
 state:=NEW.state_code; instant:=NEW.event_at; destination:=NEW.provider_channel; failure:=NEW.error_code; retries:=NEW.attempt_number-1; END IF;
 INSERT INTO delivery_event(delivery_event_id,notification_id,destination_type_code,slack_channel_or_user_id,delivery_state_code,sent_at,last_error,retry_count,event_at)
 VALUES(gen_random_uuid(),intent.notification_id,CASE intent.exception_type_code WHEN 801 THEN 10 ELSE 20 END,
 COALESCE(destination,intent.recipient_person_id),
 state,CASE WHEN state=20 THEN instant ELSE NULL END,
 failure,retries,instant);
 INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,request_id,delta)
 VALUES(gen_random_uuid(),20,NULL,30,640,640,intent.notification_id::text,instant,clock_timestamp(),intent.request_id::text,
 jsonb_build_object('notification_id',intent.notification_id,'exception_row_id',intent.exception_row_id,'exception_type_code',intent.exception_type_code,
 'rung',intent.rung,'policy_version_id',intent.policy_version_id,'state_code',state));
 RETURN NEW;
END $$;
CREATE TRIGGER reminder_notification_intent_receipt AFTER INSERT ON reminder_notification_outbox FOR EACH ROW EXECUTE FUNCTION reminder_notification_record();
CREATE TRIGGER reminder_notification_attempt_receipt AFTER INSERT ON reminder_notification_attempt FOR EACH ROW EXECUTE FUNCTION reminder_notification_record();

-- Inbound Slack interactions: the hash of the body, never the body. One verified
-- first receipt per event id; signed repeats stay as evidence rows. Unsigned traffic is never stored:
-- the route is public, so a row per refused request would be unbounded growth of an undeletable table.
CREATE TABLE slack_interaction_receipt (
 receipt_id BIGSERIAL PRIMARY KEY,
 event_id TEXT NOT NULL CHECK(length(event_id) BETWEEN 1 AND 255),
 body_sha256 TEXT NOT NULL CHECK(body_sha256 ~ '^[0-9a-f]{64}$'),
 verified BOOLEAN NOT NULL CHECK(verified),
 duplicate BOOLEAN NOT NULL DEFAULT false,
 received_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 CHECK(verified OR NOT duplicate)
);
CREATE UNIQUE INDEX slack_interaction_receipt_first ON slack_interaction_receipt(event_id) WHERE verified AND NOT duplicate;
CREATE TRIGGER slack_interaction_receipt_append_only BEFORE UPDATE OR DELETE ON slack_interaction_receipt
 FOR EACH ROW EXECUTE FUNCTION delivery_event_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON slack_interaction_receipt FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON slack_interaction_receipt TO itam_app;
GRANT USAGE,SELECT ON SEQUENCE slack_interaction_receipt_receipt_id_seq TO itam_app;
-- >>> end C64

INSERT INTO migration (number, name) VALUES (55, 'reminder_runtime');
COMMIT;
