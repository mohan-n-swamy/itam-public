import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { createAssetRegistryDb, createAuditDb, createMovementDb } from '../db/adapters/spine-adapters.js';
import { createIntakeTxAdapter } from '../db/adapters/intake-adapters.js';
import { createRequestWorkflowDb } from '../db/adapters/door-adapters.js';
import { transition } from './request-workflow.js';
import { normaliseSerial } from './asset-registry.js';
import { birth } from './movement.js';
import { parseIntakeConfirmation, type IntakeReceipt } from './intake.js';
import { recordAuditEvent } from './audit-log.js';
import { parseIndiaDate, indiaDateFromInstant } from '../shared/india-time.js';

export class ProcurementRefusedError extends Error {
  constructor(name: string, readonly statusCode = 409) { super(name); this.name = name; }
}
type Row = Record<string, any>;
type Command = { operation: string; idempotency_key: string; [key: string]: any };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX = 9223372036854775807n;
const VENDOR_FIELDS = ['legal_name','trading_name','category','contact','escalation_contact','payment_terms','service_terms','warranty_counterparty','owner_person_id'] as const;
const VENDOR_AMEND_FIELDS = VENDOR_FIELDS.filter(k=>k!=='legal_name' && k!=='trading_name');
const CONTRACT_FIELDS = ['contract_id','previous_period_id','vendor_id','reference','contract_type','starts_on','ends_on','notice_days','value_paise','currency','auto_renew','owner_person_id','document_id','conditions'] as const;
function refuse(name = 'ProcurementInputRefused', status = 400): never { throw new ProcurementRefusedError(name,status); }
function object(value: unknown, keys: readonly string[]): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) refuse();
  const r = value as Row;
  if (Object.keys(r).length !== keys.length || keys.some(k => !Object.hasOwn(r,k))) refuse();
  return r;
}
function text(value: unknown, max = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.length>max || /[\u0000-\u001f\u007f]/.test(value)) refuse();
  return value.trim();
}
function uuid(value: unknown): string { const v=text(value,36); if(!UUID.test(v)) refuse(); return v.toLowerCase(); }
function integer(value: unknown, min: number, max: number): number {
  if (typeof value!=='number' || !Number.isSafeInteger(value) || value<min || value>max) refuse(); return value;
}
function bool(value: unknown): boolean { if(typeof value!=='boolean') refuse(); return value; }
function day(value: unknown): string { const v=text(value,10); try { parseIndiaDate(v); } catch { refuse(); } return v; }
function money(value: unknown, zero=false): string {
  if(typeof value!=='string' || !/^(0|[1-9][0-9]{0,18})$/.test(value) || BigInt(value)>MAX || (!zero && value==='0')) refuse(); return value;
}
function nullable<T>(v: unknown, parse: (x: unknown)=>T): T|null { return v===null ? null : parse(v); }
function handle(tx: Queryable): DbHandle { return { query:tx.query, transaction:work=>work(tx), end:async()=>{} }; }
const instant = (v: Date|string): string => new Date(v).toISOString();
function jsonRow(row: Row): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) out[key] = value instanceof Date ? instant(value) : value;
  return out;
}
const contractState = `CASE WHEN EXISTS(SELECT 1 FROM itam.procurement_contract_cancellation cc WHERE cc.period_id=p.period_id) THEN 1150
 WHEN EXISTS(SELECT 1 FROM itam.procurement_contract_period n WHERE n.previous_period_id=p.period_id) THEN 1130
 WHEN p.ends_on<(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date THEN 1140
 WHEN p.ends_on-p.notice_days<=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date THEN 1120 ELSE 1110 END`;
const stateVendor = `SELECT v.* FROM itam.procurement_vendor_event v WHERE NOT EXISTS
  (SELECT 1 FROM itam.procurement_vendor_event n WHERE n.previous_event_id=v.event_id)`;

/** Exact payloads. Money arrives as decimal integer-paise strings; authority and actors never come from payload. */
export function parseProcurementCommand(input: unknown): Command {
  const op = input && typeof input==='object' ? (input as Row).operation : null;
  const common=['operation','idempotency_key'];
  const extra: Record<string,readonly string[]> = {
    vendor_create:[...VENDOR_FIELDS,'reason'], vendor_amend:['vendor_id','expected_event_id',...VENDOR_AMEND_FIELDS,'reason'], vendor_transition:['vendor_id','expected_event_id','state_code','reason'],
    contract_create:CONTRACT_FIELDS,
    contract_cancel_inside:['period_id','cancelled_on','evidence_document_id','reason'],
    contract_cancel_outside:['period_id','cancelled_on','evidence_document_id','reason'],
    order_create:['reference','vendor_id','document_id','demand_reason','location_id','ordered_on','currency','lines'],
    order_approve:['order_id','evidence_document_id'], order_cancel:['order_id','evidence_document_id','reason'],
    receive:['order_id','line_id','serial_number','captured_on','observed_at','confirmed_fields','document_id','location_id','physically_present'],
  };
  if(typeof op!=='string' || !Object.hasOwn(extra,op)) refuse();
  const r=object(input,[...common,...extra[op]!]), c:Command={operation:op,idempotency_key:uuid(r.idempotency_key)};
  if(op==='vendor_create' || op==='vendor_amend') {
    if(op==='vendor_amend') {c.vendor_id=uuid(r.vendor_id);c.expected_event_id=uuid(r.expected_event_id);}
    for(const k of op==='vendor_create'?VENDOR_FIELDS:VENDOR_AMEND_FIELDS) c[k]=k==='warranty_counterparty'?bool(r[k]):k==='trading_name'?nullable(r[k],text):text(r[k]);
    c.reason=text(r.reason);
  } else if(op==='vendor_transition') {
    c.vendor_id=uuid(r.vendor_id);c.expected_event_id=uuid(r.expected_event_id);c.state_code=integer(r.state_code,1010,1040);
    if(![1020,1030,1040].includes(c.state_code)) refuse(); c.reason=text(r.reason);
  } else if(op==='contract_create') {
    for(const k of ['contract_id','previous_period_id']) c[k]=nullable(r[k],uuid);
    if((c.contract_id===null)!==(c.previous_period_id===null)) refuse();
    for(const k of ['vendor_id','document_id']) c[k]=uuid(r[k]);
    for(const k of ['reference','contract_type','owner_person_id','conditions']) c[k]=text(r[k],2000);
    c.starts_on=day(r.starts_on);c.ends_on=day(r.ends_on);if(c.ends_on<c.starts_on) refuse();
    c.notice_days=integer(r.notice_days,0,3650);c.value_paise=money(r.value_paise,true);c.auto_renew=bool(r.auto_renew);
    if(r.currency!=='INR') refuse('ProcurementCurrencyPolicyUnavailable',422);c.currency='INR';
  } else if(op==='contract_cancel_inside' || op==='contract_cancel_outside') {
    c.period_id=uuid(r.period_id);c.cancelled_on=day(r.cancelled_on);c.evidence_document_id=uuid(r.evidence_document_id);c.reason=text(r.reason);
  } else if(op==='order_create') {
    for(const k of ['vendor_id','document_id','location_id']) c[k]=uuid(r[k]);
    c.reference=text(r.reference,120);c.demand_reason=text(r.demand_reason,2000);c.ordered_on=day(r.ordered_on);
    if(r.currency!=='INR') refuse('ProcurementCurrencyPolicyUnavailable',422);c.currency='INR';
    if(!Array.isArray(r.lines) || r.lines.length<1 || r.lines.length>100) refuse();
    c.lines=r.lines.map((value:unknown)=>{
      const x=object(value,['request_id','sku_code','asset_class_code','quantity','unit_price_paise','ownership_mode_code','contract_period_id','return_by']);
      const line={request_id:nullable(x.request_id,uuid),sku_code:integer(x.sku_code,1,4),asset_class_code:integer(x.asset_class_code,10,50),
        quantity:integer(x.quantity,1,10000),unit_price_paise:money(x.unit_price_paise),ownership_mode_code:integer(x.ownership_mode_code,10,30),
        contract_period_id:nullable(x.contract_period_id,uuid),return_by:nullable(x.return_by,day)};
      if(![10,30,40,50].includes(line.asset_class_code) || ![10,20,30].includes(line.ownership_mode_code)
        || (line.request_id!==null && line.quantity!==1) || (line.ownership_mode_code===10 ? line.return_by!==null : line.contract_period_id===null || line.return_by===null)) refuse();
      return line;
    });
    if(c.lines.reduce((n:bigint,l:Row)=>n+BigInt(l.unit_price_paise)*BigInt(l.quantity),0n)>MAX) refuse();
    const ids=c.lines.filter((l:Row)=>l.request_id!==null).map((l:Row)=>l.request_id);
    if(new Set(ids).size!==ids.length) refuse();
  } else if(op==='order_approve' || op==='order_cancel') {
    c.order_id=uuid(r.order_id);c.evidence_document_id=uuid(r.evidence_document_id);if(op==='order_cancel')c.reason=text(r.reason);
  } else {
    for(const k of ['order_id','line_id','document_id','location_id']) c[k]=uuid(r[k]);
    if(r.physically_present!==true) refuse();c.physically_present=true;
    const serial=normaliseSerial(text(r.serial_number,100));if(!serial) refuse();
    // Reuse the C13 hardware/date validator, then store this operation's actual first_receipt envelope.
    const parsed=parseIntakeConfirmation({ idempotency_key:c.idempotency_key,operation:'recapture',asset_id:c.line_id,
      serial_number:serial,expected_serial:serial,expected_capture_id:null,expected_movement_id:null,
      captured_on:r.captured_on,observed_at:r.observed_at,confirmed_fields:r.confirmed_fields,
      source_code:10,config_source_code:10,enrichment_status_code:10,vendor_system_code:null });
    if(parsed.observed_at===null) refuse();
    Object.assign(c,{serial_number:parsed.serial_number,captured_on:parsed.captured_on,observed_at:parsed.observed_at,confirmed_fields:parsed.confirmed_fields});
  }
  return c;
}
async function access(tx:Queryable,actor:string,allowed:readonly number[]):Promise<void> {
  text(actor,128);
  const r=await tx.query(`SELECT p.person_id FROM itam.people_employee p WHERE p.person_id=$1 AND p.status='active'
    AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
    AND EXISTS(SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.revoked_at IS NULL AND r.role_code=ANY($2::smallint[]))
    AND EXISTS(SELECT 1 FROM itam.sync_state s WHERE s.source='hrms.employee_master' AND s.status='ok'
      AND s.last_synced_at<=clock_timestamp() AND s.last_synced_at>=clock_timestamp()-interval '24 hours')`,[actor,allowed]);
  if(r.rows.length!==1) refuse('ProcurementAccessRefused',403);
}
async function livePerson(tx:Queryable,id:string):Promise<void> {
  const r=await tx.query(`SELECT person_id FROM itam.people_employee WHERE person_id=$1 AND status='active'
    AND (date_of_exit IS NULL OR date_of_exit>=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)`,[id]);
  if(r.rows.length!==1) refuse('ProcurementOwnerUnavailable',422);
}
async function document(tx:Queryable,id:string,types:readonly number[],entity:number,entityId:string):Promise<Row> {
  // C38: metadata alone is not an uploaded artifact; scope is the exact counterparty or arrival order.
  const r=await tx.query(`SELECT d.document_id,d.invoice_date::text,d.vendor_name FROM itam.document d
    JOIN itam.document_blob b USING(document_id) WHERE d.document_id=$1 AND d.document_type_code=ANY($2::smallint[])
    AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=d.document_id AND t.entity_type_code=$3 AND t.entity_id=$4)`,[id,types,entity,entityId]);
  if(r.rows.length!==1) refuse('ProcurementDocumentUnavailable',422);return r.rows[0]!;
}
async function lock(tx:Queryable,kind:string,id:string):Promise<void> { await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`${kind}:${id}`]); }
async function vendor(tx:Queryable,id:string):Promise<Row> {
  await lock(tx,'procurement-vendor',id);
  const r=await tx.query(`SELECT * FROM (${stateVendor}) v WHERE vendor_id=$1`,[id]);
  if(r.rows.length!==1) refuse('ProcurementVendorUnavailable',404);return r.rows[0]!;
}
async function activeVendor(tx:Queryable,id:string):Promise<Row> {
  const v=await vendor(tx,id);if(v.state_code!==1020) refuse('ProcurementVendorNotActive',422);return v;
}
async function location(tx:Queryable,id:string):Promise<void> {
  if((await tx.query('SELECT location_id FROM itam.asset_location WHERE location_id=$1 AND active',[id])).rows.length!==1) refuse('ProcurementLocationUnavailable',422);
}
async function audit(tx:Queryable,actor:string,entity:string,data:Row,now:string):Promise<string> {
  return recordAuditEvent(createAuditDb(tx),{kind:'human',person_id:actor},370,370,entity,{after:data},undefined,now,new Date(now));
}
async function order(tx:Queryable,id:string):Promise<Row> {
  const rows=(await tx.query(`SELECT o.*,o.ordered_on::text AS ordered_on,(SELECT to_jsonb(c) FROM itam.procurement_cancellation c WHERE c.order_id=o.order_id) AS cancellation,a.actor_person_id AS approved_by,a.approved_at,
    COALESCE((SELECT jsonb_agg(to_jsonb(l)||jsonb_build_object('unit_price_paise',l.unit_price_paise::text,
      'received_quantity',(SELECT count(*) FROM itam.procurement_receipt r WHERE r.line_id=l.line_id),
      'provisional_quantity',(SELECT count(*) FROM itam.procurement_provisional p WHERE p.line_id=l.line_id)) ORDER BY l.line_id)
      FROM itam.procurement_order_line l WHERE l.order_id=o.order_id),'[]') AS lines
    FROM itam.procurement_order o LEFT JOIN itam.procurement_approval a USING(order_id) WHERE o.order_id=$1`,[id])).rows;
  if(rows.length!==1) refuse('ProcurementOrderNotFound',404);return rows[0]!;
}
async function requestAuthority(tx:Queryable,lines:readonly Row[],state=250):Promise<void> {
  for(const line of [...lines].filter(l=>l.request_id).sort((a,b)=>a.request_id.localeCompare(b.request_id))) {
    await lock(tx,'request',line.request_id);
    const r=await tx.query(`SELECT r.sku_code,c.request_state_code FROM itam.request r JOIN itam.request_current c USING(request_id)
      WHERE r.request_id=$1 AND EXISTS(SELECT 1 FROM itam.request_event e WHERE e.request_id=r.request_id AND e.event_kind='approval'
        AND e.approval_leg='finance' AND NOT EXISTS(SELECT 1 FROM itam.request_event n WHERE n.corrects_event_id=e.event_id))`,[line.request_id]);
    if(r.rows.length!==1 || r.rows[0]!.request_state_code!==state || r.rows[0]!.sku_code!==line.sku_code) refuse('ProcurementDemandNotApproved',422);
  }
}
async function requestTransition(tx:Queryable,line:Row,to:250|270,actor:string,now:string,orderId:string,cancelled=false):Promise<void> {
  if(!line.request_id) return;
  await transition(createRequestWorkflowDb(handle(tx)),{},{request_id:line.request_id,to_state_code:to,
    actor:{actor_employee_id:actor,actor_role:'system',actor_role_code:to===270 || cancelled?40:10,origin_system_code:10},
    now:new Date(now),delta:{[cancelled?'procurement_cancelled_order_id':'procurement_order_id']:orderId,procurement_line_id:line.line_id}});
}

export function createProcurementPortal(db:DbHandle) {
  return {
    async execute(input:unknown,actor:string):Promise<Row> {
      const c=parseProcurementCommand(input), role=['vendor_transition','vendor_amend'].includes(c.operation)?90:['contract_create','contract_cancel_inside','contract_cancel_outside','order_approve','order_cancel'].includes(c.operation)?40:10;
      return db.transaction(async tx=>{
        await tx.query("SET LOCAL statement_timeout='30s'");
        // First receipt shares the existing C13 key namespace.
        await lock(tx,'intake-confirmation',c.idempotency_key);
        await access(tx,actor,[role]);
        const prior=(await tx.query(`SELECT actor_person_id,request_payload=$2::jsonb AS matches,receipt
          FROM itam.procurement_operation WHERE operation_id=$1`,[c.idempotency_key,JSON.stringify(c)])).rows[0];
        if(prior) { if(prior.actor_person_id!==actor || !prior.matches) refuse('ProcurementIdempotencyConflict',409);return prior.receipt; }
        if((await tx.query(`SELECT idempotency_key FROM itam.intake_confirmation WHERE idempotency_key=$1
          UNION ALL SELECT asset_id FROM itam.movement WHERE origin_system_code=10 AND external_id='baseline-custody:'||$1::text`,[c.idempotency_key])).rows.length) refuse('ProcurementIdempotencyConflict',409);
        const now=instant((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now),today=indiaDateFromInstant(now);
        let result:Row;
        if(['vendor_create','vendor_transition','vendor_amend'].includes(c.operation)) {
          let v:Row=c,id=randomUUID(),previous:string|null=null,state=1010;
          if(c.operation==='vendor_transition') {
            v=await vendor(tx,c.vendor_id);id=v.vendor_id;previous=v.event_id;state=c.state_code;
            if(previous!==c.expected_event_id || state===v.state_code) refuse('ProcurementVendorVersionConflict',409);
            if(v.state_code===1010 && state!==1020) refuse('ProcurementVendorTransitionRefused',422);
          }
          if(c.operation==='vendor_amend') {
            const current=await vendor(tx,c.vendor_id);id=current.vendor_id;previous=current.event_id;state=current.state_code;
            if(previous!==c.expected_event_id) refuse('ProcurementVendorVersionConflict',409);
            v={...current,...Object.fromEntries(VENDOR_AMEND_FIELDS.map(k=>[k,c[k]]))};
          }
          await livePerson(tx,v.owner_person_id);await access(tx,actor,[role]);
          const event=randomUUID();
          await tx.query(`INSERT INTO itam.procurement_vendor_event(event_id,vendor_id,previous_event_id,state_code,
            legal_name,trading_name,category,contact,escalation_contact,payment_terms,service_terms,warranty_counterparty,
            owner_person_id,reason,actor_person_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [event,id,previous,state,...VENDOR_FIELDS.map(k=>v[k]),c.reason,actor]);
          result={vendor_id:id,event_id:event,state_code:state};
        } else if(c.operation==='contract_create') {
          const contractId=c.contract_id??randomUUID();await lock(tx,'procurement-contract',contractId);
          const v=await activeVendor(tx,c.vendor_id);await livePerson(tx,c.owner_person_id);await document(tx,c.document_id,[50],40,c.vendor_id);
          if(c.previous_period_id!==null) {
            const p=(await tx.query(`SELECT *,ends_on::text AS ends_on FROM itam.procurement_contract_period WHERE period_id=$1 AND contract_id=$2
              AND NOT EXISTS(SELECT 1 FROM itam.procurement_contract_period n WHERE n.previous_period_id=$1)`,[c.previous_period_id,contractId])).rows[0];
            if(!p || p.vendor_id!==c.vendor_id || c.starts_on<=p.ends_on || (await tx.query('SELECT period_id FROM itam.procurement_contract_cancellation WHERE period_id=$1',[c.previous_period_id])).rows.length) refuse('ProcurementContractRenewalRefused',422);
          }
          await access(tx,actor,[role]);const period=randomUUID();
          await tx.query(`INSERT INTO itam.procurement_contract_period(period_id,contract_id,previous_period_id,vendor_id,vendor_event_id,
            reference,contract_type,starts_on,ends_on,notice_days,value_paise,currency,auto_renew,owner_person_id,document_id,conditions,actor_person_id)
            VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
          [period,contractId,c.previous_period_id,c.vendor_id,v.event_id,c.reference,c.contract_type,c.starts_on,c.ends_on,c.notice_days,c.value_paise,c.currency,c.auto_renew,c.owner_person_id,c.document_id,c.conditions,actor]);
          result={contract_id:contractId,period_id:period};
        } else if(c.operation==='contract_cancel_inside' || c.operation==='contract_cancel_outside') {
          const p=(await tx.query('SELECT *,starts_on::text,ends_on::text FROM itam.procurement_contract_period WHERE period_id=$1',[c.period_id])).rows[0];
          if(!p) refuse('ProcurementContractUnavailable',404);await lock(tx,'procurement-contract',p.contract_id);
          if(c.cancelled_on>today || c.cancelled_on<p.starts_on || c.cancelled_on>p.ends_on) refuse('ProcurementContractCancellationDateRefused',422);
          const inside=(await tx.query('SELECT $1::date >= $2::date-$3::integer AS inside',[c.cancelled_on,p.ends_on,p.notice_days])).rows[0]!.inside;
          if(inside!==(c.operation==='contract_cancel_inside')) refuse('ProcurementContractNoticeWindowRefused',422);
          if((await tx.query(`SELECT period_id FROM itam.procurement_contract_cancellation WHERE period_id=$1
            UNION ALL SELECT period_id FROM itam.procurement_contract_period WHERE previous_period_id=$1`,[p.period_id])).rows.length) refuse('ProcurementContractVersionConflict',409);
          if((await tx.query(`SELECT l.line_id FROM itam.procurement_order_line l WHERE l.contract_period_id=$1
            AND NOT EXISTS(SELECT 1 FROM itam.procurement_cancellation c WHERE c.order_id=l.order_id)
            AND l.quantity>(SELECT count(*) FROM itam.procurement_receipt r WHERE r.line_id=l.line_id)`,[p.period_id])).rows.length) refuse('ProcurementContractHasOpenOrders',422);
          await document(tx,c.evidence_document_id,[40],50,p.contract_id);await access(tx,actor,[role]);
          await tx.query(`INSERT INTO itam.procurement_contract_cancellation(period_id,cancelled_on,notice_action_code,evidence_document_id,reason,actor_person_id)
            VALUES($1,$2,$3,$4,$5,$6)`,[p.period_id,c.cancelled_on,inside?10:20,c.evidence_document_id,c.reason,actor]);
          result={contract_id:p.contract_id,period_id:p.period_id,state_code:1150,notice_action_code:inside?10:20};
        } else if(c.operation==='order_create') {
          const id=randomUUID();await lock(tx,'procurement-order',id);await requestAuthority(tx,c.lines);
          const contracts=(await tx.query('SELECT DISTINCT contract_id FROM itam.procurement_contract_period WHERE period_id=ANY($1::uuid[]) ORDER BY contract_id',[c.lines.map((l:Row)=>l.contract_period_id).filter(Boolean)])).rows;
          for(const p of contracts) await lock(tx,'procurement-contract',p.contract_id);
          const v=await activeVendor(tx,c.vendor_id);await location(tx,c.location_id);await document(tx,c.document_id,[20,30],40,c.vendor_id);
          if(c.ordered_on>today) refuse('ProcurementFutureOrderRefused',422);
          for(const l of c.lines as Row[]) {
            if((await tx.query('SELECT sku_code FROM itam.catalog_sku WHERE sku_code=$1 AND active',[l.sku_code])).rows.length!==1) refuse('ProcurementSkuUnavailable',422);
            if(l.contract_period_id!==null) {
              const p=(await tx.query(`SELECT period_id FROM itam.procurement_contract_period WHERE period_id=$1 AND vendor_id=$2
                AND NOT EXISTS(SELECT 1 FROM itam.procurement_contract_cancellation cc WHERE cc.period_id=procurement_contract_period.period_id)
                AND starts_on<=$3::date AND ends_on>=$3::date AND ($4::date IS NULL OR (ends_on>=$4::date AND $4::date>=$3::date))`,
              [l.contract_period_id,c.vendor_id,c.ordered_on,l.return_by])).rows;
              if(p.length!==1) refuse('ProcurementContractUnavailable',422);
            }
          }
          await access(tx,actor,[role]);
          await tx.query(`INSERT INTO itam.procurement_order(order_id,reference,vendor_id,vendor_event_id,document_id,demand_reason,location_id,ordered_on,currency,actor_person_id)
            VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,[id,c.reference,c.vendor_id,v.event_id,c.document_id,c.demand_reason,c.location_id,c.ordered_on,c.currency,actor]);
          const ids=[];
          for(const l of c.lines as Row[]) {
            const line=randomUUID();ids.push(line);
            await tx.query(`INSERT INTO itam.procurement_order_line(line_id,order_id,request_id,sku_code,asset_class_code,quantity,unit_price_paise,ownership_mode_code,contract_period_id,return_by)
              VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,[line,id,l.request_id,l.sku_code,l.asset_class_code,l.quantity,l.unit_price_paise,l.ownership_mode_code,l.contract_period_id,l.return_by]);
          }
          result={order_id:id,line_ids:ids,state_code:910};
        } else {
          await lock(tx,'procurement-order',c.order_id);const o=await order(tx,c.order_id);
          if(o.cancellation!==null) refuse('ProcurementOrderCancelled',409);
          await requestAuthority(tx,c.operation==='receive'?o.lines.filter((l:Row)=>l.line_id===c.line_id):o.lines,
            c.operation==='receive' || (c.operation==='order_cancel' && o.approved_by!==null)?270:250);
          if(c.operation!=='order_cancel') {await activeVendor(tx,o.vendor_id);await location(tx,o.location_id);}
          await access(tx,actor,[role]);
          if(c.operation==='order_approve') {
            if(o.approved_by!==null || o.lines.length===0) refuse('ProcurementOrderAlreadyApproved',409);
            await document(tx,c.evidence_document_id,[40],60,o.order_id);
            await tx.query('INSERT INTO itam.procurement_approval(order_id,actor_person_id,evidence_document_id) VALUES($1,$2,$3)',[o.order_id,actor,c.evidence_document_id]);
            const v=await vendor(tx,o.vendor_id),created=[];
            for(const line of o.lines) {
              const added=await tx.query(`WITH identities AS (
                INSERT INTO itam.asset(serial_number,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing,vendor_or_seller,po_reference)
                SELECT NULL,NULL,$1,$2,$3,true,$4,$5 FROM generate_series(1,$6::integer) RETURNING asset_id
              ), linked AS (
                INSERT INTO itam.procurement_provisional(asset_id,line_id,unit_number,actor_person_id)
                SELECT asset_id,$7,row_number() OVER(ORDER BY asset_id)::integer,$8 FROM identities RETURNING asset_id
              ) SELECT count(*)::integer AS created_quantity FROM linked`,[line.asset_class_code,[10,40].includes(line.asset_class_code),
                [30,50].includes(line.asset_class_code),v.legal_name,o.reference,line.quantity,line.line_id,actor]);
              created.push({line_id:line.line_id,created_quantity:added.rows[0]!.created_quantity});
              await requestTransition(tx,line,270,actor,now,o.order_id);
            }
            result={order_id:o.order_id,state_code:920,approved_by:actor,provisionals:created};
          } else if(c.operation==='order_cancel') {
            if(o.lines.some((l:Row)=>l.received_quantity>0)) refuse('ProcurementCancellationRefused',422);
            await document(tx,c.evidence_document_id,[40],60,o.order_id);
            await tx.query('INSERT INTO itam.procurement_cancellation(order_id,actor_person_id,evidence_document_id,reason) VALUES($1,$2,$3,$4)',[o.order_id,actor,c.evidence_document_id,c.reason]);
            if(o.approved_by!==null) for(const line of o.lines) await requestTransition(tx,line,250,actor,now,o.order_id,true);
            result={order_id:o.order_id,state_code:940};
          } else result=await receive(tx,c,o,actor,now);
        }
        const auditId=await audit(tx,actor,String(result.order_id??result.vendor_id??result.contract_id),{operation:c.operation,...result},now);
        const receipt={...result,audit_event_id:auditId,idempotency_key:c.idempotency_key};
        await tx.query('INSERT INTO itam.procurement_operation(operation_id,actor_person_id,request_payload,receipt) VALUES($1,$2,$3::jsonb,$4::jsonb)',
          [c.idempotency_key,actor,JSON.stringify(c),JSON.stringify(receipt)]);
        return receipt;
      });
    },
    async list(kind:unknown,input:unknown,actor:string):Promise<Row> {
      if(!['vendors','contracts','orders','skus','owners'].includes(String(kind))) refuse();
      if(!input || typeof input!=='object' || Array.isArray(input)) refuse();
      const q=input as Row;if(Object.keys(q).some(k=>!['after','limit','q'].includes(k))) refuse();
      const limit=q.limit===undefined?25:typeof q.limit==='string' && /^[1-9][0-9]?$|^100$/.test(q.limit)?Number(q.limit):refuse();
      const after=q.after===undefined?null:kind==='skus'?(typeof q.after==='string' && /^[1-4]$/.test(q.after)?q.after:refuse()):kind==='owners'?text(q.after,128):uuid(q.after);
      const needle=q.q===undefined?null:`%${text(q.q,100).replace(/[\\%_]/g,'\\$&')}%`;
      return db.transaction(async tx=>{
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        await access(tx,actor,['vendors','owners'].includes(String(kind))?[10,40,70,90]:kind==='skus'?[10,40,70,100]:[10,40,70]);
        const source=kind==='owners'?`SELECT person_id AS id,jsonb_build_object('person_id',person_id,'first_name',first_name,'last_name',last_name) AS item,concat_ws(' ',person_id,first_name,last_name) AS label
          FROM itam.people_employee WHERE status='active' AND (date_of_exit IS NULL OR date_of_exit>=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)`
          :kind==='vendors'?`SELECT vendor_id::text AS id,to_jsonb(v) AS item,concat_ws(' ',legal_name,trading_name) AS label FROM (${stateVendor}) v`
          :kind==='contracts'?`SELECT period_id::text AS id,to_jsonb(p)||jsonb_build_object('value_paise',value_paise::text,'state_code',${contractState},
            'cancellation',(SELECT to_jsonb(cc) FROM itam.procurement_contract_cancellation cc WHERE cc.period_id=p.period_id)) AS item,reference AS label FROM itam.procurement_contract_period p`
          :kind==='orders'?`SELECT order_id::text AS id,to_jsonb(o)||jsonb_build_object('state_code',CASE WHEN EXISTS(SELECT 1 FROM itam.procurement_cancellation c WHERE c.order_id=o.order_id) THEN 940 WHEN NOT EXISTS(SELECT 1 FROM itam.procurement_approval a WHERE a.order_id=o.order_id) THEN 910
             WHEN EXISTS(SELECT 1 FROM itam.procurement_order_line l WHERE l.order_id=o.order_id AND l.quantity>(SELECT count(*) FROM itam.procurement_receipt r WHERE r.line_id=l.line_id)) THEN 920 ELSE 930 END) AS item,reference AS label FROM itam.procurement_order o`
          :`SELECT s.sku_code::text AS id,jsonb_build_object('sku_code',s.sku_code,'active',s.active,'spec_text',s.spec_text,
             'sku_alias',v.sku_alias,'unit_price_paise',v.unit_price_paise::text,'effective_from',v.effective_from) AS item,concat_ws(' ',v.sku_alias,s.spec_text) AS label
             FROM itam.catalog_sku s LEFT JOIN LATERAL(SELECT * FROM itam.catalog_sku_version v WHERE v.sku_code=s.sku_code AND v.effective_from<=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date
             AND (v.superseded_on IS NULL OR v.superseded_on>(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date) ORDER BY v.effective_from DESC LIMIT 1) v ON true`;
        const vocabulary=kind==='vendors'?'vendor_state':kind==='orders'?'procurement_state':kind==='contracts'?'contract_state':null;
        const r=await tx.query(`WITH entries AS(${source}) SELECT id,item || CASE WHEN $4::text IS NULL THEN '{}'::jsonb
          ELSE jsonb_build_object('state_alias',a.alias) END AS item FROM entries
          LEFT JOIN itam.code_alias a ON a.vocabulary=$4 AND a.code=(item->>'state_code')::smallint
          WHERE ($1::text IS NULL OR id>$1) AND ($2::text IS NULL OR label ILIKE $2) ORDER BY id LIMIT $3`,[after,needle,limit+1,vocabulary]);
        return {items:r.rows.slice(0,limit).map(x=>x.item),next_cursor:r.rows.length>limit?r.rows[limit-1]!.id:null,computed_at:instant((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now)};
      });
    },
    async units(id:unknown,input:unknown,actor:string):Promise<Row> {
      const key=uuid(id);if(!input || typeof input!=='object' || Array.isArray(input)) refuse();
      const q=input as Row;if(Object.keys(q).some(k=>!['limit','after'].includes(k))) refuse();
      const limit=q.limit===undefined?25:typeof q.limit==='string' && /^(?:[1-9][0-9]?|100)$/.test(q.limit)?Number(q.limit):refuse();
      const after=q.after===undefined?null:uuid(q.after);
      return db.transaction(async tx=>{
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');await access(tx,actor,[10,40,70]);
        if(!(await tx.query('SELECT order_id FROM itam.procurement_order WHERE order_id=$1',[key])).rows.length) refuse('ProcurementOrderNotFound',404);
        const r=await tx.query(`SELECT p.asset_id,p.line_id,p.unit_number,a.serial_number,to_jsonb(r) AS receipt
          FROM itam.procurement_provisional p JOIN itam.procurement_order_line l USING(line_id) JOIN itam.asset a USING(asset_id)
          LEFT JOIN itam.procurement_receipt r ON r.asset_id=p.asset_id
          WHERE l.order_id=$1 AND ($2::uuid IS NULL OR p.asset_id>$2) ORDER BY p.asset_id LIMIT $3`,[key,after,limit+1]);
        return {items:r.rows.slice(0,limit),next_cursor:r.rows.length>limit?r.rows[limit-1]!.asset_id:null,computed_at:instant((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now)};
      });
    },
    async readOrder(id:unknown,actor:string):Promise<Row> {
      const key=uuid(id);return db.transaction(async tx=>{
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');await access(tx,actor,[10,40,70]);
        const o=await order(tx,key);const receipts=(await tx.query(`SELECT r.*,l.ownership_mode_code,l.contract_period_id,l.return_by::text
          FROM itam.procurement_receipt r JOIN itam.procurement_order_line l USING(line_id) WHERE r.order_id=$1 ORDER BY r.receipt_id LIMIT 101`,[key])).rows;
        const state=o.cancellation!==null?940:o.approved_by===null?910:o.lines.every((l:Row)=>l.received_quantity===l.quantity)?930:920;
        const alias=(await tx.query("SELECT alias FROM itam.code_alias WHERE vocabulary='procurement_state' AND code=$1",[state])).rows[0]?.alias??null;
        return {...o,receipts:receipts.slice(0,100),receipts_truncated:receipts.length>100,unit_page_url:`/api/procurement/orders/${key}/units`,total_paise:o.lines.reduce((n:bigint,l:Row)=>n+BigInt(l.unit_price_paise)*BigInt(l.quantity),0n).toString(),state_code:state,state_alias:alias};
      });
    },
    async readVendor(id:unknown,actor:string):Promise<Row> {
      const key=uuid(id);return db.transaction(async tx=>{
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');await access(tx,actor,[10,40,70,90]);
        const current=(await tx.query(`SELECT v.*,a.alias AS state_alias FROM (${stateVendor}) v
          LEFT JOIN itam.code_alias a ON a.vocabulary='vendor_state' AND a.code=v.state_code WHERE v.vendor_id=$1`,[key])).rows[0];
        if(!current) refuse('ProcurementVendorUnavailable',404);
        const history=(await tx.query(`SELECT event_id,previous_event_id,state_code,legal_name,trading_name,category,contact,escalation_contact,
          payment_terms,service_terms,warranty_counterparty,owner_person_id,reason,actor_person_id,recorded_at,a.alias AS state_alias
          FROM itam.procurement_vendor_event e LEFT JOIN itam.code_alias a ON a.vocabulary='vendor_state' AND a.code=e.state_code
          WHERE e.vendor_id=$1 ORDER BY e.recorded_at, e.event_id`,[key])).rows;
        const spend=(await tx.query(`SELECT count(*) FILTER (WHERE c.order_id IS NULL)::integer AS open_order_count,
          count(*) FILTER (WHERE c.order_id IS NOT NULL)::integer AS cancelled_order_count,
          COALESCE(sum(l.quantity::numeric * l.unit_price_paise) FILTER (WHERE c.order_id IS NULL),0)::text AS committed_paise,
          COALESCE(sum((SELECT count(*) FROM itam.procurement_receipt r WHERE r.line_id=l.line_id)::numeric * l.unit_price_paise)
            FILTER (WHERE c.order_id IS NULL),0)::text AS received_paise
          FROM itam.procurement_order o JOIN itam.procurement_order_line l USING(order_id)
          LEFT JOIN itam.procurement_cancellation c ON c.order_id=o.order_id WHERE o.vendor_id=$1`,[key])).rows[0]!;
        const orders=(await tx.query(`SELECT o.order_id,o.reference,o.ordered_on::text AS ordered_on,(c.order_id IS NOT NULL) AS cancelled,
          CASE WHEN c.order_id IS NOT NULL THEN 940 WHEN NOT EXISTS(SELECT 1 FROM itam.procurement_approval a WHERE a.order_id=o.order_id) THEN 910
            WHEN EXISTS(SELECT 1 FROM itam.procurement_order_line l WHERE l.order_id=o.order_id AND l.quantity>(SELECT count(*) FROM itam.procurement_receipt r WHERE r.line_id=l.line_id)) THEN 920 ELSE 930 END AS state_code,
          (SELECT COALESCE(sum(l.quantity::numeric * l.unit_price_paise),0)::text FROM itam.procurement_order_line l WHERE l.order_id=o.order_id) AS total_paise
          FROM itam.procurement_order o LEFT JOIN itam.procurement_cancellation c ON c.order_id=o.order_id
          WHERE o.vendor_id=$1 ORDER BY o.order_id LIMIT 101`,[key])).rows;
        return {...jsonRow(current),history:history.map(jsonRow),spend:{currency:'INR',open_order_count:spend.open_order_count,cancelled_order_count:spend.cancelled_order_count,
          committed_paise:spend.committed_paise,received_paise:spend.received_paise,finance_actuals:null,
          finance_actuals_reason:'Finance lane owns valuation and recovery. These totals are quoted purchase-order paise only.'},
          orders:orders.slice(0,100).map(jsonRow),orders_truncated:orders.length>100,
          computed_at:instant((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now)};
      });
    },
    async readContract(id:unknown,actor:string):Promise<Row> {
      const key=uuid(id);return db.transaction(async tx=>{
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');await access(tx,actor,[10,40,70]);
        const p=(await tx.query(`SELECT p.*,p.starts_on::text AS starts_on,p.ends_on::text AS ends_on,p.value_paise::text AS value_paise,
          ${contractState} AS state_code,a.alias AS state_alias,
          (SELECT to_jsonb(cc) FROM itam.procurement_contract_cancellation cc WHERE cc.period_id=p.period_id) AS cancellation
          FROM itam.procurement_contract_period p LEFT JOIN itam.code_alias a ON a.vocabulary='contract_state' AND a.code=(${contractState})
          WHERE p.period_id=$1`,[key])).rows[0];
        if(!p) refuse('ProcurementContractUnavailable',404);
        const assets=(await tx.query(`SELECT a.asset_id,pv.line_id,pv.unit_number,a.serial_number,l.order_id,o.reference AS order_reference,
          (r.receipt_id IS NOT NULL) AS received,(c.order_id IS NOT NULL) AS cancelled_order
          FROM itam.procurement_order_line l JOIN itam.procurement_order o USING(order_id)
          JOIN itam.procurement_provisional pv USING(line_id) JOIN itam.asset a USING(asset_id)
          LEFT JOIN itam.procurement_receipt r ON r.asset_id=pv.asset_id
          LEFT JOIN itam.procurement_cancellation c ON c.order_id=l.order_id
          WHERE l.contract_period_id=$1 ORDER BY a.asset_id LIMIT 101`,[key])).rows;
        const services=(await tx.query(`SELECT connection_id,provider_identifier,plan_name,state_code,monthly_cost_paise::text AS monthly_cost_paise,
          currency,renewal_date::text AS renewal_date FROM itam.connection WHERE contract_ref=$1 ORDER BY connection_id LIMIT 101`,[p.contract_id])).rows;
        return {...jsonRow(p),cancellation:p.cancellation,assets:{items:assets.slice(0,100).map(jsonRow),truncated:assets.length>100},
          services:{items:services.slice(0,100).map(jsonRow),truncated:services.length>100},
          seats:{items:[],unavailable:true,reason:'licence_product_term has no source-backed contract period foreign key. Software lane owns product and seat entities.'},
          computed_at:instant((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now)};
      });
    },
  };
}

async function receive(tx:Queryable,c:Command,o:Row,actor:string,now:string):Promise<Row> {
  const l=o.lines.find((x:Row)=>x.line_id===c.line_id);
  if(!l || !o.approved_by) refuse('ProcurementReceiptAuthorityUnavailable',422);
  if(o.approved_by===actor) refuse('ProcurementReceiptSeparationRefused',422);
  if(l.request_id && (await tx.query(`SELECT event_id FROM itam.request_event e WHERE request_id=$1 AND actor_employee_id=$2
    AND event_kind='approval' AND NOT EXISTS(SELECT 1 FROM itam.request_event n WHERE n.corrects_event_id=e.event_id)`,[l.request_id,actor])).rows.length) refuse('ProcurementReceiptSeparationRefused',422);
  if(l.received_quantity>=l.quantity) refuse('ProcurementQuantityRefused',409);
  if(c.location_id!==o.location_id) refuse('ProcurementReceiptLocationRefused',422);
  if(Date.parse(c.observed_at)>Date.parse(now) || c.captured_on<o.ordered_on
    || Date.parse(c.observed_at)<new Date(o.approved_at).getTime()) refuse('ProcurementReceiptTimeRefused',422);
  if(l.return_by!==null && c.captured_on>l.return_by) refuse('ProcurementRentalReturnDateRefused',422);
  const evidence=await document(tx,c.document_id,[10,60],60,o.order_id);
  const mapped=await tx.query(`SELECT vocabulary,code FROM itam.code_alias WHERE active AND ((code=10 AND vocabulary IN('intake_source','config_source','enrichment_status'))
    OR (vocabulary='asset_class' AND code=$1) OR (vocabulary='ownership_mode' AND code=$2))`,[l.asset_class_code,l.ownership_mode_code]);
  if(mapped.rows.length!==5) refuse('ProcurementSourceMappingUnavailable',422);
  await lock(tx,'intake-serial',c.serial_number);
  if((await tx.query('SELECT asset_id FROM itam.asset WHERE itam.normalise_serial(serial_number)=$1',[c.serial_number])).rows.length) refuse('DuplicateSerialRefusedError',409);
  const asset=(await tx.query(`SELECT p.asset_id FROM itam.procurement_provisional p WHERE p.line_id=$1
    AND NOT EXISTS(SELECT 1 FROM itam.procurement_receipt r WHERE r.asset_id=p.asset_id) ORDER BY p.unit_number LIMIT 1`,[l.line_id])).rows[0];
  if(!asset) refuse('ProcurementQuantityRefused',409);
  await lock(tx,'portal-custody',asset.asset_id);
  const capture=randomUUID(),receiptId=randomUUID(),intake=createIntakeTxAdapter(tx);
  await intake.insertCapture({capture_id:capture,confirmation_key:c.idempotency_key,asset_id:asset.asset_id,confirmed_by_actor_id:actor,
    is_reversal:false,corrects_capture_id:null,serial_number:c.serial_number,source_code:10,config_source_code:10,vendor_system_code:null,
    enrichment_status_code:10,raw_vendor_response:null,confirmed_fields:c.confirmed_fields,captured_on:c.captured_on,event_at:c.observed_at,event_time_is_date_only:false});
  await tx.query(`INSERT INTO itam.procurement_receipt(receipt_id,order_id,line_id,asset_id,confirmation_key,document_id,location_id,observed_at,actor_person_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[receiptId,o.order_id,l.line_id,asset.asset_id,c.idempotency_key,c.document_id,c.location_id,c.observed_at,actor]);
  await tx.query('SELECT itam.procurement_bind_receipt($1,$2)',[c.idempotency_key,actor]);
  const moved=await birth(createMovementDb(tx),{asset_id:asset.asset_id,action_code:140,custodian_kind_code:20,custodian_person_id:null,
    custodian_location_id:c.location_id,actor_kind_code:10,actor_id:actor,origin_system_code:10,movement_kind_code:30,event_at:c.observed_at,
    attribute_delta:{procurement_order_id:o.order_id,procurement_line_id:l.line_id}});
  const projected=await intake.projectCapture({confirmation_key:c.idempotency_key,expected_serial:c.serial_number,expected_capture_id:null,expected_movement_id:moved.movement_id});
  const auditId=await recordAuditEvent(createAuditDb(tx),{kind:'human',person_id:actor},140,30,asset.asset_id,
    {after:{operation:'first_receipt',procurement_receipt_id:receiptId,order_id:o.order_id,line_id:l.line_id,ownership_mode_code:l.ownership_mode_code}},
    l.request_id??undefined,c.observed_at,new Date(now),c.idempotency_key);
  const receipt:IntakeReceipt={idempotency_key:c.idempotency_key,asset_id:asset.asset_id,capture_id:capture,reversal_capture_id:null,
    movement_ids:[moved.movement_id,...(projected.movement_id?[projected.movement_id]:[])],coverage_ids:[],document_links:[],audit_event_ids:[auditId]};
  await tx.query(`INSERT INTO itam.intake_confirmation(idempotency_key,asset_id,confirmed_by_actor_id,request_payload,receipt)
    VALUES($1,$2,$3,$4::jsonb,$5::jsonb)`,[c.idempotency_key,asset.asset_id,actor,JSON.stringify({...c,operation:'first_receipt',asset_id:asset.asset_id,
      procurement_receipt_id:receiptId,ownership_mode_code:l.ownership_mode_code,contract_period_id:l.contract_period_id,return_by:l.return_by}),JSON.stringify(receipt)]);
  await requestTransition(tx,l,250,actor,now,o.order_id);
  return {...receipt,order_id:o.order_id,line_id:l.line_id,procurement_receipt_id:receiptId,ownership_mode_code:l.ownership_mode_code};
}
export type ProcurementPortal=ReturnType<typeof createProcurementPortal>;
