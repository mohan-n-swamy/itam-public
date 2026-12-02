import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { createReconciliationTxAdapter } from '../db/adapters/watcher-adapters.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { recordAuditEvent } from './audit-log.js';
import { normaliseSerial } from './asset-registry.js';
import { parseIndiaDate } from '../shared/india-time.js';
import { openCycle, closeCycle, recordObservation, computeAccuracy, summariseCycle, accuracyPercent,
  type DiscrepancyCodeTable, type DiscrepancyKindAlias, type RegisterRead, type RegisterAssetProjection } from './reconciliation.js';

type Row = Record<string, any>;
export type PublishedCoveragePolicy = Readonly<{ version_id: string; minimum_coverage_percent: number }>;
export type ReadCoveragePolicy = (tx: Queryable, decisionAt: Date) => Promise<PublishedCoveragePolicy | null>;
export class ReconciliationRefusedError extends Error {
  constructor(name: string, readonly statusCode = 409) { super(name); this.name = name; }
}
type Common = { operation: string; idempotency_key: string; reason: string };
export type ReconciliationCommand = Common & (
  | { operation: 'open'; site_ids: string[]; asset_ids: string[]; scanner_person_ids: string[]; window_start: string; window_end: string }
  | { operation: 'walk_start' | 'walk_complete'; cycle_id: string; location_id: string }
  | { operation: 'scan'; cycle_id: string; location_id: string; serial_number: string; custodian_person_id: string | null;
      observed_at: string; physically_present: true; custodian_checked: true }
  | { operation: 'resolve'; cycle_id: string; discrepancy_event_id: string; movement_id: string }
  | { operation: 'compute' | 'close'; cycle_id: string }
);
export type ReconciliationReceipt = Readonly<{ idempotency_key: string; operation: string; cycle_id: string; audit_event_id: string;
  observation_id: string | null; discrepancy_event_ids: readonly string[]; report_id: string | null; policy_version_id: string | null; closed_at: string | null }>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS: Record<DiscrepancyKindAlias, number> = { not_found_where_register_says: 10, found_where_register_does_not_say: 20,
  custodian_mismatch: 30, duplicate_serial: 40, duplicate_asset_tag: 50, unknown_asset_found_in_the_field: 60 };
const instant = (value: string | Date) => new Date(value).toISOString();
const city = (value: string | null | undefined) => value?.trim().toLowerCase() || null;
function refuse(name = 'ReconciliationInputRefused', status = 400): never { throw new ReconciliationRefusedError(name, status); }
function text(value: unknown, maximum = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum || /[\u0000-\u001f\u007f]/.test(value)) return refuse(); return value.trim();
}
function uuid(value: unknown): string { const id = text(value, 36); if (!UUID.test(id)) return refuse(); return id.toLowerCase(); }
function timestamp(value: unknown): string {
  const date = text(value, 40);
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(date)) return refuse();
  try { parseIndiaDate(date.slice(0,10)); } catch { return refuse(); }
  if (!Number.isFinite(Date.parse(date))) return refuse(); return instant(date);
}
function ids(value: unknown, parse: (value: unknown) => string, maximum: number): string[] {
  if (!Array.isArray(value) || !value.length || value.length > maximum) return refuse();
  const result = value.map(parse).sort(); if (new Set(result).size !== result.length) return refuse(); return result;
}
export function parseReconciliationCommand(input: unknown): ReconciliationCommand {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return refuse();
  const r = input as Row, extra: Record<string, string[]> = {
    open: ['site_ids','asset_ids','scanner_person_ids','window_start','window_end'],
    walk_start: ['cycle_id','location_id'], walk_complete: ['cycle_id','location_id'],
    scan: ['cycle_id','location_id','serial_number','custodian_person_id','observed_at','physically_present','custodian_checked'],
    resolve: ['cycle_id','discrepancy_event_id','movement_id'], compute: ['cycle_id'], close: ['cycle_id'],
  };
  if (typeof r.operation !== 'string' || !Object.hasOwn(extra, r.operation)) return refuse();
  const keys = ['operation','idempotency_key','reason', ...extra[r.operation]];
  if (Object.keys(r).length !== keys.length || keys.some(key => !Object.hasOwn(r,key))) return refuse();
  const out: Row = { operation: r.operation, idempotency_key: uuid(r.idempotency_key), reason: text(r.reason, 2000) };
  if (r.operation === 'open') {
    out.site_ids = ids(r.site_ids, uuid, 100); out.asset_ids = ids(r.asset_ids, uuid, 10000);
    out.scanner_person_ids = ids(r.scanner_person_ids, value => text(value, 128), 100);
    out.window_start = timestamp(r.window_start); out.window_end = timestamp(r.window_end);
    if (out.window_end <= out.window_start) return refuse('ReconciliationWindowRefused');
  } else {
    out.cycle_id = uuid(r.cycle_id);
    if (['walk_start','walk_complete','scan'].includes(r.operation)) out.location_id = uuid(r.location_id);
    if (r.operation === 'scan') {
      if (r.physically_present !== true || r.custodian_checked !== true) return refuse('PhysicalObservationRequired');
      const serial = normaliseSerial(text(r.serial_number, 100)); if (!serial) return refuse();
      Object.assign(out, { serial_number: serial, custodian_person_id: r.custodian_person_id === null ? null : text(r.custodian_person_id,128),
        observed_at: timestamp(r.observed_at), physically_present: true, custodian_checked: true });
    }
    if (r.operation === 'resolve') { out.discrepancy_event_id = uuid(r.discrepancy_event_id); out.movement_id = uuid(r.movement_id); }
  }
  return out as ReconciliationCommand;
}
async function access(tx: Queryable, actor: string, write = false): Promise<boolean> {
  text(actor, 128);
  const rows = (await tx.query(`SELECT p.person_id,EXISTS(SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id
    AND r.revoked_at IS NULL AND r.role_code=10) AS can_write FROM itam.people_employee p WHERE p.person_id=$1 AND p.status='active'
    AND (p.date_of_exit IS NULL OR p.date_of_exit>=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
    AND EXISTS(SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.revoked_at IS NULL AND r.role_code=ANY($2::smallint[]))
    AND EXISTS(SELECT 1 FROM itam.sync_state s WHERE s.source='hrms.employee_master' AND s.status='ok'
      AND s.last_synced_at<=clock_timestamp() AND s.last_synced_at>=clock_timestamp()-interval '24 hours')`, [actor, write ? [10] : [10,50,70]])).rows;
  if (rows.length !== 1) return refuse('ReconciliationAccessRefused', 403);
  return rows[0]!.can_write === true;
}
async function lock(tx: Queryable, namespace: string, id: string): Promise<void> {
  await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`${namespace}:${id}`]);
}
async function codes(tx: Queryable): Promise<{ table: DiscrepancyCodeTable; aliases: Map<number,string> }> {
  const rows = (await tx.query("SELECT code,alias FROM itam.code_alias WHERE vocabulary='discrepancy_type' AND active AND code=ANY($1::smallint[])", [Object.values(KINDS)])).rows;
  if (rows.length !== 6) return refuse('ReconciliationVocabularyUnavailable', 422);
  return { table: { codeFor: kind => KINDS[kind] }, aliases: new Map(rows.map(row => [row.code, row.alias])) };
}
async function cycle(tx: Queryable, id: string): Promise<Row> {
  const row = (await tx.query(`SELECT c.*,x.closed_at,x.closed_by_actor_id FROM itam.reconciliation_cycle c
    LEFT JOIN itam.reconciliation_cycle_closure x USING(cycle_id) WHERE c.cycle_id=$1`, [id])).rows[0];
  if (!row) return refuse('ReconciliationCycleNotFound', 404);
  if (row.scope?.asset_filter?.schema_version !== 1) return refuse('ReconciliationLegacyScopeUnavailable', 409);
  return row;
}
const projectionSql = `SELECT a.asset_id,itam.normalise_serial(a.serial_number) AS serial_normalised,c.as_of_movement_id AS expected_movement_id,
  c.state_code,c.custodian_location_id AS location_id,c.custodian_person_id,
  CASE WHEN c.custodian_location_id IS NOT NULL THEN l.city ELSE p.office_city END AS expected_city,
  m.event_at AS evidence_at,m.origin_system_code,
  CASE WHEN a.serial_number IS NULL THEN 'missing_identity' WHEN m.event_at IS NULL OR m.origin_system_code=40 THEN 'unverified_custody'
    WHEN c.state_code=170 THEN 'in_transit' ELSE NULL END AS exclusion_reason
  FROM itam.asset a LEFT JOIN itam.asset_current_state c USING(asset_id)
  LEFT JOIN itam.movement m ON m.movement_id=c.as_of_movement_id
  LEFT JOIN itam.people_employee p ON p.person_id=c.custodian_person_id
  LEFT JOIN itam.asset_location l ON l.location_id=c.custodian_location_id`;
function projection(row: Row): RegisterAssetProjection {
  return { asset_id: row.asset_id, serial_normalised: row.serial_normalised,
    location_code: row.location_id ?? (city(row.expected_city) === null ? '' : `city:${city(row.expected_city)}`),
    custodian_person_id: row.custodian_person_id };
}
async function state(tx: Queryable, id: string) {
  const header = await cycle(tx, id), db = createReconciliationTxAdapter(tx), dictionary = await codes(tx);
  const population = (await tx.query('SELECT * FROM itam.reconciliation_population WHERE cycle_id=$1 ORDER BY asset_id', [id])).rows;
  const observations = await db.listObservationsForCycle(id);
  const current = observations.length ? (await tx.query(`${projectionSql} WHERE a.active AND a.merged_into_id IS NULL
    AND itam.normalise_serial(a.serial_number)=ANY($1::text[])`, [[...new Set(observations.map(row => row.serial_normalised))]])).rows : [];
  const frozen = new Map<string, RegisterAssetProjection[]>(), live = new Map<string, RegisterAssetProjection[]>();
  for (const [rows, map] of [[population, frozen], [current, live]] as const) for (const row of rows) {
    if (row.serial_normalised) map.set(row.serial_normalised, [...(map.get(row.serial_normalised) ?? []), projection(row)]);
  }
  const matchesLocation = (asset: RegisterAssetProjection, observed: string) => asset.location_code.startsWith('city:')
    ? asset.location_code.slice(5) === city(header.scope.asset_filter.site_cities[observed]) : asset.location_code === observed;
  const register: RegisterRead = { findInScopeAssets: async () => population.filter(row => row.eligible_for_accuracy).map(projection),
    findBySerial: async serial => frozen.get(serial) ?? live.get(serial) ?? [], matchesLocation };
  const walks = (await tx.query('SELECT * FROM itam.reconciliation_walk_event WHERE cycle_id=$1 ORDER BY recorded_at,event_id', [id])).rows;
  const completed = new Set(walks.filter(row => row.event_kind === 'completed').map(row => row.location_id));
  return { header, db, dictionary, population, observations, register, walks,
    walksComplete: header.scope.sites.every((site: string) => completed.has(site)), completed };
}
async function policy(reader: ReadCoveragePolicy, tx: Queryable, decisionAt: Date): Promise<PublishedCoveragePolicy | null> {
  const value = await reader(tx, decisionAt);
  if (value && (typeof value.version_id !== 'string' || !value.version_id.trim() || !Number.isFinite(value.minimum_coverage_percent)
    || value.minimum_coverage_percent < 0 || value.minimum_coverage_percent > 100)) return refuse('ReconciliationCoveragePolicyInvalid',422);
  return value;
}

type ScanCommand = Extract<ReconciliationCommand,{operation:'scan'}>;
/** Shared read-only scan gates: preview and the single-item writer use the same facts. */
async function scanFacts(tx: Queryable, actor: string, command: ScanCommand, s: Awaited<ReturnType<typeof state>>, now: Date): Promise<RegisterRead> {
  const header=s.header;
  if(header.closed_at)return refuse('ReconciliationCycleClosed',409);
  if(!header.scope.sites.includes(command.location_id))return refuse('ReconciliationSiteOutsideCycle',422);
  if(!header.scope.asset_filter.scanner_person_ids.includes(actor))return refuse('ReconciliationScannerNotAssigned',403);
  if(!s.walks.some(row=>row.location_id===command.location_id&&row.event_kind==='started')||s.completed.has(command.location_id))return refuse('ReconciliationWalkNotOpen',409);
  if(Date.parse(command.observed_at)>now.getTime()||Date.parse(command.observed_at)<new Date(header.window_start).getTime()
    ||Date.parse(command.observed_at)>new Date(header.window_end).getTime())return refuse('ReconciliationObservationTimeRefused',400);
  if(command.custodian_person_id!==null&&(await tx.query('SELECT person_id FROM itam.people_employee WHERE person_id=$1',[command.custodian_person_id])).rows.length!==1)
    return refuse('ReconciliationHolderUnavailable',422);
  const matches=(await tx.query(`${projectionSql} WHERE a.active AND a.merged_into_id IS NULL AND itam.normalise_serial(a.serial_number)=$1`,[command.serial_number])).rows;
  for(const row of matches) await lock(tx,'portal-custody',row.asset_id);
  await access(tx,actor,true);
  const current=(await tx.query(`${projectionSql} WHERE a.active AND a.merged_into_id IS NULL AND itam.normalise_serial(a.serial_number)=$1`,[command.serial_number])).rows;
  const scoped=s.population.filter(row=>row.serial_normalised===command.serial_number);
  return {...s.register,findBySerial:async()=> (scoped.length?scoped:current).map(projection)};
}

export async function previewReconciliationScan(db: DbHandle, input: unknown, actor: string) {
  const command=parseReconciliationCommand(input);
  if(command.operation!=='scan')return refuse('ReconciliationScanRequired');
  return db.transaction(async tx=>{
    await lock(tx,'reconciliation-operation',command.idempotency_key);await access(tx,actor,true);
    const prior=(await tx.query(`SELECT actor_person_id,request_payload=$2::jsonb AS matches,receipt
      FROM itam.reconciliation_operation WHERE operation_id=$1`,[command.idempotency_key,JSON.stringify(command)])).rows[0];
    if(prior) {
      if(prior.actor_person_id!==actor||!prior.matches)return refuse('ReconciliationIdempotencyConflict',409);
      return {unchanged:true,before:prior.receipt,after:prior.receipt};
    }
    await lock(tx,'reconciliation-cycle',command.cycle_id);await access(tx,actor,true);
    const s=await state(tx,command.cycle_id),now=new Date((await tx.query('SELECT clock_timestamp() AS now')).rows[0].now);
    const register=await scanFacts(tx,actor,command,s,now);
    return {unchanged:false,before:{register_matches:await register.findBySerial(command.serial_number)},
      after:{cycle_id:command.cycle_id,location_id:command.location_id,serial_number:command.serial_number,
        custodian_person_id:command.custodian_person_id,observed_at:command.observed_at,physically_present:true,custodian_checked:true}};
  });
}

export function createReconciliationPortal(db: DbHandle, readCoveragePolicy: ReadCoveragePolicy = async () => null) {
  async function detail(tx: Queryable, id: string, actor: string): Promise<Row> {
    const canWrite = await access(tx,actor); const s = await state(tx,id);
    const decisionAt = new Date((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now);
    const floor = await policy(readCoveragePolicy,tx,decisionAt);
    const counts = await summariseCycle({ db:s.db,register:s.register,discrepancyCodeTable:s.dictionary.table },id);
    const events = await s.db.listDiscrepancyEventsForCycle(id), resolved = new Set(events.filter(row => row.event_kind==='resolved').map(row=>row.resolves_discrepancy_event_id));
    const report = await s.db.findLatestAccuracyReportForCycle(id);
    const latest = (await tx.query('SELECT max(recorded_at) AS at FROM itam.reconciliation_operation WHERE cycle_id=$1',[id])).rows[0]?.at;
    const reportReceipt = report ? (await tx.query(`SELECT receipt->>'policy_version_id' AS version_id FROM itam.reconciliation_operation
      WHERE cycle_id=$1 AND receipt->>'report_id'=$2 LIMIT 1`,[id,report.report_id])).rows[0] : null;
    const stale = report && latest && Date.parse(instant(latest)) > report.computed_at.getTime();
    const publication = !floor ? 'policy_unavailable' : !report ? 'not_computed' : stale || reportReceipt?.version_id!==floor.version_id ? 'stale' : 'published';
    // A positive sighting in a later cycle is new evidence. The original Missing row is never resolved or erased.
    const findings = (await tx.query(`SELECT DISTINCT ON(d.discrepancy_event_id) d.discrepancy_event_id,
      o.observation_id,o.cycle_id,o.location_code,o.custodian_person_id,o.observed_at,p.actor_person_id,c.closed_at
      FROM itam.reconciliation_discrepancy_event d
      JOIN itam.reconciliation_population f ON f.asset_id=d.asset_id AND f.cycle_id<>d.cycle_id
      JOIN itam.reconciliation_observation o ON o.cycle_id=f.cycle_id AND o.serial_normalised=f.serial_normalised
        AND o.observation_kind='scan' AND o.observed_at>d.event_at
        AND (SELECT count(*) FROM itam.reconciliation_population unique_asset
          WHERE unique_asset.cycle_id=f.cycle_id AND unique_asset.serial_normalised=f.serial_normalised)=1
      JOIN itam.reconciliation_operation p ON p.cycle_id=o.cycle_id AND p.operation_kind='scan'
        AND p.receipt->>'observation_id'=o.observation_id::text AND p.request_payload->>'physically_present'='true'
      LEFT JOIN itam.reconciliation_cycle_closure c ON c.cycle_id=o.cycle_id
      WHERE d.cycle_id=$1 AND d.event_kind='raised' AND d.discrepancy_type_code=10
      ORDER BY d.discrepancy_event_id,o.observed_at DESC,o.recorded_at DESC,o.observation_id`,[id])).rows;
    const laterFindings = new Map(findings.map(row=>[row.discrepancy_event_id,{observation_id:row.observation_id,cycle_id:row.cycle_id,
      location_id:row.location_code,custodian_person_id:row.custodian_person_id,observed_at:instant(row.observed_at),
      scanner_person_id:row.actor_person_id,cycle_closed_at:row.closed_at?instant(row.closed_at):null}]));
    const scanner = canWrite && s.header.scope.asset_filter.scanner_person_ids.includes(actor);
    const mayCompute = canWrite && floor !== null && counts.in_scope_count > 0;
    return { cycle_id:id,scope:s.header.scope,window_start:instant(s.header.window_start),window_end:instant(s.header.window_end),
      opened_at:instant(s.header.opened_at),opened_by_person_id:s.header.opened_by_actor_id,closed_at:s.header.closed_at ? instant(s.header.closed_at):null,
      checklist_count:s.population.length,excluded_from_accuracy:s.population.filter(row=>!row.eligible_for_accuracy).length,
      matched_count:counts.matched_count,in_scope_count:counts.in_scope_count,covered_count:counts.covered_count,
      coverage_percent:counts.in_scope_count ? counts.covered_count/counts.in_scope_count*100:null,
      allowed_operations:[...(mayCompute?['compute']:[]),...(mayCompute&&!s.header.closed_at&&s.walksComplete?['close']:[])],
      publication_blockers:!floor?['ReconciliationCoveragePolicyUnavailable']:!counts.in_scope_count?['ReconciliationAccuracyPopulationEmpty']:[],
      accuracy:{status:publication,policy:floor,accuracy_percent:publication==='published' ? accuracyPercent(report!.matched_count,report!.in_scope_count):null,
        report_id:report?.report_id??null,computed_at:report ? instant(report.computed_at):null},
      walks:s.header.scope.sites.map((site:string)=>{const started=s.walks.some(row=>row.location_id===site&&row.event_kind==='started');return {
        location_id:site,name:s.header.scope.asset_filter.site_names[site],started,completed:s.completed.has(site),
        observations:started?s.observations.filter(row=>row.location_code===site).length:null,
        allowed_operations:!scanner||s.header.closed_at||s.completed.has(site)?[]:started?['scan','walk_complete']:['walk_start'] };}),
      population:s.population.map(row=>({...row,evidence_at:row.evidence_at?instant(row.evidence_at):null})),
      observation_count:s.observations.length,observations_truncated:s.observations.length>100,
      observations:s.observations.slice(-100).map(row=>({...row,observed_at:instant(row.observed_at),recorded_at:instant(row.recorded_at)})),
      discrepancies:events.filter(row=>row.event_kind==='raised').map(row=>({...row,discrepancy_type_alias:s.dictionary.aliases.get(row.discrepancy_type_code!),
        resolved:resolved.has(row.discrepancy_event_id),can_resolve:canWrite&&![10,40,50].includes(row.discrepancy_type_code!)&&!resolved.has(row.discrepancy_event_id),
        later_finding:laterFindings.get(row.discrepancy_event_id)??null,
        follow_up_status:row.discrepancy_type_code===10?(laterFindings.has(row.discrepancy_event_id)?'seen_in_later_cycle':'awaiting_physical_finding'):null,
        event_at:instant(row.event_at),recorded_at:instant(row.recorded_at)})) };
  }
  return {
    async options(actor:string):Promise<Row> {
      return db.transaction(async tx=>{
        const canWrite=await access(tx,actor);
        const sites=(await tx.query('SELECT location_id,name,city FROM itam.asset_location WHERE active ORDER BY name,location_id')).rows;
        const scanners=(await tx.query(`SELECT p.person_id,p.first_name,p.last_name,p.company_email FROM itam.people_employee p
          WHERE p.status='active' AND (p.date_of_exit IS NULL OR p.date_of_exit>=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
          AND EXISTS(SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.role_code=10 AND r.revoked_at IS NULL)
          ORDER BY p.first_name,p.last_name,p.person_id`)).rows;
        return {sites,scanners,allowed_operations:canWrite?['open']:[]};
      });
    },
    async detail(id:string,actor:string):Promise<Row> { uuid(id); return db.transaction(tx=>detail(tx,id,actor)); },
    async observations(id:string,query:Readonly<{limit?:number;after?:string}>,actor:string):Promise<{rows:Row[];next_cursor:string|null}> {
      uuid(id);const limit=query.limit??50,after=query.after===undefined?null:uuid(query.after);
      if(!Number.isInteger(limit)||limit<1||limit>100)return refuse();
      return db.transaction(async tx=>{
        await access(tx,actor);await cycle(tx,id);
        const rows=(await tx.query(`SELECT o.*,p.actor_person_id AS scanner_person_id FROM itam.reconciliation_observation o
          LEFT JOIN itam.reconciliation_operation p ON p.operation_kind='scan' AND p.receipt->>'observation_id'=o.observation_id::text
          WHERE o.cycle_id=$1 AND ($2::uuid IS NULL OR o.observation_id>$2) ORDER BY o.observation_id LIMIT $3`,[id,after,limit+1])).rows;
        return {rows:rows.slice(0,limit).map(row=>({...row,observed_at:instant(row.observed_at),recorded_at:instant(row.recorded_at)})),
          next_cursor:rows.length>limit?rows[limit-1]!.observation_id:null};
      });
    },
    async list(query:Readonly<{limit?:number;after?:string}>,actor:string):Promise<{rows:Row[];next_cursor:string|null}> {
      const limit=query.limit??25, after=query.after===undefined?null:uuid(query.after);
      if(!Number.isInteger(limit)||limit<1||limit>100) return refuse();
      return db.transaction(async tx=>{
        await access(tx,actor);
        const ids=(await tx.query(`SELECT cycle_id FROM itam.reconciliation_cycle WHERE scope->'asset_filter'->>'schema_version'='1'
          AND ($1::uuid IS NULL OR cycle_id>$1) ORDER BY cycle_id LIMIT $2`,[after,limit+1])).rows;
        const rows=[];for(const row of ids.slice(0,limit)) { const data=await detail(tx,row.cycle_id,actor);
          const {population,observations,discrepancies,...summary}=data;rows.push({...summary,open_discrepancy_count:discrepancies.filter((d:Row)=>!d.resolved).length}); }
        return {rows,next_cursor:ids.length>limit?ids[limit-1]!.cycle_id:null};
      });
    },
    async execute(input:unknown,actor:string):Promise<ReconciliationReceipt> {
      const command=parseReconciliationCommand(input);
      return db.transaction(async tx=>{
        await lock(tx,'reconciliation-operation',command.idempotency_key);await access(tx,actor,true);
        const prior=(await tx.query(`SELECT actor_person_id,request_payload=$2::jsonb AS matches,receipt
          FROM itam.reconciliation_operation WHERE operation_id=$1`,[command.idempotency_key,JSON.stringify(command)])).rows[0];
        if(prior) {if(prior.actor_person_id!==actor||!prior.matches)return refuse('ReconciliationIdempotencyConflict',409);return prior.receipt;}
        let now=new Date((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now);
        const receipt: { -readonly [K in keyof ReconciliationReceipt]: ReconciliationReceipt[K] } = { idempotency_key:command.idempotency_key,
          operation:command.operation,cycle_id:'',audit_event_id:'',observation_id:null,discrepancy_event_ids:[],report_id:null,policy_version_id:null,closed_at:null };
        if(command.operation==='open') {
          const sites=(await tx.query('SELECT location_id,name,city FROM itam.asset_location WHERE active AND location_id=ANY($1::uuid[])',[command.site_ids])).rows;
          if(sites.length!==command.site_ids.length) return refuse('ReconciliationSiteUnavailable',422);
          for(const scanner of command.scanner_person_ids) await access(tx,scanner,true);
          // A single statement freezes actual register/HR facts, including their source movement.
          const members=(await tx.query(`${projectionSql} WHERE a.active AND a.merged_into_id IS NULL AND a.asset_id=ANY($1::uuid[]) ORDER BY a.asset_id`,[command.asset_ids])).rows;
          if(members.length!==command.asset_ids.length) return refuse('ReconciliationAssetUnavailable',422);
          if(members.some(row=>row.location_id!==null&&!command.site_ids.includes(row.location_id))) return refuse('ReconciliationAssetOutsideSites',422);
          const ref=await openCycle(createReconciliationTxAdapter(tx),{actor,opened_at:now,window_start:new Date(command.window_start),window_end:new Date(command.window_end),
            scope:{sites:command.site_ids,asset_filter:{schema_version:1,asset_ids:command.asset_ids,scanner_person_ids:command.scanner_person_ids,
              site_names:Object.fromEntries(sites.map(row=>[row.location_id,row.name])),site_cities:Object.fromEntries(sites.map(row=>[row.location_id,row.city]))}}});
          receipt.cycle_id=ref.cycle_id;
          for(const member of members) await tx.query(`INSERT INTO itam.reconciliation_population(cycle_id,asset_id,serial_normalised,expected_movement_id,
            state_code,location_id,expected_city,custodian_person_id,eligible_for_accuracy,exclusion_reason,evidence_at)
            VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,[ref.cycle_id,member.asset_id,member.serial_normalised,member.expected_movement_id,
              member.state_code,member.location_id,member.expected_city,member.custodian_person_id,member.exclusion_reason===null,member.exclusion_reason,member.evidence_at]);
        } else {
          receipt.cycle_id=command.cycle_id;await lock(tx,'reconciliation-cycle',command.cycle_id);await access(tx,actor,true);
          now=new Date((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now);
          const s=await state(tx,command.cycle_id), header=s.header;
          if(header.closed_at&&!['resolve','compute'].includes(command.operation))return refuse('ReconciliationCycleClosed',409);
          if(['scan','walk_start','walk_complete'].includes(command.operation)) {
            const c=command as Extract<ReconciliationCommand,{location_id:string}>;
            if(!header.scope.sites.includes(c.location_id))return refuse('ReconciliationSiteOutsideCycle',422);
            if(!header.scope.asset_filter.scanner_person_ids.includes(actor))return refuse('ReconciliationScannerNotAssigned',403);
            const started=s.walks.some(row=>row.location_id===c.location_id&&row.event_kind==='started');
            if(command.operation==='walk_start'||command.operation==='walk_complete') {
              if(command.operation==='walk_start'?started:!started||s.completed.has(c.location_id))return refuse('ReconciliationWalkStateConflict',409);
              await tx.query('INSERT INTO itam.reconciliation_walk_event(event_id,cycle_id,location_id,event_kind,actor_person_id,recorded_at) VALUES($1,$2,$3,$4,$5,$6)',
                [randomUUID(),command.cycle_id,c.location_id,command.operation==='walk_start'?'started':'completed',actor,now]);
              if(command.operation==='walk_complete'&&header.scope.sites.every((site:string)=>site===c.location_id||s.completed.has(site))) {
                const counts=await summariseCycle({db:s.db,register:s.register,discrepancyCodeTable:s.dictionary.table},command.cycle_id,now,true);
                receipt.discrepancy_event_ids=counts.missing_discrepancies_raised.map(row=>row.discrepancy_event_id);
              }
            } else if(command.operation==='scan') {
              const register=await scanFacts(tx,actor,command,s,now);
              const recorded=await recordObservation({db:s.db,register,discrepancyCodeTable:s.dictionary.table},{cycle_id:command.cycle_id,
                observation_kind:'scan',serial_normalised:command.serial_number,location_code:command.location_id,custodian_person_id:command.custodian_person_id,
                observed_at:new Date(command.observed_at),recorded_at:now,idempotency_key:command.idempotency_key,custodian_checked:true});
              receipt.observation_id=recorded.observation.observation_id;receipt.discrepancy_event_ids=recorded.discrepancies_raised.map(row=>row.discrepancy_event_id);
            }
          } else if(command.operation==='resolve') {
            const raised=(await s.db.listDiscrepancyEventsForCycle(command.cycle_id)).find(row=>row.discrepancy_event_id===command.discrepancy_event_id&&row.event_kind==='raised');
            if(!raised)return refuse('ReconciliationDiscrepancyNotFound',404);
            if([10,40,50].includes(raised.discrepancy_type_code!))return refuse(raised.discrepancy_type_code===10?'ReconciliationMissingCannotClose':'RegistryIdentityCorrectionRequired',422);
            if((await tx.query("SELECT 1 FROM itam.reconciliation_discrepancy_event WHERE event_kind='resolved' AND resolves_discrepancy_event_id=$1",[raised.discrepancy_event_id])).rows.length)
              return refuse('ReconciliationDiscrepancyAlreadyResolved',409);
            const observation=s.observations.find(row=>row.observation_id===raised.observation_id);
            const movement=(await tx.query('SELECT * FROM itam.movement WHERE movement_id=$1',[command.movement_id])).rows[0];
            if(!movement||!observation||movement.origin_system_code===40||movement.to_state_code===170||Date.parse(instant(movement.recorded_at))<raised.recorded_at.getTime())
              return refuse('ReconciliationCorrectingMovementRequired',422);
            await lock(tx,'portal-custody',movement.asset_id);await access(tx,actor,true);
            const actual=(await tx.query(`${projectionSql} WHERE a.asset_id=$1 AND a.active AND a.merged_into_id IS NULL`,[movement.asset_id])).rows[0];
            if(!actual||actual.expected_movement_id!==command.movement_id||actual.exclusion_reason!==null||
              actual.serial_normalised!==observation.serial_normalised||(raised.asset_id!==null&&raised.asset_id!==actual.asset_id)||
              !s.register.matchesLocation!(projection(actual),observation.location_code)||actual.custodian_person_id!==observation.custodian_person_id)
              return refuse('ReconciliationMovementDoesNotFixObservation',422);
            const eventId=randomUUID();await s.db.insertDiscrepancyEvent({discrepancy_event_id:eventId,cycle_id:command.cycle_id,event_kind:'resolved',
              observation_id:observation.observation_id,asset_id:actual.asset_id,discrepancy_type_code:null,resolves_discrepancy_event_id:raised.discrepancy_event_id,
              resolved_by_movement_id:command.movement_id,event_at:now,recorded_at:now});receipt.discrepancy_event_ids=[eventId];
          } else {
            if(command.operation==='close'&&!s.walksComplete)return refuse('ReconciliationWalksIncomplete',422);
            const published=await policy(readCoveragePolicy,tx,now);if(!published)return refuse('ReconciliationCoveragePolicyUnavailable',422);
            if(!s.population.some(row=>row.eligible_for_accuracy))return refuse('ReconciliationAccuracyPopulationEmpty',422);
            const computed=await computeAccuracy({db:s.db,register:s.register,discrepancyCodeTable:s.dictionary.table,
              coveragePolicy:{minimumCoveragePercent:()=>published.minimum_coverage_percent},raiseMissing:s.walksComplete},command.cycle_id,now);
            receipt.report_id=computed.report.report_id;receipt.policy_version_id=published.version_id;
            receipt.discrepancy_event_ids=computed.missing_discrepancies_raised.map(row=>row.discrepancy_event_id);
            if(command.operation==='close'){await closeCycle(s.db,command.cycle_id,actor,now);receipt.closed_at=now.toISOString();}
          }
        }
        await access(tx,actor,true);
        receipt.audit_event_id=await recordAuditEvent(createAuditDb(tx),{kind:'human',person_id:actor},390,390,receipt.cycle_id,
          {after:{...receipt,reason:command.reason}},undefined,now.toISOString(),now);
        await tx.query(`INSERT INTO itam.reconciliation_operation(operation_id,cycle_id,operation_kind,actor_person_id,request_payload,receipt,audit_event_id,recorded_at)
          VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8)`,[command.idempotency_key,receipt.cycle_id,command.operation,actor,JSON.stringify(command),JSON.stringify(receipt),receipt.audit_event_id,now]);
        return receipt;
      });
    },
  };
}
