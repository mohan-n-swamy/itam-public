import type { Queryable } from '../db/pool.js';
import type { ReportEvidenceRow, ReportFigure, ReportQueryRequest, ReportResult } from './report-engine.js';
import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';
import { effectiveGateEvents } from './security-gate.js';
import { ROLE_ALIAS } from './rbac-portal.js';

type Row = Record<string, any>;
const LIMIT=5000;
const iso=(value:string|Date)=>new Date(value).toISOString();
const values=(request:ReportQueryRequest,name:string)=>request.slice.dimensions.filter(d=>d.dimension===name).map(d=>d.value);
export async function readRemainingReport(tx:Queryable, request:ReportQueryRequest, now:Date) {
  const figures:ReportFigure[]=[], omissions:{marker:string;reason:string}[]=[], members=new Map<string,ReportEvidenceRow[]>();
  const finish=()=>({result:{report_code:request.report_code,as_of:request.as_of,slice:request.slice,figures,omissions,
    evidence_rows:[...new Map([...members.values()].flat().map(row=>[`${row.kind}:${row.id}`,row])).values()]} as ReportResult,members});
  const omit=(marker:string,reason:string)=>{omissions.push({marker,reason});};
  const add=(parts:string[],rows:ReportEvidenceRow[],count:number,percent?:number)=>{
    const key=JSON.stringify(parts);members.set(key,rows);figures.push({key,count,computed_at:now,evidence_refs:[`drilldown:${request.report_code}:${key}`],
      ...(percent===undefined?{}:{metric:{value:percent,unit:'percent',label:'Recorded seat allocation, not provider usage'}})});
  };
  const supported=request.report_code==='R24'?['time','asset_class']:['software_product','department'];
  for(const dimension of request.slice.dimensions)if(!supported.includes(dimension.dimension))omit(`slice:${dimension.dimension}`,'Unsupported filter; no unfiltered figures were returned.');
  try{parseIndiaDate(request.as_of);for(const date of values(request,'time'))parseIndiaDate(date);}catch{omit('as_of','Use valid India calendar dates.');}
  const today=indiaDateFromInstant(now.toISOString());
  if(request.as_of>today)omit('as_of','Future reporting dates are unavailable.');
  if(request.report_code!=='R24'&&request.as_of!==today)omit('as_of','Current licence and role projections do not prove historical holdings; historical figures are omitted.');
  if(omissions.length)return finish();
  const roles=request.report_code==='R25'?[50,70]:[10,50,70];
  if(!(await tx.query('SELECT 1 FROM itam.auth_role_member WHERE person_id=$1 AND revoked_at IS NULL AND role_code=ANY($2::smallint[])',[request.requested_by_person_id,roles])).rows.length)
    throw new Error('ReportSourceAccessRefusedError');
  if(request.report_code==='R24'){
    // Exclusive bound: `now` is millisecond grain and rows keep microseconds, so "up to now" ends where this millisecond does.
    const cutoff=new Date(Math.min(Date.parse(`${request.as_of}T00:00:00+05:30`)+86400000,now.getTime()+1));
    // Read all corrections up to the cutoff before filtering displayed event days.
    const rows=(await tx.query(`SELECT e.*,a.asset_tag,a.asset_class_code,ca.alias AS event_alias
      FROM itam.wipe_disposal_event e JOIN itam.asset a USING(asset_id)
      LEFT JOIN itam.code_alias ca ON ca.vocabulary='wipe_event_kind' AND ca.code=e.event_kind_code AND ca.active
      WHERE e.event_at<$1 AND e.recorded_at<$1 AND ($2::text[]='{}' OR a.asset_class_code::text=ANY($2))
      ORDER BY e.recorded_at,e.event_id LIMIT 5001`,[cutoff,values(request,'asset_class')])).rows;
    if(rows.length>LIMIT){omit('source_limit','More than 5000 wipe events match. No partial evidence pack was returned.');return finish();}
    const effective=new Set(effectiveGateEvents(rows as (Row&{event_id:string;corrects_event_id:string|null})[]).map(row=>row.event_id));
    const groups=new Map<string,ReportEvidenceRow[]>();
    for(const row of rows){
      if(values(request,'time').length&&!values(request,'time').includes(indiaDateFromInstant(iso(row.event_at))))continue;
      const status=row.corrects_event_id?'correction':effective.has(row.event_id)?'effective evidence':'superseded evidence';
      const evidence:ReportEvidenceRow={id:row.event_id,kind:'wipe_event',fields:{asset_id:row.asset_id,asset_tag:row.asset_tag??null,asset_class_code:Number(row.asset_class_code),
        event_kind_code:Number(row.event_kind_code),event_alias:row.event_alias??'Unmapped event',evidence_status:status,method:row.method??null,document_id:row.document_id??null,
        actor_kind_code:Number(row.actor_kind_code),actor_id:String(row.actor_id),event_at:iso(row.event_at),recorded_at:iso(row.recorded_at),corrects_event_id:row.corrects_event_id??null,
        correction_event_ids:rows.filter(c=>c.corrects_event_id===row.event_id).map(c=>c.event_id).join(',')}};
      const key=JSON.stringify([status,row.event_alias??String(row.event_kind_code)]);groups.set(key,[...(groups.get(key)??[]),evidence]);
    }
    for(const[key,rows]of groups)add(JSON.parse(key),rows,rows.length);
    omit('readiness','Historical evidence pack only. Effective evidence does not certify current disposal readiness; the current custody epoch, ordered backup/wipe/verification and certificate gates remain authoritative.');
    return finish();
  }
  const products=values(request,'software_product'),departments=values(request,'department');
  const seats=(await tx.query(`SELECT s.*,p.product_name,h.departments_hierarchy AS department,h.status AS person_status,h.date_of_exit
    FROM itam.licence_seat_current s LEFT JOIN itam.software_product_current p USING(product_id)
    LEFT JOIN itam.people_employee h ON h.person_id=s.person_id
    WHERE ($1::text[]='{}' OR s.product_id=ANY($1) OR p.product_name=ANY($1))
      AND ($2::text[]='{}' OR h.departments_hierarchy=ANY($2)) ORDER BY s.product_id,s.vendor_seat_external_id LIMIT 5001`,[products,departments])).rows;
  if(seats.length>LIMIT){omit('source_limit','More than 5000 seats match. Narrow the scope; no partial figures were returned.');return finish();}
  const seatEvidence=(row:Row):ReportEvidenceRow=>({id:JSON.stringify([row.product_id,row.person_id,row.vendor_seat_external_id]),kind:'licence_seat',fields:{product_id:row.product_id,
    product_name:row.product_name??null,person_id:row.person_id,department_current:row.department??null,person_status:row.person_status??null,
    date_of_exit:row.date_of_exit?iso(row.date_of_exit).slice(0,10):null,vendor_seat_external_id:row.vendor_seat_external_id,seat_state_code:Number(row.seat_state_code),
    assignment_source_code:Number(row.assignment_source_code),assigned_at:iso(row.assigned_at),last_event_id:row.last_event_id,basis:'ITAM recorded seat allocation; provider usage and vendor roles not observed'}});
  if(request.report_code==='R21'){
    const pools=(await tx.query(`SELECT COALESCE(p.product_id,l.product_id) AS product_id,p.product_name,l.seats_owned,l.computed_at,l.acquisition_lane_code,
      (SELECT count(*)::int FROM itam.provider_assignment o WHERE o.product_id=COALESCE(p.product_id,l.product_id) AND o.state_code<1550) AS seats_reserved
      FROM itam.software_product_current p FULL OUTER JOIN itam.licence_product_pool l USING(product_id)
      WHERE ($1::text[]='{}' OR COALESCE(p.product_id,l.product_id)=ANY($1) OR p.product_name=ANY($1)) ORDER BY COALESCE(p.product_id,l.product_id) LIMIT 5001`,[products])).rows;
    if(pools.length>LIMIT){omit('source_limit','More than 5000 products match. No partial figures were returned.');return finish();}
    for(const seat of seats)if(!pools.some(p=>p.product_id===seat.product_id))pools.push({product_id:seat.product_id,product_name:seat.product_name,seats_owned:null});
    for(const row of pools){
      const allocated=seats.filter(s=>s.product_id===row.product_id).map(seatEvidence),label=row.product_name??row.product_id;
      add([row.product_id,departments.length?'Allocated seats in selected current HR departments':'Recorded allocated seats'],allocated,allocated.length);
      if(departments.length){omit(`pool:${row.product_id}`,'Department-filtered allocation has no department-owned entitlement denominator. Owned/free pool and allocation percentage are omitted.');continue;}
      if(row.seats_owned===null){omit(`pool:${row.product_id}`,'No recorded entitlement pool exists. Owned/free seats and allocation percentage are unknown.');continue;}
      const owned=Number(row.seats_owned),reserved=Number(row.seats_reserved);
      if(!Number.isSafeInteger(reserved)||reserved<0){omit(`pool:${row.product_id}`,'Provider reservation count is unavailable. Free pool is unknown.');continue;}
      const free=owned-allocated.length-reserved;
      const pool:ReportEvidenceRow={id:row.product_id,kind:'licence_pool',fields:{product_id:row.product_id,product_name:label,seats_owned:owned,seats_allocated:allocated.length,seats_reserved:reserved,seats_free:free,
        source_computed_at:iso(row.computed_at),acquisition_lane_code:Number(row.acquisition_lane_code),basis:'Recorded entitlement minus ITAM current seat ledger and outstanding provider reservations, including reconciliation'}};
      add([row.product_id,'Recorded owned seats'],[pool],owned);add([row.product_id,'Outstanding reserved seats'],[pool],reserved);add([row.product_id,'Recorded free pool'],[pool,...allocated],free);
      if(owned>0)add([row.product_id,'Recorded allocation percentage'],[pool,...allocated],allocated.length,100*allocated.length/owned);
      else omit(`allocation:${row.product_id}`,'Zero entitlement denominator; allocation percentage is undefined.');
    }
    omit('provider_usage','Provider activity/utilisation was not queried. Allocation includes retained and suspended seats until the ledger records reclamation.');
    return finish();
  }
  for(const row of seats)add(['Recorded software seat',row.product_id,row.person_id,String(row.last_event_id)],[seatEvidence(row)],1);
  if(products.length)omit('itam_roles','Product scope has no mapping to organization-wide ITAM role grants. The role section is omitted; no vendor role is inferred.');
  else{
    const grants=(await tx.query(`SELECT m.person_id,m.role_code,m.granted_at,h.departments_hierarchy AS department,h.status AS person_status,h.date_of_exit,
      (SELECT a.event_id::text FROM itam.audit_event a WHERE a.entity_type_code=20 AND a.entity_id=m.person_id AND a.action_code=110
        AND a.delta->'after'->>'role_code'=m.role_code::text AND a.recorded_at=m.granted_at ORDER BY a.event_id LIMIT 1) AS audit_event_id
      FROM itam.auth_role_member m LEFT JOIN itam.people_employee h ON h.person_id=m.person_id WHERE m.revoked_at IS NULL
      AND ($1::text[]='{}' OR h.departments_hierarchy=ANY($1)) ORDER BY m.person_id,m.role_code,m.granted_at LIMIT 5001`,[departments])).rows;
    if(grants.length>LIMIT){figures.length=0;members.clear();omit('source_limit','More than 5000 role grants match. No partial access review was returned.');return finish();}
    for(const row of grants){const evidence:ReportEvidenceRow={id:JSON.stringify([row.person_id,row.role_code,iso(row.granted_at)]),kind:'role_grant',fields:{person_id:row.person_id,
      role_code:Number(row.role_code),role:ROLE_ALIAS[Number(row.role_code)]??'Unmapped ITAM role',department_current:row.department??null,person_status:row.person_status??null,
      date_of_exit:row.date_of_exit?iso(row.date_of_exit).slice(0,10):null,granted_at:iso(row.granted_at),audit_event_id:row.audit_event_id??null,basis:'Unrevoked ITAM role grant; employee status is shown separately'}};
      add(['ITAM role grant',row.person_id,String(row.role_code)],[evidence],1);
    }
  }
  omit('vendor_roles','Vendor-console roles and effective provider access were not observed. This report reviews recorded seats and unrevoked ITAM grants only.');
  return finish();
}
