import { normaliseSerial } from '../../services/asset-registry.js';
import type { Queryable } from '../pool.js';
import { readCustodySafety } from './custody-adapters.js';
import { RequestConflictError, isRequestOperator } from '../../services/request-workflow.js';

export type ReservationRow={reservation_id:string;request_id:string;beneficiary_provisional_id:string;asset_id:string;reserve_movement_id:string;
  request_payload:{sku_code:number};receipt:Record<string,unknown>;asset_snapshot:Record<string,unknown>};
export async function readReservation(q:Queryable,requestId:string):Promise<ReservationRow|null> {
  return (await q.query('SELECT * FROM itam.joiner_reservation WHERE request_id=$1',[requestId])).rows[0]??null;
}
export type StaleReservationRow={reservation_id:string;request_id:string;request_ref:string|null;request_state_code:number;asset_id:string;serial_number:string|null;
  asset_tag:string|null;model:string|null;location_name:string|null;beneficiary_provisional_id:string;beneficiary_name:string;start_date:string;reserved_at:Date;
  reserve_movement_current:boolean;request_closed:boolean;start_date_passed_unreconciled:boolean};
/** Facts only: a unit still at 0160 under its latest reservation whose request closed (0280/0285/0290) or whose joiner's start date
 *  (India calendar date, as date_of_exit is read) has passed unreconciled. No age, deadline or release is derived (C55 STOP). */
export async function readStaleReservations(q:Queryable,limit:number):Promise<{as_of_date:string;rows:StaleReservationRow[]}> {
  const as_of_date=String((await q.query("SELECT (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date::text AS today")).rows[0].today);
  const rows=(await q.query(`SELECT r.reservation_id,r.request_id,rq.request_ref,c.request_state_code::int AS request_state_code,r.asset_id,a.serial_number,a.asset_tag,a.model,
    l.name AS location_name,r.beneficiary_provisional_id,p.full_name AS beneficiary_name,p.start_date::text AS start_date,r.recorded_at AS reserved_at,
    (s.as_of_movement_id=r.reserve_movement_id) AS reserve_movement_current,(c.request_state_code IN(280,285,290)) AS request_closed,
    (p.reconciled_person_id IS NULL AND p.start_date<$2::date) AS start_date_passed_unreconciled
    FROM itam.joiner_reservation r JOIN itam.asset_current_state s ON s.asset_id=r.asset_id AND s.state_code=160
    JOIN itam.asset a ON a.asset_id=r.asset_id JOIN itam.request rq ON rq.request_id=r.request_id
    JOIN itam.request_current c ON c.request_id=r.request_id JOIN itam.provisional_person p ON p.provisional_id=r.beneficiary_provisional_id
    LEFT JOIN itam.asset_location l ON l.location_id=s.custodian_location_id
    WHERE NOT EXISTS(SELECT 1 FROM itam.joiner_reservation n WHERE n.asset_id=r.asset_id AND (n.recorded_at,n.reservation_id)>(r.recorded_at,r.reservation_id))
      AND (c.request_state_code IN(280,285,290) OR (p.reconciled_person_id IS NULL AND p.start_date<$2::date))
    ORDER BY r.recorded_at,r.reservation_id LIMIT $1`,[limit,as_of_date])).rows as StaleReservationRow[];
  return {as_of_date,rows};
}
/** A reservation changes availability, never physical custody or hardware facts. */
export async function reservationAsset(q:Queryable,id:string,sku:number,city:string,state:number,movement:string):Promise<Record<string,unknown>> {
  await q.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:' || $1::uuid::text,0))",[id]);
  const before=(await q.query('SELECT serial_number,current_capture_id FROM itam.asset WHERE asset_id=$1',[id])).rows[0];
  if(!before)throw new RequestConflictError('Selected asset is unavailable');
  const serial=normaliseSerial(before.serial_number);
  try { await q.query('SELECT itam.intake_lock_asset($1::uuid,$2::text,$3::uuid,$4::uuid,$5::text)',[id,serial,before.current_capture_id,movement,serial]); }
  catch(error) { if((error as {constraint?:string})?.constraint==='intake_expected_version')throw new RequestConflictError('Asset serial, configuration or custody changed');throw error; }
  const row=(await q.query(`SELECT a.asset_id,a.serial_number,a.asset_class_code,a.model,a.cpu,a.ram,a.disk,a.os,a.current_capture_id,
    s.state_code,s.as_of_movement_id,s.custodian_location_id,l.name AS location_name,l.city,c.sku_code,c.spec_text,
    (SELECT jsonb_agg(jsonb_build_object('line_id',p.line_id,'sku_code',ol.sku_code)) FROM itam.procurement_provisional p
      JOIN itam.procurement_order_line ol USING(line_id) WHERE p.asset_id=a.asset_id) AS procurement_skus
    FROM itam.asset a JOIN itam.asset_current_state s USING(asset_id) JOIN itam.asset_location l ON l.location_id=s.custodian_location_id
    JOIN itam.catalog_sku c ON c.sku_code=$2 AND c.active
    WHERE a.asset_id=$1 AND a.active AND a.person_issuable AND s.state_code=$3 AND s.as_of_movement_id=$4
      AND s.custodian_kind_code=20 AND l.active AND lower(btrim(l.city))=lower(btrim($5))`,[id,sku,state,movement,city])).rows[0];
  if(!row)throw new RequestConflictError('The selected unit, movement, SKU or beneficiary city changed');
  const source=row.procurement_skus as {sku_code:number}[]|null;
  if(source?.some(v=>v.sku_code!==sku))throw new RequestConflictError('Procurement SKU conflicts with the requested SKU');
  const safety=await readCustodySafety(q,id);
  if(safety.blockers.length)throw new RequestConflictError(`This unit requires resolution: ${safety.blockers.join(', ')}`);
  return row as Record<string,unknown>;
}

export async function lockReservationAuthority(q:Queryable,actor:string):Promise<void> {
  await q.query("SELECT pg_advisory_xact_lock(hashtextextended('itam.rbac.authority',0))");
  const person=await q.query(`SELECT person_id,company_email FROM itam.people_employee WHERE person_id=$1 AND status='active'
    AND (date_of_exit IS NULL OR date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date) FOR UPDATE`,[actor]);
  const roles=await q.query('SELECT role_code FROM itam.auth_role_member WHERE person_id=$1 AND role_code IN(10,70) AND revoked_at IS NULL',[actor]);
  const sync=await q.query(`SELECT source FROM itam.sync_state WHERE source='hrms.employee_master' AND status='ok'
    AND last_synced_at BETWEEN clock_timestamp()-interval '24 hours' AND clock_timestamp()`);
  if(person.rows.length!==1||!isRequestOperator({company_email:String(person.rows[0]?.company_email??''),roles:roles.rows.map(r=>Number(r.role_code))})||sync.rows.length!==1)throw new RequestConflictError('Current IT identity and fresh HR are required');
}
