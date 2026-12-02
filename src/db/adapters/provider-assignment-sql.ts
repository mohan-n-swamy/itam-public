import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../pool.js';
import { activeEmployee } from '../../http/google-auth.js';
import { isRequestOperator, transition, RequestConflictError, RequestAccessError, RequestInputError } from '../../services/request-workflow.js';
import { createRequestWorkflowDb } from './door-adapters.js';
import { createAuditDb } from './spine-adapters.js';
import { recordAuditEvent } from '../../services/audit-log.js';
import { EXECUTION, expectedIdentity, parseProviderTarget, refuse, strictObject, text, uuid,
  type ApprovedSoftwareBinding, type AssignmentClaim, type AssignmentMapping, type AssignmentOperation } from '../../services/provider-assignment-execution.js';
import type { ProviderResult } from '../../services/providers/provider-http.js';
import { assertNoticeWindowAllowsAssignment, NoticeWindowAllocationError } from '../../services/licence-engine.js';

type BindingReader=(tx:Queryable,requestId:string)=>Promise<ApprovedSoftwareBinding>;
type Operation=AssignmentOperation & {binding:ApprovedSoftwareBinding;reserved_by_person_id:string;
  lease_token:string|null;lease_until:Date|null;next_attempt_at:Date|null};
const serviceActor={kind:'service' as const,service_identity:'license-engine'};
const lock=async(q:Queryable,key:string)=>{await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[key]);};
const clock=async(q:Queryable):Promise<Date>=>new Date((await q.query('SELECT clock_timestamp() AS now')).rows[0].now);
const sameBinding=(a:ApprovedSoftwareBinding,b:ApprovedSoftwareBinding)=>a.request_id===b.request_id&&
  a.product_id===b.product_id&&a.recipient_person_id===b.recipient_person_id&&a.requester_employee_id===b.requester_employee_id&&
  a.request_state_code===b.request_state_code&&JSON.stringify(a.approval_event_ids)===JSON.stringify(b.approval_event_ids);
async function operator(q:Queryable,actor:string) {
  const row=(await q.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1',[actor])).rows[0];
  // activeEmployee refuses with a plain Error (stale feed, inactive or ambiguous identity). That is an
  // authority refusal, not a server fault; PostgreSQL errors carry a code and keep propagating.
  const person=await activeEmployee(q,String(row?.company_email??'').toLowerCase(),actor)
    .catch((error:unknown)=>{if((error as {code?:unknown})?.code!==undefined)throw error;return refuse('REQUEST_OPERATOR_REQUIRED',403);});
  if(!isRequestOperator({roles:person.roles,company_email:person.company_email}))return refuse('REQUEST_OPERATOR_REQUIRED',403);
}
export async function mapping(q:Queryable,id:string):Promise<AssignmentMapping> {
  const row=(await q.query('SELECT * FROM itam.provider_mapping WHERE mapping_id=$1',[id])).rows[0];
  if(!row)return refuse('PROVIDER_MAPPING_REQUIRED');
  return {...row,target:parseProviderTarget(row.target)} as AssignmentMapping;
}
export async function head(q:Queryable,product:string,person:string):Promise<string|null> {
  const rows=(await q.query(`SELECT mapping_id FROM itam.provider_mapping m WHERE product_id=$1 AND person_id=$2
    AND NOT EXISTS(SELECT 1 FROM itam.provider_mapping n WHERE n.previous_mapping_id=m.mapping_id)`,[product,person])).rows;
  if(rows.length>1)return refuse('MAPPING_HISTORY_INCONSISTENT');
  return rows[0]?.mapping_id??null;
}
async function poolLock(q:Queryable,product:string) {
  await lock(q,`software-pool:${product}`);
  await q.query('SELECT product_id FROM itam.licence_product_pool WHERE product_id=$1 FOR UPDATE',[product]);
}
async function allocationPolicy(q:Queryable,product:string,provider:string,now:Date) {
  if(provider==='adobe')return refuse('ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE');
  const terms=(await q.query(`SELECT to_char(term_end,'YYYY-MM-DD') AS term_end,notice_period_days,valid_from,
    -- $2 is the DB clock after a JS Date round trip, so it has lost its microseconds: compare at millisecond grain.
    (term_start<=($2::timestamptz AT TIME ZONE 'Asia/Kolkata')::date AND date_trunc('milliseconds',valid_from)<=$2) AS effective
    FROM itam.licence_product_term t JOIN itam.document d ON d.document_id=t.document_id
    JOIN itam.document_blob b ON b.document_id=d.document_id
    WHERE product_id=$1 AND valid_to IS NULL AND d.document_type_code=50 ORDER BY valid_from DESC LIMIT 2`,[product,now])).rows;
  if(terms.length!==1||!terms[0].effective)return refuse('SOURCE_TERM_REQUIRED');
  const term=terms[0];
  assertNoticeWindowAllowsAssignment({term_end:String(term.term_end),notice_period_days:Number(term.notice_period_days)},now,false);
}
/** An uploaded non-financial Approval document tagged to this request; returns its stored digest. */
const requestSource=async(q:Queryable,documentId:string,requestId:string):Promise<{sha256:string}|undefined>=>(await q.query(`SELECT b.sha256 FROM itam.document_blob b JOIN itam.document d USING(document_id)
  WHERE b.document_id=$1 AND d.document_type_code=40 AND NOT d.is_financial
    AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=b.document_id AND t.entity_type_code=30 AND t.entity_id=$2)`,
  [documentId,requestId])).rows[0];
type Actor=typeof serviceActor|{kind:'human';person_id:string};
async function observation(q:Queryable,op:Operation,state:number,now:Date,facts:Record<string,unknown>,lease:string|null=op.lease_token,actor:Actor=serviceActor) {
  const audit=await recordAuditEvent(createAuditDb(q),actor,590,590,op.operation_id,
    {after:{state_code:state,attempt_number:op.attempt_count,...JSON.parse(JSON.stringify(facts))}},op.request_id,now,now);
  await q.query(`INSERT INTO itam.provider_assignment_attempt(attempt_id,operation_id,attempt_number,state_code,lease_token,observation,audit_event_id,recorded_at)
    VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8)`,[randomUUID(),op.operation_id,op.attempt_count,state,lease,JSON.stringify(facts),audit,now]);
}
async function state(q:Queryable,op:Operation,next:number,now:Date,facts:Record<string,unknown>,retry:Date|null=null):Promise<Operation> {
  await observation(q,op,next,now,facts);
  const rows=(await q.query(`UPDATE itam.provider_assignment SET state_code=$2,lease_token=NULL,lease_until=NULL,next_attempt_at=$3,updated_at=$4
    WHERE operation_id=$1 RETURNING *`,[op.operation_id,next,retry,now])).rows;
  return rows[0] as Operation;
}
async function lockedOperation(q:Queryable,id:string):Promise<Operation> {
  const row=(await q.query('SELECT request_id,product_id FROM itam.provider_assignment WHERE operation_id=$1',[id])).rows[0];
  if(!row)return refuse('OPERATION_NOT_FOUND',404);
  await lock(q,`request:${row.request_id}`);
  await lock(q,`software-product:${row.product_id}`);
  await poolLock(q,String(row.product_id));
  return (await q.query('SELECT * FROM itam.provider_assignment WHERE operation_id=$1 FOR UPDATE',[id])).rows[0] as Operation;
}
const feedFresh=async(q:Queryable)=>(await q.query(`SELECT 1 FROM itam.sync_state WHERE source='hrms.employee_master' AND status='ok'
  AND last_synced_at>now()-interval '24 hours' AND last_synced_at<=now()`)).rows.length===1;
async function unchanged(q:Queryable,op:Operation,read:BindingReader):Promise<'same'|'changed'|'unreadable'> {
  try {
    const current=await read(q,op.request_id);
    const product=(await q.query('SELECT admin_api_capability FROM itam.software_product_current WHERE product_id=$1',[op.product_id])).rows[0];
    const bound=await mapping(q,op.mapping_id);
    await allocationPolicy(q,op.product_id,bound.target.provider,await clock(q));
    return sameBinding(current,op.binding)&&product?.admin_api_capability===bound.target.provider&&
      await head(q,op.product_id,op.person_id)===op.mapping_id?'same':'changed';
  } catch(error) {
    // Identity reads refuse on a stale feed too. That proves nothing changed, so it must not end the attempt.
    if(error instanceof RequestAccessError&&!await feedFresh(q))return 'unreadable';
    if(error instanceof RequestConflictError||error instanceof RequestAccessError||error instanceof RequestInputError||error instanceof NoticeWindowAllocationError)return 'changed';
    if(error instanceof Error&&['ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE','SOURCE_TERM_REQUIRED'].includes(error.message))return 'changed';
    throw error;
  }
}

const iso=(value:unknown):string|null=>value?new Date(value as string).toISOString():null;
/** The binding reader must be M47 readApprovedSoftwareBinding. Injection permits focused
 * fixtures without introducing a second approval engine. Mounted by provider-assignment-routes
 * for request operators; the disabled-by-default job is the only caller of due/claim/settle. */
export function createProviderAssignmentStore(db:DbHandle,read:BindingReader) {
  return {
    /** Operator-only: targets carry external tenant and user identifiers. Instants leave as ISO text. */
    async read(actor:string,requestId:string) {
      return db.transaction(async q=>{
        await operator(q,text(actor));
        const id=uuid(requestId);
        const op=(await q.query('SELECT * FROM itam.provider_assignment WHERE request_id=$1',[id])).rows[0] as (Operation&{created_at:Date;updated_at:Date})|undefined;
        // Without an operation the request must still be a currently approved software binding.
        const scope=op?{product:op.product_id,person:op.person_id}:await read(q,id).then(b=>({product:b.product_id,person:b.recipient_person_id}));
        const product=(await q.query('SELECT admin_api_capability FROM itam.software_product_current WHERE product_id=$1',[scope.product])).rows[0];
        // An operation shows the exact mapping it was reserved on and may have dispatched to; a later
        // correction is exposed only as head_mapping_id so reconciliation looks up the right external user.
        const headId=await head(q,scope.product,scope.person),shown=op?op.mapping_id:headId;
        const row=shown?(await q.query('SELECT * FROM itam.provider_mapping WHERE mapping_id=$1',[shown])).rows[0]:null;
        const documents=(await q.query(`SELECT b.document_id,b.file_name,b.sha256 FROM itam.document_blob b JOIN itam.document d USING(document_id)
          WHERE d.document_type_code=40 AND NOT d.is_financial AND EXISTS(SELECT 1 FROM itam.document_tag t
            WHERE t.document_id=b.document_id AND t.entity_type_code=30 AND t.entity_id=$1) ORDER BY d.recorded_at DESC,b.document_id LIMIT 50`,[id])).rows;
        const attempts=op?(await q.query(`SELECT attempt_id,attempt_number,state_code,observation,recorded_at FROM itam.provider_assignment_attempt
          WHERE operation_id=$1 ORDER BY recorded_at,attempt_number,attempt_id LIMIT 200`,[op.operation_id])).rows:[];
        // C66: a 1540 operation offers the identity it was reserved on and, when corrected since, the head.
        const offered=op&&Number(op.state_code)===EXECUTION.reconciliation?(await q.query('SELECT mapping_id,expected_identity FROM itam.provider_mapping WHERE mapping_id=ANY($1::uuid[]) ORDER BY recorded_at,mapping_id',
          [[op.mapping_id,...(headId?[headId]:[])]])).rows:[];
        const resolved=op?(await q.query('SELECT * FROM itam.provider_assignment_resolution WHERE operation_id=$1',[op.operation_id])).rows[0]:null;
        const aliases=new Map((await q.query("SELECT code,alias FROM itam.code_alias WHERE vocabulary='provider_execution_state'")).rows.map(r=>[Number(r.code),String(r.alias)]));
        const alias=(code:unknown)=>aliases.get(Number(code))??null;
        return {request_id:id,product_id:scope.product,person_id:scope.person,
          provider_capability:typeof product?.admin_api_capability==='string'?product.admin_api_capability:null,head_mapping_id:headId,
          mapping:row?{mapping_id:String(row.mapping_id),previous_mapping_id:row.previous_mapping_id??null,target:parseProviderTarget(row.target),
            expected_identity:String(row.expected_identity),source_document_id:String(row.source_document_id),source_sha256:String(row.source_sha256),
            reason:String(row.reason),actor_person_id:String(row.actor_person_id),recorded_at:iso(row.recorded_at)}:null,
          source_documents:documents.map(d=>({document_id:String(d.document_id),file_name:String(d.file_name),sha256:String(d.sha256)})),
          operation:op?{operation_id:op.operation_id,mapping_id:op.mapping_id,state_code:Number(op.state_code),state_alias:alias(op.state_code),attempt_count:Number(op.attempt_count),
            reserved_by_person_id:op.reserved_by_person_id,lease_until:iso(op.lease_until),next_attempt_at:iso(op.next_attempt_at),
            created_at:iso(op.created_at),updated_at:iso(op.updated_at)}:null,
          resolution_mappings:offered.map(o=>({mapping_id:String(o.mapping_id),expected_identity:String(o.expected_identity)})),
          resolution:resolved?{resolution_id:String(resolved.resolution_id),resolution_code:Number(resolved.resolution_code),mapping_id:String(resolved.mapping_id),
            evidence_document_id:String(resolved.evidence_document_id),evidence_sha256:String(resolved.evidence_sha256),seat_event_id:String(resolved.seat_event_id),
            reason:String(resolved.reason),actor_person_id:String(resolved.actor_person_id),recorded_at:iso(resolved.recorded_at)}:null,
          attempts:attempts.map(a=>({attempt_id:String(a.attempt_id),attempt_number:Number(a.attempt_number),state_code:Number(a.state_code),state_alias:alias(a.state_code),
            observation:a.observation as Record<string,unknown>,recorded_at:iso(a.recorded_at)}))};
      });
    },
    /** Read-only: operations a worker may claim now. claim() re-decides everything under its locks.
     * The provider filter is in SQL so the window holds only operations the caller can dispatch. */
    async due(limit:number,providers:readonly string[]):Promise<{operation_id:string;provider:string}[]> {
      if(!Number.isInteger(limit)||limit<1||limit>100)return refuse('INVALID_LIMIT',400);
      if(!Array.isArray(providers)||providers.length>10)return refuse('INVALID_PROVIDERS',400);
      const allowed=providers.map(p=>text(p,50));
      return (await db.transaction(q=>q.query(`SELECT o.operation_id,m.target->>'provider' AS provider FROM itam.provider_assignment o
        JOIN itam.provider_mapping m USING(mapping_id)
        WHERE m.target->>'provider'=ANY($2::text[]) AND ((o.state_code IN (1510,1530) AND (o.next_attempt_at IS NULL OR o.next_attempt_at<=clock_timestamp()))
           OR (o.state_code=1520 AND o.lease_until<=clock_timestamp()))
        ORDER BY o.updated_at,o.operation_id LIMIT $1`,[limit,allowed]))).rows.map(r=>({operation_id:String(r.operation_id),provider:String(r.provider)}));
    },
    async publishMapping(actor:string,input:unknown):Promise<AssignmentMapping> {
      const c=strictObject(input,['idempotency_key','request_id','expected_mapping_id','document_id','target','reason']);
      const command={idempotency_key:uuid(c.idempotency_key),request_id:uuid(c.request_id),
        expected_mapping_id:c.expected_mapping_id===null?null:uuid(c.expected_mapping_id),document_id:uuid(c.document_id),
        target:parseProviderTarget(c.target),reason:text(c.reason,2000)};
      return db.transaction(async q=>{
        await operator(q,text(actor));
        await lock(q,`provider-mapping-command:${command.idempotency_key}`);
        const prior=(await q.query('SELECT actor_person_id,command=$2::jsonb AS same FROM itam.provider_mapping WHERE mapping_id=$1',
          [command.idempotency_key,JSON.stringify(command)])).rows[0];
        if(prior){if(prior.actor_person_id!==actor||!prior.same)return refuse('MAPPING_IDEMPOTENCY_CONFLICT',409);return mapping(q,command.idempotency_key);}
        const binding=await read(q,command.request_id);
        const current=await head(q,binding.product_id,binding.recipient_person_id);
        if(current!==command.expected_mapping_id)return refuse('MAPPING_HEAD_CHANGED',409);
        const product=(await q.query('SELECT admin_api_capability FROM itam.software_product_current WHERE product_id=$1',[binding.product_id])).rows[0];
        if(product?.admin_api_capability!==command.target.provider)return refuse('PRODUCT_PROVIDER_MISMATCH');
        await lock(q,`provider-identity:${command.target.provider}/${command.target.tenant_id}/${command.target.user_id}`);
        const collision=await q.query(`SELECT 1 FROM itam.provider_mapping m WHERE person_id<>$1
          AND target->>'provider'=$2 AND target->>'tenant_id'=$3 AND target->>'user_id'=$4
          AND NOT EXISTS(SELECT 1 FROM itam.provider_mapping n WHERE n.previous_mapping_id=m.mapping_id)`,
          [binding.recipient_person_id,command.target.provider,command.target.tenant_id,command.target.user_id]);
        if(collision.rows.length)return refuse('EXTERNAL_IDENTITY_ALREADY_BOUND',409);
        const source=await requestSource(q,command.document_id,binding.request_id);
        if(!source)return refuse('REQUEST_MAPPING_SOURCE_REQUIRED');
        // An alias change is a new source-backed version. Active operations retain their
        // exact old target and enter reconciliation; no in-flight command is retargeted.
        await operator(q,actor);
        const now=await clock(q),identity=expectedIdentity(command.target);
        const audit=await recordAuditEvent(createAuditDb(q),{kind:'human',person_id:actor},580,580,command.idempotency_key,
          {after:{product_id:binding.product_id,person_id:binding.recipient_person_id,previous_mapping_id:current,
            source_document_id:command.document_id,source_sha256:String(source.sha256),reason:command.reason}},binding.request_id,now,now);
        await q.query(`INSERT INTO itam.provider_mapping(mapping_id,previous_mapping_id,product_id,person_id,target,expected_identity,
          source_request_id,source_document_id,source_sha256,reason,actor_person_id,command,audit_event_id,recorded_at)
          VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14)`,
          [command.idempotency_key,current,binding.product_id,binding.recipient_person_id,JSON.stringify(command.target),identity,
            binding.request_id,command.document_id,source.sha256,command.reason,actor,JSON.stringify(command),audit,now]);
        return mapping(q,command.idempotency_key);
      });
    },
    async reserve(actor:string,requestId:string,mappingId:string):Promise<AssignmentOperation> {
      return db.transaction(async q=>{
        await operator(q,text(actor));
        const id=uuid(requestId),mapped=uuid(mappingId);
        await lock(q,`request:${id}`);
        const prior=(await q.query('SELECT * FROM itam.provider_assignment WHERE request_id=$1',[id])).rows[0] as Operation|undefined;
        if(prior){if(prior.mapping_id!==mapped||prior.reserved_by_person_id!==actor)return refuse('ASSIGNMENT_CONFLICT',409);return prior;}
        const binding=await read(q,id),map=await mapping(q,mapped);
        if(map.product_id!==binding.product_id||map.person_id!==binding.recipient_person_id||
          await head(q,binding.product_id,binding.recipient_person_id)!==mapped)return refuse('MAPPING_BINDING_CHANGED',409);
        await poolLock(q,binding.product_id);
        await operator(q,actor);
        await allocationPolicy(q,binding.product_id,map.target.provider,await clock(q));
        const seats=(await q.query(`SELECT p.seats_owned,
          (SELECT count(*)::int FROM itam.licence_seat_current s WHERE s.product_id=p.product_id) assigned,
          (SELECT count(*)::int FROM itam.provider_assignment o WHERE o.product_id=p.product_id AND o.state_code<1550) reserved
          FROM itam.licence_product_pool p WHERE product_id=$1`,[binding.product_id])).rows[0];
        if(!seats||seats.seats_owned-seats.assigned-seats.reserved<=0)return refuse('SOFTWARE_CAPACITY_REQUIRES_FINANCE');
        if((await q.query('SELECT 1 FROM itam.licence_seat_current WHERE product_id=$1 AND person_id=$2',
          [binding.product_id,binding.recipient_person_id])).rows.length)return refuse('SEAT_ALREADY_ASSIGNED',409);
        if((await q.query('SELECT 1 FROM itam.provider_assignment WHERE product_id=$1 AND person_id=$2 AND state_code<1550',
          [binding.product_id,binding.recipient_person_id])).rows.length)return refuse('ASSIGNMENT_OBLIGATION_EXISTS',409);
        const now=await clock(q),operationId=randomUUID();
        const op=(await q.query(`INSERT INTO itam.provider_assignment(operation_id,request_id,product_id,person_id,mapping_id,binding,
          reserved_by_person_id,state_code,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,1510,$8,$8) RETURNING *`,
          [operationId,id,binding.product_id,binding.recipient_person_id,mapped,JSON.stringify(binding),actor,now])).rows[0] as Operation;
        await observation(q,op,EXECUTION.reserved,now,{mapping_id:mapped,source_document_id:map.source_document_id,
          source_sha256:map.source_sha256,approval_event_ids:binding.approval_event_ids,reserved_by_person_id:actor},op.lease_token,{kind:'human',person_id:actor});
        return op;
      });
    },
    /** C66: a named operator ends a 1540 operation as 1560 by recording the seat the uploaded evidence shows.
     * The one outcome is 10 accepted as assigned. Nothing is released and no provider is read or written. */
    async resolve(actor:string,input:unknown):Promise<{resolution_id:string;operation_id:string;seat_event_id:string}> {
      const c=strictObject(input,['idempotency_key','request_id','operation_id','expected_state_code','resolution_code','mapping_id','document_id','reason']);
      if(c.expected_state_code!==EXECUTION.reconciliation)return refuse('RECONCILIATION_STATE_1540_REQUIRED',400);
      if(c.resolution_code!==10)return refuse('RESOLUTION_CODE_UNAVAILABLE',400);
      const command={idempotency_key:uuid(c.idempotency_key),request_id:uuid(c.request_id),operation_id:uuid(c.operation_id),resolution_code:10,
        mapping_id:uuid(c.mapping_id),document_id:uuid(c.document_id),reason:text(c.reason,2000)};
      return db.transaction(async q=>{
        await operator(q,text(actor));
        await lock(q,`provider-resolution-command:${command.idempotency_key}`);
        const prior=(await q.query('SELECT operation_id,seat_event_id,actor_person_id,command=$2::jsonb AS same FROM itam.provider_assignment_resolution WHERE resolution_id=$1',
          [command.idempotency_key,JSON.stringify(command)])).rows[0];
        if(prior){if(prior.actor_person_id!==actor||!prior.same)return refuse('RESOLUTION_IDEMPOTENCY_CONFLICT',409);
          return {resolution_id:command.idempotency_key,operation_id:String(prior.operation_id),seat_event_id:String(prior.seat_event_id)};}
        const op=await lockedOperation(q,command.operation_id);
        if(op.request_id!==command.request_id)return refuse('OPERATION_NOT_FOUND',404);
        if(Number(op.state_code)!==EXECUTION.reconciliation)return refuse('OPERATION_NOT_IN_RECONCILIATION',409);
        // No side-channel issuance: the seat is recorded only under the same approval the operation was reserved on.
        const current=await read(q,op.request_id).catch((error:unknown)=>{
          if(error instanceof RequestConflictError||error instanceof RequestAccessError||error instanceof RequestInputError)return refuse('APPROVED_BINDING_REQUIRED',409);
          throw error;});
        if(!sameBinding(current,op.binding))return refuse('APPROVED_BINDING_REQUIRED',409);
        if(![op.mapping_id,await head(q,op.product_id,op.person_id)].includes(command.mapping_id))return refuse('RESOLUTION_MAPPING_NOT_OFFERED',409);
        const map=await mapping(q,command.mapping_id),source=await requestSource(q,command.document_id,op.request_id);
        if(!source)return refuse('REQUEST_RESOLUTION_EVIDENCE_REQUIRED');
        // Evidence of the provider's state cannot predate the observation that put the operation in 1540. 1540 is entered once, so that is its
        // first observation: a late stale-lease settle also writes one at 1540. Both stored values are compared in SQL; no JS Date addresses a row.
        if(!(await q.query(`SELECT 1 FROM itam.document d WHERE d.document_id=$1 AND d.recorded_at>=(SELECT min(a.recorded_at)
          FROM itam.provider_assignment_attempt a WHERE a.operation_id=$2 AND a.state_code=1540)`,[command.document_id,op.operation_id])).rows.length)
          return refuse('RESOLUTION_EVIDENCE_PREDATES_RECONCILIATION');
        if((await q.query('SELECT 1 FROM itam.licence_seat_current WHERE product_id=$1 AND person_id=$2',[op.product_id,op.person_id])).rows.length)
          return refuse('SEAT_ALREADY_ASSIGNED',409);
        await operator(q,actor);
        const now=await clock(q),eventId=randomUUID(),human={kind:'human' as const,person_id:actor};
        const facts={resolution_id:command.idempotency_key,resolution_code:10,mapping_id:map.mapping_id,reserved_mapping_id:op.mapping_id,
          evidence_document_id:command.document_id,evidence_sha256:String(source.sha256)};
        // Outcome 'pending': ITAM made no verified provider read. Source 30 names the evidence basis.
        await q.query(`INSERT INTO itam.licence_seat_event(event_id,event_kind_code,request_id,product_id,person_id,vendor_seat_external_id,
          actor_kind_code,actor_id,origin_system_code,vendor_call_outcome,vendor_response,idempotency_key,event_at,recorded_at,assignment_source_code)
          VALUES($1,10,$2,$3,$4,$5,10,$6,10,'pending',$7,$8,$9,$9,30)`,
          [eventId,op.request_id,op.product_id,op.person_id,map.expected_identity,actor,JSON.stringify(facts),op.operation_id,now]);
        await q.query(`INSERT INTO itam.licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,assignment_source_code,
          seat_state_code,last_event_id) VALUES($1,$2,$3,$4,30,1320,$5)`,[op.product_id,op.person_id,map.expected_identity,now,eventId]);
        const audit=await recordAuditEvent(createAuditDb(q),human,650,650,command.idempotency_key,
          {after:{operation_id:op.operation_id,seat_event_id:eventId,reason:command.reason,...facts}},op.request_id,now,now);
        await q.query(`INSERT INTO itam.provider_assignment_resolution(resolution_id,operation_id,resolution_code,mapping_id,evidence_document_id,evidence_sha256,
          seat_event_id,reason,actor_person_id,command,audit_event_id,recorded_at) VALUES($1,$2,10,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11)`,
          [command.idempotency_key,op.operation_id,map.mapping_id,command.document_id,source.sha256,eventId,command.reason,actor,JSON.stringify(command),audit,now]);
        const role=(await q.query("SELECT code FROM itam.code_alias WHERE vocabulary='request_actor_role' AND alias='IT'")).rows;
        if(role.length!==1)return refuse('OPERATOR_ROLE_UNAVAILABLE');
        // The named operator moves the request; 'system' is only the legal-transition key for 250 to 260, as in portal execute.
        const workflow=createRequestWorkflowDb({query:q.query,transaction:work=>work(q),end:async()=>{}});
        await transition(workflow,{}, {request_id:op.request_id,to_state_code:260,now,actor:{actor_employee_id:actor,
          actor_role:'system',actor_role_code:Number(role[0].code),origin_system_code:10},
          delta:{provider_operation_id:op.operation_id,seat_event_id:eventId,...facts}});
        await observation(q,op,EXECUTION.reconciledAssigned,now,{code:'RECONCILED_ACCEPTED_AS_ASSIGNED',seat_event_id:eventId,...facts},null,human);
        await q.query('UPDATE itam.provider_assignment SET state_code=1560,updated_at=$2 WHERE operation_id=$1',[op.operation_id,now]);
        const capacity=(await q.query(`SELECT p.seats_owned-(SELECT count(*) FROM itam.licence_seat_current s WHERE s.product_id=p.product_id)
          -(SELECT count(*) FROM itam.provider_assignment o WHERE o.product_id=p.product_id AND o.state_code<1550) AS remaining
          FROM itam.licence_product_pool p WHERE product_id=$1`,[op.product_id])).rows[0];
        if(!capacity||Number(capacity.remaining)<0)return refuse('SOFTWARE_CAPACITY_REQUIRES_FINANCE');
        return {resolution_id:command.idempotency_key,operation_id:op.operation_id,seat_event_id:eventId};
      });
    },
    async claim(operationId:string):Promise<AssignmentClaim|null> {
      return db.transaction(async q=>{
        const op=await lockedOperation(q,uuid(operationId)),now=await clock(q);
        if(op.state_code>=EXECUTION.reconciliation)return null;
        if(op.state_code===EXECUTION.running&&op.lease_until&&new Date(op.lease_until)>now)return null;
        if(op.next_attempt_at&&new Date(op.next_attempt_at)>now)return null;
        const binding=await unchanged(q,op,read);
        if(binding==='unreadable')return null;
        if(binding==='changed') {await state(q,op,EXECUTION.reconciliation,now,{code:'APPROVAL_IDENTITY_OR_MAPPING_CHANGED'});return null;}
        if((await q.query('SELECT 1 FROM itam.licence_seat_current WHERE product_id=$1 AND person_id=$2',[op.product_id,op.person_id])).rows.length)
          {await state(q,op,EXECUTION.reconciliation,now,{code:'SEAT_ALREADY_ASSIGNED'});return null;}
        const token=randomUUID();
        // Three hours bounds even Adobe's maximum 100 pages at the HTTP layer's
        // maximum 60 seconds per request. Expiry fences writes, not capacity.
        const leased=(await q.query(`UPDATE itam.provider_assignment SET state_code=1520,attempt_count=attempt_count+1,
          lease_token=$2,lease_until=$3,next_attempt_at=NULL,updated_at=$4 WHERE operation_id=$1 RETURNING *`,
          [op.operation_id,token,new Date(now.getTime()+3*3600_000),now])).rows[0] as Operation;
        await observation(q,leased,EXECUTION.running,now,{read_before_retry:true});
        return {operation:leased,mapping:await mapping(q,op.mapping_id),lease_token:token,started_at:now.toISOString()};
      });
    },
    async settle(claim:AssignmentClaim,result:ProviderResult):Promise<AssignmentOperation> {
      // Persist only bounded contract facts, never arbitrary errors/provider bodies.
      const observed={status:['verified','pending','failed'].includes(result.status)?result.status:'pending',
          verified_identity:typeof result.verified_identity==='string'?result.verified_identity.slice(0,2000):null,
          verified_tenant_id:typeof result.verified_tenant_id==='string'?result.verified_tenant_id.slice(0,500):null,
          verified_at:typeof result.verified_at==='string'&&Number.isFinite(Date.parse(result.verified_at))?new Date(result.verified_at).toISOString():null,
          code:typeof result.last_error==='string'&&/^[A-Z][A-Z0-9_]{0,100}$/.test(result.last_error)?result.last_error:null};
      const finalize=()=>db.transaction(async q=>{
        const op=await lockedOperation(q,claim.operation.operation_id),now=await clock(q),map=await mapping(q,op.mapping_id);
        if(op.lease_token!==claim.lease_token||op.state_code!==EXECUTION.running||!op.lease_until||new Date(op.lease_until)<=now){
          await observation(q,{...op,attempt_count:claim.operation.attempt_count},op.state_code,now,{...observed,stale_lease:true},claim.lease_token);
          return op;
        }
        const binding=await unchanged(q,op,read);
        if(binding==='unreadable')return state(q,op,EXECUTION.retry,now,{...observed,code:'BINDING_READ_UNAVAILABLE'},new Date(now.getTime()+900_000));
        if(binding==='changed')return state(q,op,EXECUTION.reconciliation,now,{...observed,code:'APPROVAL_IDENTITY_OR_MAPPING_CHANGED'});
        // The live lease, operation key, identity and tenant bind the result to this attempt. The adapter's
        // verified_at is an app-clock observation; ordering it against the DB clock would strand issued seats.
        const verified=result.status==='verified'&&result.idempotency_key===op.operation_id&&
          result.verified_identity===map.expected_identity&&result.verified_tenant_id===map.target.tenant_id;
        if(!verified){
          const supplied=result.retry_after_seconds;
          // ponytail: fixed ceiling of 8 attempts; make it a policy value if a vendor needs longer convergence.
          const delay=supplied===undefined?Math.min(3600,60*2**Math.max(0,op.attempt_count-1)):supplied;
          const bounded=Number.isFinite(delay)&&delay>=0&&delay<=31_536_000;
          const exhausted=op.attempt_count>=8,retry=result.status==='pending'&&bounded&&!exhausted;
          return state(q,op,retry?EXECUTION.retry:EXECUTION.reconciliation,now,
            {...observed,...(exhausted&&result.status==='pending'?{code:'RETRY_BUDGET_EXHAUSTED'}:bounded?{retry_after_seconds:delay}:{code:'RETRY_DELAY_REQUIRES_REVIEW'})},
            retry?new Date(now.getTime()+Math.max(1,delay)*1000):null);
        }
        if((await q.query('SELECT 1 FROM itam.licence_seat_current WHERE product_id=$1 AND person_id=$2',[op.product_id,op.person_id])).rows.length)
          return state(q,op,EXECUTION.reconciliation,now,{...observed,code:'SEAT_APPEARED_DURING_EXECUTION'});
        const capacity=(await q.query(`SELECT p.seats_owned-(SELECT count(*) FROM itam.licence_seat_current s WHERE s.product_id=p.product_id)
          -(SELECT count(*) FROM itam.provider_assignment o WHERE o.product_id=p.product_id AND o.state_code<1550) AS remaining
          FROM itam.licence_product_pool p WHERE product_id=$1`,[op.product_id])).rows[0];
        if(!capacity||Number(capacity.remaining)<0)return state(q,op,EXECUTION.reconciliation,now,{...observed,code:'CAPACITY_CHANGED_DURING_EXECUTION'});
        const eventId=randomUUID();
        await q.query(`INSERT INTO itam.licence_seat_event(event_id,event_kind_code,request_id,product_id,person_id,vendor_seat_external_id,
          actor_kind_code,actor_id,origin_system_code,vendor_call_outcome,vendor_response,idempotency_key,event_at,recorded_at,assignment_source_code)
          VALUES($1,10,$2,$3,$4,$5,20,'license-engine',30,'verified',$6,$7,$8,$9,10)`,
          [eventId,op.request_id,op.product_id,op.person_id,map.expected_identity,JSON.stringify({...observed,mapping_id:map.mapping_id,
            source_document_id:map.source_document_id,source_sha256:map.source_sha256}),op.operation_id,now,now]);
        await q.query(`INSERT INTO itam.licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,assignment_source_code,
          seat_state_code,last_event_id) VALUES($1,$2,$3,$4,10,1320,$5)`,[op.product_id,op.person_id,map.expected_identity,now,eventId]);
        const role=(await q.query("SELECT code FROM itam.code_alias WHERE vocabulary='request_actor_role' AND alias='Licence engine'")).rows;
        if(role.length!==1)return refuse('SERVICE_ROLE_UNAVAILABLE');
        const workflow=createRequestWorkflowDb({query:q.query,transaction:work=>work(q),end:async()=>{}});
        await transition(workflow,{}, {request_id:op.request_id,to_state_code:260,now,actor:{actor_employee_id:null,
          actor_role:'system',actor_role_code:Number(role[0].code),origin_system_code:30},
          delta:{provider_operation_id:op.operation_id,seat_event_id:eventId,mapping_id:map.mapping_id,...observed}});
        return state(q,op,EXECUTION.verified,now,{...observed,seat_event_id:eventId,mapping_id:map.mapping_id,
          source_document_id:map.source_document_id,source_sha256:map.source_sha256});
      });
      try{return await finalize();}
      catch(error){
        // The rollback took the observation with it. Keep the vendor result on record; the lease stays
        // live so the same claim can settle again once the fault clears. Best effort: the first error wins.
        await db.transaction(async q=>{
          const op=await lockedOperation(q,claim.operation.operation_id);
          if(op.lease_token===claim.lease_token&&op.state_code===EXECUTION.running)
            await observation(q,op,op.state_code,await clock(q),{...observed,code:'FINALIZATION_FAILED'});
        }).catch(()=>undefined);
        throw error;
      }
    },
  };
}
