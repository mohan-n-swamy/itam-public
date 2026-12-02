import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { createFinanceFactsTxAdapter, WARRANTY_VERDICT_CODE } from '../db/adapters/money-adapters.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { appendServiceEvent, authorizeRepairAfterWarrantyCheck, getCoverageAsOf, isInCoverageToday, recordWarrantyCheck,
  NoCheckPerformedRefusedError, UnknownCoverageRefusedError, type WarrantyVerdict } from './finance-facts.js';
import { recordAuditEvent } from './audit-log.js';
import { indiaDateFromInstant } from '../shared/india-time.js';

/** C67. The warranty verdict is derived from the coverage clocks, never typed. A repair cost is refused unless the
 * latest check made for that exact Repair sent20 event authorises it. Nothing here pays, approves, moves custody or sends. */
export class WarrantyRepairRefused extends Error {
  constructor(message: string, readonly status = 422) { super(message); }
}
function refuse(message: string, status = 422): never { throw new WarrantyRepairRefused(message, status); }
function text(value: unknown, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) return refuse('InvalidRepairInput', 400);
  return value.trim();
}
function uuid(value: unknown): string {
  const parsed = text(value, 36).toLowerCase();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(parsed)) return refuse('InvalidRepairIdentifier', 400);
  return parsed;
}
function fields(input: unknown, allowed: string[]): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !allowed.includes(key))) return refuse('InvalidRepairInput', 400);
  return input as Record<string, unknown>;
}
const absent = (value: unknown) => value === undefined || value === null;
export function parseWarrantyCheck(input: unknown) {
  const row = fields(input, ['idempotency_key', 'asset_id', 'repair_event_id', 'override_reason']);
  return { idempotency_key: uuid(row.idempotency_key), asset_id: uuid(row.asset_id),
    repair_event_id: absent(row.repair_event_id) ? null : uuid(row.repair_event_id),
    override_reason: absent(row.override_reason) ? null : text(row.override_reason, 2000) };
}
export function parseRepairCost(input: unknown) {
  const row = fields(input, ['idempotency_key', 'vendor_name', 'cost_paise', 'evidence_document_id']);
  // service_event.cost_paise is a PostgreSQL INTEGER: integer paise, zero allowed for a repair the vendor did free.
  if (typeof row.cost_paise !== 'number' || !Number.isInteger(row.cost_paise) || row.cost_paise < 0 || row.cost_paise > 2147483647) return refuse('InvalidRepairCost', 400);
  return { idempotency_key: uuid(row.idempotency_key), vendor_name: text(row.vendor_name, 500), cost_paise: row.cost_paise,
    evidence_document_id: uuid(row.evidence_document_id) };
}
/** The whole derivation: a clock in force is covered; current clocks with none in force is not covered; no clock at all is unknown. */
export function deriveVerdict(inForce: number, current: number): WarrantyVerdict {
  return inForce > 0 ? 'covered' : current > 0 ? 'not_covered' : 'unknown';
}
// Writes need IT role 10. Reads also admit Finance role 40, who answers for in-warranty repairs paid out of pocket.
async function identity(q: Queryable, actor: string, write = false) {
  const row = (await q.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1', [text(actor, 128)])).rows[0];
  if (!row?.company_email) return refuse('RepairAccessRefused', 403);
  let person;
  try { person = await activeEmployee(q, String(row.company_email).toLowerCase(), actor); }
  catch { return refuse('RepairIdentityUnavailable', 403); }
  if (!person.roles.includes(10) && (write || !person.roles.includes(40))) return refuse('RepairOperatorRequired', 403);
  return person;
}
async function lock(q: Queryable, key: string) { await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [key]); }
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const stamp = (value: Date | string) => new Date(value).toISOString();
const repairSql = `SELECT e.event_id AS repair_event_id,e.asset_id,e.event_at,e.vendor_name,e.description,e.actor_id AS sent_by_person_id,
  a.asset_tag,a.serial_number,a.model FROM itam.service_event e JOIN itam.asset a USING(asset_id)
  WHERE e.event_type_code=20 AND e.corrects_event_id IS NULL
  AND NOT EXISTS(SELECT 1 FROM itam.service_event r WHERE r.corrects_event_id=e.event_id)`;
const checkSql = `SELECT c.check_id,c.asset_id,c.checked_for_event_id AS repair_event_id,c.checked_at,c.verdict_code,
  COALESCE(c.coverage_in_force_codes,'{}') AS coverage_in_force_codes,c.actor_id AS actor_person_id,c.override_reason,
  c.override_actor_id AS override_actor_person_id,r.audit_event_id FROM itam.warranty_check c JOIN itam.warranty_check_receipt r USING(check_id)`;
const costSql = `SELECT record_id,asset_id,repair_event_id,check_id,vendor_name,cost_paise,currency,evidence_document_id,evidence_sha256,
  actor_person_id,service_event_id,audit_event_id,recorded_at FROM itam.repair_cost_record`;
type Row = Record<string, unknown>;
const checkView = (row: Row) => ({ ...row, verdict_code: Number(row.verdict_code), checked_at: stamp(row.checked_at as Date),
  coverage_in_force_codes: (row.coverage_in_force_codes as number[]).map(Number) });
const costView = (row: Row) => ({ ...row, cost_paise: Number(row.cost_paise), recorded_at: stamp(row.recorded_at as Date) });
const repairView = (row: Row) => ({ ...row, event_at: stamp(row.event_at as Date) });
async function coverageToday(q: Queryable, assetId: string) {
  // A JS Date drops microseconds: round up to the next millisecond so a clock recorded in this same millisecond is still read.
  const at = new Date((await q.query("SELECT date_trunc('milliseconds',clock_timestamp())+interval '1 millisecond' AS now")).rows[0].now), fin = createFinanceFactsTxAdapter(q);
  const today = await isInCoverageToday(fin, { asset_id: assetId, today: indiaDateFromInstant(at), now: at });
  return { inForce: today.coverages, current: await getCoverageAsOf(fin, { asset_id: assetId, as_of: at }) };
}
async function read(q: Queryable, repairEventId: string) {
  const repair = (await q.query(`${repairSql} AND e.event_id=$1`, [repairEventId])).rows[0];
  if (!repair) return refuse('RepairEventUnavailable', 404);
  const coverage = await coverageToday(q, repair.asset_id);
  const checks = (await q.query(`${checkSql} WHERE c.asset_id=$1 AND c.checked_for_event_id=$2 ORDER BY c.checked_at DESC,c.check_id DESC`, [repair.asset_id, repairEventId])).rows;
  const costs = (await q.query(`${costSql} WHERE repair_event_id=$1 ORDER BY recorded_at,record_id`, [repairEventId])).rows;
  return { ...repairView(repair), derived_verdict_code: WARRANTY_VERDICT_CODE[deriveVerdict(coverage.inForce.length, coverage.current.length)],
    coverage_today: coverage.current.map(row => ({ coverage_id: row.coverage_id, coverage_type_code: row.coverage_type_code, provider_name: row.provider_name,
      starts_on: row.starts_on, coverage_until: row.coverage_until, in_force: coverage.inForce.some(live => live.coverage_id === row.coverage_id) })),
    checks: checks.map(checkView), costs: costs.map(costView) };
}
export function createWarrantyRepairs(db: DbHandle) {
  return {
    async read(repairEventId: string, actor: string) {
      const id = uuid(repairEventId);
      return db.transaction(async q => { await identity(q, actor); return read(q, id); });
    },
    async list(actor: string, input: unknown = {}) {
      const row = fields(input, ['limit', 'before']);
      const limit = row.limit === undefined ? 50 : row.limit;
      if (!Number.isInteger(limit) || Number(limit) < 1 || Number(limit) > 100) return refuse('InvalidRepairLimit', 400);
      const before = row.before === undefined ? null : uuid(row.before);
      return db.transaction(async q => {
        await identity(q, actor);
        if (before && !(await q.query(`${repairSql} AND e.event_id=$1`, [before])).rows.length) return refuse('InvalidRepairCursor', 400);
        // The cursor is compared inside PostgreSQL at full precision; no instant passes through a JS Date.
        const rows = (await q.query(`SELECT page.*,latest.verdict_code AS latest_verdict_code,latest.override_actor_id IS NOT NULL AS latest_overridden,
          (SELECT count(*)::int FROM itam.repair_cost_record k WHERE k.repair_event_id=page.repair_event_id) AS cost_count,
          (SELECT COALESCE(sum(k.cost_paise),0)::bigint FROM itam.repair_cost_record k WHERE k.repair_event_id=page.repair_event_id) AS cost_total_paise
          FROM (${repairSql} AND ($1::uuid IS NULL OR (e.event_at,e.event_id)<(SELECT b.event_at,b.event_id FROM itam.service_event b WHERE b.event_id=$1))
            ORDER BY e.event_at DESC,e.event_id DESC LIMIT $2) page
          LEFT JOIN LATERAL (SELECT c.verdict_code,c.override_actor_id FROM itam.warranty_check c WHERE c.asset_id=page.asset_id
            AND c.checked_for_event_id=page.repair_event_id ORDER BY c.checked_at DESC,c.check_id DESC LIMIT 1) latest ON true
          ORDER BY page.event_at DESC,page.repair_event_id DESC`, [before, Number(limit) + 1])).rows;
        return { repairs: rows.slice(0, Number(limit)).map(item => ({ ...repairView(item),
          latest_verdict_code: item.latest_verdict_code === null ? null : Number(item.latest_verdict_code),
          latest_overridden: item.latest_verdict_code === null ? null : item.latest_overridden === true,
          cost_count: Number(item.cost_count), cost_total_paise: Number(item.cost_total_paise) })),
          next_before: rows.length > Number(limit) ? rows[Number(limit) - 1].repair_event_id : null };
      });
    },
    async recordCheck(input: unknown, actor: string) {
      const command = parseWarrantyCheck(input);
      return db.transaction(async q => {
        await lock(q, 'itam.rbac.authority');
        await lock(q, `warranty-check:${command.idempotency_key}`);
        await identity(q, actor, true);
        const prior = (await q.query('SELECT check_id,actor_person_id,request_payload FROM itam.warranty_check_receipt WHERE idempotency_key=$1', [command.idempotency_key])).rows[0];
        if (prior) {
          if (prior.actor_person_id !== actor || !same(parseWarrantyCheck(prior.request_payload), command)) return refuse('RepairIdempotencyConflict', 409);
          return checkView((await q.query(`${checkSql} WHERE c.check_id=$1`, [prior.check_id])).rows[0]);
        }
        await lock(q, `warranty-repair:${command.asset_id}`);
        if (!(await q.query('SELECT 1 FROM itam.asset WHERE asset_id=$1', [command.asset_id])).rows.length) return refuse('RepairAssetUnavailable', 404);
        if (command.repair_event_id && !(await q.query(`${repairSql} AND e.event_id=$1 AND e.asset_id=$2`, [command.repair_event_id, command.asset_id])).rows.length)
          return refuse('RepairEventUnavailable', 404);
        const coverage = await coverageToday(q, command.asset_id), verdict = deriveVerdict(coverage.inForce.length, coverage.current.length);
        // An override pays despite coverage or answers an unknown. A not-covered repair is already payable and takes none.
        if (command.override_reason !== null && verdict === 'not_covered') return refuse('WarrantyOverrideNotApplicable');
        // Millisecond grain and strictly after this asset's previous check, so "latest" survives the JS Date round trip.
        const at = new Date((await q.query(`SELECT GREATEST(date_trunc('milliseconds',clock_timestamp()),
          COALESCE((SELECT max(checked_at) FROM itam.warranty_check WHERE asset_id=$1)+interval '1 millisecond','-infinity')) AS at`, [command.asset_id])).rows[0].at);
        const checkId = randomUUID();
        // M59 re-derives the verdict inside PostgreSQL; a clock recorded between this read and the insert is a retry, never a typed verdict.
        await recordWarrantyCheck(createFinanceFactsTxAdapter(q), { check_id: checkId, asset_id: command.asset_id, checked_at: at,
          checked_for_event_id: command.repair_event_id, coverage_in_force_codes: coverage.inForce.map(row => row.coverage_type_code),
          verdict_code: WARRANTY_VERDICT_CODE[verdict], verdict_alias: verdict, actor_id: actor,
          override_reason: command.override_reason, override_actor_id: command.override_reason === null ? null : actor })
          .catch(error => /WarrantyVerdictNotDerived/.test(String((error as Error)?.message)) ? refuse('WarrantyCoverageChanged', 409) : Promise.reject(error));
        const audit = await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: actor }, 670, 670, checkId,
          { after: { check_id: checkId, asset_id: command.asset_id, repair_event_id: command.repair_event_id, verdict_code: WARRANTY_VERDICT_CODE[verdict],
            coverage_ids_in_force: coverage.inForce.map(row => row.coverage_id), override_reason: command.override_reason } }, undefined, at.toISOString(), at);
        await q.query(`INSERT INTO itam.warranty_check_receipt(check_id,idempotency_key,actor_person_id,request_payload,audit_event_id,recorded_at)
          VALUES($1,$2,$3,$4,$5,$6)`, [checkId, command.idempotency_key, actor, command, audit, at]);
        return checkView((await q.query(`${checkSql} WHERE c.check_id=$1`, [checkId])).rows[0]);
      });
    },
    async recordCost(repairEventId: string, input: unknown, actor: string) {
      const id = uuid(repairEventId), command = parseRepairCost(input);
      return db.transaction(async q => {
        await lock(q, 'itam.rbac.authority');
        await lock(q, `repair-cost:${command.idempotency_key}`);
        await identity(q, actor, true);
        const prior = (await q.query('SELECT repair_event_id,actor_person_id,request_payload FROM itam.repair_cost_record WHERE idempotency_key=$1', [command.idempotency_key])).rows[0];
        if (prior) {
          if (prior.repair_event_id !== id || prior.actor_person_id !== actor || !same(parseRepairCost(prior.request_payload), command)) return refuse('RepairIdempotencyConflict', 409);
          return read(q, id);
        }
        const repair = (await q.query(`${repairSql} AND e.event_id=$1`, [id])).rows[0];
        if (!repair) return refuse('RepairEventUnavailable', 404);
        await lock(q, `warranty-repair:${repair.asset_id}`);
        const fin = createFinanceFactsTxAdapter(q);
        const check = await authorizeRepairAfterWarrantyCheck(fin, { asset_id: repair.asset_id, checked_for_event_id: id }).catch(error =>
          error instanceof NoCheckPerformedRefusedError ? refuse('NoWarrantyCheckPerformed')
            : error instanceof UnknownCoverageRefusedError ? refuse('WarrantyVerdictUnknown') : Promise.reject(error));
        // PRD:298 checks the cost against the clock before payment: a check whose verdict the clocks no longer derive authorises nothing.
        const coverage = await coverageToday(q, repair.asset_id);
        if (WARRANTY_VERDICT_CODE[deriveVerdict(coverage.inForce.length, coverage.current.length)] !== check.verdict_code) return refuse('WarrantyCheckStale');
        // The failure this exists to prevent: a vendor owed the repair free and it is paid anyway, silently.
        if (check.verdict_alias === 'covered' && command.cost_paise > 0 && check.override_actor_id === null) return refuse('CoveredRepairNeedsOverride');
        const proof = (await q.query(`SELECT b.sha256 FROM itam.document_blob b JOIN itam.document d USING(document_id)
          WHERE b.document_id=$1 AND d.document_type_code IN (10,60)
          AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=b.document_id AND t.entity_type_code=10 AND t.entity_id=$2)`, [command.evidence_document_id, repair.asset_id])).rows[0];
        if (!proof) return refuse('RepairCostEvidenceRequired');
        const at = new Date((await q.query('SELECT clock_timestamp() AS now')).rows[0].now), recordId = randomUUID(), eventId = randomUUID();
        const audit = await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: actor }, 671, 671, recordId,
          { after: { record_id: recordId, asset_id: repair.asset_id, repair_event_id: id, check_id: check.check_id, verdict_code: check.verdict_code,
            vendor_name: command.vendor_name, cost_paise: command.cost_paise, currency: 'INR', evidence_document_id: command.evidence_document_id,
            evidence_sha256: proof.sha256, service_event_id: eventId } }, undefined, at.toISOString(), at);
        await q.query(`INSERT INTO itam.repair_cost_record(record_id,idempotency_key,asset_id,repair_event_id,check_id,vendor_name,cost_paise,currency,
          evidence_document_id,evidence_sha256,actor_person_id,request_payload,service_event_id,audit_event_id,recorded_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,'INR',$8,$9,$10,$11,$12,$13,$14)`, [recordId, command.idempotency_key, repair.asset_id, id, check.check_id,
          command.vendor_name, command.cost_paise, command.evidence_document_id, proof.sha256, actor, command, eventId, audit, at]);
        await appendServiceEvent(fin, { event_id: eventId, asset_id: repair.asset_id, actor: { actor_kind: 'human', actor_id: actor },
          event_type_code: 670, event_at: at, recorded_at: at, vendor_name: command.vendor_name, cost_paise: BigInt(command.cost_paise), currency: 'INR',
          description: JSON.stringify({ repair_event_id: id, record_id: recordId, check_id: check.check_id, verdict_code: check.verdict_code }),
          ticket_id: null, document_id: command.evidence_document_id, corrects_event_id: null });
        return read(q, id);
      });
    },
  };
}
