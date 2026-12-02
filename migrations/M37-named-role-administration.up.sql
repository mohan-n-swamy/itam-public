-- M37 — named-role-administration. Assembled by ops/assemble-wave.py from C48; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C48 — verbatim from specs/001-itam-phase1/components/C48.md
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES ('action',510,'Revoke access role');
CREATE TABLE itam.rbac_operation (
 idempotency_key UUID PRIMARY KEY,
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 receipt JSONB NOT NULL CHECK(jsonb_typeof(receipt)='object'),
 audit_event_id UUID NOT NULL UNIQUE REFERENCES itam.audit_event(event_id)
);
CREATE FUNCTION itam.rbac_operation_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'RBAC receipts are append-only'; END;
$$;
CREATE TRIGGER rbac_operation_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.rbac_operation
 FOR EACH STATEMENT EXECUTE FUNCTION itam.rbac_operation_immutable();
REVOKE ALL ON itam.rbac_operation FROM PUBLIC,itam_app;
GRANT SELECT ON itam.rbac_operation TO itam_app;

CREATE FUNCTION itam.apply_rbac_command(p_actor TEXT,p_command JSONB) RETURNS JSONB
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,itam,pg_temp AS $$
DECLARE target TEXT; role SMALLINT; operation TEXT; command_key UUID; reason TEXT;
 actor_email TEXT; prior itam.auth_role_member%ROWTYPE; replay itam.rbac_operation%ROWTYPE;
 moment TIMESTAMPTZ; audit_id UUID; receipt JSONB;
BEGIN
 IF jsonb_typeof(p_command)<>'object' OR
    (SELECT count(*) FROM jsonb_object_keys(p_command))<>5 OR
    NOT p_command ?& ARRAY['operation','idempotency_key','person_id','role_code','reason'] OR
    jsonb_typeof(p_command->'operation')<>'string' OR
    jsonb_typeof(p_command->'role_code')<>'number' OR
    (p_command->>'role_code') NOT IN ('10','40','50','60','70','80','90','100','110','120') OR
    jsonb_typeof(p_command->'person_id')<>'string' OR
    jsonb_typeof(p_command->'reason')<>'string' OR
    jsonb_typeof(p_command->'idempotency_key')<>'string' OR
    (p_command->>'idempotency_key') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR
    (p_command->>'operation') NOT IN ('grant','revoke') THEN RAISE EXCEPTION 'RbacInputRefused'; END IF;
 target:=p_command->>'person_id'; role:=(p_command->>'role_code')::SMALLINT;
 operation:=p_command->>'operation'; command_key:=(p_command->>'idempotency_key')::UUID; reason:=p_command->>'reason';
 IF length(btrim(target)) NOT BETWEEN 1 AND 128 OR target<>btrim(target) OR
    length(btrim(reason)) NOT BETWEEN 1 AND 2000 OR reason<>btrim(reason) OR reason ~ '[[:cntrl:]]' OR
    p_actor IS NULL OR length(btrim(p_actor))=0 THEN RAISE EXCEPTION 'RbacInputRefused'; END IF;
 -- Low-volume global RBAC serialization; keep one lock order for grant and revoke.
 PERFORM pg_advisory_xact_lock(hashtextextended('itam.rbac.authority',0));
 PERFORM 1 FROM itam.people_employee WHERE person_id=ANY(ARRAY[p_actor,target]) ORDER BY person_id FOR UPDATE;
 PERFORM 1 FROM itam.auth_role_member WHERE person_id=p_actor AND role_code=70 AND revoked_at IS NULL FOR SHARE;
 SELECT lower(company_email) INTO actor_email FROM itam.people_employee WHERE person_id=p_actor AND status='active'
   AND (date_of_exit IS NULL OR date_of_exit>=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date);
 IF actor_email IS NULL OR actor_email NOT IN ('operator@ops.example.org','staff2@ops.example.org') OR
    (SELECT count(*) FROM itam.people_employee WHERE lower(company_email)=actor_email)<>1 OR
    NOT EXISTS(SELECT 1 FROM itam.auth_role_member WHERE person_id=p_actor AND role_code=70 AND revoked_at IS NULL) OR
    NOT EXISTS(SELECT 1 FROM itam.sync_state WHERE source='hrms.employee_master' AND status='ok'
      AND last_synced_at>clock_timestamp()-interval '24 hours' AND last_synced_at<=clock_timestamp()) THEN
   RAISE EXCEPTION 'RbacAccessRefused';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM itam.people_employee WHERE person_id=target) THEN RAISE EXCEPTION 'RbacTargetUnavailable'; END IF;
 IF operation='grant' AND NOT EXISTS(SELECT 1 FROM itam.people_employee WHERE person_id=target AND status='active'
    AND (date_of_exit IS NULL OR date_of_exit>=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)) THEN
   RAISE EXCEPTION 'RbacTargetInactive';
 END IF;
 SELECT * INTO replay FROM itam.rbac_operation WHERE idempotency_key=command_key;
 IF FOUND THEN
   IF replay.actor_person_id<>p_actor OR replay.request_payload<>p_command THEN RAISE EXCEPTION 'RbacIdempotencyConflict'; END IF;
   RETURN replay.receipt;
 END IF;
 SELECT * INTO prior FROM itam.auth_role_member WHERE person_id=target AND role_code=role AND revoked_at IS NULL FOR UPDATE;
 IF operation='grant' AND FOUND THEN RAISE EXCEPTION 'RbacAlreadyGranted'; END IF;
 IF operation='revoke' AND NOT FOUND THEN RAISE EXCEPTION 'RbacNotGranted'; END IF;
 moment:=clock_timestamp(); audit_id:=gen_random_uuid();
 IF operation='grant' THEN
   INSERT INTO itam.auth_role_member(person_id,role_code,granted_at) VALUES(target,role,moment);
 ELSE
   UPDATE itam.auth_role_member SET revoked_at=moment WHERE person_id=target AND role_code=role AND granted_at=prior.granted_at AND revoked_at IS NULL;
 END IF;
 INSERT INTO itam.audit_event(event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,recorded_at,event_at,delta)
 VALUES(audit_id,10,p_actor,NULL,CASE WHEN operation='grant' THEN 110 ELSE 510 END,20,target,moment,moment,
   jsonb_build_object('before',jsonb_build_object('role_code',role,'active',operation='revoke'),
   'after',jsonb_build_object('role_code',role,'active',operation='grant','operation',operation,'reason',reason,
   'authority','approved-action-authority-2026-09-10','scope','all ITAM','expires_at',NULL,'idempotency_key',command_key)));
 receipt:=jsonb_build_object('operation',operation,'idempotency_key',command_key,'person_id',target,'role_code',role,
   'granted_at',CASE WHEN operation='grant' THEN moment ELSE prior.granted_at END,
   'revoked_at',CASE WHEN operation='revoke' THEN moment ELSE NULL END,'audit_event_id',audit_id);
 INSERT INTO itam.rbac_operation VALUES(command_key,p_actor,p_command,receipt,audit_id);
 RETURN receipt;
END;
$$;
REVOKE ALL ON FUNCTION itam.apply_rbac_command(TEXT,JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION itam.apply_rbac_command(TEXT,JSONB) TO itam_app;
-- >>> end C48

INSERT INTO migration (number, name) VALUES (37, 'named_role_administration');
COMMIT;
