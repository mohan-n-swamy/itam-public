import { randomUUID } from 'node:crypto';
import type { DbHandle } from '../db/pool.js';
import { requestPortalTx } from '../db/adapters/door-adapters.js';
import { createAuditDb, createMovementDb } from '../db/adapters/spine-adapters.js';
import { reservationAsset, readReservation, readStaleReservations, lockReservationAuthority } from '../db/adapters/joiner-reservation-adapters.js';
import { readPortalRequest, isRequestOperator } from './request-workflow.js';
import { recordAuditEvent } from './audit-log.js';
import { normaliseSerial } from './asset-registry.js';

export class ReservationRefusedError extends Error {
  constructor(message: string, readonly statusCode = 422) { super(message); this.name='ReservationRefusedError'; }
}
export const refuseReservation = (message: string, code=422): never => { throw new ReservationRefusedError(message,code); };
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function reservationUuid(value: unknown): string {
  if(typeof value!=='string'||!UUID.test(value)) return refuseReservation('A recorded UUID is required',400); return value.toLowerCase();
}
function text(value:unknown,max:number):string {
  if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u001f\u007f]/.test(value)) return refuseReservation('A nonblank bounded explanation is required',400);return value.trim();
}
export type ReservationCommand=Readonly<{idempotency_key:string;asset_id:string;expected_movement_id:string;expected_state_code:250;
  physically_available:true;serial_number:string;sku_code:number;sku_matches_confirmed:true;sku_match_evidence_ref:string;reason:string}>;
export function parseReservation(input:unknown):ReservationCommand {
  if(!input||typeof input!=='object'||Array.isArray(input))return refuseReservation('Invalid reservation',400);
  const r=input as Record<string,unknown>,keys=['idempotency_key','asset_id','expected_movement_id','expected_state_code','physically_available','serial_number','sku_code','sku_matches_confirmed','sku_match_evidence_ref','reason'];
  if(Object.keys(r).length!==keys.length||keys.some(k=>!Object.hasOwn(r,k))||r.expected_state_code!==250||r.physically_available!==true||r.sku_matches_confirmed!==true||!Number.isInteger(r.sku_code)||![1,2,3,4].includes(Number(r.sku_code)))return refuseReservation('Confirm physical availability and SKU against the approved request',400);
  const serial=normaliseSerial(text(r.serial_number,100));
  if(!serial)return refuseReservation('Observed serial must contain letters or digits',400);
  return {idempotency_key:reservationUuid(r.idempotency_key),asset_id:reservationUuid(r.asset_id),expected_movement_id:reservationUuid(r.expected_movement_id),expected_state_code:250,
    physically_available:true,serial_number:serial,sku_code:Number(r.sku_code),sku_matches_confirmed:true,sku_match_evidence_ref:text(r.sku_match_evidence_ref,500),reason:text(r.reason,2000)};
}
// ponytail: one bounded page, oldest first; `truncated` says more exist. Add a cursor if Reserved stock ever exceeds this.
const STALE_LIMIT=200;
export function createJoinerReservation(db:DbHandle) {
  return {
    read:async(requestId:string,actor:string)=>db.transaction(async q=>{
      const id=reservationUuid(requestId),tx=requestPortalTx(q);
      const request=await readPortalRequest({transaction:work=>work(tx)},id,actor);
      if(!request)return refuseReservation('Request not found',404);
      return {request_id:id,reservation:await readReservation(q,id)};
    }),
    /** Read only. It releases nothing and derives no deadline: 0160→0110 is unseeded and the no-show policy is undecided (C55 STOP). */
    stale:async(actor:string)=>db.transaction(async q=>{
      if(!isRequestOperator(await requestPortalTx(q).getPerson(actor,true)))return refuseReservation('Stale reservations require active IT authority',403);
      const {as_of_date,rows}=await readStaleReservations(q,STALE_LIMIT+1);
      return {as_of_date,truncated:rows.length>STALE_LIMIT,reservations:rows.slice(0,STALE_LIMIT).map(r=>({...r,reserved_at:r.reserved_at.toISOString()}))};
    }),
    reserve:async(requestId:string,input:unknown,actor:string)=>{
      const id=reservationUuid(requestId),command=parseReservation(input);
      return db.transaction(async q=>{
        const tx=requestPortalTx(q);
        await q.query("SELECT pg_advisory_xact_lock(hashtextextended('joiner-reservation:' || $1,0))",[command.idempotency_key]);
        await tx.workflow.lockRequest(id);
        const viewer=await tx.getPerson(actor,true);
        if(!isRequestOperator(viewer))return refuseReservation('Reservation requires active IT authority',403);
        const prior=(await q.query('SELECT *,request_payload=$2::jsonb AS same FROM itam.joiner_reservation WHERE idempotency_key=$1',[command.idempotency_key,JSON.stringify({...command,request_id:id})])).rows[0];
        if(prior){if(prior.actor_person_id!==actor||prior.same!==true)return refuseReservation('Reservation key belongs to a different attempt',409);return prior.receipt;}
        const read=await readPortalRequest({transaction:work=>work(tx)},id,actor);
        if(!read||read.request.trigger_code!==30||!read.request.beneficiary_provisional_id||read.stamp.request_state_code!==250||!read.allowed_actions.includes('execute'))return refuseReservation('An approved new-joiner request with named beneficiary is required',409);
        if(await readReservation(q,id))return refuseReservation('This request already has a reservation',409);
        if(read.request.sku_code!==command.sku_code)return refuseReservation('Confirmed SKU differs from approved request',409);
        const pool=[...read.events].reverse().find(e=>e.delta.pool_check)?.delta.pool_check as Record<string,unknown>|undefined;
        if(pool?.selected_rung!==4||pool.asset_id!==command.asset_id)return refuseReservation('Reserve the approved stock selection',409);
        const beneficiary=await tx.getProvisional!(read.request.beneficiary_provisional_id);
        if(!beneficiary)return refuseReservation('Named beneficiary is unavailable',409);
        const city=beneficiary.reconciled_person_id?(await tx.getEligibleBeneficiary!(beneficiary.reconciled_person_id))?.office_city:await tx.resolveProvisionalCity!(beneficiary.location_text);
        if(!city)return refuseReservation('Beneficiary city or eligibility is unresolved',409);
        await lockReservationAuthority(q,actor);
        const asset=await reservationAsset(q,command.asset_id,command.sku_code,city,110,command.expected_movement_id);
        if(normaliseSerial(String(asset.serial_number))!==command.serial_number)return refuseReservation('Observed serial differs from registered asset',409);
        // Reauthorize after waiting for the asset; no stale role/feed grants survive a wait.
        if(!isRequestOperator(await tx.getPerson(actor,true)))return refuseReservation('Reservation requires current IT authority',403);
        const now=new Date(),reservation_id=randomUUID();
        const moved=await createMovementDb(q).applyMovement({asset_id:command.asset_id,from_state_code:110,to_state_code:160,action_code:60,
          custodian_kind_code:20,custodian_person_id:null,custodian_location_id:String(asset.custodian_location_id),actor_kind_code:10,actor_id:actor,
          origin_system_code:10,movement_kind_code:30,event_at:now,attribute_delta:{joiner_reservation:{reservation_id,request_id:id,beneficiary_provisional_id:beneficiary.provisional_id},confirmation:command}});
        const audit_event_id=await recordAuditEvent(createAuditDb(q),{kind:'human',person_id:actor},60,30,command.asset_id,{after:{reservation_id,request_id:id,movement_id:moved.movement_id,command}},id,now,now);
        const receipt={reservation_id,request_id:id,asset_id:command.asset_id,beneficiary_provisional_id:beneficiary.provisional_id,movement_id:moved.movement_id,audit_event_id,recorded_at:now.toISOString()};
        await q.query(`INSERT INTO itam.joiner_reservation(reservation_id,idempotency_key,request_id,beneficiary_provisional_id,asset_id,reserve_movement_id,actor_person_id,request_payload,asset_snapshot,receipt,audit_event_id,recorded_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11,$12)`,[reservation_id,command.idempotency_key,id,beneficiary.provisional_id,command.asset_id,moved.movement_id,actor,JSON.stringify({...command,request_id:id}),JSON.stringify(asset),JSON.stringify(receipt),audit_event_id,now]);
        await tx.workflow.insertRequestEvent({request_id:id,event_kind:'execution_attempt',approval_leg:null,from_state_code:null,to_state_code:null,actor_employee_id:actor,
          actor_role_code:await tx.getActorRoleCode('IT'),origin_system_code:10,event_at:now,corrects_event_id:null,delta:{version:1,reservation_id,reservation:receipt}});
        return receipt;
      });
    },
  };
}
