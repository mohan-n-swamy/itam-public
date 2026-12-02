-- M43 — request-notifications. Assembled by ops/assemble-wave.py from C52; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.
-- Register rows reclaimed from pre-R29 partitions: C52 (the wave writes the single row below).

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C52 — verbatim from specs/001-itam-phase1/components/C52.md
-- C52: private request notifications, disabled until operator configuration.

SET LOCAL search_path=itam;
INSERT INTO code_alias(vocabulary,code,alias) VALUES
 ('service_identity',50,'request-notification'),
 ('action',530,'Record request notification'),('entity_type',530,'Request notification'),
 ('destination_type',10,'approver_dm'),('destination_type',20,'requester_dm'),('destination_type',30,'help_desk_channel'),('destination_type',40,'assignee_dm'),
 ('delivery_state',10,'queued'),('delivery_state',20,'sent'),('delivery_state',30,'delivered'),
 ('delivery_state',40,'failed'),('delivery_state',50,'retried'),('delivery_state',60,'interaction_received'),
 ('delivery_state',70,'sending'),('delivery_state',80,'uncertain'),('delivery_state',90,'skipped'),
 ('request_notification_purpose',10,'Owner decision'),('request_notification_purpose',20,'Requester decision update'),('request_notification_purpose',30,'IT assessment');

CREATE TABLE request_notification_outbox (
 notification_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 source_event_id BIGINT NOT NULL REFERENCES request_event(event_id),
 request_id UUID NOT NULL REFERENCES request(request_id),
 recipient_person_id TEXT NOT NULL REFERENCES people_employee(person_id),
 purpose_code SMALLINT NOT NULL CHECK(purpose_code IN(10,20,30)),
 created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(source_event_id,purpose_code)
);
CREATE TABLE request_notification_attempt (
 attempt_id BIGSERIAL PRIMARY KEY,
 notification_id UUID NOT NULL REFERENCES request_notification_outbox(notification_id),
 state_code SMALLINT NOT NULL CHECK(state_code IN(20,40,50,70,80,90)),
 attempt_number INTEGER NOT NULL CHECK(attempt_number BETWEEN 1 AND 3),
 event_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 error_code TEXT,
 provider_channel TEXT,
 provider_ts TEXT,
 retry_at TIMESTAMPTZ,
 CHECK((state_code=20)=(provider_channel IS NOT NULL AND provider_ts IS NOT NULL)),
 CHECK(provider_channel IS NULL OR provider_channel LIKE 'D%'),
 CHECK((state_code=50)=(retry_at IS NOT NULL))
);
CREATE INDEX request_notification_attempt_latest ON request_notification_attempt(notification_id,attempt_id DESC);
CREATE TRIGGER request_notification_outbox_append_only BEFORE UPDATE OR DELETE ON request_notification_outbox
 FOR EACH ROW EXECUTE FUNCTION delivery_event_append_only();
CREATE TRIGGER request_notification_attempt_append_only BEFORE UPDATE OR DELETE ON request_notification_attempt
 FOR EACH ROW EXECUTE FUNCTION delivery_event_append_only();
REVOKE UPDATE,DELETE,TRUNCATE ON request_notification_outbox,request_notification_attempt FROM PUBLIC,itam_app;
GRANT SELECT,INSERT ON request_notification_outbox,request_notification_attempt TO itam_app;
-- PostgreSQL row locking requires UPDATE privilege; the append-only trigger
-- still rejects every actual UPDATE (as well as DELETE).
GRANT UPDATE ON request_notification_outbox TO itam_app;
GRANT USAGE,SELECT ON SEQUENCE request_notification_attempt_attempt_id_seq TO itam_app;

CREATE FUNCTION request_notification_record() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE intent request_notification_outbox; state SMALLINT; instant TIMESTAMPTZ;
 destination TEXT; failure TEXT; retries INTEGER:=0;
BEGIN
 IF TG_TABLE_NAME='request_notification_outbox' THEN intent:=NEW; state:=10; instant:=NEW.created_at;
 ELSE SELECT * INTO STRICT intent FROM request_notification_outbox WHERE notification_id=NEW.notification_id;
 state:=NEW.state_code; instant:=NEW.event_at; destination:=NEW.provider_channel; failure:=NEW.error_code; retries:=NEW.attempt_number-1; END IF;
 INSERT INTO delivery_event(delivery_event_id,notification_id,destination_type_code,slack_channel_or_user_id,delivery_state_code,sent_at,last_error,retry_count,event_at)
 VALUES(gen_random_uuid(),intent.notification_id,CASE intent.purpose_code WHEN 10 THEN 10 WHEN 20 THEN 20 ELSE 40 END,
 COALESCE(destination,intent.recipient_person_id),
 state,CASE WHEN state=20 THEN instant ELSE NULL END,
 failure,retries,instant);
 INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,request_id,delta)
 VALUES(gen_random_uuid(),20,NULL,50,530,530,intent.notification_id::text,instant,clock_timestamp(),intent.request_id::text,
 jsonb_build_object('notification_id',intent.notification_id,'source_event_id',intent.source_event_id,'state_code',state));
 RETURN NEW;
END $$;
CREATE TRIGGER request_notification_intent_receipt AFTER INSERT ON request_notification_outbox FOR EACH ROW EXECUTE FUNCTION request_notification_record();
CREATE TRIGGER request_notification_attempt_receipt AFTER INSERT ON request_notification_attempt FOR EACH ROW EXECUTE FUNCTION request_notification_record();
-- >>> end C52

INSERT INTO migration (number, name) VALUES (43, 'request_notifications');
COMMIT;
