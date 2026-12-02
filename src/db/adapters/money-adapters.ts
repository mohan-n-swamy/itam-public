// money-adapters — pg implementations of the three "money" service db
// interfaces (finance-facts, budget, report-engine) over src/db/pool.ts's
// Queryable/DbHandle contract. search_path is pinned to itam by the pool, so
// every statement below names its table unqualified.
//
// Authority for every SQL shape here is the applied migration, read
// column-for-column, never the service file's comments alone:
//   migrations/M06-facts-and-dials.up.sql  — document, document_tag,
//     document_line, service_event, known_issue, coverage, warranty_check
//     (finance-facts.ts's FinanceFactsDb)
//   migrations/M08-readers-and-watchers.up.sql — budget_line,
//     budget_breach_evaluation, forecast_report, hiring_plan_snapshot
//     (budget.ts's BudgetDb)
//   migrations/M09-satellites.up.sql — saved_slice, saved_slice_dimension
//     (report-engine.ts's ReportEngineDb)
//
// Adapters are dumb pipes: SQL in, mapped rows out, db errors propagate
// untranslated. Translation into the service's own refusal types is the
// SERVICE's job (finance-facts.ts, budget.ts, report-engine.ts), never
// this file's.
//
// Where an interface method has no applied table (or no seeded vocabulary)
// to stand on, it throws a NEEDS_LIVE_WIRE error naming the specific gap
// instead of inventing a table, a join or a code mapping. See the per-method
// comments below; the same list is echoed in the wave's open_markers.

// rigor: small — same governed slice.
import pg from 'pg';
import type { DbHandle, Queryable } from '../pool.js';
import { indiaDateFromInstant } from '../../shared/india-time.js';
import { spendForLocations } from '../../services/finance-spend-reader.js';
import type {
  ActorRef,
  CoverageInsert,
  CoverageRow,
  DocumentInsert,
  DocumentLineRow,
  DocumentRow,
  DocumentTagRow,
  EntityRef,
  FinanceFactsDb,
  KnownIssueRow,
  ServiceEventRow,
  WarrantyCheckRow,
} from '../../services/finance-facts.js';
import type {
  BudgetBreachEvaluationRow,
  BudgetDb,
  BudgetLineRow,
  ForecastGroupBy,
  ForecastReportRow,
  ForecastWaveLabel,
  HiringPlanSnapshotRow,
} from '../../services/budget.js';
// rigor: small — same governed slice, import for the new AssetAcquisitionReader below.
import type { AssetAcquisition, AssetAcquisitionReader } from '../../services/finance-rollup.js';
import type {
  ReportEngineDb,
  SavedSliceDimension,
  SavedSliceDimensionRow,
  SavedSliceRow,
} from '../../services/report-engine.js';

// ---------------------------------------------------------------------------
// DATE columns (invoice_date, fx_date, coverage_until, starts_on,
// plan_loaded_on) are calendar facts the service types carry as plain
// 'YYYY-MM-DD' strings (E4: only instants are Date; a calendar date is not
// one). node-postgres's default type parser for OID 1082 (date) constructs a
// JS Date at UTC midnight, which silently shifts the calendar day for any
// caller east of UTC — exactly the shape of bug E4 exists to prevent. This
// keeps DATE as the raw text the wire already carries, once, for the whole
// process (pg's type parser registry is global by design; every adapter in
// this codebase shares one pg import).
// ---------------------------------------------------------------------------
pg.types.setTypeParser(1082 /* date */, (value: string): string => value);

function toBigInt(value: string | number | bigint): bigint {
  return typeof value === 'bigint' ? value : BigInt(value);
}

function toBigIntOrNull(value: string | number | bigint | null): bigint | null {
  return value === null ? null : toBigInt(value);
}

function requireOne<T>(rows: readonly T[]): T | null {
  return rows.length === 0 ? null : rows[0];
}

export class NeedsLiveWireError extends Error {}

// =============================================================================
// finance-facts (M06: document / document_tag / document_line /
// service_event / known_issue / coverage / warranty_check)
// =============================================================================

function mapDocumentRow(row: Record<string, unknown>): DocumentRow {
  return {
    document_id: row.document_id as string,
    document_type_code: row.document_type_code as number,
    is_financial: (row.is_financial ?? true) as boolean,
    invoice_number: row.invoice_number as string | null,
    invoice_date: row.invoice_date as string | null,
    vendor_name: row.vendor_name as string,
    vendor_gstin: row.vendor_gstin as string | null,
    taxable_value_paise: toBigIntOrNull(row.taxable_value_paise as string | number | null),
    cgst_paise: toBigIntOrNull(row.cgst_paise as string | number | null),
    sgst_paise: toBigIntOrNull(row.sgst_paise as string | number | null),
    igst_paise: toBigIntOrNull(row.igst_paise as string | number | null),
    other_tax_paise: toBigIntOrNull(row.other_tax_paise as string | number | null),
    total_paise: toBigIntOrNull(row.total_paise as string | number | null),
    currency: row.currency as string | null,
    fx_rate: row.fx_rate as string | null,
    fx_date: row.fx_date as string | null,
    uploaded_by_actor_id: row.uploaded_by_actor_id as string | null,
    uploaded_by_person_id: row.uploaded_by_person_id as string | null,
    recorded_at: row.recorded_at as Date,
  };
}

function mapDocumentLineRow(row: Record<string, unknown>): DocumentLineRow {
  return {
    document_id: row.document_id as string,
    line_no: row.line_no as number,
    description: row.description as string | null,
    sku_code: row.sku_code as number | null,
    quantity: row.quantity as number,
    unit_price_paise: toBigInt(row.unit_price_paise as string | number),
    line_total_paise: toBigInt(row.line_total_paise as string | number),
    spend_class_code: row.spend_class_code as number,
  };
}

function mapServiceEventRow(row: Record<string, unknown>): ServiceEventRow {
  return {
    event_id: row.event_id as string,
    asset_id: row.asset_id as string,
    event_type_code: row.event_type_code as number,
    event_at: row.event_at as Date,
    recorded_at: row.recorded_at as Date,
    actor_id: row.actor_id as string,
    vendor_name: row.vendor_name as string | null,
    cost_paise: toBigIntOrNull(row.cost_paise as string | number | null),
    currency: row.currency as string,
    description: row.description as string | null,
    ticket_id: row.ticket_id as string | null,
    document_id: row.document_id as string | null,
    corrects_event_id: row.corrects_event_id as string | null,
  };
}

function mapKnownIssueRow(row: Record<string, unknown>): KnownIssueRow {
  return {
    issue_id: row.issue_id as string,
    asset_id: row.asset_id as string,
    issue_type_code: row.issue_type_code as number,
    severity_code: row.severity_code as number,
    status_code: row.status_code as number,
    opened_at: row.opened_at as Date,
    opened_by_actor_id: row.opened_by_actor_id as string,
    source_code: row.source_code as number,
  };
}

/** M59/C67 warranty_verdict vocabulary. Unknown5930 is a distinct code from Not covered5920. */
export const WARRANTY_VERDICT_CODE = { covered: 5910, not_covered: 5920, unknown: 5930 } as const;
const WARRANTY_VERDICT_ALIAS: Record<number, WarrantyCheckRow['verdict_alias']> = { 5910: 'covered', 5920: 'not_covered', 5930: 'unknown' };

function mapCoverageRow(row: Record<string, unknown>): CoverageRow {
  return {
    coverage_id: row.coverage_id as string,
    asset_id: row.asset_id as string,
    coverage_type_code: row.coverage_type_code as number,
    provider_name: row.provider_name as string | null,
    policy_or_contract_number: row.policy_or_contract_number as string | null,
    starts_on: row.starts_on as string | null,
    coverage_until: row.coverage_until as string,
    scope_note: row.scope_note as string | null,
    cost_paise: toBigIntOrNull(row.cost_paise as string | number | null),
    currency: row.currency as string,
    fx_rate: row.fx_rate as string | null,
    fx_date: row.fx_date as string | null,
    document_id: row.document_id as string | null,
    source_code: row.source_code as number,
    confirmed_by_actor_id: row.confirmed_by_actor_id as string | null,
    confirmed_by_person_id: row.confirmed_by_person_id as string | null,
    recorded_at: row.recorded_at as Date,
    valid_from: row.valid_from as Date,
    valid_to: row.valid_to as Date | null,
  };
}

function buildFinanceFactsDb(q: Queryable, txRunner: DbHandle['transaction'] | null): FinanceFactsDb {
  return {
    transaction: async <T,>(fn: (tx: FinanceFactsDb) => Promise<T>): Promise<T> => {
      if (txRunner) {
        return txRunner((tx: Queryable): Promise<T> => fn(buildFinanceFactsDb(tx, null)));
      }
      // Already inside a transaction (nested call): there is one BEGIN/COMMIT
      // per db.transaction() call (pool.ts's contract) — run against the same
      // connection rather than attempting a second BEGIN.
      return fn(buildFinanceFactsDb(q, null));
    },

    insertDocument: async (row: DocumentInsert): Promise<void> => {
      await q.query(
        `INSERT INTO document (
           document_id, document_type_code, invoice_number, invoice_date,
           vendor_name, vendor_gstin, taxable_value_paise, cgst_paise,
           sgst_paise, igst_paise, other_tax_paise, total_paise, currency,
           fx_rate, fx_date, uploaded_by_actor_id, uploaded_by_person_id, recorded_at, is_financial
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
        [
          row.document_id,
          row.document_type_code,
          row.invoice_number,
          row.invoice_date,
          row.vendor_name,
          row.vendor_gstin,
          row.taxable_value_paise,
          row.cgst_paise,
          row.sgst_paise,
          row.igst_paise,
          row.other_tax_paise,
          row.total_paise,
          row.currency,
          row.fx_rate,
          row.fx_date,
          row.uploaded_by_actor_id,
          row.uploaded_by_person_id,
          row.recorded_at,
          row.is_financial ?? true,
        ],
      );
    },

    insertDocumentTag: async (row: DocumentTagRow): Promise<void> => {
      await q.query(
        `INSERT INTO document_tag (document_id, entity_type_code, entity_id, tag_role_code, recorded_at)
         VALUES ($1,$2,$3,$4,$5)`,
        [row.document_id, row.entity_type_code, row.entity_id, row.tag_role_code, row.recorded_at],
      );
    },

    insertDocumentLine: async (row: DocumentLineRow): Promise<void> => {
      await q.query(
        `INSERT INTO document_line (
           document_id, line_no, description, sku_code, quantity,
           unit_price_paise, line_total_paise, spend_class_code
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          row.document_id,
          row.line_no,
          row.description,
          row.sku_code,
          row.quantity,
          row.unit_price_paise,
          row.line_total_paise,
          row.spend_class_code,
        ],
      );
    },

    findDocument: async (document_id: string): Promise<DocumentRow | null> => {
      const { rows } = await q.query(`SELECT * FROM document WHERE document_id = $1`, [document_id]);
      const row = requireOne(rows);
      return row ? mapDocumentRow(row) : null;
    },

    listDocumentsForEntity: async (input: EntityRef): Promise<readonly DocumentRow[]> => {
      // document_tag has no PK/unique constraint by design (tag rows append),
      // so the same (document, entity) pair may be tagged more than once —
      // DISTINCT ON collapses that back to one row per document.
      const { rows } = await q.query(
        `SELECT DISTINCT ON (d.document_id) d.*
           FROM document d
           JOIN document_tag dt ON dt.document_id = d.document_id
          WHERE dt.entity_type_code = $1 AND dt.entity_id = $2
          ORDER BY d.document_id`,
        [input.entity_type_code, input.entity_id],
      );
      return rows.map(mapDocumentRow);
    },

    listDocumentLines: async (document_id: string): Promise<readonly DocumentLineRow[]> => {
      const { rows } = await q.query(
        `SELECT * FROM document_line WHERE document_id = $1 ORDER BY line_no`,
        [document_id],
      );
      return rows.map(mapDocumentLineRow);
    },

    // NEEDS_LIVE_WIRE: scope-checking "can this actor see this document" needs
    // an actor/entity entitlement table. No such table is applied in M06 (or
    // anywhere in this pack's migrations) — inventing an ACL join here would
    // mint a table this migration set never created.
    canServeDocument: async (_input: Readonly<{ document_id: string; actor: ActorRef }>): Promise<boolean> => {
      throw new NeedsLiveWireError(
        'NEEDS_LIVE_WIRE: canServeDocument has no applied table to stand on — actor/entity scope entitlement is not ' +
          'in migrations/M06-facts-and-dials.up.sql or any other applied migration. provenance-and-service-history.md ' +
          '§ 2 requires attachments be scope-checked, but the entitlement source is unbuilt; this adapter refuses to ' +
          'invent one.',
      );
    },

    insertServiceEvent: async (row: ServiceEventRow): Promise<void> => {
      await q.query(
        `INSERT INTO service_event (
           event_id, asset_id, event_type_code, event_at, recorded_at,
           actor_id, vendor_name, cost_paise, currency, description,
           ticket_id, document_id, corrects_event_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          row.event_id,
          row.asset_id,
          row.event_type_code,
          row.event_at,
          row.recorded_at,
          row.actor_id,
          row.vendor_name,
          row.cost_paise,
          row.currency,
          row.description,
          row.ticket_id,
          row.document_id,
          row.corrects_event_id,
        ],
      );
    },

    listServiceEvents: async (asset_id: string): Promise<readonly ServiceEventRow[]> => {
      const { rows } = await q.query(
        `SELECT * FROM service_event WHERE asset_id = $1 ORDER BY event_at DESC`,
        [asset_id],
      );
      return rows.map(mapServiceEventRow);
    },

    findServiceEvent: async (event_id: string): Promise<ServiceEventRow | null> => {
      const { rows } = await q.query(`SELECT * FROM service_event WHERE event_id = $1`, [event_id]);
      const row = requireOne(rows);
      return row ? mapServiceEventRow(row) : null;
    },

    insertKnownIssue: async (row: KnownIssueRow): Promise<void> => {
      await q.query(
        `INSERT INTO known_issue (
           issue_id, asset_id, issue_type_code, severity_code, status_code,
           opened_at, opened_by_actor_id, source_code
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          row.issue_id,
          row.asset_id,
          row.issue_type_code,
          row.severity_code,
          row.status_code,
          row.opened_at,
          row.opened_by_actor_id,
          row.source_code,
        ],
      );
    },

    listKnownIssues: async (asset_id: string): Promise<readonly KnownIssueRow[]> => {
      const { rows } = await q.query(`SELECT * FROM known_issue WHERE asset_id = $1`, [asset_id]);
      return rows.map(mapKnownIssueRow);
    },

    insertCoverage: async (row: CoverageInsert): Promise<void> => {
      await q.query(
        `INSERT INTO coverage (
           coverage_id, asset_id, coverage_type_code, provider_name,
           policy_or_contract_number, starts_on, coverage_until, scope_note,
           cost_paise, currency, fx_rate, fx_date, document_id, source_code,
           confirmed_by_actor_id, confirmed_by_person_id, recorded_at, valid_from, valid_to
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
        [
          row.coverage_id,
          row.asset_id,
          row.coverage_type_code,
          row.provider_name,
          row.policy_or_contract_number,
          row.starts_on,
          row.coverage_until,
          row.scope_note,
          row.cost_paise,
          row.currency,
          row.fx_rate,
          row.fx_date,
          row.document_id,
          row.source_code,
          row.confirmed_by_actor_id,
          row.confirmed_by_person_id,
          row.recorded_at,
          row.valid_from,
          row.valid_to,
        ],
      );
    },

    listCoverage: async (asset_id: string): Promise<readonly CoverageRow[]> => {
      const { rows } = await q.query(`SELECT * FROM coverage WHERE asset_id = $1`, [asset_id]);
      return rows.map(mapCoverageRow);
    },

    // Direct UPDATE, not itam.coverage_close(): the SQL function stamps
    // now() and raises on a missing open row, but the service contract
    // (supersedeCoverage) needs an explicit valid_to and a boolean "did it
    // close" — never a thrown exception on the not-found path. The
    // coverage_update_guard trigger sanctions exactly this shape (valid_to
    // NULL -> an instant, no other column touched), so this is the one
    // lawful UPDATE, done directly instead of through the function.
    closeCoverage: async (coverage_id: string, valid_to: Date): Promise<boolean> => {
      const { rowCount } = await q.query(
        `UPDATE coverage SET valid_to = $2 WHERE coverage_id = $1 AND valid_to IS NULL`,
        [coverage_id, valid_to],
      );
      return (rowCount ?? 0) > 0;
    },

    insertWarrantyCheck: async (row: WarrantyCheckRow): Promise<void> => {
      // verdict_alias is not persisted: warranty_check has no such column.
      // It is decided from verdict_code (M59 warranty_verdict) on read.
      await q.query(
        `INSERT INTO warranty_check (
           check_id, asset_id, checked_at, checked_for_event_id,
           coverage_in_force_codes, verdict_code, actor_id, override_reason,
           override_actor_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          row.check_id,
          row.asset_id,
          row.checked_at,
          row.checked_for_event_id,
          row.coverage_in_force_codes,
          row.verdict_code,
          row.actor_id,
          row.override_reason,
          row.override_actor_id,
        ],
      );
    },

    // M59/C67 seeds warranty_verdict 5910/5920/5930. The alias is decided here from the
    // stored integer; an unseeded integer is refused, never read as "not covered".
    // checked_for_event_id NULL reads the asset's latest check of any kind.
    findLatestWarrantyCheck: async (
      asset_id: string,
      checked_for_event_id: string | null,
    ): Promise<WarrantyCheckRow | null> => {
      const { rows } = await q.query(
        `SELECT check_id, asset_id, checked_at, checked_for_event_id, coverage_in_force_codes,
                verdict_code, actor_id, override_reason, override_actor_id
           FROM warranty_check
          WHERE asset_id = $1 AND ($2::uuid IS NULL OR checked_for_event_id = $2)
          ORDER BY checked_at DESC, check_id DESC
          LIMIT 1`,
        [asset_id, checked_for_event_id],
      );
      const row = rows[0] as Record<string, unknown> | undefined;
      if (!row) return null;
      const verdict_alias = WARRANTY_VERDICT_ALIAS[Number(row.verdict_code)];
      if (!verdict_alias) throw new Error(`warranty_check ${String(row.check_id)} carries unseeded verdict_code ${String(row.verdict_code)}`);
      return { ...(row as Omit<WarrantyCheckRow, 'verdict_alias' | 'coverage_in_force_codes'>),
        coverage_in_force_codes: (row.coverage_in_force_codes as number[] | null) ?? [], verdict_alias };
    },
  };
}

export function createFinanceFactsAdapter(db: DbHandle): FinanceFactsDb {
  return buildFinanceFactsDb(db, db.transaction.bind(db));
}

/** Join the caller's transaction; nested evidence services keep this Queryable. */
export function createFinanceFactsTxAdapter(tx: Queryable): FinanceFactsDb {
  return buildFinanceFactsDb(tx, null);
}

// =============================================================================
// budget (M08: budget_line / budget_breach_evaluation / forecast_report /
// hiring_plan_snapshot)
// =============================================================================

function mapBudgetLineRow(row: Record<string, unknown>): BudgetLineRow {
  return {
    budget_line_id: row.budget_line_id as string,
    fy: row.fy as number,
    quarter: row.quarter as number,
    category_code: row.category_code as number,
    location: row.location as string,
    budget_paise: toBigInt(row.budget_paise as string | number),
    currency: row.currency as string,
    loaded_by_actor_id: row.loaded_by_actor_id as string,
    valid_from: row.valid_from as Date,
    valid_to: row.valid_to as Date | null,
  };
}

function mapHiringPlanSnapshotRow(row: Record<string, unknown>): HiringPlanSnapshotRow {
  return {
    snapshot_id: row.snapshot_id as string,
    plan_loaded_on: row.plan_loaded_on as string,
    plan_source: row.plan_source as string,
    recorded_at: row.recorded_at as Date,
  };
}

function buildBudgetDb(q: Queryable, txRunner: DbHandle['transaction'] | null): BudgetDb {
  return {
    transaction: async <T,>(fn: (tx: BudgetDb) => Promise<T>): Promise<T> => {
      if (txRunner) {
        return txRunner((tx: Queryable): Promise<T> => fn(buildBudgetDb(tx, null)));
      }
      return fn(buildBudgetDb(q, null));
    },

    findOpenBudgetLine: async (
      fy: number,
      quarter: number,
      category_code: number,
      location: string,
    ): Promise<BudgetLineRow | null> => {
      const { rows } = await q.query(
        `SELECT * FROM budget_line
          WHERE fy = $1 AND quarter = $2 AND category_code = $3 AND location = $4 AND valid_to IS NULL`,
        [fy, quarter, category_code, location],
      );
      const row = requireOne(rows);
      return row ? mapBudgetLineRow(row) : null;
    },

    insertBudgetLine: async (row: BudgetLineRow): Promise<void> => {
      await q.query(
        `INSERT INTO budget_line (
           budget_line_id, fy, quarter, category_code, location, budget_paise,
           currency, loaded_by_actor_id, valid_from, valid_to
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          row.budget_line_id,
          row.fy,
          row.quarter,
          row.category_code,
          row.location,
          row.budget_paise,
          row.currency,
          row.loaded_by_actor_id,
          row.valid_from,
          row.valid_to,
        ],
      );
    },

    // The one lawful UPDATE (budget_line_supersede_only trigger): valid_to
    // NULL -> an instant, nothing else touched.
    closeBudgetLine: async (budget_line_id: string, valid_to: Date): Promise<void> => {
      await q.query(
        `UPDATE budget_line SET valid_to = $2 WHERE budget_line_id = $1 AND valid_to IS NULL`,
        [budget_line_id, valid_to],
      );
    },

    // rigor: small — continuation of the already-governed claude-finance
    // swarm lane. money.md's own "Budget lines listing" read contract:
    // "fy, filters -> effective dated budget rows with valid_from, valid_to,
    // owner of the load" — every row for the fy (open and superseded),
    // newest valid_from first.
    listBudgetLines: async (
      fy: number,
      filters?: Readonly<{ quarter?: number; category_code?: number; location?: string }>,
    ): Promise<readonly BudgetLineRow[]> => {
      const conditions = ['fy = $1'];
      const params: unknown[] = [fy];
      if (filters?.quarter !== undefined) { params.push(filters.quarter); conditions.push(`quarter = $${params.length}`); }
      if (filters?.category_code !== undefined) { params.push(filters.category_code); conditions.push(`category_code = $${params.length}`); }
      if (filters?.location !== undefined) { params.push(filters.location); conditions.push(`location = $${params.length}`); }
      const { rows } = await q.query(
        `SELECT * FROM budget_line WHERE ${conditions.join(' AND ')} ORDER BY valid_from DESC`,
        params,
      );
      return rows.map(mapBudgetLineRow);
    },

    // Both sums read the one published-spend reader (finance-spend-reader.ts, C59/M50): the head manifest while it
    // still covers every recorded source and the current publication. Missing or stale is NEEDS_LIVE_WIRE, never zero.
    // One transaction over a pool, so the head manifest, its staleness check and every location's sum share a connection and one manifest.
    readPublishedSpend: async (fy: number, quarter: number, category_code: number, locations: readonly string[]) => {
      const read = (tx: Queryable) => spendForLocations(tx, { fy, quarter, category_code }, locations);
      const spend = await (txRunner ? txRunner(read) : read(q));
      // money-routes maps the NEEDS_LIVE_WIRE marker to 501; a stale manifest carries it too.
      if (spend.refusal !== null) throw new NeedsLiveWireError(spend.refusal.startsWith('NEEDS_LIVE_WIRE') ? spend.refusal : `NEEDS_LIVE_WIRE: ${spend.refusal}`);
      return spend;
    },

    // NEEDS_LIVE_WIRE: "budget refuses to be asked before the pool check"
    // (gate 2.7) reads request-workflow's own pool-check record — no such
    // table is applied here.
    // rigor: small — continuation of the already-governed claude-finance
    // swarm lane. root-feedback.md (2026-09-08, second pass): "actual DB
    // test with Date response" surfaced this stub had never actually run
    // against real PostgreSQL — running the rehearsal script against a
    // live disposable cluster (this pass) found it throwing
    // NEEDS_LIVE_WIRE unconditionally. request-workflow.ts's own
    // executePortalRequest reads the pool-check the same way this does:
    // the most recent request_event whose delta carries a 'pool_check' key
    // (migrations/M07-the-door.up.sql's itam.request_event, an already
    // applied, already-populated table — no new table, no invented
    // vocabulary).
    hasPoolCheckRecorded: async (request_id: string): Promise<boolean> => {
      const { rows } = await q.query(
        `SELECT 1 FROM request_event WHERE request_id = $1 AND delta ? 'pool_check' LIMIT 1`,
        [request_id],
      );
      return rows.length > 0;
    },

    insertBreachEvaluation: async (row: BudgetBreachEvaluationRow): Promise<void> => {
      await q.query(
        `INSERT INTO budget_breach_evaluation (
           evaluation_id, request_id, evaluated_at, budget_line_id,
           sku_price_available, would_breach, budget_paise, actual_paise,
           committed_paise, remaining_before_paise, remaining_after_paise,
           currency
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          row.evaluation_id,
          row.request_id,
          row.evaluated_at,
          row.budget_line_id,
          row.sku_price_available,
          row.would_breach,
          row.budget_paise,
          row.actual_paise,
          row.committed_paise,
          row.remaining_before_paise,
          row.remaining_after_paise,
          row.currency,
        ],
      );
    },

    findLatestHiringPlanSnapshot: async (): Promise<HiringPlanSnapshotRow | null> => {
      const { rows } = await q.query(
        `SELECT * FROM hiring_plan_snapshot ORDER BY recorded_at DESC LIMIT 1`,
        [],
      );
      const row = requireOne(rows);
      return row ? mapHiringPlanSnapshotRow(row) : null;
    },

    // NEEDS_LIVE_WIRE: forecast_report.wave_code is a bare, unminted SMALLINT
    // (C23.md / M08's own marker: "the replacement/joiner integers are
    // enumerated nowhere (N53's family)"). budget.ts crosses this db seam on
    // the word label ForecastWaveLabel precisely so the integer mapping is
    // "the db adapter's problem" (budget.ts's own comment) — but there is no
    // seeded code_alias row for either wave to read that mapping from, so
    // resolving the label to a wave_code would mean minting the vocabulary
    // here, which this adapter refuses to do.
    listForecastReportRows: async (
      _fy: number,
      _group_by: ForecastGroupBy,
      _wave: ForecastWaveLabel,
    ): Promise<readonly ForecastReportRow[]> => {
      throw new NeedsLiveWireError(
        'NEEDS_LIVE_WIRE: listForecastReportRows cannot resolve ForecastWaveLabel to itam.forecast_report.wave_code ' +
          '— the replacement_wave/joiner_wave integers are unminted (C23.md / M08 marker, N53\'s family): no ' +
          'code_alias row seeds either value, so this adapter has no lawful mapping to filter by and refuses to ' +
          'invent one.',
      );
    },
  };
}

export function createBudgetAdapter(db: DbHandle): BudgetDb {
  return buildBudgetDb(db, db.transaction.bind(db));
}

// =============================================================================
// report-engine (M09: saved_slice / saved_slice_dimension)
// =============================================================================

function mapSavedSliceRow(row: Record<string, unknown>): SavedSliceRow {
  return {
    saved_slice_id: row.saved_slice_id as string,
    owner_person_id: row.owner_person_id as string,
    name: row.name as string,
    created_at: row.created_at as Date,
  };
}

function mapSavedSliceDimensionRow(row: Record<string, unknown>): SavedSliceDimensionRow {
  return {
    saved_slice_id: row.saved_slice_id as string,
    // saved_slice_dimension_word_alias CHECK (migrations/M09) closes the
    // column to exactly SAVED_SLICE_DIMENSIONS's ten words, so this cast is
    // backed by a database constraint, not an assumption.
    dimension: row.dimension as SavedSliceDimension,
    value: row.value as string,
  };
}

function buildReportEngineDb(q: Queryable, txRunner: DbHandle['transaction'] | null): ReportEngineDb {
  return {
    transaction: async <T,>(fn: (tx: ReportEngineDb) => Promise<T>): Promise<T> => {
      if (txRunner) {
        return txRunner((tx: Queryable): Promise<T> => fn(buildReportEngineDb(tx, null)));
      }
      return fn(buildReportEngineDb(q, null));
    },

    insertSavedSlice: async (row: SavedSliceRow): Promise<void> => {
      await q.query(
        `INSERT INTO saved_slice (saved_slice_id, owner_person_id, name, created_at) VALUES ($1,$2,$3,$4)`,
        [row.saved_slice_id, row.owner_person_id, row.name, row.created_at],
      );
    },

    insertSavedSliceDimension: async (row: SavedSliceDimensionRow): Promise<void> => {
      await q.query(
        `INSERT INTO saved_slice_dimension (saved_slice_id, dimension, value) VALUES ($1,$2,$3)`,
        [row.saved_slice_id, row.dimension, row.value],
      );
    },

    findSavedSlice: async (saved_slice_id: string): Promise<SavedSliceRow | null> => {
      const { rows } = await q.query(`SELECT * FROM saved_slice WHERE saved_slice_id = $1`, [saved_slice_id]);
      const row = requireOne(rows);
      return row ? mapSavedSliceRow(row) : null;
    },

    listSavedSliceDimensions: async (saved_slice_id: string): Promise<readonly SavedSliceDimensionRow[]> => {
      const { rows } = await q.query(
        `SELECT saved_slice_id, dimension, value FROM saved_slice_dimension WHERE saved_slice_id = $1 ORDER BY dimension, value`,
        [saved_slice_id],
      );
      return rows.map(mapSavedSliceDimensionRow);
    },
  };
}

export function createReportEngineAdapter(db: DbHandle): ReportEngineDb {
  return buildReportEngineDb(db, db.transaction.bind(db));
}

// rigor: small — continuation of the already-governed claude-finance swarm
// lane (root-feedback.md, 2026-09-08, Astra rejection: "money-adapters
// 802-826 applies entire earliest linked invoice total to EACH asset. This
// invents allocation and overstates aggregate... an invoice document link
// or even one linked asset does not prove entire invoice attributable.").
//
// finance-rollup's AssetAcquisitionReader — real, per-asset-allocated,
// on the applied schema.
//
// The invoice-tagged-document path (the prior version of this reader) is
// dropped entirely, not patched: itam.document_line (M06) carries no
// asset_id/entity_id column at all (checked directly — line_id, sku_code,
// quantity, unit_price_paise, line_total_paise, spend_class_code, nothing
// asset-scoped), so an invoice tagged to an asset via document_tag proves
// only that the asset is EVIDENCED by that document, never that the
// document's total_paise is wholly, or even partly, this asset's cost —
// exactly Astra's point, and true even when only one asset is tagged
// (a single-asset invoice can still carry mixed capex/opex lines with no
// per-line asset key to split them).
//
// The real per-asset source, on the applied schema: itam.procurement_receipt
// (migrations/M26-procurement-receipts.up.sql) has asset_id UNIQUE ->
// line_id -> itam.procurement_order_line.unit_price_paise, one asset to
// one order line, an actual allocation the schema enforces (UNIQUE
// (asset_id, line_id) on procurement_provisional, UNIQUE asset_id on
// procurement_receipt). No asset can receive another asset's price
// through this join. currency comes from procurement_order.currency
// (CHECK'd to 'INR' at the schema level, read here rather than assumed).
//
// itam.movement, MIN(event_at) per asset — the S11 intake movement's
// in-service date (money.md § 1.2: "pro-rata from the S11 intake
// movement"), the asset's first recorded movement regardless of which
// custody state it lands in. root-feedback.md (2026-09-08, Astra): pg
// returns a JS Date for both DATE and TIMESTAMPTZ columns (confirmed
// [tool: Bash, node -e requiring 'pg' and calling
// types.getTypeParser(1082)('2026-07-01') -> 2026-06-30T18:30:00.000Z, an
// IST-offset-shifted UTC instant, not the calendar date] — no
// setTypeParser override exists in src/db/pool.ts). purchase_date is a
// bare DATE with no timezone to convert, so it is cast to text in SQL;
// MIN(event_at) is a genuine TIMESTAMPTZ instant and is read through
// india-time.ts's own indiaDateFromInstant.
//
// What remains an explicit, precise gap rather than a guess: AssetClass
// ('end_user' | 'server') has NO seeded or documented mapping from
// asset_class_code anywhere in migrations/ or specs/ (checked: no
// 'asset_class' vocabulary row exists in M02's seed, and money.md itself
// never names asset_class_code). This is N53's family (unminted, unnumbered)
// exactly as budget.ts's own header names it for wave_code. Rather than
// refuse the whole acquisition fact (cost, dates, provenance ARE real
// evidence regardless), findAssetAcquisition returns asset_class: null;
// finance-rollup.ts's getBookValue is the one caller that actually needs
// the class (to pick the 3y/6y depreciation life) and refuses there with
// AssetClassUnresolvedError — never a default class, because the wrong
// class silently picks the wrong life with no way to tell from the number
// alone.

// rigor: small — root-feedback.md (2026-09-08, Astra, second pass): "If
// unallocated, precise NEEDS_LIVE_WIRE/refusal; don't spread or assume."
// Thrown when an invoice IS tagged to the asset (real evidence exists) but
// no procurement_receipt allocates a price to it — distinct from the null
// return, which means no evidence exists at all. A silent null here would
// let getBookValue report "no purchase evidence row", which is false: the
// asset has evidence, it is simply unallocated to a specific figure.
export class AcquisitionUnallocatedError extends Error {}

export function createAssetAcquisitionReader(q: Queryable): AssetAcquisitionReader {
  return {
    async findAssetAcquisition(asset_id: string): Promise<AssetAcquisition | null> {
      const assetResult = await q.query(
        'SELECT asset_id, asset_class_code FROM asset WHERE asset_id = $1',
        [asset_id],
      );
      const assetRow = assetResult.rows[0] as { asset_id: string; asset_class_code: number } | undefined;
      if (!assetRow) return null;

      // rigor: small — same governed slice. One asset -> one receipt -> one
      // order line -> that line's own unit_price_paise. procurement_receipt.
      // asset_id is UNIQUE and procurement_provisional enforces UNIQUE
      // (asset_id, line_id), so this join can return at most one row; no
      // total is divided or spread across assets, because none ever needs
      // to be — each asset's price is already a distinct column value.
      //
      // Purchase date = the order's own ordered_on (M26, DATE NOT NULL),
      // not asset.purchase_date: the real procurement-portal.ts receive
      // path never writes asset.purchase_date (confirmed by inspection —
      // zero references), so gating on that column made every receipted
      // asset refuse. ordered_on is a source-backed, always-populated date
      // on the exact order line this acquisition is allocated to.
      //
      // ownership_mode_code = 10 only: 20/30 require contract_period_id +
      // return_by (M26's own CHECK constraint), i.e. rented/leased, not
      // owned. The task spec is explicit — "Owned capital and recurring
      // opex remain separate" — so a rental never produces an acquisition
      // fact here; it is recurring opex, read through a different service.
      const receiptResult = await q.query(
        `SELECT r.receipt_id, r.document_id, l.unit_price_paise, o.currency, o.ordered_on::text AS ordered_on
           FROM procurement_receipt r
           JOIN procurement_order_line l ON l.line_id = r.line_id
           JOIN procurement_order o ON o.order_id = l.order_id
          WHERE r.asset_id = $1 AND l.ownership_mode_code = 10`,
        [asset_id],
      );
      const receiptRow = receiptResult.rows[0] as { receipt_id: string; document_id: string; unit_price_paise: string; currency: string; ordered_on: string } | undefined;

      if (!receiptRow) {
        // rigor: small — same governed slice. A tagged invoice with no
        // receipt-allocated price is a precise refusal, not the same
        // "nothing at all" as no evidence whatsoever.
        const taggedInvoice = await q.query(
          `SELECT d.document_id
             FROM document d
             JOIN document_tag t ON t.document_id = d.document_id
            WHERE t.entity_type_code = 10 AND t.entity_id = $1 AND d.document_type_code = 10
            LIMIT 1`,
          [asset_id],
        );
        const taggedRow = taggedInvoice.rows[0] as { document_id: string } | undefined;
        if (taggedRow) {
          throw new AcquisitionUnallocatedError(
            `NEEDS_LIVE_WIRE: asset '${asset_id}' has invoice evidence (document '${taggedRow.document_id}') but no per-asset allocation ` +
            "— no procurement_receipt ties this asset to a priced order line. itam.document_line carries no asset_id/entity_id column " +
            '(migrations/M06-facts-and-dials.up.sql), so the invoice total cannot be attributed to this specific asset; a per-asset figure ' +
            'requires an actual procurement_receipt row, not an inferred share of the invoice.',
          );
        }
        return null;
      }

      const movementResult = await q.query(
        'SELECT MIN(event_at) AS in_service_at FROM movement WHERE asset_id = $1 AND event_at IS NOT NULL',
        [asset_id],
      );
      const inServiceAtRaw = (movementResult.rows[0] as { in_service_at: Date | string | null } | undefined)?.in_service_at ?? null;
      if (inServiceAtRaw === null) return null;
      const inServiceAt = indiaDateFromInstant(inServiceAtRaw);

      return {
        asset_id: assetRow.asset_id,
        asset_class: null,
        acquisition_paise: toBigInt(receiptRow.unit_price_paise),
        currency: receiptRow.currency,
        purchase_date: receiptRow.ordered_on,
        in_service_date: inServiceAt,
        provenance: `procurement:receipt:${receiptRow.receipt_id}:document:${receiptRow.document_id}`,
      };
    },
  };
}
