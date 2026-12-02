import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { requestPortalTx } from '../db/adapters/door-adapters.js';
import { createFinanceFactsTxAdapter } from '../db/adapters/money-adapters.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { appendServiceEvent } from './finance-facts.js';
import { recordAuditEvent } from './audit-log.js';
import { isRequestOperator } from './request-workflow.js';
import { requestAssetOwnership } from './request-asset-ownership.js';
import { readLoanLinks } from '../db/adapters/custody-adapters.js';

export class FaultReportRefused extends Error {
  constructor(message: string, readonly status = 422) { super(message); }
}
function refuse(message: string, status = 422): never { throw new FaultReportRefused(message, status); }
function text(value: unknown, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) return refuse('InvalidFaultInput');
  return value.trim();
}
function uuid(value: unknown): string {
  const parsed = text(value, 36).toLowerCase();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(parsed)) return refuse('InvalidFaultIdentifier');
  return parsed;
}
function fields(input: unknown, allowed: string[]): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !allowed.includes(key))) return refuse('InvalidFaultInput');
  return input as Record<string, unknown>;
}
export function parseFaultCapture(input: unknown) {
  const row = fields(input, ['idempotency_key', 'asset_id', 'description']);
  return { idempotency_key: uuid(row.idempotency_key), asset_id: uuid(row.asset_id), description: text(row.description, 4000) };
}
export function parseFaultTicketLink(input: unknown) {
  const row = fields(input, ['idempotency_key', 'source_system', 'source_base_url', 'ticket_no', 'evidence_document_id']);
  if (row.source_system !== 'osticket') return refuse('UnsupportedTicketSource');
  let url: URL;
  try { url = new URL(text(row.source_base_url, 1000)); } catch { return refuse('InvalidTicketSource'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return refuse('InvalidTicketSource');
  return { idempotency_key: uuid(row.idempotency_key), source_system: 'osticket' as const,
    source_base_url: url.href.replace(/\/+$/, ''), ticket_no: text(row.ticket_no, 128), evidence_document_id: uuid(row.evidence_document_id) };
}
// Reads scope by isRequestOperator; linking needs IT role 10, the only role the document portal lets write Fault report80 evidence.
async function identity(q: Queryable, actor: string, linker = false) {
  const row = (await q.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1', [text(actor, 128)])).rows[0];
  if (!row?.company_email) return refuse('FaultAccessRefused', 403);
  let person;
  try { person = await activeEmployee(q, String(row.company_email).toLowerCase(), actor); }
  catch { return refuse('FaultIdentityUnavailable', 403); }
  if (linker && !person.roles.includes(10)) return refuse('FaultOperatorRequired', 403);
  return person;
}
async function lock(q: Queryable, key: string) { await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [key]); }
async function now(q: Queryable): Promise<Date> { return new Date((await q.query('SELECT clock_timestamp() AS now')).rows[0].now); }
async function event(q: Queryable, id: string, asset: string, actor: string, type: number, at: Date, description: string, ticket: string | null, document: string | null) {
  return appendServiceEvent(createFinanceFactsTxAdapter(q), { event_id: id, asset_id: asset,
    actor: { actor_kind: 'human', actor_id: actor }, event_type_code: type, event_at: at, recorded_at: at,
    vendor_name: null, cost_paise: null, currency: 'INR', description, ticket_id: ticket, document_id: document, corrects_event_id: null });
}
// Instants leave the service as ISO text; the browser parses them with the shared instant().
const iso = <T extends { recorded_at: Date | string }>(row: T) => ({ ...row, recorded_at: new Date(row.recorded_at).toISOString() });
const reportColumns = 'report_id,asset_id,reporter_person_id,description,asset_snapshot,service_event_id,audit_event_id,recorded_at';
async function read(q: Queryable, reportId: string, actor: string) {
  const person = await identity(q, actor);
  const report = (await q.query(`SELECT ${reportColumns} FROM itam.fault_report WHERE report_id=$1
    AND (reporter_person_id=$2 OR $3)`, [reportId, actor, isRequestOperator(person)])).rows[0];
  if (!report) return refuse('FaultReportUnavailable', 404);
  const links = (await q.query(`SELECT l.link_id,l.service_event_id,l.actor_person_id,l.recorded_at,l.evidence_sha256,
    t.source_system,t.source_base_url,t.ticket_no FROM itam.fault_ticket_link l
    JOIN itam.external_ticket_reference t USING(ticket_id) WHERE l.report_id=$1 ORDER BY l.recorded_at,l.link_id`, [reportId])).rows;
  return { ...iso(report), external_references: links.map(iso), external_submission_available: false, classification_available: false,
    ...await loanerView(q, report, isRequestOperator(person)) };
}
/** Fault-loaner linkage (prd.md:234, 298), operators only and read-only: where the faulted unit is in custody, every loan
 * issued naming this report, whether the unit has come back from repair or to stock while such a loan is still out, and
 * whether the loaner pool holds a unit in the reporter's HR city. Nothing here moves custody or sets a date. */
async function loanerView(q: Queryable, report: { report_id: string; asset_id: string; reporter_person_id: string }, operator: boolean) {
  if (!operator) return { loaner_view_available: false, asset_custody: null, linked_loans: [], swap_back_due: false, loaner_pool_in_reporter_city: null };
  const custody = (await q.query(`SELECT c.state_code,ca.alias AS state_alias,m.event_at FROM itam.asset_current_state c
    JOIN itam.movement m ON m.movement_id=c.as_of_movement_id JOIN itam.code_alias ca ON ca.vocabulary='custody_state' AND ca.code=c.state_code
    WHERE c.asset_id=$1`, [report.asset_id])).rows[0];
  const loans = await readLoanLinks(q, "m.attribute_delta->'custody_operation'->>'fault_report_id'=$1", report.report_id);
  // NULL when HR records no office city for the reporter: the missing input is named, never counted as zero stock.
  const pool = (await q.query(`SELECT CASE WHEN btrim(COALESCE(p.office_city,''))='' THEN NULL ELSE (SELECT count(*)::int FROM itam.asset a
      JOIN itam.asset_current_state c USING(asset_id) JOIN itam.asset_location l ON l.location_id=c.custodian_location_id AND l.active
      WHERE a.active AND a.merged_into_id IS NULL AND a.person_issuable AND c.state_code=140 AND lower(btrim(l.city))=lower(btrim(p.office_city))) END AS units
    FROM itam.people_employee p WHERE p.person_id=$1`, [report.reporter_person_id])).rows[0];
  return { loaner_view_available: true,
    asset_custody: custody ? { state_code: Number(custody.state_code), state_alias: String(custody.state_alias), movement_at: custody.event_at ? new Date(custody.event_at).toISOString() : null } : null,
    linked_loans: loans, swap_back_due: loans.some(loan => loan.swap_back_due), loaner_pool_in_reporter_city: pool?.units ?? null };
}
export function createFaultReports(db: DbHandle) {
  return {
    async capture(input: unknown, actor: string) {
      const command = parseFaultCapture(input);
      return db.transaction(async q => {
        await lock(q, `fault-capture:${command.idempotency_key}`);
        await identity(q, actor);
        const prior = (await q.query('SELECT report_id,reporter_person_id,request_payload FROM itam.fault_report WHERE idempotency_key=$1', [command.idempotency_key])).rows[0];
        if (prior) {
          if (prior.reporter_person_id !== actor || JSON.stringify(parseFaultCapture(prior.request_payload)) !== JSON.stringify(command)) return refuse('FaultIdempotencyConflict', 409);
          return read(q, prior.report_id, actor);
        }
        const asset = await requestPortalTx(q).getOwnedAssetSnapshot!(command.asset_id, actor);
        if (!asset) return refuse('FaultAssetNotHeld', 403);
        await identity(q, actor);
        const reportId = randomUUID(), eventId = randomUUID(), at = await now(q);
        // Deliberately redact procurement/financial register fields from employee report reads.
        const snapshot = Object.fromEntries(Object.entries(asset).filter(([key]) =>
          ['asset_id','asset_tag','serial_number','asset_class_code','model','cpu','ram','disk','os','config_source_code','config_captured_at'].includes(key)));
        await event(q, eventId, command.asset_id, actor, 50, at, JSON.stringify({ local_report_id: reportId, description: command.description }), null, null);
        const audit = await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: actor }, 600, 600, reportId,
          { after: { report_id: reportId, asset_id: command.asset_id, service_event_id: eventId } }, undefined, at.toISOString(), at);
        await q.query(`INSERT INTO itam.fault_report(report_id,idempotency_key,asset_id,reporter_person_id,description,asset_snapshot,request_payload,service_event_id,audit_event_id,recorded_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, [reportId, command.idempotency_key, command.asset_id, actor, command.description, snapshot, command, eventId, audit, at]);
        return read(q, reportId, actor);
      });
    },
    /** The capture predicate itself: active own laptop/desktop. The screen never offers a unit capture would refuse. */
    async reportableAssets(actor: string) {
      return db.transaction(async q => {
        await identity(q, actor);
        const assets = (await q.query(`SELECT a.asset_id,a.asset_tag,a.serial_number,a.asset_class_code,a.model FROM itam.asset a
          WHERE a.active AND a.asset_class_code IN (10,30) AND ${requestAssetOwnership('a.asset_id', '$1')} ORDER BY a.asset_id LIMIT 100`, [actor])).rows;
        return { assets };
      });
    },
    async read(reportId: string, actor: string) { return db.transaction(q => read(q, uuid(reportId), actor)); },
    async list(actor: string, input: unknown = {}) {
      const row = fields(input, ['limit', 'before', 'own']);
      const limit = row.limit === undefined ? 50 : row.limit;
      if (!Number.isInteger(limit) || Number(limit) < 1 || Number(limit) > 100) return refuse('InvalidFaultLimit');
      if (row.own !== undefined && typeof row.own !== 'boolean') return refuse('InvalidFaultInput');
      const before = row.before === undefined ? null : uuid(row.before);
      return db.transaction(async q => {
        const person = await identity(q, actor), operator = isRequestOperator(person) && row.own !== true;
        if (before && !(await q.query('SELECT report_id FROM itam.fault_report WHERE report_id=$1 AND (reporter_person_id=$2 OR $3)', [before, actor, operator])).rows.length) return refuse('InvalidFaultCursor');
        const rows = (await q.query(`SELECT ${reportColumns} FROM itam.fault_report WHERE (reporter_person_id=$1 OR $2)
          AND ($3::uuid IS NULL OR (recorded_at,report_id)<(SELECT recorded_at,report_id FROM itam.fault_report WHERE report_id=$3))
          ORDER BY recorded_at DESC,report_id DESC LIMIT $4`, [actor, operator, before, Number(limit) + 1])).rows;
        return { reports: rows.slice(0, Number(limit)).map(iso), next_before: rows.length > Number(limit) ? rows[Number(limit)-1].report_id : null,
          external_submission_available: false, classification_available: false };
      });
    },
    async linkExternal(reportId: string, input: unknown, actor: string) {
      const id = uuid(reportId), command = parseFaultTicketLink(input);
      return db.transaction(async q => {
        await lock(q, 'itam.rbac.authority');
        await lock(q, `fault-link:${command.idempotency_key}`);
        await identity(q, actor, true);
        const prior = (await q.query('SELECT report_id,actor_person_id,request_payload FROM itam.fault_ticket_link WHERE idempotency_key=$1', [command.idempotency_key])).rows[0];
        if (prior) {
          if (prior.report_id !== id || prior.actor_person_id !== actor || JSON.stringify(parseFaultTicketLink(prior.request_payload)) !== JSON.stringify(command)) return refuse('FaultIdempotencyConflict', 409);
          return read(q, id, actor);
        }
        const report = await read(q, id, actor);
        await lock(q, `fault-source:${command.source_system}:${command.source_base_url}:${command.ticket_no}`);
        await identity(q, actor, true);
        const proof = (await q.query(`SELECT b.sha256 FROM itam.document_blob b JOIN itam.document d USING(document_id)
          WHERE b.document_id=$1 AND d.document_type_code=40 AND NOT d.is_financial
          AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=b.document_id AND t.entity_type_code=80 AND t.entity_id=$2)`, [command.evidence_document_id, id])).rows[0];
        if (!proof) return refuse('FaultTicketEvidenceRequired');
        const at = await now(q);
        let ticket = (await q.query('SELECT ticket_id FROM itam.external_ticket_reference WHERE source_system=$1 AND source_base_url=$2 AND ticket_no=$3', [command.source_system, command.source_base_url, command.ticket_no])).rows[0]?.ticket_id;
        if (!ticket) {
          ticket = randomUUID();
          await q.query('INSERT INTO itam.external_ticket_reference(ticket_id,source_system,source_base_url,ticket_no,recorded_at) VALUES($1,$2,$3,$4,$5)', [ticket, command.source_system, command.source_base_url, command.ticket_no, at]);
        }
        if ((await q.query('SELECT link_id FROM itam.fault_ticket_link WHERE report_id=$1 AND ticket_id=$2', [id, ticket])).rows.length) return refuse('FaultTicketAlreadyLinked', 409);
        const linkId = randomUUID(), eventId = randomUUID();
        const audit = await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: actor }, 610, 610, linkId,
          { after: { report_id: id, ticket_id: ticket, evidence_document_id: command.evidence_document_id, evidence_sha256: proof.sha256 } }, undefined, at.toISOString(), at);
        await q.query(`INSERT INTO itam.fault_ticket_link(link_id,idempotency_key,report_id,ticket_id,actor_person_id,evidence_document_id,evidence_sha256,request_payload,service_event_id,audit_event_id,recorded_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`, [linkId, command.idempotency_key, id, ticket, actor, command.evidence_document_id, proof.sha256, command, eventId, audit, at]);
        await event(q, eventId, report.asset_id, actor, 60, at, JSON.stringify({ local_report_id: id, link_id: linkId, evidence_sha256: proof.sha256 }), ticket, command.evidence_document_id);
        return read(q, id, actor);
      });
    },
  };
}
