// C71: the durable reclaim operation, beside the C57 assignment store it mirrors. One live operation per (product, person).
import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../pool.js';
import { createAuditDb } from './spine-adapters.js';
import { head, mapping } from './provider-assignment-sql.js';
import { recordAuditEvent } from '../../services/audit-log.js';
import { readGoogleRevocationClientIds } from '../../services/policy-publication.js';
import { createSqlSoftwareSession, reclaimHolderGate } from '../../services/software-portal.js';
import { EXECUTION, refuse, text, uuid } from '../../services/provider-assignment-execution.js';
import { RECLAIM_CANCELLED, RECLAIM_STEPS, type ReclaimClaim, type ReclaimOperation, type ReclaimStep, type ReclaimSteps } from '../../services/provider-reclaim-execution.js';
import type { ProviderResult } from '../../services/providers/provider-http.js';

type Operation=ReclaimOperation&{requested_by_person_id:string;lease_token:string|null;lease_until:Date|null;next_attempt_at:Date|null;created_at:Date;updated_at:Date};
type Actor={kind:'service';service_identity:string}|{kind:'human';person_id:string};
export type ReclaimEnqueue=Readonly<{product_id:string;person_id:string;capability:string;actor:string;
  seat:Readonly<{vendor_seat_external_id:string;last_event_id:string}>}>;
export type QueuedReclaim=Readonly<{operation_id:string;state_code:number;mapping_id:string;seat_event_id:string;
  outstanding_steps:readonly string[];audit_event_id:string}>;
const serviceActor:Actor={kind:'service',service_identity:'license-engine'};
const SEAT_SUSPENDED=1340,RECLAIM_PENDING=10,RECLAIM_INCOMPLETE=20;
/** What a reader is told is still owed. Downstream SSO sessions are each their own product (PRD 245) and no
 * adapter can read them back, so a Google reclaim always names them. */
const OWED:Record<string,readonly string[]>={microsoft_365:['reclaim_seat'],
  google_workspace:['suspend','revoke_third_party_oauth_grants','reclaim_seat','downstream_sso_sessions']};
const lock=async(q:Queryable,key:string)=>{await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[key]);};
const clock=async(q:Queryable):Promise<Date>=>new Date((await q.query('SELECT clock_timestamp() AS now')).rows[0].now);
async function observation(q:Queryable,op:Operation,state:number,now:Date,facts:Record<string,unknown>,lease:string|null=op.lease_token,actor:Actor=serviceActor):Promise<string> {
  const audit=await recordAuditEvent(createAuditDb(q),actor,actor.kind==='human'?720:721,720,op.operation_id,
    {after:{state_code:state,attempt_number:op.attempt_count,...JSON.parse(JSON.stringify(facts))}},undefined,now,now);
  await q.query(`INSERT INTO itam.provider_reclaim_attempt(attempt_id,operation_id,attempt_number,state_code,lease_token,observation,audit_event_id,recorded_at)
    VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8)`,[randomUUID(),op.operation_id,op.attempt_count,state,lease,JSON.stringify(facts),audit,now]);
  return audit;
}
async function state(q:Queryable,op:Operation,next:number,now:Date,facts:Record<string,unknown>,retry:Date|null=null):Promise<Operation> {
  await observation(q,op,next,now,facts);
  return (await q.query(`UPDATE itam.provider_reclaim SET state_code=$2,lease_token=NULL,lease_until=NULL,next_attempt_at=$3,updated_at=$4
    WHERE operation_id=$1 RETURNING *`,[op.operation_id,next,retry,now])).rows[0] as Operation;
}
/** The portal command's order: product, then person, then pool. */
async function lockedOperation(q:Queryable,id:string):Promise<Operation> {
  const row=(await q.query('SELECT product_id,person_id FROM itam.provider_reclaim WHERE operation_id=$1',[id])).rows[0];
  if(!row)return refuse('OPERATION_NOT_FOUND',404);
  await lock(q,`software-product:${row.product_id}`);
  await lock(q,`software-person:${row.person_id}`);
  await lock(q,`software-pool:${row.product_id}`);
  await q.query('SELECT product_id FROM itam.licence_product_pool WHERE product_id=$1 FOR UPDATE',[row.product_id]);
  return (await q.query('SELECT * FROM itam.provider_reclaim WHERE operation_id=$1 FOR UPDATE',[id])).rows[0] as Operation;
}
/** The exact seat the operation was born on. Both sides are stored values compared in SQL; no JS Date addresses a row. */
const seatHeld=async(q:Queryable,op:ReclaimOperation)=>(await q.query(`SELECT 1 FROM itam.licence_seat_current WHERE product_id=$1 AND person_id=$2
  AND vendor_seat_external_id=$3 AND last_event_id=$4`,[op.product_id,op.person_id,op.vendor_seat_external_id,op.seat_event_id])).rows.length===1;
async function bound(q:Queryable,op:ReclaimOperation):Promise<boolean> {
  const product=(await q.query('SELECT admin_api_capability FROM itam.software_product_current WHERE product_id=$1',[op.product_id])).rows[0];
  const map=await mapping(q,op.mapping_id);
  return product?.admin_api_capability===map.target.provider&&await head(q,op.product_id,op.person_id)===op.mapping_id;
}
const gate=(q:Queryable,person:string)=>reclaimHolderGate(createSqlSoftwareSession(q),person);

/** Runs inside the portal command's transaction, after its N17, stale-feed and active-holder refusals and
 * under its product and person locks. It calls no vendor and refuses by name before it writes. */
export async function enqueueProviderReclaim(q:Queryable,input:ReclaimEnqueue):Promise<QueuedReclaim> {
  if(input.capability==='adobe')return refuse('ADOBE_RECLAIM_VERIFICATION_UNAVAILABLE');
  if(!Object.hasOwn(OWED,input.capability))return refuse('PROVIDER_CAPABILITY_UNSUPPORTED');
  const headId=await head(q,input.product_id,input.person_id);
  if(!headId)return refuse('MAPPING_REQUIRED');
  const map=await mapping(q,headId);
  if(map.target.provider!==input.capability)return refuse('PRODUCT_PROVIDER_MISMATCH');
  if(map.expected_identity!==input.seat.vendor_seat_external_id)return refuse('MAPPING_IDENTITY_NOT_THE_RECORDED_SEAT');
  if(input.capability==='google_workspace'&&!await readGoogleRevocationClientIds(q))return refuse('REVOCATION_CLIENT_LIST_UNPUBLISHED');
  await lock(q,`software-pool:${input.product_id}`);
  if((await q.query('SELECT 1 FROM itam.provider_reclaim WHERE product_id=$1 AND person_id=$2 AND state_code<1550',[input.product_id,input.person_id])).rows.length)
    return refuse('RECLAIM_OBLIGATION_EXISTS',409);
  const now=await clock(q),outstanding=OWED[input.capability]!;
  const op=(await q.query(`INSERT INTO itam.provider_reclaim(operation_id,product_id,person_id,mapping_id,seat_event_id,vendor_seat_external_id,
    requested_by_person_id,state_code,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,1510,$8,$8) RETURNING *`,
    [randomUUID(),input.product_id,input.person_id,headId,input.seat.last_event_id,input.seat.vendor_seat_external_id,input.actor,now])).rows[0] as Operation;
  const audit_event_id=await observation(q,op,EXECUTION.reserved,now,{mapping_id:headId,seat_event_id:op.seat_event_id,source_document_id:map.source_document_id,
    source_sha256:map.source_sha256,requested_by_person_id:input.actor,outstanding_steps:outstanding},null,{kind:'human',person_id:input.actor});
  // last_event_id stays: it is the operation key, and the worker's own progress never moves it.
  await q.query('UPDATE itam.licence_seat_current SET reclaim_state_code=$4 WHERE product_id=$1 AND person_id=$2 AND vendor_seat_external_id=$3',
    [input.product_id,input.person_id,input.seat.vendor_seat_external_id,RECLAIM_PENDING]);
  return {operation_id:op.operation_id,state_code:Number(op.state_code),mapping_id:headId,seat_event_id:op.seat_event_id,outstanding_steps:outstanding,audit_event_id};
}

const utc=(column:string)=>`to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
/** The one reader behind the seat detail and the seats list: a jsonb expression over three SQL expressions. The operation is
 * shown only while it is bound to the seat's current event: the newest one, and never a 1550,
 * which can stand beside a seat only after its seat_reclaimed was reversed. Instants leave as ISO text; an attempt shows its bounded code, never a body. */
export const reclaimForSeatSql=(product:string,person:string,lastEvent:string)=>`(SELECT jsonb_build_object('operation_id',o.operation_id,'mapping_id',o.mapping_id,
  'state_code',o.state_code,'state_alias',(SELECT alias FROM itam.code_alias WHERE vocabulary='provider_execution_state' AND code=o.state_code),
  'attempt_count',o.attempt_count,'requested_by_person_id',o.requested_by_person_id,'lease_until',${utc('o.lease_until')},'next_attempt_at',${utc('o.next_attempt_at')},
  'created_at',${utc('o.created_at')},'updated_at',${utc('o.updated_at')},
  'outstanding_steps',COALESCE((SELECT a.observation->'outstanding_steps' FROM itam.provider_reclaim_attempt a WHERE a.operation_id=o.operation_id
    AND jsonb_typeof(a.observation->'outstanding_steps')='array' ORDER BY a.recorded_at DESC,a.attempt_number DESC,a.attempt_id DESC LIMIT 1),'[]'::jsonb),
  'attempts',COALESCE((SELECT jsonb_agg(jsonb_build_object('attempt_id',a.attempt_id,'attempt_number',a.attempt_number,'state_code',a.state_code,
    'code',a.observation->>'code','stale_lease',COALESCE((a.observation->>'stale_lease')::boolean,false),'recorded_at',${utc('a.recorded_at')})
    ORDER BY a.recorded_at,a.attempt_number,a.attempt_id) FROM (SELECT * FROM itam.provider_reclaim_attempt WHERE operation_id=o.operation_id
      ORDER BY recorded_at DESC,attempt_number DESC,attempt_id DESC LIMIT 50) a),'[]'::jsonb))
  FROM itam.provider_reclaim o WHERE o.product_id=${product} AND o.person_id=${person} AND o.seat_event_id=${lastEvent} AND o.state_code<>1550
  ORDER BY o.created_at DESC,o.operation_id DESC LIMIT 1)`;
export async function readReclaimForSeat(q:Queryable,product:string,person:string,lastEventId:string):Promise<Record<string,unknown>|null> {
  return (await q.query(`SELECT ${reclaimForSeatSql('$1','$2','$3::uuid')} AS reclaim`,[product,person,lastEventId])).rows[0]?.reclaim??null;
}

/** Persist only bounded contract facts, never arbitrary errors or provider bodies. */
const observed=(result:ProviderResult|undefined)=>result===undefined?null:{status:['verified','pending','failed'].includes(result.status)?result.status:'pending',
  verified_identity:typeof result.verified_identity==='string'?result.verified_identity.slice(0,2000):null,
  verified_tenant_id:typeof result.verified_tenant_id==='string'?result.verified_tenant_id.slice(0,500):null,
  verified_at:typeof result.verified_at==='string'&&Number.isFinite(Date.parse(result.verified_at))?new Date(result.verified_at).toISOString():null,
  code:typeof result.last_error==='string'&&/^[A-Z][A-Z0-9_]{0,100}$/.test(result.last_error)?result.last_error:null};

/** The disabled-by-default job is the only caller of due, claim and settle. */
export function createProviderReclaimStore(db:DbHandle) {
  return {
    /** Read-only: operations a worker may claim now. claim() re-decides everything under its locks. */
    async due(limit:number,providers:readonly string[]):Promise<{operation_id:string;provider:string}[]> {
      if(!Number.isInteger(limit)||limit<1||limit>100)return refuse('INVALID_LIMIT',400);
      if(!Array.isArray(providers)||providers.length>10)return refuse('INVALID_PROVIDERS',400);
      const allowed=providers.map(p=>text(p,50));
      // What claim() would decline without spending an attempt never fills the window: a Google operation waits for its list.
      return (await db.transaction(async q=>q.query(`SELECT o.operation_id,m.target->>'provider' AS provider FROM itam.provider_reclaim o
        JOIN itam.provider_mapping m USING(mapping_id)
        WHERE m.target->>'provider'=ANY($2::text[]) AND (m.target->>'provider'<>'google_workspace' OR $3::boolean) AND ((o.state_code IN (1510,1530) AND (o.next_attempt_at IS NULL OR o.next_attempt_at<=clock_timestamp()))
           OR (o.state_code=1520 AND o.lease_until<=clock_timestamp()))
        ORDER BY o.updated_at,o.operation_id LIMIT $1`,[limit,allowed,await readGoogleRevocationClientIds(q)!==null]))).rows.map(r=>({operation_id:String(r.operation_id),provider:String(r.provider)}));
    },
    async claim(operationId:string):Promise<ReclaimClaim|null> {
      return db.transaction(async q=>{
        const op=await lockedOperation(q,uuid(operationId)),now=await clock(q);
        if(op.state_code>=EXECUTION.reconciliation)return null;
        if(op.state_code===EXECUTION.running&&op.lease_until&&new Date(op.lease_until)>now)return null;
        if(op.next_attempt_at&&new Date(op.next_attempt_at)>now)return null;
        // A stale feed proves nothing about the holder: no claim and no attempt spent.
        const holder=await gate(q,op.person_id);
        if(holder==='feed_unusable')return null;
        // Never claimed means no vendor call: nothing is ambiguous, so the operation is cancelled (1570), the obligation is
        // released and the seat is no longer pending. After any attempt the same finding keeps the obligation at 1540.
        const end=async(code:string)=>{
          const fresh=op.state_code===EXECUTION.reserved&&op.attempt_count===0;
          if(fresh)await q.query(`UPDATE itam.licence_seat_current SET reclaim_state_code=NULL WHERE product_id=$1 AND person_id=$2
            AND vendor_seat_external_id=$3 AND last_event_id=$4 AND reclaim_state_code=$5`,[op.product_id,op.person_id,op.vendor_seat_external_id,op.seat_event_id,RECLAIM_PENDING]);
          await state(q,op,fresh?RECLAIM_CANCELLED:EXECUTION.reconciliation,now,{code,...(fresh?{outstanding_steps:[]}:{})});return null;};
        if(holder==='holder_active')return end('HOLDER_REPORTED_ACTIVE');
        if(!await seatHeld(q,op))return end('RECORDED_SEAT_CHANGED');
        if(!await bound(q,op))return end('MAPPING_OR_CAPABILITY_CHANGED');
        const map=await mapping(q,op.mapping_id),list=map.target.provider==='google_workspace'?await readGoogleRevocationClientIds(q):null;
        // The list can be unset after enqueue. The operation waits; it never runs on an invented or remembered list.
        if(map.target.provider==='google_workspace'&&!list)return null;
        const token=randomUUID();
        const leased=(await q.query(`UPDATE itam.provider_reclaim SET state_code=1520,attempt_count=attempt_count+1,
          lease_token=$2,lease_until=$3,next_attempt_at=NULL,updated_at=$4 WHERE operation_id=$1 RETURNING *`,
          [op.operation_id,token,new Date(now.getTime()+3*3600_000),now])).rows[0] as Operation;
        await observation(q,leased,EXECUTION.running,now,{read_before_retry:true,...(list?{revocation_policy_version_id:list.version_id,revocation_client_count:list.client_ids.length}:{})});
        return {operation:leased,mapping:map,lease_token:token,started_at:now.toISOString(),
          revocation:list?{client_ids:list.client_ids,policy_version_id:list.version_id}:null};
      });
    },
    async settle(claim:ReclaimClaim,steps:ReclaimSteps):Promise<ReclaimOperation> {
      const facts={steps:Object.fromEntries(RECLAIM_STEPS.map(step=>[step,observed(steps[step])]))};
      const finalize=()=>db.transaction(async q=>{
        const op=await lockedOperation(q,claim.operation.operation_id),now=await clock(q),map=await mapping(q,op.mapping_id);
        if(op.lease_token!==claim.lease_token||op.state_code!==EXECUTION.running||!op.lease_until||new Date(op.lease_until)<=now){
          await observation(q,{...op,attempt_count:claim.operation.attempt_count},op.state_code,now,{...facts,stale_lease:true},claim.lease_token);
          return op;
        }
        // The live lease, operation key, identity and tenant bind each result to this attempt.
        const google=map.target.provider==='google_workspace';
        const keyed=(step:ReclaimStep,identity:string)=>steps[step]?.status==='verified'&&steps[step]!.idempotency_key===op.operation_id&&steps[step]!.verified_identity===identity;
        const suspended=google&&keyed('suspend',map.target.user_id),revoked=suspended&&keyed('token_revocation',map.target.user_id);
        const removed=keyed('licence_removal',map.expected_identity)&&steps.licence_removal!.verified_tenant_id===map.target.tenant_id&&(!google||revoked);
        const outstanding=[...(google&&!suspended?['suspend']:[]),...(google&&!revoked?['revoke_third_party_oauth_grants']:[]),
          ...(removed?[]:['reclaim_seat']),...(google?['downstream_sso_sessions']:[])];
        const held=await seatHeld(q,op);
        // A verified step is one fact, written once per operation however many attempts observe it.
        const progress=async(kind:50|60,suffix:string,step:ReclaimStep,revokedValue:string|null)=>q.query(`INSERT INTO itam.licence_seat_event(event_id,event_kind_code,
          product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,vendor_call_outcome,vendor_response,revoked,idempotency_key,event_at,recorded_at)
          VALUES($1,$2,$3,$4,$5,20,'license-engine',30,'verified',$6,$7,$8,$9,$9) ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING`,
          [randomUUID(),kind,op.product_id,op.person_id,op.vendor_seat_external_id,JSON.stringify({operation_id:op.operation_id,...facts.steps[step],
            ...(claim.revocation&&kind===60?{revocation_policy_version_id:claim.revocation.policy_version_id,client_count:claim.revocation.client_ids.length}:{})}),
            revokedValue,`${op.operation_id}:${suffix}`,now]);
        if(held&&suspended)await progress(50,'suspend','suspend',null);
        // OAuth grants of the published clients only: never sessions, never downstream SSO.
        if(held&&revoked)await progress(60,'token_revocation','token_revocation','third_party_oauth_grants');
        // Incomplete (20) is a run that stopped partway: a step verified, or a request may have left. A rejected credential
        // was refused before any write (the pass reads before it writes) and the seat stays pending (10).
        const touched=suspended||revoked||removed||RECLAIM_STEPS.some(step=>(steps[step]?.attempts??0)>0&&steps[step]!.last_error!=='CREDENTIAL_REJECTED');
        const mark=async()=>{if(held&&touched)await q.query(`UPDATE itam.licence_seat_current SET reclaim_state_code=$4,seat_state_code=CASE WHEN $5 THEN $6::smallint ELSE seat_state_code END
          WHERE product_id=$1 AND person_id=$2 AND vendor_seat_external_id=$3`,[op.product_id,op.person_id,op.vendor_seat_external_id,RECLAIM_INCOMPLETE,suspended,SEAT_SUSPENDED]);};
        const end=async(code:string)=>{await mark();return state(q,op,EXECUTION.reconciliation,now,{...facts,code,outstanding_steps:outstanding});};
        if(!held)return end('RECORDED_SEAT_CHANGED_DURING_EXECUTION');
        const holder=await gate(q,op.person_id);
        if(holder==='holder_active')return end('HOLDER_REPORTED_ACTIVE_DURING_EXECUTION');
        if(!await bound(q,op))return end('MAPPING_OR_CAPABILITY_CHANGED');
        const first=RECLAIM_STEPS.map(step=>steps[step]).find((result,i)=>result&&RECLAIM_STEPS[i]!=='sign_out'&&result.status!=='verified');
        if(first?.status==='failed')return end(facts.steps[RECLAIM_STEPS.find(step=>steps[step]===first)!]?.code??'PROVIDER_STEP_FAILED');
        // Every step the adapter ran says verified, yet one is not this operation's key, identity or tenant: never retried as if pending.
        if(!removed&&!first)return end('RESULT_NOT_BOUND_TO_OPERATION');
        if(!removed||holder==='feed_unusable'){
          const supplied=first?.retry_after_seconds;
          // A stale feed says nothing about the vendor and never spends the budget.
          // ponytail: fixed ceiling of 8 attempts, the C57 value; make it a policy value if a vendor needs longer convergence.
          const delay=holder==='feed_unusable'?900:supplied===undefined?Math.min(3600,60*2**Math.max(0,op.attempt_count-1)):supplied;
          const limited=Number.isFinite(delay)&&delay>=0&&delay<=31_536_000,exhausted=holder!=='feed_unusable'&&op.attempt_count>=8;
          if(!limited||exhausted)return end(exhausted?'RETRY_BUDGET_EXHAUSTED':'RETRY_DELAY_REQUIRES_REVIEW');
          await mark();
          return state(q,op,EXECUTION.retry,now,{...facts,...(holder==='feed_unusable'?{code:'FEED_READ_UNAVAILABLE'}:{}),retry_after_seconds:delay,outstanding_steps:outstanding},new Date(now.getTime()+Math.max(1,delay)*1000));
        }
        // C21 § STOP: complete needs every step verified, and no adapter can read a downstream SSO session back.
        if(google)return end('DOWNSTREAM_SSO_SESSIONS_UNVERIFIED');
        const eventId=randomUUID();
        await q.query('DELETE FROM itam.licence_seat_current WHERE product_id=$1 AND person_id=$2 AND vendor_seat_external_id=$3',[op.product_id,op.person_id,op.vendor_seat_external_id]);
        const pool=(await q.query(`SELECT p.seats_owned-(SELECT count(*) FROM itam.licence_seat_current s WHERE s.product_id=p.product_id)
          -(SELECT count(*) FROM itam.provider_assignment o WHERE o.product_id=p.product_id AND o.state_code<1550) AS free
          FROM itam.licence_product_pool p WHERE product_id=$1`,[op.product_id])).rows[0];
        if(!pool)return refuse('SOFTWARE_POOL_REQUIRED');
        await q.query(`INSERT INTO itam.licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,
          origin_system_code,vendor_call_outcome,vendor_response,resulting_pool_position,idempotency_key,event_at,recorded_at)
          VALUES($1,70,$2,$3,$4,20,'license-engine',30,'verified',$5,$6,$7,$8,$8)`,[eventId,op.product_id,op.person_id,op.vendor_seat_external_id,
          JSON.stringify({...facts.steps.licence_removal,mapping_id:map.mapping_id,source_document_id:map.source_document_id,source_sha256:map.source_sha256}),
          Number(pool.free),op.operation_id,now]);
        return state(q,op,EXECUTION.verified,now,{...facts,seat_event_id:eventId,mapping_id:map.mapping_id,resulting_pool_position:Number(pool.free),outstanding_steps:[]});
      });
      try{return await finalize();}
      catch(error){
        // The rollback took the observation with it. Keep the vendor result on record; the lease stays
        // live so the same claim can settle again once the fault clears. Best effort: the first error wins.
        await db.transaction(async q=>{
          const op=await lockedOperation(q,claim.operation.operation_id);
          if(op.lease_token===claim.lease_token&&op.state_code===EXECUTION.running)
            await observation(q,op,op.state_code,await clock(q),{...facts,code:'FINALIZATION_FAILED'});
        }).catch(()=>undefined);
        throw error;
      }
    },
  };
}
