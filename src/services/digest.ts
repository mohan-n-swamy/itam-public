// C76: the two standing digests, rendered and recorded. No sender exists, so nothing here sends, queues or names a
// recipient. Every figure comes from a report reader; a line no reader returns is a stated omission, never SQL here.
import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { recordAuditEvent } from './audit-log.js';
import { createLiveReader, ReportRefusedError } from './report-portal.js';
import { FINANCE_REPORT_READERS } from './report-finance-readers.js';
import type { ReportCode, ReportFigure, ReportReader, ReportResult } from './report-engine.js';
import { formatMoney } from '../shared/money.js';
import { indiaDateFromInstant } from '../shared/india-time.js';
import { renderMonthlyMoneyDigest, renderWeeklyOperationsDigest, type DigestMoney, type MessageRef } from './notification.js';

export class DigestRefused extends Error {
  constructor(message: string, readonly status = 422) { super(message); }
}
function refuse(message: string, status = 422): never { throw new DigestRefused(message, status); }

export const DIGEST_WEEKLY = 10, DIGEST_MONTHLY = 20, DIGEST_RENDERED = 6610, DIGEST_FAILED = 6690;
export type DigestKind = typeof DIGEST_WEEKLY | typeof DIGEST_MONTHLY;
const SERVICE = { kind: 'service', service_identity: 'digest-engine' } as const;
const HISTORY_READERS = [10, 70];
export const DIGEST_SLICE = 'All cities, locations and departments; no filter applied';
const NO_READER_IDENTITY = 'this reader demands a human role and the digest has no reader identity; the job never reads as a person it did not authenticate.';
const SHOWN = 8;

type Line = Readonly<{ field: string; reports: readonly ReportCode[]; missing_reader?: string }>;
const LINES: Record<DigestKind, readonly Line[]> = {
  [DIGEST_WEEKLY]: [
    { field: 'breaching_queues_summary', reports: ['R18'] },
    { field: 'loaners_out_by_city', reports: [], missing_reader: 'No report reader returns loaners out by city. Overdue loaners are counted by queue in the breaching line (R18).' },
    { field: 'exits_and_recoveries', reports: ['R22'] },
    { field: 'sync_health_summary', reports: [], missing_reader: 'No report reader returns sync health. S23 integrations and sync health holds it behind auth.' },
    { field: 'deployable_stock_by_city', reports: ['R2'] },
    { field: 'requests_stuck_awaiting_approver', reports: ['R19'] },
  ],
  [DIGEST_MONTHLY]: [
    { field: 'holdings_by_class_and_product', reports: ['R1', 'R21'] },
    { field: 'run_rate_vs_prior_month', reports: ['R5'] },
    { field: 'budget_position', reports: ['R16'] },
    { field: 'orphan_spend', reports: ['R9'] },
    { field: 'undeployed_capital_in_store_new', reports: ['R10'] },
    { field: 'ageing_and_obsolescence', reports: ['R12', 'R13'] },
    { field: 'capex_forecast_two_waves', reports: ['R14'] },
    { field: 'register_accuracy', reports: ['R17'] },
  ],
};

type StoredFigure = { key: string; count: number | null; amount_paise: number | null; currency: string | null;
  metric: { value: number; unit: string; label: string } | null };
type StoredReport = { report_code: string; figures: StoredFigure[]; omissions: { marker: string; reason: string }[] };
type StoredLine = { field: string; reports: StoredReport[]; missing_reader: string | null; text: string };
export type DigestContent = { as_of: string; compared_with_period: string | null; lines: StoredLine[]; rendered: string[] };

function stored(figure: ReportFigure): StoredFigure {
  const paise = figure.amount_paise === undefined ? null : Number(figure.amount_paise);
  if (paise !== null && !Number.isSafeInteger(paise)) throw new Error('DigestMoneyOutOfRange');
  return { key: figure.key, count: figure.count ?? null, amount_paise: paise, currency: figure.currency ?? null,
    metric: figure.metric ? { value: figure.metric.value, unit: figure.metric.unit, label: figure.metric.label } : null };
}
// A key is the reader's JSON group; opaque ids are dropped from the shown label and kept in the stored key.
function label(key: string): string {
  let parts: unknown; try { parts = JSON.parse(key); } catch { return key; }
  if (!Array.isArray(parts)) return key;
  return parts.map(String).filter(part => !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(part)).join(' / ') || key;
}
function shown(figure: StoredFigure): string {
  return [figure.count === null ? null : String(figure.count),
    figure.amount_paise === null ? null : formatMoney({ amount_paise: BigInt(figure.amount_paise), currency: figure.currency ?? 'INR' }),
    figure.metric ? `${figure.metric.label} ${figure.metric.value} ${figure.metric.unit}` : null].filter(Boolean).join(', ');
}
function lineText(reports: StoredReport[], missing: string | null, prior: Map<string, StoredFigure> | null): string {
  if (missing) return `Omitted: ${missing}`;
  const parts: string[] = [];
  for (const report of reports) {
    for (const figure of report.figures.slice(0, SHOWN)) {
      const before = prior?.get(`${report.report_code}:${figure.key}`);
      const travel = prior === null ? '' : !before ? ' (not in the earlier run)' : ` (was ${shown(before)})`;
      parts.push(`${label(figure.key)}: ${shown(figure)}${travel}`);
    }
    if (report.figures.length > SHOWN) parts.push(`${report.figures.length - SHOWN} more in ${report.report_code}`);
    for (const omission of report.omissions) parts.push(`Omitted (${report.report_code}): ${omission.reason}`);
  }
  if (prior === null && reports.some(report => report.figures.length)) parts.push('No earlier run to compare with.');
  return parts.join('; ');
}
function money(report: StoredReport | undefined): DigestMoney {
  const figures = (report?.figures ?? []).filter(figure => figure.amount_paise !== null);
  if (figures.length) return figures.map(figure => ({ label: label(figure.key), money: { amount_paise: BigInt(figure.amount_paise!), currency: figure.currency ?? 'INR' } }));
  return { omitted: report?.omissions.map(omission => omission.reason).join(' ') || 'the reader returned no money figure.' };
}

async function build(q: Queryable, reader: ReportReader, kind: DigestKind, period: string, asOf: string, asAt: Date): Promise<DigestContent> {
  const earlier = (await q.query(`SELECT period_key,content FROM itam.digest_run WHERE digest_kind_code=$1 AND outcome_code=$2 AND period_key<$3
    ORDER BY period_key DESC LIMIT 1`, [kind, DIGEST_RENDERED, period])).rows[0];
  const prior = earlier ? new Map<string, StoredFigure>((earlier.content as DigestContent).lines.flatMap(line => line.reports)
    .flatMap(report => report.figures.map(figure => [`${report.report_code}:${figure.key}`, figure] as const))) : null;
  const slice = { slice: { saved_slice_id: 'ad-hoc', owner_person_id: `service:${SERVICE.service_identity}`, name: DIGEST_SLICE, created_at: asAt }, dimensions: [] };
  let cycleClosed: string | null = null;
  const lines: StoredLine[] = [];
  for (const line of LINES[kind]) {
    const reports: StoredReport[] = [];
    for (const report_code of line.reports) {
      let result: ReportResult;
      try {
        result = await reader.run({ report_code, slice, as_of: asOf, requested_by_person_id: `service:${SERVICE.service_identity}`,
          require_slice_and_as_at: true, require_drillable_evidence: true, prohibit_blended_money: true, prohibit_fleet_total: true });
      } catch (error) {
        if (!(error instanceof ReportRefusedError) || error.statusCode !== 403) throw error;
        reports.push({ report_code, figures: [], omissions: [{ marker: `reader:${report_code}`, reason: `${report_code} is omitted: ${NO_READER_IDENTITY}` }] });
        continue;
      }
      if (report_code === 'R17') for (const row of result.evidence_rows ?? []) {
        const closed = row.kind === 'cycle' ? row.fields.closed_at : null;
        if (typeof closed === 'string' && (cycleClosed === null || closed > cycleClosed)) cycleClosed = closed;
      }
      // Figures and omissions only: evidence rows and people never enter a digest.
      reports.push({ report_code, figures: result.figures.map(stored), omissions: result.omissions.map(o => ({ marker: o.marker, reason: o.reason })) });
    }
    lines.push({ field: line.field, reports, missing_reader: line.missing_reader ?? null, text: lineText(reports, line.missing_reader ?? null, prior) });
  }
  const text = (field: string) => lines.find(line => line.field === field)!.text;
  const message: MessageRef = kind === DIGEST_WEEKLY
    ? renderWeeklyOperationsDigest({ breaching_queues_summary: text('breaching_queues_summary'), loaners_out_by_city: text('loaners_out_by_city'),
        exits_and_recoveries: text('exits_and_recoveries'), sync_health_summary: text('sync_health_summary'),
        deployable_stock_by_city: text('deployable_stock_by_city'), requests_stuck_awaiting_approver: text('requests_stuck_awaiting_approver'), as_at: asAt })
    : renderMonthlyMoneyDigest({ holdings_by_class_and_product: text('holdings_by_class_and_product'), run_rate_vs_prior_month: text('run_rate_vs_prior_month'),
        budget_position: text('budget_position'), orphan_spend: money(lines.find(line => line.field === 'orphan_spend')!.reports[0]),
        undeployed_capital_in_store_new: money(lines.find(line => line.field === 'undeployed_capital_in_store_new')!.reports[0]),
        ageing_and_obsolescence: text('ageing_and_obsolescence'), capex_forecast_two_waves: text('capex_forecast_two_waves'),
        register_accuracy: text('register_accuracy'),
        register_accuracy_as_of: cycleClosed ? indiaDateFromInstant(cycleClosed) : 'no completed cycle returned by R17', as_at: asAt });
  return { as_of: asOf, compared_with_period: earlier ? String(earlier.period_key) : null, lines,
    rendered: [...message.blocks.map(block => String((block.text as { text?: unknown } | undefined)?.text ?? '')), `Slice: ${DIGEST_SLICE}`] };
}

const UTC = (column: string) => `to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
const COLUMNS = `r.run_id,r.digest_kind_code,k.alias AS digest_kind_alias,r.period_key,${UTC('r.as_at')} AS as_at,r.slice,r.outcome_code,
  o.alias AS outcome_alias,r.failure_reason,r.audit_event_id,${UTC('r.recorded_at')} AS recorded_at`;
const FROM = `FROM itam.digest_run r JOIN itam.code_alias k ON k.vocabulary='digest_kind' AND k.code=r.digest_kind_code
  JOIN itam.code_alias o ON o.vocabulary='digest_outcome' AND o.code=r.outcome_code`;
const summary = (row: Record<string, unknown>) => ({ ...row, digest_kind_code: Number(row.digest_kind_code), outcome_code: Number(row.outcome_code) });

// The period is the database's reading of its own clock in Asia/Kolkata; the instant stays SQL text so it keeps its microseconds.
async function clock(q: Queryable, kind: DigestKind) {
  const row = (await q.query(`SELECT ${UTC('now')} AS at,to_char(now AT TIME ZONE 'Asia/Kolkata',$1) AS period,
    to_char(now AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD') AS as_of FROM (SELECT clock_timestamp() AS now) c`,
    [kind === DIGEST_WEEKLY ? 'IYYY-"W"IW' : 'YYYY-MM'])).rows[0];
  return { at: String(row.at), period: String(row.period), as_of: String(row.as_of) };
}
async function append(q: Queryable, kind: DigestKind, period: string, at: string, outcome: number, content: DigestContent | null, failure: string | null) {
  const runId = randomUUID(), when = new Date(at);
  const audit = await recordAuditEvent(createAuditDb(q), SERVICE, 710, 710, runId,
    { after: { run_id: runId, digest_kind_code: kind, period_key: period, outcome_code: outcome } }, undefined, when.toISOString(), when);
  await q.query(`INSERT INTO itam.digest_run(run_id,digest_kind_code,period_key,as_at,slice,outcome_code,content,failure_reason,audit_event_id,recorded_at)
    VALUES($1,$2,$3,$4::timestamptz,$5,$6,$7,$8,$9,clock_timestamp())`, [runId, kind, period, at, DIGEST_SLICE, outcome, content === null ? null : JSON.stringify(content), failure, audit]);
  return summary((await q.query(`SELECT ${COLUMNS} ${FROM} WHERE r.run_id=$1`, [runId])).rows[0]);
}
async function reader(q: Queryable, actor: string) {
  if (typeof actor !== 'string' || !actor.trim() || actor.length > 128) return refuse('DigestAccessRefused', 403);
  const row = (await q.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1', [actor])).rows[0];
  if (!row?.company_email) return refuse('DigestAccessRefused', 403);
  let person;
  try { person = await activeEmployee(q, String(row.company_email).toLowerCase(), actor); }
  catch { return refuse('DigestIdentityUnavailable', 403); }
  if (!person.roles.some(role => HISTORY_READERS.includes(role))) return refuse('DigestAccessRefused', 403);
  return person;
}
function runId(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value.toLowerCase())) return refuse('InvalidDigestIdentifier', 400);
  return value.toLowerCase();
}

export function createDigests(db: DbHandle, deps: { reader(tx: Queryable): ReportReader } = { reader: createLiveReader }) {
  return {
    /** One digest for the current period. A period already rendered is returned, never rebuilt; a build that throws is
     * recorded as a visible 6690 row in its own transaction. Nothing is sent by any outcome. */
    async run(kind: DigestKind) {
      if (kind !== DIGEST_WEEKLY && kind !== DIGEST_MONTHLY) return refuse('InvalidDigestKind', 400);
      try {
        return await db.transaction(async q => {
          const now = await clock(q, kind);
          await q.query("SELECT pg_advisory_xact_lock(hashtextextended('itam-digest-run:'||$1||':'||$2,0))", [String(kind), now.period]);
          const prior = (await q.query(`SELECT ${COLUMNS} ${FROM} WHERE r.digest_kind_code=$1 AND r.period_key=$2 AND r.outcome_code=$3`, [kind, now.period, DIGEST_RENDERED])).rows[0];
          if (prior) return { ...summary(prior), replayed: true };
          const content = await build(q, deps.reader(q), kind, now.period, now.as_of, new Date(now.at));
          return { ...await append(q, kind, now.period, now.at, DIGEST_RENDERED, content, null), replayed: false };
        });
      } catch (error) {
        if (error instanceof DigestRefused) throw error;
        // Message only: pg puts row values in error.detail, which stays out of history.
        const reason = (error instanceof Error && error.message.trim() ? error.message.trim() : 'Unknown build failure').slice(0, 500);
        return db.transaction(async q => {
          const now = await clock(q, kind);
          return { ...await append(q, kind, now.period, now.at, DIGEST_FAILED, null, reason), replayed: false };
        });
      }
    },
    async list(actor: string, input: { limit?: unknown; before?: unknown } = {}) {
      const limit = input.limit === undefined ? 50 : input.limit;
      if (!Number.isInteger(limit) || Number(limit) < 1 || Number(limit) > 100) return refuse('InvalidDigestLimit', 400);
      const before = input.before === undefined ? null : runId(input.before);
      return db.transaction(async q => {
        await reader(q, actor);
        if (before && !(await q.query('SELECT 1 FROM itam.digest_run WHERE run_id=$1', [before])).rows.length) return refuse('InvalidDigestCursor', 400);
        const rows = (await q.query(`SELECT ${COLUMNS} ${FROM} WHERE ($1::uuid IS NULL OR (r.recorded_at,r.run_id)<(SELECT recorded_at,run_id FROM itam.digest_run WHERE run_id=$1))
          ORDER BY r.recorded_at DESC,r.run_id DESC LIMIT $2`, [before, Number(limit) + 1])).rows;
        return { runs: rows.slice(0, Number(limit)).map(summary), next_before: rows.length > Number(limit) ? String(rows[Number(limit) - 1].run_id) : null,
          delivery_available: false };
      });
    },
    /** One run with what it contained. Monthly content carries money, so it is returned only to the roles report-portal
     * lets read money reports, decided in this transaction; any other history reader gets the row and the stated reason. */
    async read(id: string, actor: string) {
      const parsed = runId(id);
      return db.transaction(async q => {
        const person = await reader(q, actor);
        const row = (await q.query(`SELECT ${COLUMNS},r.content ${FROM} WHERE r.run_id=$1`, [parsed])).rows[0];
        if (!row) return refuse('DigestRunUnavailable', 404);
        const withheld = Number(row.digest_kind_code) === DIGEST_MONTHLY && !person.roles.some(role => FINANCE_REPORT_READERS.includes(role));
        return { ...summary(row), content: withheld ? null : row.content ?? null, delivery_available: false,
          content_withheld_reason: withheld ? 'The monthly digest carries money. Its content is read by the Finance, Leadership and Sysadmin roles only; your roles hold none of them.' : null };
      });
    },
  };
}
