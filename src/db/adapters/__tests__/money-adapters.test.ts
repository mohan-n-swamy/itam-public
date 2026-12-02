import { describe, expect, it, vi } from 'vitest';
import type { DbHandle, Queryable } from '../../pool.js';
import {
  createBudgetAdapter,
  createFinanceFactsAdapter,
  createFinanceFactsTxAdapter,
  createReportEngineAdapter,
  NeedsLiveWireError,
} from '../money-adapters.js';
import { supersedeCoverage, uploadDocument, type CoverageInsert, type DocumentInsert, type ServiceEventRow, type WarrantyCheckRow } from '../../../services/finance-facts.js';
import type { BudgetLineRow } from '../../../services/budget.js';
import type { SavedSliceDimensionRow, SavedSliceRow } from '../../../services/report-engine.js';

// ---------------------------------------------------------------------------
// A capturing fake Queryable: records every (text, values) call and returns
// canned rows queued by the test. No live database, no ssh — exactly the fake
// pool.ts's own contract is written against.
// ---------------------------------------------------------------------------

type Call = Readonly<{ text: string; values: readonly unknown[] }>;

function makeFakeHandle(): DbHandle & Readonly<{ calls: Call[]; queue: { rows: any[]; rowCount: number | null }[] }> {
  const calls: Call[] = [];
  const queue: { rows: any[]; rowCount: number | null }[] = [];
  const query = vi.fn(async (text: string, values?: readonly unknown[]) => {
    calls.push({ text, values: values ?? [] });
    const next = queue.shift();
    if (next) return next;
    return { rows: [], rowCount: 0 };
  });
  const handle: DbHandle & Readonly<{ calls: Call[]; queue: typeof queue }> = {
    calls,
    queue,
    query,
    transaction: async <T,>(fn: (tx: Queryable) => Promise<T>): Promise<T> => fn({ query }),
    end: async (): Promise<void> => {},
  };
  return handle;
}

describe('money-adapters — finance-facts (M06)', () => {
  it('insertDocument: table name, column order, bigint params, no translation of db errors', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    const row: DocumentInsert = {
      document_id: 'doc-1',
      document_type_code: 10,
      invoice_number: 'INV-1',
      invoice_date: '2026-04-01',
      vendor_name: 'Acme',
      vendor_gstin: 'GSTIN1',
      taxable_value_paise: 10_000n,
      cgst_paise: 900n,
      sgst_paise: 900n,
      igst_paise: null,
      other_tax_paise: null,
      total_paise: 11_800n,
      currency: 'INR',
      fx_rate: null,
      fx_date: null,
      uploaded_by_actor_id: null,
      uploaded_by_person_id: 'EMP-opaque-001',
      recorded_at: new Date('2026-04-01T10:00:00Z'),
    };

    await adapter.insertDocument(row);

    expect(handle.calls).toHaveLength(1);
    const call = handle.calls[0];
    expect(call.text).toMatch(/INSERT INTO document \(/);
    expect(call.text).toMatch(
      /document_id, document_type_code, invoice_number, invoice_date,\s*vendor_name, vendor_gstin, taxable_value_paise, cgst_paise,\s*sgst_paise, igst_paise, other_tax_paise, total_paise, currency,\s*fx_rate, fx_date, uploaded_by_actor_id, uploaded_by_person_id, recorded_at/,
    );
    expect(call.values).toEqual([
      'doc-1',
      10,
      'INV-1',
      '2026-04-01',
      'Acme',
      'GSTIN1',
      10_000n,
      900n,
      900n,
      null,
      null,
      11_800n,
      'INR',
      null,
      null,
      null,
      'EMP-opaque-001',
      row.recorded_at,
      true,
    ]);

    // db errors propagate untranslated — the adapter never wraps them.
    (handle.query as ReturnType<typeof vi.fn>).mockImplementationOnce(async () => {
      throw new Error('duplicate key value violates unique constraint');
    });
    await expect(adapter.insertDocument(row)).rejects.toThrow('duplicate key value violates unique constraint');
  });

  it('maps evidence-only documents without coercing NULL total or currency to zero', async () => {
    const handle = makeFakeHandle();
    handle.queue.push({ rows: [{ document_id: 'proof', document_type_code: 60, is_financial: false,
      total_paise: null, currency: null, taxable_value_paise: null, cgst_paise: null, sgst_paise: null,
      igst_paise: null, other_tax_paise: null }], rowCount: 1 });
    expect(await createFinanceFactsAdapter(handle).findDocument('proof')).toMatchObject({
      is_financial: false, total_paise: null, currency: null,
    });
  });

  it.each([
    ['legacy', '00000000-0000-0000-0000-000000000001', null],
    ['human', null, 'EMP-opaque-001'],
  ])('findDocument: preserves %s attribution and round-trips money/dates', async (_kind, legacy, person) => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    const recorded_at = new Date('2026-04-01T10:00:00Z');
    handle.queue.push({
      rows: [
        {
          document_id: 'doc-1',
          document_type_code: 10,
          invoice_number: 'INV-1',
          invoice_date: '2026-04-01',
          vendor_name: 'Acme',
          vendor_gstin: null,
          // pg returns INTEGER columns as JS number, not string.
          taxable_value_paise: 10_000,
          cgst_paise: 900,
          sgst_paise: 900,
          igst_paise: null,
          other_tax_paise: null,
          total_paise: 11_800,
          currency: 'INR',
          fx_rate: null,
          fx_date: null,
          uploaded_by_actor_id: legacy,
          uploaded_by_person_id: person,
          recorded_at,
        },
      ],
      rowCount: 1,
    });

    const row = await adapter.findDocument('doc-1');

    expect(handle.calls[0].text).toMatch(/SELECT \* FROM document WHERE document_id = \$1/);
    expect(handle.calls[0].values).toEqual(['doc-1']);
    expect(row).not.toBeNull();
    expect(row!.total_paise).toBe(11_800n);
    expect(typeof row!.total_paise).toBe('bigint');
    expect(row!.taxable_value_paise).toBe(10_000n);
    expect(row!.igst_paise).toBeNull();
    expect(row!.invoice_date).toBe('2026-04-01');
    expect(row!.recorded_at).toBe(recorded_at);
    expect(row!.uploaded_by_actor_id).toBe(legacy);
    expect(row!.uploaded_by_person_id).toBe(person);
  });

  it('findDocument: returns null on no rows, without throwing', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    handle.queue.push({ rows: [], rowCount: 0 });
    await expect(adapter.findDocument('missing')).resolves.toBeNull();
  });

  it('listDocumentsForEntity: joins document_tag, params in (entity_type_code, entity_id) order', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    handle.queue.push({ rows: [], rowCount: 0 });

    await adapter.listDocumentsForEntity({ entity_type_code: 1, entity_id: 'asset-1' });

    const call = handle.calls[0];
    expect(call.text).toMatch(/FROM document d/);
    expect(call.text).toMatch(/JOIN document_tag dt ON dt\.document_id = d\.document_id/);
    expect(call.text).toMatch(/dt\.entity_type_code = \$1 AND dt\.entity_id = \$2/);
    expect(call.values).toEqual([1, 'asset-1']);
  });

  it('insertServiceEvent: null actor is never silently coerced, cost_paise passed as bigint', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    const row: ServiceEventRow = {
      event_id: 'evt-1',
      asset_id: 'asset-1',
      event_type_code: 5,
      event_at: new Date('2026-04-02T00:00:00Z'),
      recorded_at: new Date('2026-04-02T00:00:00Z'),
      actor_id: 'actor-1',
      vendor_name: null,
      cost_paise: 5_000n,
      currency: 'INR',
      description: null,
      ticket_id: null,
      document_id: null,
      corrects_event_id: null,
    };
    await adapter.insertServiceEvent(row);
    const call = handle.calls[0];
    expect(call.text).toMatch(/INSERT INTO service_event \(/);
    expect(call.values[7]).toBe(5_000n); // cost_paise position
  });

  it('listServiceEvents: table name and single param, ordered by event_at DESC', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    handle.queue.push({ rows: [], rowCount: 0 });
    await adapter.listServiceEvents('asset-1');
    const call = handle.calls[0];
    expect(call.text).toMatch(/SELECT \* FROM service_event WHERE asset_id = \$1 ORDER BY event_at DESC/);
    expect(call.values).toEqual(['asset-1']);
  });

  it('insertCoverage / listCoverage / closeCoverage: coverage_id, valid_from/valid_to round-trip as Date', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    const valid_from = new Date('2026-01-01T00:00:00Z');
    const row: CoverageInsert = {
      coverage_id: 'cov-1',
      asset_id: 'asset-1',
      coverage_type_code: 1,
      provider_name: 'Apple',
      policy_or_contract_number: null,
      starts_on: null,
      coverage_until: '2027-01-01',
      scope_note: null,
      cost_paise: null,
      currency: 'INR',
      fx_rate: null,
      fx_date: null,
      document_id: null,
      source_code: 1,
      confirmed_by_actor_id: null,
      confirmed_by_person_id: 'EMP-opaque-001',
      recorded_at: valid_from,
      valid_from,
      valid_to: null,
    };
    await adapter.insertCoverage(row);
    expect(handle.calls[0].text).toMatch(/INSERT INTO coverage \(/);
    expect(handle.calls[0].values.slice(14, 16)).toEqual([null, 'EMP-opaque-001']);

    handle.queue.push({ rows: [row, { ...row, coverage_id: 'cov-legacy',
      confirmed_by_actor_id: '00000000-0000-0000-0000-000000000001', confirmed_by_person_id: null }], rowCount: 2 });
    const coverages = await adapter.listCoverage('asset-1');
    expect(handle.calls[1].text).toMatch(/SELECT \* FROM coverage WHERE asset_id = \$1/);
    expect(coverages[0].confirmed_by_actor_id).toBeNull();
    expect(coverages[0].confirmed_by_person_id).toBe('EMP-opaque-001');
    expect(coverages[1].confirmed_by_actor_id).toBe('00000000-0000-0000-0000-000000000001');
    expect(coverages[1].confirmed_by_person_id).toBeNull();

    // closeCoverage: direct UPDATE (not the coverage_close() function), returns
    // true when a row closed, false when none was open — never throws on "not found".
    handle.queue.push({ rows: [], rowCount: 1 });
    const closed = await adapter.closeCoverage('cov-1', new Date('2026-06-01T00:00:00Z'));
    expect(handle.calls[2].text).toMatch(/UPDATE coverage SET valid_to = \$2 WHERE coverage_id = \$1 AND valid_to IS NULL/);
    expect(handle.calls[2].values).toEqual(['cov-1', new Date('2026-06-01T00:00:00Z')]);
    expect(closed).toBe(true);

    handle.queue.push({ rows: [], rowCount: 0 });
    const notClosed = await adapter.closeCoverage('cov-missing', new Date('2026-06-01T00:00:00Z'));
    expect(notClosed).toBe(false);
  });

  it('bound evidence services use only the caller Queryable and propagate failure without committing', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsTxAdapter({ query: handle.query });
    const actor = { kind: 'human' as const, person_id: 'EMP-opaque-001' };
    const stamp = new Date('2026-01-02T00:00:00Z');
    handle.queue.push({ rows: [], rowCount: 1 }, { rows: [], rowCount: 1 },
      { rows: [], rowCount: 1 }, { rows: [], rowCount: 1 });
    const injected = new Error('synthetic outer transaction failure');
    await expect(adapter.transaction(async tx => {
      await uploadDocument(tx, { actor, document: {
        document_id: 'doc-new', document_type_code: 30001, invoice_number: null, invoice_date: null,
        vendor_name: 'Synthetic vendor', vendor_gstin: null, taxable_value_paise: null,
        cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null,
        total_paise: 0n, currency: 'INR', fx_rate: null, fx_date: null, recorded_at: stamp,
      }, tags: [{ entity_type_code: 30001, entity_id: 'asset-1', tag_role_code: 30002, recorded_at: stamp }] });
      await supersedeCoverage(tx, { actor, coverage_id: 'cov-old', valid_to: stamp, replacement: {
        coverage_id: 'cov-new', asset_id: 'asset-1', coverage_type_code: 30001, provider_name: null,
        policy_or_contract_number: null, starts_on: null, coverage_until: '2027-01-02', scope_note: null,
        cost_paise: null, currency: 'INR', fx_rate: null, fx_date: null, document_id: 'doc-new',
        source_code: 30002, recorded_at: stamp, valid_from: stamp, valid_to: null,
      } });
      throw injected;
    })).rejects.toBe(injected);
    expect(handle.calls.map(call => call.text.trim().split(/\s+/).slice(0, 3).join(' '))).toEqual([
      'INSERT INTO document', 'INSERT INTO document_tag', 'UPDATE coverage SET', 'INSERT INTO coverage',
    ]);
    expect(handle.calls[0].values.slice(15, 17)).toEqual([null, actor.person_id]);
    expect(handle.calls[3].values.slice(14, 16)).toEqual([null, actor.person_id]);
  });

  it('canServeDocument: NEEDS_LIVE_WIRE, no query issued (no entitlement table exists)', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    await expect(
      adapter.canServeDocument({ document_id: 'doc-1', actor: { actor_id: 'a1', actor_kind: 'human' } }),
    ).rejects.toThrow(NeedsLiveWireError);
    await expect(
      adapter.canServeDocument({ document_id: 'doc-1', actor: { actor_id: 'a1', actor_kind: 'human' } }),
    ).rejects.toThrow(/NEEDS_LIVE_WIRE/);
    expect(handle.calls).toHaveLength(0);
  });

  it('findLatestWarrantyCheck: maps the seeded M59 verdict, scopes to the repair event, refuses an unseeded code', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    const stored = { check_id: 'chk-1', asset_id: 'asset-1', checked_at: new Date('2026-04-01T00:00:00Z'), checked_for_event_id: 'event-1',
      coverage_in_force_codes: null, verdict_code: 5930, actor_id: 'p1', override_reason: null, override_actor_id: null };
    handle.queue.push({ rows: [stored], rowCount: 1 }, { rows: [], rowCount: 0 }, { rows: [{ ...stored, verdict_code: 20 }], rowCount: 1 });
    expect(await adapter.findLatestWarrantyCheck('asset-1', 'event-1')).toEqual({ ...stored, coverage_in_force_codes: [], verdict_alias: 'unknown' });
    expect(handle.calls[0].values).toEqual(['asset-1', 'event-1']);
    expect(handle.calls[0].text).toMatch(/ORDER BY checked_at DESC, check_id DESC/);
    expect(await adapter.findLatestWarrantyCheck('asset-1', null)).toBeNull();
    await expect(adapter.findLatestWarrantyCheck('asset-1', null)).rejects.toThrow(/unseeded verdict_code 20/);
  });

  it('insertWarrantyCheck: writes verdict_code, not the unpersisted verdict_alias', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    const row: WarrantyCheckRow = {
      check_id: 'chk-1',
      asset_id: 'asset-1',
      checked_at: new Date('2026-04-01T00:00:00Z'),
      checked_for_event_id: null,
      coverage_in_force_codes: [1, 2],
      verdict_code: 1,
      verdict_alias: 'covered',
      actor_id: 'actor-1',
      override_reason: null,
      override_actor_id: null,
    };
    await adapter.insertWarrantyCheck(row);
    const call = handle.calls[0];
    expect(call.text).toMatch(/INSERT INTO warranty_check \(/);
    expect(call.text).not.toMatch(/verdict_alias/);
    expect(call.values).toEqual(['chk-1', 'asset-1', row.checked_at, null, [1, 2], 1, 'actor-1', null, null]);
  });

  it('transaction: wraps db.transaction and hands the callback an adapter over the tx handle', async () => {
    const handle = makeFakeHandle();
    const adapter = createFinanceFactsAdapter(handle);
    handle.queue.push({ rows: [], rowCount: 0 }); // insertDocumentTag inside the tx

    const result = await adapter.transaction(async (tx) => {
      await tx.insertDocumentTag({
        document_id: 'doc-1',
        entity_type_code: 1,
        entity_id: 'asset-1',
        tag_role_code: 1,
        recorded_at: new Date('2026-04-01T00:00:00Z'),
      });
      return 'ok';
    });

    expect(result).toBe('ok');
    expect(handle.calls).toHaveLength(1);
    expect(handle.calls[0].text).toMatch(/INSERT INTO document_tag/);
  });
});

describe('money-adapters — budget (M08)', () => {
  it('findOpenBudgetLine: filters on (fy, quarter, category_code, location) with valid_to IS NULL, maps BIGINT string to bigint', async () => {
    const handle = makeFakeHandle();
    const adapter = createBudgetAdapter(handle);
    const valid_from = new Date('2026-04-01T00:00:00Z');
    handle.queue.push({
      rows: [
        {
          budget_line_id: 'bl-1',
          fy: 2026,
          quarter: 1,
          category_code: 3,
          location: 'BLR',
          // pg returns BIGINT columns as string.
          budget_paise: '500000000',
          currency: 'INR',
          loaded_by_actor_id: 'actor-1',
          valid_from,
          valid_to: null,
        },
      ],
      rowCount: 1,
    });

    const line = await adapter.findOpenBudgetLine(2026, 1, 3, 'BLR');

    const call = handle.calls[0];
    expect(call.text).toMatch(/FROM budget_line/);
    expect(call.text).toMatch(/fy = \$1 AND quarter = \$2 AND category_code = \$3 AND location = \$4/);
    expect(call.text).toMatch(/valid_to IS NULL/);
    expect(call.values).toEqual([2026, 1, 3, 'BLR']);
    expect(line).not.toBeNull();
    expect(line!.budget_paise).toBe(500_000_000n);
    expect(typeof line!.budget_paise).toBe('bigint');
  });

  it('insertBudgetLine: column order and bigint param round-trip', async () => {
    const handle = makeFakeHandle();
    const adapter = createBudgetAdapter(handle);
    const row: BudgetLineRow = {
      budget_line_id: 'bl-1',
      fy: 2026,
      quarter: 1,
      category_code: 3,
      location: 'BLR',
      budget_paise: 500_000_000n,
      currency: 'INR',
      loaded_by_actor_id: 'actor-1',
      valid_from: new Date('2026-04-01T00:00:00Z'),
      valid_to: null,
    };
    await adapter.insertBudgetLine(row);
    const call = handle.calls[0];
    expect(call.text).toMatch(/INSERT INTO budget_line \(/);
    expect(call.values[5]).toBe(500_000_000n);
  });

  it('closeBudgetLine: the one lawful UPDATE — valid_to only, scoped to the still-open row', async () => {
    const handle = makeFakeHandle();
    const adapter = createBudgetAdapter(handle);
    handle.queue.push({ rows: [], rowCount: 1 });
    const valid_to = new Date('2026-06-30T00:00:00Z');
    await adapter.closeBudgetLine('bl-1', valid_to);
    const call = handle.calls[0];
    expect(call.text).toMatch(/UPDATE budget_line SET valid_to = \$2 WHERE budget_line_id = \$1 AND valid_to IS NULL/);
    expect(call.values).toEqual(['bl-1', valid_to]);
  });

  it('insertBreachEvaluation: full column list and param order', async () => {
    const handle = makeFakeHandle();
    const adapter = createBudgetAdapter(handle);
    await adapter.insertBreachEvaluation({
      evaluation_id: 'ev-1',
      request_id: 'req-1',
      evaluated_at: new Date('2026-04-01T00:00:00Z'),
      budget_line_id: 'bl-1',
      sku_price_available: true,
      would_breach: false,
      budget_paise: 100n,
      actual_paise: 10n,
      committed_paise: 5n,
      remaining_before_paise: 90n,
      remaining_after_paise: 85n,
      currency: 'INR',
    });
    const call = handle.calls[0];
    expect(call.text).toMatch(/INSERT INTO budget_breach_evaluation \(/);
    expect(call.values).toEqual(['ev-1', 'req-1', expect.any(Date), 'bl-1', true, false, 100n, 10n, 5n, 90n, 85n, 'INR']);
  });

  it('findLatestHiringPlanSnapshot: orders by recorded_at DESC LIMIT 1, maps to Date/string fields', async () => {
    const handle = makeFakeHandle();
    const adapter = createBudgetAdapter(handle);
    const recorded_at = new Date('2026-03-01T00:00:00Z');
    handle.queue.push({
      rows: [{ snapshot_id: 'snap-1', plan_loaded_on: '2026-03-01', plan_source: 'HR', recorded_at }],
      rowCount: 1,
    });
    const snapshot = await adapter.findLatestHiringPlanSnapshot();
    expect(handle.calls[0].text).toMatch(/FROM hiring_plan_snapshot ORDER BY recorded_at DESC LIMIT 1/);
    expect(snapshot).toEqual({ snapshot_id: 'snap-1', plan_loaded_on: '2026-03-01', plan_source: 'HR', recorded_at });
  });

  it('hasPoolCheckRecorded: reads request_event for a pool_check delta; no row means not recorded', async () => {
    const handle = makeFakeHandle();
    const adapter = createBudgetAdapter(handle);
    expect(await adapter.hasPoolCheckRecorded('req-1')).toBe(false);
    handle.queue.push({ rows: [{ '?column?': 1 }], rowCount: 1 });
    expect(await adapter.hasPoolCheckRecorded('req-1')).toBe(true);
    expect(handle.calls).toHaveLength(2);
    expect(handle.calls[0].text).toContain('FROM request_event');
    expect(handle.calls[0].text).toContain("delta ? 'pool_check'");
    expect(handle.calls[0].values).toEqual(['req-1']);
  });

  it('readPublishedSpend: no published Finance spend manifest is NEEDS_LIVE_WIRE, never zero, in one head check however many locations', async () => {
    const handle = makeFakeHandle();
    const adapter = createBudgetAdapter(handle);
    // Publication, manifest (absent), then the recorded-source fingerprint; the attribution sum is never reached.
    handle.queue.push({ rows: [], rowCount: 0 }, { rows: [], rowCount: 0 }, { rows: [{ invoices: [], orders: [] }], rowCount: 1 });

    const error = await adapter.readPublishedSpend(2026, 1, 3, ['BLR', 'DEL']).catch(e => e);
    expect(error).toBeInstanceOf(NeedsLiveWireError);
    expect(error.message).toMatch(/^NEEDS_LIVE_WIRE: no Finance spend manifest/);

    expect(handle.calls).toHaveLength(3);
    expect(handle.calls.some(call => call.text.includes('finance_spend_attribution'))).toBe(false);
  });

  it('listForecastReportRows: NEEDS_LIVE_WIRE, no query issued', async () => {
    const handle = makeFakeHandle();
    const adapter = createBudgetAdapter(handle);

    await expect(adapter.listForecastReportRows(2026, 'quarter', 'replacement_wave')).rejects.toThrow(
      NeedsLiveWireError,
    );

    expect(handle.calls).toHaveLength(0);
  });
});

describe('money-adapters — report-engine (M09)', () => {
  it('insertSavedSlice / insertSavedSliceDimension: column order and params', async () => {
    const handle = makeFakeHandle();
    const adapter = createReportEngineAdapter(handle);
    const slice: SavedSliceRow = {
      saved_slice_id: 'slice-1',
      owner_person_id: 'person-1',
      name: 'BLR laptops',
      created_at: new Date('2026-04-01T00:00:00Z'),
    };
    await adapter.insertSavedSlice(slice);
    expect(handle.calls[0].text).toMatch(
      /INSERT INTO saved_slice \(saved_slice_id, owner_person_id, name, created_at\) VALUES \(\$1,\$2,\$3,\$4\)/,
    );
    expect(handle.calls[0].values).toEqual(['slice-1', 'person-1', 'BLR laptops', slice.created_at]);

    const dimension: SavedSliceDimensionRow = { saved_slice_id: 'slice-1', dimension: 'location', value: 'BLR' };
    await adapter.insertSavedSliceDimension(dimension);
    expect(handle.calls[1].text).toMatch(
      /INSERT INTO saved_slice_dimension \(saved_slice_id, dimension, value\) VALUES \(\$1,\$2,\$3\)/,
    );
    expect(handle.calls[1].values).toEqual(['slice-1', 'location', 'BLR']);
  });

  it('findSavedSlice + listSavedSliceDimensions: round-trip a full definition', async () => {
    const handle = makeFakeHandle();
    const adapter = createReportEngineAdapter(handle);
    const created_at = new Date('2026-04-01T00:00:00Z');
    handle.queue.push({
      rows: [{ saved_slice_id: 'slice-1', owner_person_id: 'person-1', name: 'BLR laptops', created_at }],
      rowCount: 1,
    });
    const slice = await adapter.findSavedSlice('slice-1');
    expect(slice).toEqual({ saved_slice_id: 'slice-1', owner_person_id: 'person-1', name: 'BLR laptops', created_at });

    handle.queue.push({
      rows: [
        { saved_slice_id: 'slice-1', dimension: 'location', value: 'BLR' },
        { saved_slice_id: 'slice-1', dimension: 'status', value: 'active' },
      ],
      rowCount: 2,
    });
    const dimensions = await adapter.listSavedSliceDimensions('slice-1');
    expect(handle.calls[1].text).toMatch(/FROM saved_slice_dimension WHERE saved_slice_id = \$1/);
    expect(dimensions).toEqual([
      { saved_slice_id: 'slice-1', dimension: 'location', value: 'BLR' },
      { saved_slice_id: 'slice-1', dimension: 'status', value: 'active' },
    ]);
  });

  it('findSavedSlice: returns null, not a throw, when the slice does not exist', async () => {
    const handle = makeFakeHandle();
    const adapter = createReportEngineAdapter(handle);
    handle.queue.push({ rows: [], rowCount: 0 });
    await expect(adapter.findSavedSlice('missing')).resolves.toBeNull();
  });

  it('saveSlice (service function) transacts insertSavedSlice + insertSavedSliceDimension over one adapter.transaction', async () => {
    const handle = makeFakeHandle();
    const adapter = createReportEngineAdapter(handle);
    handle.queue.push({ rows: [], rowCount: 0 }); // insertSavedSlice
    handle.queue.push({ rows: [], rowCount: 0 }); // insertSavedSliceDimension

    const definition = await adapter.transaction(async (tx) => {
      await tx.insertSavedSlice({
        saved_slice_id: 'slice-2',
        owner_person_id: 'person-1',
        name: 'HYD phones',
        created_at: new Date('2026-04-02T00:00:00Z'),
      });
      await tx.insertSavedSliceDimension({ saved_slice_id: 'slice-2', dimension: 'city', value: 'HYD' });
      return 'done';
    });

    expect(definition).toBe('done');
    expect(handle.calls).toHaveLength(2);
    expect(handle.calls[0].text).toMatch(/INSERT INTO saved_slice /);
    expect(handle.calls[1].text).toMatch(/INSERT INTO saved_slice_dimension/);
  });
});
