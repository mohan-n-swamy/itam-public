-- M26 — procurement-receipts. Assembled by ops/assemble-wave.py from C37; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C37 — verbatim from specs/001-itam-phase1/components/C37.md
INSERT INTO itam.code_alias(vocabulary,code,alias) VALUES
 ('vendor_state',1010,'Proposed'),('vendor_state',1020,'Active'),
 ('vendor_state',1030,'Inactive'),('vendor_state',1040,'Suspended'),
 ('procurement_state',910,'Draft'),('procurement_state',920,'Approved'),
 ('procurement_state',930,'Received'),('procurement_state',940,'Cancelled'),
 ('contract_state',1110,'Active'),('contract_state',1120,'Expiring'),('contract_state',1130,'Renewed'),
 ('contract_state',1140,'Lapsed'),('contract_state',1150,'Cancelled'),
 ('contract_notice_action',10,'Inside notice window'),('contract_notice_action',20,'Outside notice window'),
 ('ownership_mode',10,'Owned'),('ownership_mode',20,'Rented'),
 ('ownership_mode',30,'Leased'),('ownership_mode',40,'Vendor-supplied'),
 ('ownership_mode',50,'Employee-owned'),
 ('entity_type',370,'Procurement'),('action',370,'Record procurement');

CREATE TABLE itam.procurement_operation (
 operation_id UUID PRIMARY KEY,
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 request_payload JSONB NOT NULL CHECK(jsonb_typeof(request_payload)='object'),
 receipt JSONB NOT NULL CHECK(jsonb_typeof(receipt)='object'),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE itam.procurement_vendor_event (
 event_id UUID PRIMARY KEY,
 vendor_id UUID NOT NULL,
 previous_event_id UUID UNIQUE,
 state_code SMALLINT NOT NULL CHECK(state_code IN(1010,1020,1030,1040)),
 legal_name TEXT NOT NULL CHECK(btrim(legal_name)<>''),
 trading_name TEXT, category TEXT NOT NULL CHECK(btrim(category)<>''),
 contact TEXT NOT NULL CHECK(btrim(contact)<>''),
 escalation_contact TEXT NOT NULL CHECK(btrim(escalation_contact)<>''),
 payment_terms TEXT NOT NULL CHECK(btrim(payment_terms)<>''),
 service_terms TEXT NOT NULL CHECK(btrim(service_terms)<>''),
 warranty_counterparty BOOLEAN NOT NULL,
 owner_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 reason TEXT NOT NULL CHECK(btrim(reason)<>''),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(event_id,vendor_id),
 FOREIGN KEY(previous_event_id,vendor_id) REFERENCES itam.procurement_vendor_event(event_id,vendor_id),
 CHECK(previous_event_id IS DISTINCT FROM event_id),
 CHECK(previous_event_id IS NOT NULL OR state_code=1010)
);
CREATE UNIQUE INDEX procurement_vendor_initial ON itam.procurement_vendor_event(vendor_id) WHERE previous_event_id IS NULL;
CREATE TABLE itam.procurement_contract_period (
 period_id UUID PRIMARY KEY, contract_id UUID NOT NULL,
 previous_period_id UUID UNIQUE,
 vendor_id UUID NOT NULL, vendor_event_id UUID NOT NULL,
 reference TEXT NOT NULL CHECK(btrim(reference)<>''),
 contract_type TEXT NOT NULL CHECK(btrim(contract_type)<>''),
 starts_on DATE NOT NULL CHECK(isfinite(starts_on)), ends_on DATE NOT NULL CHECK(isfinite(ends_on) AND ends_on>=starts_on),
 notice_days INTEGER NOT NULL CHECK(notice_days BETWEEN 0 AND 3650),
 value_paise BIGINT NOT NULL CHECK(value_paise>=0), currency CHAR(3) NOT NULL CHECK(currency='INR'),
 auto_renew BOOLEAN NOT NULL,
 owner_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 document_id UUID NOT NULL REFERENCES itam.document(document_id),
 conditions TEXT NOT NULL CHECK(btrim(conditions)<>''),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(period_id,contract_id), FOREIGN KEY(previous_period_id,contract_id) REFERENCES itam.procurement_contract_period(period_id,contract_id),
 FOREIGN KEY(vendor_event_id,vendor_id) REFERENCES itam.procurement_vendor_event(event_id,vendor_id),
 EXCLUDE USING gist(contract_id WITH =, daterange(starts_on,ends_on,'[]') WITH &&)
);
CREATE UNIQUE INDEX procurement_contract_initial ON itam.procurement_contract_period(contract_id) WHERE previous_period_id IS NULL;
CREATE TABLE itam.procurement_contract_cancellation (
 period_id UUID PRIMARY KEY REFERENCES itam.procurement_contract_period(period_id),
 cancelled_on DATE NOT NULL CHECK(isfinite(cancelled_on)),
 notice_action_code SMALLINT NOT NULL CHECK(notice_action_code IN(10,20)),
 evidence_document_id UUID NOT NULL REFERENCES itam.document(document_id),
 reason TEXT NOT NULL CHECK(length(btrim(reason))>0),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE itam.procurement_order (
 order_id UUID PRIMARY KEY, reference TEXT NOT NULL UNIQUE CHECK(btrim(reference)<>''),
 vendor_id UUID NOT NULL, vendor_event_id UUID NOT NULL,
 document_id UUID NOT NULL REFERENCES itam.document(document_id),
 demand_reason TEXT NOT NULL CHECK(btrim(demand_reason)<>''),
 location_id UUID NOT NULL REFERENCES itam.asset_location(location_id),
 ordered_on DATE NOT NULL CHECK(isfinite(ordered_on)),
 currency CHAR(3) NOT NULL CHECK(currency='INR'),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(vendor_event_id,vendor_id) REFERENCES itam.procurement_vendor_event(event_id,vendor_id)
);
CREATE TABLE itam.procurement_order_line (
 line_id UUID PRIMARY KEY, order_id UUID NOT NULL REFERENCES itam.procurement_order(order_id),
 request_id UUID REFERENCES itam.request(request_id),
 sku_code SMALLINT NOT NULL REFERENCES itam.catalog_sku(sku_code),
 asset_class_code SMALLINT NOT NULL CHECK(asset_class_code IN(10,30,40,50)),
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10000),
 unit_price_paise BIGINT NOT NULL CHECK(unit_price_paise>0),
 ownership_mode_code SMALLINT NOT NULL CHECK(ownership_mode_code IN(10,20,30)),
 contract_period_id UUID REFERENCES itam.procurement_contract_period(period_id),
 return_by DATE CHECK(return_by IS NULL OR isfinite(return_by)),
 CHECK(request_id IS NULL OR quantity=1),
 CHECK((ownership_mode_code=10 AND return_by IS NULL) OR (ownership_mode_code IN(20,30) AND contract_period_id IS NOT NULL AND return_by IS NOT NULL)),
 UNIQUE(line_id,order_id)
);
CREATE TABLE itam.procurement_approval (
 order_id UUID PRIMARY KEY REFERENCES itam.procurement_order(order_id),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 evidence_document_id UUID NOT NULL REFERENCES itam.document(document_id),
 approved_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE itam.procurement_provisional (
 asset_id UUID PRIMARY KEY REFERENCES itam.asset(asset_id),
 line_id UUID NOT NULL REFERENCES itam.procurement_order_line(line_id),
 unit_number INTEGER NOT NULL CHECK(unit_number>0),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(line_id,unit_number), UNIQUE(asset_id,line_id)
);
CREATE TABLE itam.procurement_cancellation (
 order_id UUID PRIMARY KEY REFERENCES itam.procurement_order(order_id),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 evidence_document_id UUID NOT NULL REFERENCES itam.document(document_id),
 reason TEXT NOT NULL CHECK(length(btrim(reason))>0),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE itam.procurement_receipt (
 receipt_id UUID PRIMARY KEY,
 order_id UUID NOT NULL REFERENCES itam.procurement_approval(order_id),
 line_id UUID NOT NULL,
 asset_id UUID NOT NULL UNIQUE REFERENCES itam.asset(asset_id),
 confirmation_key UUID NOT NULL UNIQUE REFERENCES itam.intake_confirmation(idempotency_key) DEFERRABLE INITIALLY DEFERRED,
 document_id UUID NOT NULL REFERENCES itam.document(document_id),
 location_id UUID NOT NULL REFERENCES itam.asset_location(location_id),
 observed_at TIMESTAMPTZ NOT NULL CHECK(isfinite(observed_at)),
 actor_person_id TEXT NOT NULL REFERENCES itam.people_employee(person_id),
 recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(line_id,order_id) REFERENCES itam.procurement_order_line(line_id,order_id),
 FOREIGN KEY(asset_id,line_id) REFERENCES itam.procurement_provisional(asset_id,line_id)
);
CREATE FUNCTION itam.procurement_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'procurement facts are append-only'; END $$;
DO $$ DECLARE t TEXT; BEGIN
 FOREACH t IN ARRAY ARRAY['procurement_operation','procurement_vendor_event','procurement_contract_period',
 'procurement_order','procurement_order_line','procurement_approval','procurement_receipt','procurement_provisional','procurement_cancellation','procurement_contract_cancellation'] LOOP
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON itam.%I FOR EACH STATEMENT EXECUTE FUNCTION itam.procurement_append_only()',t||'_immutable',t);
  EXECUTE format('REVOKE UPDATE,DELETE,TRUNCATE ON itam.%I FROM PUBLIC,itam_app',t);
  EXECUTE format('GRANT SELECT,INSERT ON itam.%I TO itam_app',t);
 END LOOP;
END $$;
CREATE FUNCTION itam.procurement_receipt_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n INTEGER; maximum INTEGER; approver TEXT;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('procurement-order:'||NEW.order_id::text,0));
 IF EXISTS(SELECT 1 FROM itam.procurement_cancellation WHERE order_id=NEW.order_id) THEN RAISE EXCEPTION 'ProcurementOrderCancelled'; END IF;
 SELECT quantity INTO maximum FROM itam.procurement_order_line WHERE line_id=NEW.line_id AND order_id=NEW.order_id;
 SELECT actor_person_id INTO approver FROM itam.procurement_approval WHERE order_id=NEW.order_id;
 IF approver IS NULL OR approver=NEW.actor_person_id THEN RAISE EXCEPTION 'ProcurementReceiptSeparationRefused'; END IF;
 SELECT count(*) INTO n FROM itam.procurement_receipt WHERE line_id=NEW.line_id;
 IF maximum IS NULL OR n>=maximum THEN RAISE EXCEPTION 'ProcurementQuantityRefused'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER procurement_receipt_quantity BEFORE INSERT ON itam.procurement_receipt FOR EACH ROW EXECUTE FUNCTION itam.procurement_receipt_guard();
CREATE FUNCTION itam.procurement_line_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('procurement-order:'||NEW.order_id::text,0));
 IF EXISTS(SELECT 1 FROM itam.procurement_cancellation WHERE order_id=NEW.order_id) THEN RAISE EXCEPTION 'ProcurementOrderCancelled'; END IF;
 IF NEW.request_id IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('request:'||NEW.request_id::text,0));
  IF EXISTS(SELECT 1 FROM itam.procurement_order_line l WHERE l.request_id=NEW.request_id
   AND NOT EXISTS(SELECT 1 FROM itam.procurement_cancellation c WHERE c.order_id=l.order_id)) THEN
   RAISE EXCEPTION 'ProcurementDemandAlreadyOrdered';
  END IF;
 END IF;
 IF NEW.contract_period_id IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('procurement-contract:'||
    (SELECT contract_id::text FROM itam.procurement_contract_period WHERE period_id=NEW.contract_period_id),0));
  IF EXISTS(SELECT 1 FROM itam.procurement_contract_cancellation WHERE period_id=NEW.contract_period_id) THEN
   RAISE EXCEPTION 'ProcurementContractUnavailable';
  END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM itam.procurement_approval WHERE order_id=NEW.order_id) THEN
  RAISE EXCEPTION 'ProcurementApprovedLinesImmutable';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER procurement_line_approval_guard BEFORE INSERT ON itam.procurement_order_line
 FOR EACH ROW EXECUTE FUNCTION itam.procurement_line_guard();
CREATE FUNCTION itam.procurement_receipt_complete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM itam.intake_confirmation c WHERE c.idempotency_key=NEW.confirmation_key
  AND c.asset_id=NEW.asset_id AND c.confirmed_by_actor_id=NEW.actor_person_id
  AND c.request_payload->>'operation'='first_receipt'
  AND c.request_payload->>'procurement_receipt_id'=NEW.receipt_id::text) THEN
  RAISE EXCEPTION 'ProcurementIntakeReceiptRefused';
 END IF;
 RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER procurement_receipt_complete AFTER INSERT ON itam.procurement_receipt
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION itam.procurement_receipt_complete();

-- Approval creates identities, not physical custody. Receipt completes the same identity.
CREATE FUNCTION itam.procurement_provisional_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE o UUID; maximum INTEGER;
BEGIN
 SELECT order_id,quantity INTO o,maximum FROM itam.procurement_order_line WHERE line_id=NEW.line_id;
 PERFORM pg_advisory_xact_lock(hashtextextended('procurement-order:'||o::text,0));
 IF NEW.unit_number>maximum OR NOT EXISTS(SELECT 1 FROM itam.procurement_approval WHERE order_id=o AND actor_person_id=NEW.actor_person_id)
  OR EXISTS(SELECT 1 FROM itam.procurement_cancellation WHERE order_id=o)
  OR NOT EXISTS(SELECT 1 FROM itam.asset WHERE asset_id=NEW.asset_id AND serial_number IS NULL
    AND asset_tag IS NULL AND current_capture_id IS NULL AND active AND merged_into_id IS NULL)
  OR EXISTS(SELECT 1 FROM itam.movement WHERE asset_id=NEW.asset_id) THEN
  RAISE EXCEPTION 'ProcurementProvisionalRefused';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER procurement_provisional_guard BEFORE INSERT ON itam.procurement_provisional
 FOR EACH ROW EXECUTE FUNCTION itam.procurement_provisional_guard();
CREATE FUNCTION itam.procurement_approval_complete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM itam.procurement_cancellation WHERE order_id=NEW.order_id)
  OR NOT EXISTS(SELECT 1 FROM itam.procurement_order_line WHERE order_id=NEW.order_id)
  OR EXISTS(SELECT 1 FROM itam.procurement_order_line l WHERE l.order_id=NEW.order_id AND l.quantity<>
  (SELECT count(*) FROM itam.procurement_provisional p WHERE p.line_id=l.line_id)) THEN
  RAISE EXCEPTION 'ProcurementProvisionalQuantityRefused';
 END IF;
 RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER procurement_approval_complete AFTER INSERT ON itam.procurement_approval
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION itam.procurement_approval_complete();
CREATE FUNCTION itam.procurement_cancel_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('procurement-order:'||NEW.order_id::text,0));
 IF EXISTS(SELECT 1 FROM itam.procurement_receipt WHERE order_id=NEW.order_id)
  OR EXISTS(SELECT 1 FROM itam.procurement_provisional p JOIN itam.procurement_order_line l USING(line_id)
    JOIN itam.movement m USING(asset_id) WHERE l.order_id=NEW.order_id) THEN
  RAISE EXCEPTION 'ProcurementCancellationRefused';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER procurement_cancel_guard BEFORE INSERT ON itam.procurement_cancellation
 FOR EACH ROW EXECUTE FUNCTION itam.procurement_cancel_guard();
CREATE FUNCTION itam.procurement_bind_receipt(p_confirmation UUID,p_actor TEXT) RETURNS UUID
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,itam,pg_temp AS $$
DECLARE r itam.procurement_receipt%ROWTYPE; desired TEXT; bought DATE;
BEGIN
 SELECT * INTO r FROM itam.procurement_receipt WHERE confirmation_key=p_confirmation AND actor_person_id=p_actor;
 IF NOT FOUND THEN RAISE EXCEPTION 'ProcurementReceiptBindingRefused'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('procurement-order:'||r.order_id::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended('portal-custody:'||r.asset_id::text,0));
 SELECT c.serial_number INTO desired FROM itam.intake_capture c WHERE c.confirmation_key=p_confirmation
  AND c.asset_id=r.asset_id AND c.confirmed_by_actor_id=p_actor AND NOT c.is_reversal;
 IF desired IS NULL OR NOT EXISTS(SELECT 1 FROM itam.people_employee p WHERE p.person_id=p_actor AND p.status='active'
   AND (p.date_of_exit IS NULL OR p.date_of_exit>=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
   AND EXISTS(SELECT 1 FROM itam.auth_role_member m WHERE m.person_id=p.person_id AND m.role_code=10 AND m.revoked_at IS NULL))
  OR NOT EXISTS(SELECT 1 FROM itam.sync_state WHERE source='hrms.employee_master' AND status='ok'
    AND last_synced_at BETWEEN clock_timestamp()-interval '24 hours' AND clock_timestamp())
  OR EXISTS(SELECT 1 FROM itam.procurement_cancellation WHERE order_id=r.order_id)
  OR NOT EXISTS(SELECT 1 FROM itam.procurement_approval WHERE order_id=r.order_id AND actor_person_id<>p_actor)
  OR EXISTS(SELECT 1 FROM itam.procurement_order_line l JOIN itam.request_event e USING(request_id)
    WHERE l.line_id=r.line_id AND e.event_kind='approval' AND e.actor_employee_id=p_actor
    AND NOT EXISTS(SELECT 1 FROM itam.request_event n WHERE n.corrects_event_id=e.event_id))
  OR NOT EXISTS(SELECT 1 FROM itam.document d JOIN itam.document_blob b USING(document_id) JOIN itam.document_tag t USING(document_id)
    WHERE d.document_id=r.document_id AND d.document_type_code IN(10,60) AND t.entity_type_code=60 AND t.entity_id=r.order_id)
  OR NOT EXISTS(SELECT 1 FROM itam.procurement_provisional WHERE asset_id=r.asset_id AND line_id=r.line_id)
  OR EXISTS(SELECT 1 FROM itam.movement WHERE asset_id=r.asset_id)
  OR NOT EXISTS(SELECT 1 FROM itam.asset WHERE asset_id=r.asset_id AND serial_number IS NULL
    AND asset_tag IS NULL AND current_capture_id IS NULL AND active AND merged_into_id IS NULL) THEN
  RAISE EXCEPTION 'ProcurementReceiptBindingRefused';
 END IF;
 SELECT CASE WHEN l.ownership_mode_code=10 THEN d.invoice_date END INTO bought
  FROM itam.procurement_order_line l JOIN itam.document d ON d.document_id=r.document_id WHERE l.line_id=r.line_id;
 UPDATE itam.asset SET serial_number=desired,purchase_date=bought WHERE asset_id=r.asset_id;
 RETURN r.asset_id;
END $$;
REVOKE ALL ON FUNCTION itam.procurement_bind_receipt(UUID,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION itam.procurement_bind_receipt(UUID,TEXT) TO itam_app;
CREATE FUNCTION itam.procurement_provisional_custody_guard() RETURNS trigger
 LANGUAGE plpgsql SET search_path=pg_catalog,itam,pg_temp AS $$
BEGIN
 -- No lock acquisition here: callers already own the custody lock. Receipt owns
 -- order->asset ordering and persists its receipt before the owning birth call.
 IF EXISTS(SELECT 1 FROM itam.procurement_provisional WHERE asset_id=NEW.asset_id)
  AND NOT EXISTS(SELECT 1 FROM itam.procurement_receipt WHERE asset_id=NEW.asset_id) THEN
  RAISE EXCEPTION 'ProcurementProvisionalCustodyRefused';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER procurement_provisional_custody_guard BEFORE INSERT ON itam.movement
 FOR EACH ROW EXECUTE FUNCTION itam.procurement_provisional_custody_guard();
CREATE FUNCTION itam.procurement_contract_cancel_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE p itam.procurement_contract_period%ROWTYPE;
BEGIN
 SELECT * INTO p FROM itam.procurement_contract_period WHERE period_id=NEW.period_id;
 PERFORM pg_advisory_xact_lock(hashtextextended('procurement-contract:'||p.contract_id::text,0));
 IF NEW.cancelled_on<p.starts_on OR NEW.cancelled_on>p.ends_on
  OR NEW.cancelled_on>(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date
  OR (NEW.cancelled_on>=p.ends_on-p.notice_days) IS DISTINCT FROM (NEW.notice_action_code=10)
  OR EXISTS(SELECT 1 FROM itam.procurement_contract_period WHERE previous_period_id=p.period_id)
  OR EXISTS(SELECT 1 FROM itam.procurement_order_line l WHERE l.contract_period_id=p.period_id
    AND NOT EXISTS(SELECT 1 FROM itam.procurement_cancellation c WHERE c.order_id=l.order_id)
    AND l.quantity>(SELECT count(*) FROM itam.procurement_receipt r WHERE r.line_id=l.line_id)) THEN
  RAISE EXCEPTION 'ProcurementContractCancellationRefused';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER procurement_contract_cancel_guard BEFORE INSERT ON itam.procurement_contract_cancellation
 FOR EACH ROW EXECUTE FUNCTION itam.procurement_contract_cancel_guard();
-- >>> end C37

INSERT INTO migration (number, name) VALUES (26, 'procurement_receipts');
COMMIT;
