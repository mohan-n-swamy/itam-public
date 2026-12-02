import { createHash, randomUUID } from 'node:crypto';
import { activeEmployee } from '../http/google-auth.js';
import type { DbHandle, Queryable } from '../db/pool.js';
import { createMovementDb, createPeopleReadDb } from '../db/adapters/spine-adapters.js';
import { readPublishedPolicy, type PolicyVersion } from './policy-publication.js';
import { assertExitProvable, consumeLeaverSignal, type PeopleWriteTx, type MovementEventRow } from './people-read.js';

type Row=Record<string,any>;
// C68: both values are published policy or absent. No default exists for either.
export const EXIT_DEADLINE_DIAL='exit_recovery.deadline_days',SEAT_PROPOSAL_DIAL='seat_reclaim.proposal_expiry_days';
const dial=(policy:PolicyVersion|null,key:string)=>{const value=policy?.values[key];return typeof value==='number'?value:null;};
const unpublished=(key:string)=>`Policy value ${key} is not published; nothing is assumed`;
/** HR exit date plus the published days. Both are India calendar dates, so UTC-midnight arithmetic is exact. */
export function exitDeadline(exitDate:unknown,days:number|null):string|null{
 if(days===null||typeof exitDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(exitDate))return null;
 // A sum outside the Date range derives no deadline rather than throwing: a value published before the M60 ceiling must not take the run down.
 const due=Date.parse(`${exitDate}T00:00:00Z`)+days*86_400_000;return Number.isFinite(due)&&Math.abs(due)<=8.64e15?new Date(due).toISOString().slice(0,10):null;
}
const SEAT_KEY=`'people-exit-seat:'||($2::uuid)::text||':'||s.product_id||':'||s.vendor_seat_external_id`;
const nowDate=(value:Date|string)=>new Date(value);
async function audit(tx:Queryable,code:number,id:string,after:unknown,now:Date){
 await tx.query(`INSERT INTO itam.audit_event(event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,delta)
 VALUES($1,20,NULL,10,$2,$2,$3,$4,$4,$5::jsonb)`,[randomUUID(),code,id,now,JSON.stringify({after})]);
}
function consumption(tx:Queryable,now:Date):PeopleWriteTx{
 const read=createPeopleReadDb(tx);
 return{
  getMovementEvent:read.getMovementEvent,
  getConsumedEvent:async id=>{const row=(await tx.query(`SELECT c.event_id,(SELECT outcome_code FROM itam.people_event_outcome o WHERE o.event_id=c.event_id ORDER BY recorded_at DESC,outcome_row_id DESC LIMIT 1) AS current_outcome_code FROM itam.people_event_consumed c WHERE c.event_id=$1`,[id])).rows[0];return row?{event_id:row.event_id,current_outcome_code:row.current_outcome_code}:null;},
  getOpenhrmsExternalIdentity:async id=>(await tx.query('SELECT external_id FROM itam.external_identity WHERE person_id=$1 AND system_code=10 AND valid_to IS NULL',[id])).rows[0]??null,
  getPersonhrmsEmployeeId:async id=>(await tx.query('SELECT hrms_employee_id FROM itam.people_employee WHERE person_id=$1',[id])).rows[0]?.hrms_employee_id??null,
  // `at` is a millisecond JS clock; a mapping opened later in that millisecond closes one microsecond after it opened (valid_from is part of the key),
  // and the successor opens at the instant its predecessor closed, read back in SQL so it never passes through a JS Date (identity-and-routing 1.4).
  closehrmsExternalIdentity:async(id,at)=>{await tx.query(`UPDATE itam.external_identity SET valid_to=GREATEST($2::timestamptz,valid_from+interval '1 microsecond') WHERE person_id=$1 AND system_code=10 AND valid_to IS NULL`,[id,at]);},
  inserthrmsExternalIdentity:async(id,external,at)=>{await tx.query(`INSERT INTO itam.external_identity(person_id,system_code,external_id,valid_from)
   VALUES($1,10,$2,GREATEST($3::timestamptz,(SELECT max(valid_to) FROM itam.external_identity WHERE person_id=$1 AND system_code=10)))`,[id,external,at]);},
  insertConsumptionLedgerRow:async row=>{await tx.query(`INSERT INTO itam.people_event_consumed(event_id,person_id,event_type,leaver_source_code,detected_at,consumed_at) VALUES($1,$2,$3,NULL,$4,$5)`,[row.event_id,row.person_id,row.event_type,row.detected_at,row.consumed_at]);},
  insertConsumptionOutcomeRow:async row=>{await tx.query('INSERT INTO itam.people_event_outcome(event_id,outcome_code,recorded_at) VALUES($1,$2,$3)',[row.event_id,row.outcome_code,row.recorded_at]);},
  getOpenProposalEventIds:async id=>(await tx.query(`SELECT c.event_id FROM itam.people_event_consumed c WHERE c.person_id=$1 AND c.event_type='leaver' AND
   (SELECT outcome_code FROM itam.people_event_outcome o WHERE o.event_id=c.event_id ORDER BY recorded_at DESC,outcome_row_id DESC LIMIT 1)=10`,[id])).rows.map(row=>row.event_id),
  // A proposal is the existing consumption/outcome10 projection, not a new mutable queue row.
  raiseLeaverProposal:async()=>{},
  recordAuditEvent:async input=>audit(tx,560,input.entity_id,input.delta,now),
 };
}
export type ExitRecoveryResult={mode:'dry_run'|'apply';events:{event_id:string;person_id:string;source:string|null;outcome:string;deadline:string|null;assets:{asset_id:string;state_code:number;disposition:string;movement_id?:string}[];
 seats:{product_id:string;vendor_seat_external_id:string;disposition:string;seat_event_id?:string}[]}[];deadline_status:'published'|'unavailable';deadline_days:number|null;seat_proposal_status:'published'|'unavailable';missing_policy:string[];remaining_unconsumed:number};
export function createExitRecovery(db:DbHandle){return{
 async listProposals(input:{requested_by_person_id:string;limit?:number;cursor?:{detected_at:string;event_id:string}}){
  const limit=input.limit??50,cursor=input.cursor;
  if(!Number.isInteger(limit)||limit<1||limit>100||cursor&&(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(cursor.detected_at)||!Number.isFinite(Date.parse(cursor.detected_at))||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(cursor.event_id)))throw Object.assign(Error('ExitProposalInputRefused'),{statusCode:400});
  return db.transaction(async tx=>{
   await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
   const caller=(await tx.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1',[input.requested_by_person_id])).rows[0];
   try{const identity=await activeEmployee(tx,String(caller?.company_email??'').toLowerCase(),input.requested_by_person_id);if(!identity.roles.some(role=>role===10||role===70))throw Error('role');}
   catch{throw Object.assign(Error('ExitProposalAccessRefused'),{statusCode:403});}
   const policy=await readPublishedPolicy(tx),deadlineDays=dial(policy,EXIT_DEADLINE_DIAL),expiryDays=dial(policy,SEAT_PROPOSAL_DIAL);
   const rows=(await tx.query(`SELECT e.event_id,e.person_id,to_char(e.detected_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS detected_at,e.payload->>'source' AS source,
     p.first_name,p.last_name,p.status AS current_status,p.date_of_exit::text AS current_exit_date,e.payload->>'date_of_exit' AS source_exit_date,
     (SELECT count(*)::int FROM itam.asset_current_state a WHERE a.custodian_person_id=e.person_id) AS held_asset_count,
     (SELECT count(*)::int FROM itam.movement m WHERE m.origin_system_code=20 AND m.external_id LIKE 'people-exit:'||e.event_id::text||':%') AS recovery_movement_count,
     (SELECT count(*)::int FROM itam.licence_seat_current s WHERE s.person_id=e.person_id AND s.seat_state_code=1320) AS assigned_seat_count,
     (SELECT count(*)::int FROM itam.licence_seat_event q WHERE q.event_kind_code=30 AND q.leaver_signal_id=e.event_id::text AND q.proposal_expires_at>clock_timestamp()
       AND NOT EXISTS(SELECT 1 FROM itam.licence_seat_event k WHERE k.idempotency_key='exit-seat-confirm:'||q.event_id::text)) AS open_seat_proposal_count,
     -- A human confirm (kind 40, keyed on its proposal) ends the proposal: it is neither open nor lapsed, and stays reachable by this count.
     (SELECT count(*)::int FROM itam.licence_seat_event q JOIN itam.licence_seat_event k ON k.idempotency_key='exit-seat-confirm:'||q.event_id::text
       WHERE q.event_kind_code=30 AND q.leaver_signal_id=e.event_id::text) AS confirmed_seat_proposal_count,
     -- A lapsed proposal is reported, never hidden: the seat is still assigned and nothing re-raises it.
     (SELECT count(*)::int FROM itam.licence_seat_event q JOIN itam.licence_seat_current s ON s.product_id=q.product_id AND s.person_id=q.person_id AND s.vendor_seat_external_id=q.vendor_seat_external_id AND s.seat_state_code=1320
       WHERE q.event_kind_code=30 AND q.leaver_signal_id=e.event_id::text AND q.proposal_expires_at<=clock_timestamp()
        AND NOT EXISTS(SELECT 1 FROM itam.licence_seat_event k WHERE k.idempotency_key='exit-seat-confirm:'||q.event_id::text)) AS expired_seat_proposal_count
    FROM itam.people_event_consumed c JOIN itam.people_movement_event e ON e.event_id=c.event_id
    JOIN itam.people_employee p ON p.person_id=e.person_id WHERE c.event_type='leaver'
     AND (SELECT outcome_code FROM itam.people_event_outcome o WHERE o.event_id=e.event_id ORDER BY recorded_at DESC,outcome_row_id DESC LIMIT 1)=10
     AND ($1::timestamptz IS NULL OR (e.detected_at,e.event_id)>($1::timestamptz,$2::uuid))
    ORDER BY e.detected_at,e.event_id LIMIT $3`,[cursor?.detected_at??null,cursor?.event_id??null,limit+1])).rows;
   const page=rows.slice(0,limit),last=page.at(-1);
   return {proposals:page.map(row=>({event_id:String(row.event_id),person_id:String(row.person_id),display_name:[row.first_name,row.last_name].filter(Boolean).join(' '),detected_at:String(row.detected_at),source:row.source??null,current_status:String(row.current_status),current_exit_date:row.current_exit_date??null,source_exit_date:row.source_exit_date??null,held_asset_count:Number(row.held_asset_count),recovery_movement_count:Number(row.recovery_movement_count),human_confirmation_required:row.source!=='hrms',executable:false,deadline:exitDeadline(row.current_exit_date,deadlineDays),
     assigned_seat_count:Number(row.assigned_seat_count),open_seat_proposal_count:Number(row.open_seat_proposal_count),expired_seat_proposal_count:Number(row.expired_seat_proposal_count),confirmed_seat_proposal_count:Number(row.confirmed_seat_proposal_count)})),next_cursor:rows.length>limit&&last?{detected_at:String(last.detected_at),event_id:String(last.event_id)}:null,
    deadline_status:deadlineDays===null?'unavailable' as const:'published' as const,deadline_days:deadlineDays,deadline_unavailable_reason:deadlineDays===null?unpublished(EXIT_DEADLINE_DIAL):null,
    seat_proposal_status:expiryDays===null?'unavailable' as const:'published' as const,seat_proposal_unavailable_reason:expiryDays===null?unpublished(SEAT_PROPOSAL_DIAL):null};
  });
 },
 async run(input:{apply?:boolean;limit?:number;event_id?:string}={}):Promise<ExitRecoveryResult>{
  const limit=input.limit??100;if(!Number.isInteger(limit)||limit<1||limit>1000||input.event_id&&!/^[0-9a-f-]{36}$/i.test(input.event_id))throw Error('ExitRecoveryInputRefused');
  return db.transaction(async tx=>{
   if(!input.apply)await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
   // Same key as the source producer. Source cannot rejoin or refresh midway through application.
   if(input.apply)await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('hrms-sync',0))");
   const now=new Date((await tx.query('SELECT clock_timestamp() AS at')).rows[0]!.at);
   const fresh=(await tx.query(`SELECT 1 FROM itam.sync_state WHERE source='hrms.employee_master' AND status='ok' AND last_synced_at<=clock_timestamp() AND last_synced_at>=clock_timestamp()-interval '24 hours'`)).rows.length;
   if(!fresh)throw Error('ExitRecoveryStaleSource');
   const seeded=(await tx.query(`SELECT vocabulary,code FROM itam.code_alias WHERE active AND ((vocabulary='service_identity' AND code=10 AND alias='hrms-sync') OR (vocabulary='external_system' AND code=10 AND alias='hrms') OR (vocabulary IN('action','entity_type') AND code IN(560,570,680)))`)).rows;
   if(seeded.length!==8)throw Error('ExitRecoveryVocabularyUnavailable');
   const policy=await readPublishedPolicy(tx,now),deadlineDays=dial(policy,EXIT_DEADLINE_DIAL),expiryDays=dial(policy,SEAT_PROPOSAL_DIAL);
   const events=(await tx.query(`SELECT e.* FROM itam.people_movement_event e WHERE ($1::uuid IS NULL OR e.event_id=$1)
    -- $3 is the DB clock after a JS Date round trip (millisecond grain); an event from the same millisecond is not in the future.
    AND date_trunc('milliseconds',e.detected_at)<=$3 AND ($1::uuid IS NOT NULL OR NOT EXISTS(SELECT 1 FROM itam.people_event_consumed c WHERE c.event_id=e.event_id)
      OR ((SELECT outcome_code FROM itam.people_event_outcome o WHERE o.event_id=e.event_id ORDER BY recorded_at DESC,outcome_row_id DESC LIMIT 1)=10
       AND e.payload->>'source'='hrms' AND EXISTS(SELECT 1 FROM itam.people_employee p WHERE p.person_id=e.person_id AND p.status='exited' AND p.date_of_exit<=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date AND p.date_of_exit::text=e.payload->>'date_of_exit')
       AND NOT EXISTS(SELECT 1 FROM itam.people_movement_event j WHERE j.person_id=e.person_id AND j.event_type='joiner' AND j.detected_at>=e.detected_at)
       AND (EXISTS(SELECT 1 FROM itam.asset_current_state c JOIN itam.movement m ON m.movement_id=c.as_of_movement_id WHERE c.custodian_person_id=e.person_id AND c.state_code=120 AND m.recorded_at<=e.detected_at
         AND NOT EXISTS(SELECT 1 FROM itam.movement prior WHERE prior.origin_system_code=20 AND prior.external_id='people-exit:'||e.event_id::text||':'||c.asset_id::text))
        -- A seat left unproposed (the expiry value was unpublished at first consumption) is picked up once the value exists.
        OR ($4::boolean AND EXISTS(SELECT 1 FROM itam.licence_seat_current s WHERE s.person_id=e.person_id AND s.seat_state_code=1320 AND s.assigned_at<=e.detected_at
         AND NOT EXISTS(SELECT 1 FROM itam.licence_seat_event q WHERE q.idempotency_key='people-exit-seat:'||e.event_id::text||':'||s.product_id||':'||s.vendor_seat_external_id))))))
    ORDER BY EXISTS(SELECT 1 FROM itam.people_event_consumed consumed WHERE consumed.event_id=e.event_id),(e.event_type NOT IN('joiner','leaver')),e.detected_at,e.event_id LIMIT $2`,[input.event_id??null,limit,now,expiryDays!==null])).rows;
   const result:ExitRecoveryResult={mode:input.apply?'apply':'dry_run',events:[],deadline_status:deadlineDays===null?'unavailable':'published',deadline_days:deadlineDays,
    seat_proposal_status:expiryDays===null?'unavailable':'published',missing_policy:[[EXIT_DEADLINE_DIAL,deadlineDays],[SEAT_PROPOSAL_DIAL,expiryDays]].filter(([,value])=>value===null).map(([key])=>String(key)),remaining_unconsumed:0};
   for(const raw of events){
    const event={...raw,detected_at:nowDate(raw.detected_at)} as MovementEventRow;
    if(input.apply)await tx.query('SELECT person_id FROM itam.people_employee WHERE person_id=$1 FOR SHARE',[event.person_id]);
    const entry:ExitRecoveryResult['events'][number]={event_id:event.event_id,person_id:event.person_id,source:typeof event.payload.source==='string'?event.payload.source:null,outcome:event.event_type==='joiner'?'cancel_open_proposals':event.event_type==='leaver'?'human_proposal':'ignored',deadline:null,assets:[],seats:[]};result.events.push(entry);
    if(input.apply)await consumeLeaverSignal(event.event_id,{transaction:work=>work(consumption(tx,now))},now);
    if(event.event_type!=='leaver')continue;
    try{await assertExitProvable(event.person_id,event.event_id,createPeopleReadDb(tx),now);}catch{entry.outcome='human_proposal_exit_unproven';continue;}
    if((await tx.query(`SELECT 1 FROM itam.people_movement_event WHERE person_id=$1 AND event_type='joiner' AND detected_at >= (SELECT detected_at FROM itam.people_movement_event WHERE event_id=$2) LIMIT 1`,[event.person_id,event.event_id])).rows.length){entry.outcome='human_proposal_rejoined';continue;}
    const assets=(await tx.query(`SELECT c.*,m.event_at FROM itam.asset_current_state c JOIN itam.movement m ON m.movement_id=c.as_of_movement_id WHERE c.custodian_person_id=$1 ORDER BY c.asset_id`,[event.person_id])).rows;
    entry.outcome='verified_exit';entry.deadline=exitDeadline(event.payload.date_of_exit,deadlineDays);
    for(const candidate of assets){
     if(input.apply)await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:'||$1,0))",[candidate.asset_id]);
     const current=(await tx.query(`SELECT c.*,m.event_at,(m.recorded_at <= (SELECT detected_at FROM itam.people_movement_event WHERE event_id=$2)) AS custody_predates_signal FROM itam.asset_current_state c JOIN itam.movement m ON m.movement_id=c.as_of_movement_id WHERE c.asset_id=$1`,[candidate.asset_id,event.event_id])).rows[0];
     const external=`people-exit:${event.event_id}:${candidate.asset_id}`;
     const prior=(await tx.query('SELECT movement_id FROM itam.movement WHERE origin_system_code=20 AND external_id=$1',[external])).rows[0];
     const item={asset_id:candidate.asset_id,state_code:Number(current?.state_code??candidate.state_code),disposition:'requires_human_review'} as ExitRecoveryResult['events'][number]['assets'][number];entry.assets.push(item);
     if(prior){item.disposition='already_recorded';item.movement_id=prior.movement_id;continue;}
     if(!current||current.custodian_person_id!==event.person_id||current.state_code!==120||current.custodian_kind_code!==10||!current.event_at||!current.custody_predates_signal)continue;
     item.disposition=input.apply?'recorded':'would_mark_pending_retrieval';
     if(!input.apply)continue;
     await assertExitProvable(event.person_id,event.event_id,createPeopleReadDb(tx),now);
     const delta={exit_recovery:{event_id:event.event_id,expected_movement_id:current.as_of_movement_id,source:'hrms',date_of_exit:event.payload.date_of_exit}};
     const movement=await createMovementDb(tx).applyMovement({asset_id:current.asset_id,from_state_code:120,to_state_code:180,action_code:570,custodian_kind_code:10,custodian_person_id:event.person_id,custodian_location_id:null,
      actor_kind_code:20,actor_id:'hrms-sync',origin_system_code:20,movement_kind_code:30,event_at:now,attribute_delta:delta,external_id:external,record_hash:createHash('sha256').update(JSON.stringify(delta)).digest('hex')});
     item.movement_id=movement.movement_id;
     await audit(tx,570,current.asset_id,{...delta,movement_id:movement.movement_id,from_state_code:120,to_state_code:180,custodian_person_id:event.person_id},now);
    }
    // Seats are proposed, never reclaimed: one source-bound reclaim_proposed row per assigned seat. No provider is called and licence_seat_current is untouched.
    const seatRead=`SELECT s.product_id,s.vendor_seat_external_id,(s.assigned_at<=(SELECT detected_at FROM itam.people_movement_event WHERE event_id=$2::uuid)) AS seat_predates_signal,
      (SELECT q.event_id FROM itam.licence_seat_event q WHERE q.idempotency_key=${SEAT_KEY}) AS proposed_event_id,
      (SELECT q.proposal_expires_at<=clock_timestamp() FROM itam.licence_seat_event q WHERE q.idempotency_key=${SEAT_KEY}) AS proposal_expired FROM itam.licence_seat_current s WHERE s.person_id=$1 AND s.seat_state_code=1320`;
    for(const candidate of (await tx.query(`${seatRead} ORDER BY s.product_id,s.vendor_seat_external_id`,[event.person_id,event.event_id])).rows){
     // Same pool lock the Software portal takes, so a concurrent reclaim or reversal cannot remove the seat under the proposal.
     if(input.apply)await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('software-pool:'||$1,0))",[candidate.product_id]);
     const seat=input.apply?(await tx.query(`${seatRead} AND s.product_id=$3 AND s.vendor_seat_external_id=$4`,[event.person_id,event.event_id,candidate.product_id,candidate.vendor_seat_external_id])).rows[0]:candidate;
     if(!seat)continue;
     const item:ExitRecoveryResult['events'][number]['seats'][number]={product_id:String(seat.product_id),vendor_seat_external_id:String(seat.vendor_seat_external_id),disposition:'requires_human_review'};entry.seats.push(item);
     // One proposal per (signal, product, seat): a lapsed one is named, not silently re-raised. No source says whether or when to propose again.
     if(seat.proposed_event_id){item.disposition=seat.proposal_expired===true?'proposal_expired':'already_proposed';item.seat_event_id=String(seat.proposed_event_id);continue;}
     if(seat.seat_predates_signal!==true)continue;
     if(expiryDays===null){item.disposition='refused_policy_unpublished';continue;}
     item.disposition=input.apply?'proposed':'would_propose_reclaim';
     if(!input.apply)continue;
     item.seat_event_id=String((await tx.query(`INSERT INTO itam.licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,
       leaver_signal_id,snapshot_id,proposal_expires_at,idempotency_key,event_at,recorded_at)
      SELECT $1,30,$2,$3,$4,20,'hrms-sync',20,$5::text,'hrms.employee_master@'||to_char(sync.last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
       $6::timestamptz+make_interval(days=>$7::integer),'people-exit-seat:'||$5::text||':'||$2::text||':'||$4::text,$6,$6 FROM itam.sync_state sync WHERE sync.source='hrms.employee_master' RETURNING event_id`,
      [randomUUID(),seat.product_id,event.person_id,seat.vendor_seat_external_id,event.event_id,now,expiryDays])).rows[0]!.event_id);
    }
   }
   result.remaining_unconsumed=Number((await tx.query(`SELECT count(*)::int AS count FROM itam.people_movement_event e WHERE e.detected_at<=clock_timestamp() AND NOT EXISTS(SELECT 1 FROM itam.people_event_consumed c WHERE c.event_id=e.event_id)`)).rows[0].count);
   return result;
  });
 }
};}
