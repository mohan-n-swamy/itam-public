-- M61 — request-notification-remainder. Assembled by ops/assemble-wave.py from C69; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C69 — verbatim from specs/001-itam-phase1/components/C69.md
SET LOCAL search_path=itam;
INSERT INTO code_alias(vocabulary,code,alias) VALUES
 ('request_notification_purpose',40,'Requester status update'),('request_notification_purpose',50,'Finance decision');
ALTER TABLE request_notification_outbox DROP CONSTRAINT request_notification_outbox_purpose_code_check;
ALTER TABLE request_notification_outbox ADD CONSTRAINT request_notification_outbox_purpose CHECK(purpose_code IN(10,20,30,40,50));
-- Same body as M43 except the destination arm: an approver DM is 10, a requester DM is 20, the IT assignee is 40.
CREATE OR REPLACE FUNCTION request_notification_record() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE intent request_notification_outbox; state SMALLINT; instant TIMESTAMPTZ;
 destination TEXT; failure TEXT; retries INTEGER:=0;
BEGIN
 IF TG_TABLE_NAME='request_notification_outbox' THEN intent:=NEW; state:=10; instant:=NEW.created_at;
 ELSE SELECT * INTO STRICT intent FROM request_notification_outbox WHERE notification_id=NEW.notification_id;
 state:=NEW.state_code; instant:=NEW.event_at; destination:=NEW.provider_channel; failure:=NEW.error_code; retries:=NEW.attempt_number-1; END IF;
 INSERT INTO delivery_event(delivery_event_id,notification_id,destination_type_code,slack_channel_or_user_id,delivery_state_code,sent_at,last_error,retry_count,event_at)
 VALUES(gen_random_uuid(),intent.notification_id,CASE WHEN intent.purpose_code IN(10,50) THEN 10 WHEN intent.purpose_code IN(20,40) THEN 20 ELSE 40 END,
 COALESCE(destination,intent.recipient_person_id),
 state,CASE WHEN state=20 THEN instant ELSE NULL END,
 failure,retries,instant);
 INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,request_id,delta)
 VALUES(gen_random_uuid(),20,NULL,50,530,530,intent.notification_id::text,instant,clock_timestamp(),intent.request_id::text,
 jsonb_build_object('notification_id',intent.notification_id,'source_event_id',intent.source_event_id,'state_code',state));
 RETURN NEW;
END $$;
-- >>> end C69

INSERT INTO migration (number, name) VALUES (61, 'request_notification_remainder');
COMMIT;
