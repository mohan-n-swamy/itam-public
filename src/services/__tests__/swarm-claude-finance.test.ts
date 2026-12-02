// rigor: small — service-level tests for the corrected claude-finance swarm
// lane scope (finance-portal.ts only; recovery-portal.ts was removed per
// root-feedback.md 2026-09-07: recovery-case is an explicit Phase1 cut,
// specs/001-itam-phase1/C29-CUT-PHASE1.md). Acceptance items applicable to
// this corrected scope per .session/itam-operational-launch/swarm/tasks/
// claude-finance.md § Runnable acceptance 1: denied employee reads/writes
// (covered at the HTTP layer in src/http/__tests__/swarm-claude-finance.
// test.ts), absent price versus zero, >JS-safe integer paise, acquisition
// source mismatch, historical policy boundary. The duplicate-incident /
// atomic-audit-failure / stale-decision / settlement-replay items were
// recovery-case-specific and no longer apply to this corrected scope; see
// result.md for that accounting.

import { describe, expect, it } from 'vitest';
import {
  getAcquisitionFact,
  getHistoricalPolicyBoundary,
  loadFinanceBudgetLine,
  evaluateAndRecordBreach,
  FinancePortalRefusedError,
} from '../finance-portal.js';
import type { AssetAcquisitionReader, AssetAcquisition } from '../finance-rollup.js';
import type { BudgetDb, BudgetLineRow, BudgetBreachEvaluationRow } from '../budget.js';
// rigor: small — same governed slice.
import type { Queryable } from '../../db/pool.js';
// rigor: small — same governed slice.
import type { CatalogDb, CatalogSkuVersionRow } from '../catalog.js';
// rigor: small — same governed slice, import for the adapter tests below.
// rigor: small — same governed slice.
import { createAssetAcquisitionReader, AcquisitionUnallocatedError } from '../../db/adapters/money-adapters.js';

// rigor: small — root-feedback.md (2026-09-08, third pass): "derive the SKU
// unit price from the current published catalogue row" — a minimal fake
// CatalogDb, exercising the real currentEffective/readSkuPrice logic
// (catalog.ts), not a canned price.
function fakeCatalogDb(versions: readonly CatalogSkuVersionRow[]): CatalogDb {
  return {
    async findSku() { return null; },
    async listSkuVersions(sku_code) { return versions.filter((v) => v.sku_code === sku_code); },
    async listSkuUpgradeability() { return []; },
    async listGradeSkuRules() { return []; },
    async listActiveSkus() { return []; },
  };
}

describe('finance-portal: acquisition source mismatch', () => {
  const reader = (fact: AssetAcquisition | null): AssetAcquisitionReader => ({
    async findAssetAcquisition() {
      return fact;
    },
  });

  it('refuses when the caller-expected source reference does not match the acquisition provenance', async () => {
    const fact: AssetAcquisition = {
      asset_id: 'asset-1', asset_class: 'end_user', acquisition_paise: 100_000_00n, currency: 'INR',
      purchase_date: '2026-01-01', in_service_date: '2026-01-05', provenance: 'invoice-store:doc-999',
    };
    await expect(
      getAcquisitionFact(reader(fact), { asset_id: 'asset-1', expected_source_reference: 'invoice-store:doc-111' }),
    ).rejects.toThrow(/AcquisitionSourceMismatchError/);
  });

  it('serves the fact when the expected source reference matches', async () => {
    const fact: AssetAcquisition = {
      asset_id: 'asset-1', asset_class: 'end_user', acquisition_paise: 100_000_00n, currency: 'INR',
      purchase_date: '2026-01-01', in_service_date: '2026-01-05', provenance: 'invoice-store:doc-999',
    };
    const served = await getAcquisitionFact(reader(fact), { asset_id: 'asset-1', expected_source_reference: 'invoice-store:doc-999' });
    expect(served.provenance).toBe('invoice-store:doc-999');
  });

  it('refuses with no evidence row rather than a zero figure', async () => {
    await expect(getAcquisitionFact(reader(null), { asset_id: 'asset-2' })).rejects.toThrow(FinancePortalRefusedError);
  });

  it('carries acquisition_paise beyond Number.MAX_SAFE_INTEGER as an exact bigint', async () => {
    const huge = 9_007_199_254_740_993n; // MAX_SAFE_INTEGER + 2, deliberately unrepresentable as a JS number
    const fact: AssetAcquisition = {
      asset_id: 'asset-3', asset_class: 'server', acquisition_paise: huge, currency: 'INR',
      purchase_date: '2026-01-01', in_service_date: '2026-01-05', provenance: 'invoice-store:doc-huge',
    };
    const served = await getAcquisitionFact(reader(fact), { asset_id: 'asset-3' });
    expect(served.acquisition_paise).toBe(huge);
    expect(served.acquisition_paise.toString()).toBe('9007199254740993');
  });
});

describe('finance-portal: historical policy boundary', () => {
  // rigor: small — same governed slice. Honest fake: filters by
  // effective_at against the decisionAt bind parameter, exactly as
  // readPublishedPolicy's own SQL does
  // ("WHERE effective_at<=COALESCE($1::timestamptz,statement_timestamp())
  // ORDER BY publication_number DESC LIMIT 1"), so this test exercises the
  // real historical-instant behaviour rather than a canned single row.
  type PublishedVersion = { publication_number: number; effective_on: string; effective_at: string };
  function txWithVersions(versions: readonly PublishedVersion[]): Queryable {
    return {
      async query(_sql, params) {
        // rigor: small — same governed slice. readPublishedPolicy passes
        // decisionAt as a Date (or null), not a string — comparing a raw
        // Date with `<=` against an ISO string coerces via Date#toString(),
        // never matching; this fake converts to ISO first, the way a real
        // pg driver serialises a timestamptz bind parameter.
        const bound = params?.[0] as Date | string | null | undefined;
        const decisionAt = bound instanceof Date ? bound.toISOString() : (bound ?? new Date().toISOString());
        const eligible = versions.filter((v) => v.effective_at <= decisionAt).sort((a, b) => b.publication_number - a.publication_number);
        const row = eligible[0];
        if (!row) return { rows: [], rowCount: 0 };
        return {
          rows: [{
            version_id: `v${row.publication_number}`, publication_number: row.publication_number, previous_version_id: null,
            effective_on: row.effective_on, effective_at: row.effective_at, published_at: row.effective_at,
            published_by: 'person-1', reason: 'initial import', values: {}, audit_event_id: 'audit-1', idempotency_key: 'key-1',
          }],
          rowCount: 1,
        };
      },
    };
  }

  it('reports unavailable for a date before any version was ever published', async () => {
    const tx = txWithVersions([{ publication_number: 1, effective_on: '2026-06-01', effective_at: '2026-06-01T00:00:00.000Z' }]);
    const result = await getHistoricalPolicyBoundary(tx, { as_of: '2026-01-01' });
    expect(result.available).toBe(false);
    if (!result.available) expect(result.reason).toMatch(/No policy version was published by 2026-01-01/);
  });

  it('reports unavailable with no policy published at all', async () => {
    const tx = txWithVersions([]);
    const result = await getHistoricalPolicyBoundary(tx, { as_of: '2026-01-01' });
    expect(result.available).toBe(false);
  });

  it('reports available for a date on or after the first published version, real historical instant', async () => {
    const tx = txWithVersions([{ publication_number: 1, effective_on: '2026-06-01', effective_at: '2026-06-01T00:00:00.000Z' }]);
    const result = await getHistoricalPolicyBoundary(tx, { as_of: '2026-07-01' });
    expect(result.available).toBe(true);
    if (result.available) expect(result.policy.publication_number).toBe(1);
  });

  it('resolves the version actually in force at a genuinely historical date, not always the latest', async () => {
    const tx = txWithVersions([
      { publication_number: 1, effective_on: '2026-06-01', effective_at: '2026-06-01T00:00:00.000Z' },
      { publication_number: 2, effective_on: '2026-08-01', effective_at: '2026-08-01T00:00:00.000Z' },
    ]);
    const historical = await getHistoricalPolicyBoundary(tx, { as_of: '2026-07-01' });
    expect(historical.available).toBe(true);
    if (historical.available) expect(historical.policy.publication_number).toBe(1);

    const current = await getHistoricalPolicyBoundary(tx, { as_of: '2026-09-01' });
    expect(current.available).toBe(true);
    if (current.available) expect(current.policy.publication_number).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// In-memory fake BudgetDb for loadFinanceBudgetLine / evaluateAndRecordBreach.
// ---------------------------------------------------------------------------

function fakeBudgetDb(overrides: Partial<BudgetDb> = {}): BudgetDb & { lines: BudgetLineRow[]; evaluations: BudgetBreachEvaluationRow[] } {
  const lines: BudgetLineRow[] = [];
  const evaluations: BudgetBreachEvaluationRow[] = [];
  const poolChecked = new Set<string>();
  const db: BudgetDb & { lines: BudgetLineRow[]; evaluations: BudgetBreachEvaluationRow[] } = {
    lines,
    evaluations,
    async transaction(fn) {
      return fn(db);
    },
    async findOpenBudgetLine(fy, quarter, category_code, location) {
      return lines.find((l) => l.fy === fy && l.quarter === quarter && l.category_code === category_code && l.location === location && l.valid_to === null) ?? null;
    },
    async insertBudgetLine(row) {
      lines.push(row);
    },
    async closeBudgetLine(budget_line_id, valid_to) {
      const line = lines.find((l) => l.budget_line_id === budget_line_id);
      if (line) lines[lines.indexOf(line)] = { ...line, valid_to };
    },
    // rigor: small — same governed slice.
    async listBudgetLines(fy, filters) {
      return lines
        .filter((l) => l.fy === fy
          && (filters?.quarter === undefined || l.quarter === filters.quarter)
          && (filters?.category_code === undefined || l.category_code === filters.category_code)
          && (filters?.location === undefined || l.location === filters.location))
        .slice()
        .sort((a, b) => b.valid_from.getTime() - a.valid_from.getTime());
    },
    async readPublishedSpend(_fy, _quarter, _category_code, locations) {
      return { manifest_id: 'memory-manifest', by_location: new Map(locations.map(location => [location, { actual_paise: 0n, committed_paise: 0n }])) };
    },
    async hasPoolCheckRecorded(request_id) {
      return poolChecked.has(request_id);
    },
    async insertBreachEvaluation(row) {
      evaluations.push(row);
    },
    async findLatestHiringPlanSnapshot() {
      return null;
    },
    async listForecastReportRows() {
      return [];
    },
    ...overrides,
  };
  // Test hook: mark a request's pool check as recorded.
  (db as unknown as { markPoolChecked(id: string): void }).markPoolChecked = (id: string) => poolChecked.add(id);
  return db;
}

describe('finance-portal: unsupported finance writes refuse before DB access', () => {
  it('refuses budget-line load without reading or writing a budget row', async () => {
    const db = fakeBudgetDb();
    await expect(
      loadFinanceBudgetLine(db, { fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ', budget_paise: 42_00_000_00n, loaded_by_actor_id: 'meera', idempotency_key: 'k-refused' }),
    ).rejects.toThrow(/LegacyBudgetLoadRefused/);
    expect(db.lines).toHaveLength(0);
    expect(db.evaluations).toHaveLength(0);
  });

  it('refuses breach evaluation without reading or writing a budget evaluation', async () => {
    const db = fakeBudgetDb();
    const catalog = fakeCatalogDb([]);
    await expect(
      evaluateAndRecordBreach(db, catalog, { request_id: 'REQ-1', sku_code: 1, fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ' }),
    ).rejects.toThrow(/CallerScopedBreachCheckRefused/);
    expect(db.lines).toHaveLength(0);
    expect(db.evaluations).toHaveLength(0);
  });
});

// rigor: small — same governed slice. Real source-backed
// createAssetAcquisitionReader adapter tests (money-adapters.ts), against a
// fake Queryable that mirrors the exact SQL shapes the rewritten adapter
// issues — asset lookup, procurement_receipt/order_line/order join,
// movement MIN(event_at) — so these tests exercise the real join logic,
// not a canned response. root-feedback.md (2026-09-08, Astra): the prior
// invoice-tagged-document version applied one invoice's entire total_paise
// to each tagged asset, which is a real allocation defect (document_line
// carries no asset_id at all — checked directly against
// migrations/M06-facts-and-dials.up.sql). Rewritten over
// itam.procurement_receipt (asset_id UNIQUE) -> procurement_order_line
// (unit_price_paise), an actual one-asset-to-one-line schema join.
describe('money-adapters: createAssetAcquisitionReader — real per-asset-allocated acquisition reads', () => {
  type AssetFixture = { asset_id: string; asset_class_code: number };
  type ReceiptFixture = { receipt_id: string; asset_id: string; line_id: string; document_id: string };
  // rigor: small — same governed slice. ownership_mode_code default 10
  // (owned) matches the common case; tests that need 20/30 (rented/leased)
  // set it explicitly.
  type OrderLineFixture = { line_id: string; order_id: string; unit_price_paise: string; ownership_mode_code?: number };
  // rigor: small — ordered_on is the purchase-date source (M26, DATE NOT
  // NULL): the real receive path never writes asset.purchase_date, so the
  // reader now reads this instead — see money-adapters.ts.
  type OrderFixture = { order_id: string; currency: string; ordered_on: string };
  type MovementFixture = { asset_id: string; event_at: Date | string | null };
  type DocumentTagFixture = { document_id: string; entity_id: string; entity_type_code: number; document_type_code: number };

  function fakeQueryable(fixtures: {
    assets: AssetFixture[]; receipts: ReceiptFixture[]; orderLines: OrderLineFixture[]; orders: OrderFixture[]; movements: MovementFixture[];
    documentTags?: DocumentTagFixture[];
  }): Queryable {
    return {
      async query(sql, params) {
        if (sql.includes('FROM asset WHERE asset_id')) {
          const assetId = params![0] as string;
          const row = fixtures.assets.find((a) => a.asset_id === assetId);
          return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
        }
        if (sql.includes('FROM procurement_receipt')) {
          const assetId = params![0] as string;
          // rigor: small — same governed slice. procurement_receipt.asset_id
          // is UNIQUE on the real schema, so this fake only ever returns at
          // most one row per asset — the multi-asset scenario below tests
          // that TWO DIFFERENT assets each get their OWN receipt row, never
          // that one row is shared or divided between them.
          const receipt = fixtures.receipts.find((r) => r.asset_id === assetId);
          if (!receipt) return { rows: [], rowCount: 0 };
          const line = fixtures.orderLines.find((l) => l.line_id === receipt.line_id);
          if (!line) return { rows: [], rowCount: 0 };
          if ((line.ownership_mode_code ?? 10) !== 10) return { rows: [], rowCount: 0 };
          const order = fixtures.orders.find((o) => o.order_id === line.order_id);
          if (!order) return { rows: [], rowCount: 0 };
          // rigor: small
          return { rows: [{ receipt_id: receipt.receipt_id, document_id: receipt.document_id, unit_price_paise: line.unit_price_paise, currency: order.currency, ordered_on: order.ordered_on }], rowCount: 1 };
        }
        if (sql.includes('FROM document d')) {
          const assetId = params![0] as string;
          const tagged = (fixtures.documentTags ?? []).find((t) => t.entity_id === assetId && t.entity_type_code === 10 && t.document_type_code === 10);
          return { rows: tagged ? [{ document_id: tagged.document_id }] : [], rowCount: tagged ? 1 : 0 };
        }
        if (sql.includes('MIN(event_at)')) {
          const assetId = params![0] as string;
          const events = fixtures.movements.filter((m) => m.asset_id === assetId && m.event_at !== null);
          if (events.length === 0) return { rows: [{ in_service_at: null }], rowCount: 1 };
          const earliest = events.map((m) => new Date(m.event_at as Date | string).getTime()).sort((a, b) => a - b)[0]!;
          // rigor: small — same governed slice. Returns an actual JS Date,
          // exactly as pg's real TIMESTAMPTZ type parser does — this is the
          // "actual DB test with Date response" root asked for; a string
          // fixture here would never have caught the slice(0,10) defect.
          return { rows: [{ in_service_at: new Date(earliest) }], rowCount: 1 };
        }
        throw new Error(`unexpected query in fake: ${sql}`);
      },
    };
  }

  it('returns a real per-unit price via the receipt -> order line join, never a copied invoice total', async () => {
    const q = fakeQueryable({
      assets: [{ asset_id: 'asset-1', asset_class_code: 10 }],
      receipts: [{ receipt_id: 'receipt-1', asset_id: 'asset-1', line_id: 'line-1', document_id: 'doc-1' }],
      orderLines: [{ line_id: 'line-1', order_id: 'order-1', unit_price_paise: '9500000' }],
      orders: [{ order_id: 'order-1', currency: 'INR', ordered_on: '2026-02-10' }],
      movements: [{ asset_id: 'asset-1', event_at: new Date('2026-01-05T18:30:00.000Z') }],
    });
    const reader = createAssetAcquisitionReader(q);
    const fact = await reader.findAssetAcquisition('asset-1');
    expect(fact).not.toBeNull();
    expect(fact!.asset_class).toBeNull();
    expect(fact!.acquisition_paise).toBe(9_500_000n);
    expect(fact!.currency).toBe('INR');
    expect(fact!.purchase_date).toBe('2026-02-10');
    expect(fact!.provenance).toBe('procurement:receipt:receipt-1:document:doc-1');
  });
  // rigor: small

  // rigor: small — same governed slice. root-feedback.md (2026-09-08,
  // Astra): "Test multi-asset invoice ... don't bless copied totals." Two
  // assets, two DIFFERENT receipts against two DIFFERENT order lines that
  // happen to share the same evidence document_id (the multi-asset-invoice
  // scenario) — each asset must get its own line's own price, never the
  // other asset's price and never a combined/divided total.
  it('two assets receipted off order lines sharing one evidence document each get their own line price, not a shared or divided total', async () => {
    const q = fakeQueryable({
      assets: [
        { asset_id: 'asset-a', asset_class_code: 10 },
        { asset_id: 'asset-b', asset_class_code: 10 },
      ],
      receipts: [
        { receipt_id: 'receipt-a', asset_id: 'asset-a', line_id: 'line-a', document_id: 'doc-multi' },
        { receipt_id: 'receipt-b', asset_id: 'asset-b', line_id: 'line-b', document_id: 'doc-multi' },
      ],
      orderLines: [
        { line_id: 'line-a', order_id: 'order-multi', unit_price_paise: '4000000' },
        { line_id: 'line-b', order_id: 'order-multi', unit_price_paise: '6000000' },
      ],
      orders: [{ order_id: 'order-multi', currency: 'INR', ordered_on: '2026-02-10' }],
      movements: [
        { asset_id: 'asset-a', event_at: new Date('2026-01-05T00:00:00.000Z') },
        { asset_id: 'asset-b', event_at: new Date('2026-01-06T00:00:00.000Z') },
      ],
    });
    const reader = createAssetAcquisitionReader(q);
    const factA = await reader.findAssetAcquisition('asset-a');
    const factB = await reader.findAssetAcquisition('asset-b');
    expect(factA!.acquisition_paise).toBe(4_000_000n);
    expect(factB!.acquisition_paise).toBe(6_000_000n);
    expect(factA!.acquisition_paise + factB!.acquisition_paise).not.toBe(4_000_000n);
    expect(factA!.acquisition_paise + factB!.acquisition_paise).not.toBe(6_000_000n);
  });

  it('returns null (never a guessed figure) when an asset has purchase evidence but no procurement receipt at all — services/mixed-evidence case with no per-asset allocation', async () => {
    const q = fakeQueryable({
      assets: [{ asset_id: 'asset-3', asset_class_code: 10 }],
      receipts: [], orderLines: [], orders: [],
      movements: [{ asset_id: 'asset-3', event_at: new Date('2026-01-05T00:00:00.000Z') }],
    });
    const reader = createAssetAcquisitionReader(q);
    expect(await reader.findAssetAcquisition('asset-3')).toBeNull();
  });

  it('returns null (not a zero) for an asset that has no evidence of any kind, not even a movement', async () => {
    const q = fakeQueryable({ assets: [{ asset_id: 'asset-2', asset_class_code: 10 }], receipts: [], orderLines: [], orders: [], movements: [] });
    const reader = createAssetAcquisitionReader(q);
    expect(await reader.findAssetAcquisition('asset-2')).toBeNull();
  });

  it('returns null when the asset has no recorded movement (no in-service date to pro-rate from)', async () => {
    const q = fakeQueryable({
      assets: [{ asset_id: 'asset-4', asset_class_code: 10 }],
      receipts: [{ receipt_id: 'receipt-4', asset_id: 'asset-4', line_id: 'line-4', document_id: 'doc-4' }],
      orderLines: [{ line_id: 'line-4', order_id: 'order-4', unit_price_paise: '5000000' }],
      orders: [{ order_id: 'order-4', currency: 'INR', ordered_on: '2026-02-10' }],
      movements: [],
    });
    const reader = createAssetAcquisitionReader(q);
    expect(await reader.findAssetAcquisition('asset-4')).toBeNull();
  });

  // rigor: small — same governed slice. root-feedback.md (2026-09-08,
  // Astra): "String(pg Date).slice(0,10) corrupts MIN(event_at) Date from
  // PG... actual DB test with Date response." This asserts the exact
  // regression: an event_at just after IST midnight (18:30 UTC the
  // previous day) must resolve to the IST calendar date, not a
  // locale-formatted string slice of a raw Date.
  it('resolves in_service_date to the correct IST calendar date from a real Date-typed MIN(event_at), not a corrupted string slice', async () => {
    const q = fakeQueryable({
      assets: [{ asset_id: 'asset-6', asset_class_code: 10 }],
      receipts: [{ receipt_id: 'receipt-6', asset_id: 'asset-6', line_id: 'line-6', document_id: 'doc-6' }],
      orderLines: [{ line_id: 'line-6', order_id: 'order-6', unit_price_paise: '5000000' }],
      orders: [{ order_id: 'order-6', currency: 'INR', ordered_on: '2026-02-10' }],
      // 2026-07-01T18:30:00.000Z UTC = 2026-07-02T00:00:00 IST — the exact
      // boundary case that a naive String(date).slice(0,10) gets wrong
      // (it would read a locale-formatted "Wed Jul 01 2026", not an ISO
      // date, and even a correct ISO slice of the raw UTC instant would
      // read 07-01, one day off from the true IST calendar date 07-02).
      movements: [{ asset_id: 'asset-6', event_at: new Date('2026-07-01T18:30:00.000Z') }],
    });
    const reader = createAssetAcquisitionReader(q);
    const fact = await reader.findAssetAcquisition('asset-6');
    expect(fact!.in_service_date).toBe('2026-07-02');
  });

  // rigor: small — same governed slice. root-feedback.md (2026-09-08,
  // Astra, second pass): "Owned capital and recurring opex remain
  // separate." A rented/leased order line (ownership_mode_code 20 or 30,
  // per M26's own CHECK constraint) must never produce an acquisition
  // fact, even if a receipt exists — rentals are recurring opex, not
  // depreciable capital.
  it('returns null for a receipted asset whose order line is rented (ownership_mode_code 20), never an acquisition fact', async () => {
    const q = fakeQueryable({
      assets: [{ asset_id: 'asset-7', asset_class_code: 10 }],
      receipts: [{ receipt_id: 'receipt-7', asset_id: 'asset-7', line_id: 'line-7', document_id: 'doc-7' }],
      orderLines: [{ line_id: 'line-7', order_id: 'order-7', unit_price_paise: '5000000', ownership_mode_code: 20 }],
      orders: [{ order_id: 'order-7', currency: 'INR', ordered_on: '2026-02-10' }],
      movements: [{ asset_id: 'asset-7', event_at: new Date('2026-01-05T00:00:00.000Z') }],
    });
    const reader = createAssetAcquisitionReader(q);
    expect(await reader.findAssetAcquisition('asset-7')).toBeNull();
  });

  // rigor: small — same governed slice. root-feedback.md (2026-09-08,
  // Astra, second pass): "If unallocated, precise NEEDS_LIVE_WIRE/refusal;
  // don't spread or assume." An invoice tagged to the asset but with no
  // procurement_receipt allocating a price to it is a distinct, precise
  // refusal — not the same silent null as "no evidence exists at all".
  it('throws AcquisitionUnallocatedError when an invoice is tagged to the asset but no receipt allocates a price to it', async () => {
    const q = fakeQueryable({
      assets: [{ asset_id: 'asset-8', asset_class_code: 10 }],
      receipts: [], orderLines: [], orders: [],
      documentTags: [{ document_id: 'doc-unallocated', entity_id: 'asset-8', entity_type_code: 10, document_type_code: 10 }],
      movements: [{ asset_id: 'asset-8', event_at: new Date('2026-01-05T00:00:00.000Z') }],
    });
    const reader = createAssetAcquisitionReader(q);
    await expect(reader.findAssetAcquisition('asset-8')).rejects.toThrow(AcquisitionUnallocatedError);
    await expect(reader.findAssetAcquisition('asset-8')).rejects.toThrow(/doc-unallocated/);
  });

  it('still returns null (not a refusal) when there is no invoice tag at all and no receipt', async () => {
    const q = fakeQueryable({
      assets: [{ asset_id: 'asset-9', asset_class_code: 10 }],
      receipts: [], orderLines: [], orders: [], documentTags: [],
      movements: [{ asset_id: 'asset-9', event_at: new Date('2026-01-05T00:00:00.000Z') }],
    });
    const reader = createAssetAcquisitionReader(q);
    expect(await reader.findAssetAcquisition('asset-9')).toBeNull();
  });
});
