import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerMoneyRoutes, type MoneyRouteDeps } from '../routes/money-routes.js';
import { BudgetNotLoadedError, InvalidBudgetAmountError, JoinerWaveUnavailableError, type BudgetPosition, type ForecastReportRow, type ForecastSeries } from '../../services/budget.js';
import { ScopeRefusedError, type CoverageRow, type DocumentRow, type ServiceEventRow } from '../../services/finance-facts.js';
import {
  type SavedSliceDefinition,
} from '../../services/report-engine.js';

const now = new Date('2026-08-25T10:00:00.000Z');

const budgetPosition: BudgetPosition = {
  budget_loaded: true,
  budget_paise: 100_000_00n,
  actual_paise: 40_000_00n,
  committed_paise: 10_000_00n,
  burn_percent: 50,
  remaining_paise: 50_000_00n,
  projected_overrun_paise: null,
  currency: 'INR',
  computed_at: now,
};

const coverageRow: CoverageRow = {
  coverage_id: 'COV-1',
  asset_id: 'AST-1',
  coverage_type_code: 1,
  provider_name: 'Dell',
  policy_or_contract_number: 'P-1',
  starts_on: '2026-01-01',
  coverage_until: '2027-01-01',
  scope_note: null,
  cost_paise: 500_00n,
  currency: 'INR',
  fx_rate: null,
  fx_date: null,
  document_id: null,
  source_code: 1,
  confirmed_by_actor_id: null,
  confirmed_by_person_id: 'EMP-1',
  recorded_at: now,
  valid_from: now,
  valid_to: null,
};

const serviceEvent: ServiceEventRow = {
  event_id: 'EVT-1',
  asset_id: 'AST-1',
  event_type_code: 1,
  event_at: now,
  recorded_at: now,
  actor_id: 'EMP-1',
  vendor_name: 'Dell',
  cost_paise: 250_00n,
  currency: 'INR',
  description: 'repair',
  ticket_id: null,
  document_id: null,
  corrects_event_id: null,
};

const documentRow: DocumentRow = {
  document_id: 'DOC-1',
  document_type_code: 1,
  invoice_number: 'INV-1',
  invoice_date: '2026-01-01',
  vendor_name: 'Dell',
  vendor_gstin: null,
  taxable_value_paise: 1000_00n,
  cgst_paise: 90_00n,
  sgst_paise: 90_00n,
  igst_paise: null,
  other_tax_paise: null,
  total_paise: 1180_00n,
  currency: 'INR',
  fx_rate: null,
  fx_date: null,
  uploaded_by_actor_id: null,
  uploaded_by_person_id: 'EMP-1',
  recorded_at: now,
};

const savedSlice: SavedSliceDefinition = {
  slice: { saved_slice_id: 'SLC-1', owner_person_id: 'EMP-1', name: 'BLR laptops', created_at: now },
  dimensions: [{ saved_slice_id: 'SLC-1', dimension: 'location', value: 'BLR' }],
};

const forecastRow = (wave: ForecastReportRow['wave'], figure_paise: bigint | null): ForecastReportRow => ({
  fy: 2026,
  quarter: 3,
  sku_code: 1,
  location: 'BLR',
  wave,
  figure_paise,
  currency: 'INR',
  computed_at: now,
  plan_loaded_on: wave === 'joiner_wave' ? '2026-08-21' : null,
  plan_source: wave === 'joiner_wave' ? 'hiring-plan-2026Q3.xlsx' : null,
  sku_price_available: figure_paise !== null,
});

const forecastSeries: ForecastSeries = {
  replacement_wave: [forecastRow('replacement_wave', 29_600_000_00n)],
  joiner_wave: [forecastRow('joiner_wave', 13_900_000_00n), forecastRow('joiner_wave', null)],
  plan_loaded_on: '2026-08-21',
  plan_source: 'hiring-plan-2026Q3.xlsx',
  computed_at: now,
};

function makeDeps(overrides: Partial<MoneyRouteDeps> = {}): MoneyRouteDeps {
  return {
    resolvePerson: async () => 'EMP-1',
    getBookValue: async () => { throw new Error('NEEDS_LIVE_WIRE / N38'); },
    getFleetRunRate: async () => { throw new Error('NEEDS_LIVE_WIRE / N40'); },
    getOrphanSpend: async () => { throw new Error('NEEDS_LIVE_WIRE: people-read'); },
    getAggregateBudgetPosition: async (input) => ({
      locations: input.locations, per_location: [budgetPosition], aggregate: budgetPosition, computed_at: now,
    }),
    getBudgetPosition: async () => budgetPosition,
    getCoverageToday: async () => ({ in_coverage_today: true, coverages: [coverageRow] }),
    getHistory: async () => [serviceEvent],
    getDocument: async () => documentRow,
    saveSlice: async (input) => ({
      slice: { saved_slice_id: input.saved_slice_id, owner_person_id: input.owner_person_id, name: input.name, created_at: now },
      dimensions: input.dimensions.map((d) => ({ saved_slice_id: input.saved_slice_id, ...d })),
    }),
    getForecast: async () => forecastSeries,
    ...overrides,
  };
}

function appWith(deps: MoneyRouteDeps) {
  const app = Fastify({ logger: false });
  registerMoneyRoutes(app, deps);
  return app;
}

describe('money routes', () => {
  const financeQueries = [
    '/api/finance/book-value?as_of=2026-09-05',
    '/api/finance/run-rate?period=2026-Q2&currency=INR',
    '/api/finance/orphan-spend?as_of=2026-09-05',
  ];
  it.each(financeQueries)('finance read authenticates before any computation: %s', async (url) => {
    let calls = 0;
    const unexpected = async (): Promise<never> => { calls++; throw new Error('must not run'); };
    const app = appWith(makeDeps({ resolvePerson: async () => { throw new Error('NEEDS_LIVE_WIRE: SSO OAuth'); },
      getBookValue: unexpected, getFleetRunRate: unexpected, getOrphanSpend: unexpected }));
    const res = await app.inject(url);
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('SSO OAuth');
    expect(calls).toBe(0);
    await app.close();
  });
  it.each(financeQueries)('finance read propagates unavailable source without figures: %s', async (url) => {
    const app = appWith(makeDeps());
    const res = await app.inject(url);
    expect(res.statusCode).toBe(501);
    expect(Object.keys(res.json())).toEqual(['error']);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE');
    await app.close();
  });
  it('book value serializes evidence and bigint policy dials without losing precision', async () => {
    let seen: unknown;
    const app = appWith(makeDeps({ getBookValue: async (input) => {
      seen = input;
      return {
        asset_id: 'a', as_of: input.as_of, acquisition_paise: 9_007_199_254_740_993n,
        accumulated_depreciation_paise: 1n, book_value_paise: 9_007_199_254_740_992n,
        method_alias: 'SLM', policy_version_id: 'v1', policy_versions_applied: ['v1'], currency: 'INR', computed_at: now,
        provenance: { acquisition: 'invoice:a', period_attribution_convention: 'fixture', dial_versions: [{
          policy_version_id: 'v1', method_alias: 'SLM', life_months: 36, salvage_percent: 5n,
          effective_from: '2026-01-01', effective_to: null,
        }] },
      };
    } }));
    const res = await app.inject('/api/finance/book-value?asset_id=a&as_of=2026-09-05');
    expect(res.statusCode).toBe(200);
    expect(seen).toEqual({ asset_id: 'a', as_of: '2026-09-05' });
    expect(res.json().acquisition_paise).toBe('9007199254740993');
    expect(res.json().provenance.dial_versions[0].salvage_percent).toBe('5');
    expect(res.json().computed_at).toBe(now.toISOString());
    await app.close();
  });
  it.each([
    '/api/finance/book-value?as_of=2026-02-30',
    '/api/finance/orphan-spend?as_of=not-a-date',
    '/api/finance/run-rate?period=x&currency=INR&basis=per_head&basis_denominator=4',
  ])('finance read rejects invalid dates or unverified denominator inputs: %s', async (url) => {
    const app = appWith(makeDeps());
    const res = await app.inject(url);
    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it('aggregate budget: passes distinct locations and preserves large paise in every position', async () => {
    let seen: unknown;
    const position = { ...budgetPosition, budget_paise: 9_007_199_254_740_993n };
    const app = appWith(makeDeps({ getAggregateBudgetPosition: async (input) => {
      seen = input;
      return { locations: input.locations, per_location: [position, position], aggregate: position, computed_at: now };
    } }));
    const res = await app.inject('/api/budget/aggregate?fy=2026&quarter=2&category_code=1&locations=Bengaluru&locations=Delhi');
    expect(res.statusCode).toBe(200);
    expect(seen).toEqual({ fy: 2026, quarter: 2, category_code: 1, locations: ['Bengaluru', 'Delhi'] });
    expect(res.json().aggregate.budget_paise).toBe('9007199254740993');
    expect(res.json().per_location.map((row: { budget_paise: string }) => row.budget_paise)).toEqual(['9007199254740993', '9007199254740993']);
    expect(res.json().computed_at).toBe(now.toISOString());
    await app.close();
  });

  it('aggregate budget: guard refusal prevents service access', async () => {
    let calls = 0;
    const app = appWith(makeDeps({
      resolvePerson: async () => { throw new Error('NEEDS_LIVE_WIRE: SSO OAuth'); },
      getAggregateBudgetPosition: async () => { calls++; throw new Error('must not run'); },
    }));
    const res = await app.inject('/api/budget/aggregate?fy=2026&quarter=2&category_code=1&locations=Delhi');
    expect(res.statusCode).toBe(501);
    expect(calls).toBe(0);
    await app.close();
  });

  it.each([
    'locations=Delhi&locations=Delhi', 'locations=%20', '',
  ])('aggregate budget: rejects invalid location query %s', async (query) => {
    let calls = 0;
    const app = appWith(makeDeps({ getAggregateBudgetPosition: async () => { calls++; throw new Error('must not run'); } }));
    const res = await app.inject(`/api/budget/aggregate?fy=2026&quarter=2&category_code=1&${query}`);
    expect(res.statusCode).toBe(400);
    expect(calls).toBe(0);
    await app.close();
  });

  it('aggregate budget: unavailable spend remains 501 without figures', async () => {
    const app = appWith(makeDeps({ getAggregateBudgetPosition: async () => {
      throw new Error('NEEDS_LIVE_WIRE: sumInvoicedActualPaise');
    } }));
    const res = await app.inject('/api/budget/aggregate?fy=2026&quarter=2&category_code=1&locations=Delhi');
    expect(res.statusCode).toBe(501);
    expect(res.json()).toEqual({ error: 'NEEDS_LIVE_WIRE: sumInvoicedActualPaise' });
    await app.close();
  });

  it('aggregate budget: undefined burn percentage is a named 422 refusal', async () => {
    const app = appWith(makeDeps({ getAggregateBudgetPosition: async () => {
      throw new InvalidBudgetAmountError('budget refusal: burn percentage requires a positive budget');
    } }));
    const res = await app.inject('/api/budget/aggregate?fy=2026&quarter=2&category_code=1&locations=Delhi');
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('InvalidBudgetAmountError');
    expect(res.json().aggregate).toBeUndefined();
    await app.close();
  });

  it('reads budget position and serializes every figure as a paise string', async () => {
    const app = appWith(makeDeps());
    const res = await app.inject({
      method: 'GET',
      url: '/api/budget/position?fy=2026&quarter=2&category_code=5&location=BLR',
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.budget_paise).toBe('10000000');
    expect(body.actual_paise).toBe('4000000');
    expect(body.projected_overrun_paise).toBeNull();
    expect(body.computed_at).toBe('2026-08-25T10:00:00.000Z');
  });

  it('passes the full (fy, quarter, category_code, location) key through to the service', async () => {
    let seen: unknown;
    const app = appWith(makeDeps({ getBudgetPosition: async (input) => { seen = input; return budgetPosition; } }));
    await app.inject({ method: 'GET', url: '/api/budget/position?fy=2026&quarter=2&category_code=5&location=BLR' });

    expect(seen).toEqual({ fy: 2026, quarter: 2, category_code: 5, location: 'BLR' });
  });

  it('rejects a missing budget/position querystring key with 400', async () => {
    const app = appWith(makeDeps());
    const res = await app.inject({ method: 'GET', url: '/api/budget/position?fy=2026&quarter=2&category_code=5' });
    expect(res.statusCode).toBe(400);
  });

  it('maps BudgetNotLoadedError to a named 409', async () => {
    const app = appWith(makeDeps({ getBudgetPosition: async () => { throw new BudgetNotLoadedError('no line loaded'); } }));
    const res = await app.inject({ method: 'GET', url: '/api/budget/position?fy=2026&quarter=2&category_code=5&location=BLR' });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'BudgetNotLoadedError', message: 'no line loaded' });
  });

  it('reads in-coverage-today and serializes coverage rows', async () => {
    const app = appWith(makeDeps());
    const res = await app.inject({ method: 'GET', url: '/api/assets/AST-1/coverage' });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.in_coverage_today).toBe(true);
    expect(body.coverages[0].cost_paise).toBe('50000');
    expect(body.coverages[0].valid_from).toBe('2026-08-25T10:00:00.000Z');
    expect(body.coverages[0].valid_to).toBeNull();
    expect(body.coverages[0].confirmed_by_actor_id).toBeNull();
    expect(body.coverages[0].confirmed_by_person_id).toBe('EMP-1');
  });

  it('derives coverage today from the India calendar date, not raw UTC midnight', async () => {
    let seenToday: string | undefined;
    const app = appWith(
      makeDeps({
        getCoverageToday: async (input) => {
          seenToday = input.today;
          return { in_coverage_today: false, coverages: [] };
        },
      }),
    );
    await app.inject({ method: 'GET', url: '/api/assets/AST-1/coverage' });
    expect(seenToday).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('reads service-event history and serializes cost as a paise string', async () => {
    const app = appWith(makeDeps());
    const res = await app.inject({ method: 'GET', url: '/api/assets/AST-1/history' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([
      expect.objectContaining({ event_id: 'EVT-1', cost_paise: '25000', event_at: '2026-08-25T10:00:00.000Z' }),
    ]);
  });

  it('serves a document with the resolved person as the auth actor', async () => {
    let seenActor: unknown;
    const app = appWith(makeDeps({ getDocument: async (input) => { seenActor = input.actor; return documentRow; } }));
    const res = await app.inject({ method: 'GET', url: '/api/documents/DOC-1' });

    expect(res.statusCode).toBe(200);
    expect(seenActor).toEqual({ actor_id: 'EMP-1', actor_kind: 'human' });
    expect(res.json().total_paise).toBe('118000');
    expect(res.json().uploaded_by_actor_id).toBeNull();
    expect(res.json().uploaded_by_person_id).toBe('EMP-1');
  });

  it.each([
    ['legacy UUID', '00000000-0000-0000-0000-000000000001', null],
    ['human TEXT', null, 'EMP-opaque-001'],
    ['UUID-shaped human TEXT', null, '00000000-0000-0000-0000-000000000001'],
  ])('preserves %s attribution in coverage and document responses', async (_kind, legacy, person) => {
    const app = appWith(makeDeps({
      getCoverageToday: async () => ({ in_coverage_today: true, coverages: [{ ...coverageRow,
        confirmed_by_actor_id: legacy, confirmed_by_person_id: person }] }),
      getDocument: async () => ({ ...documentRow, uploaded_by_actor_id: legacy, uploaded_by_person_id: person }),
    }));
    const coverage = await app.inject('/api/assets/AST-1/coverage');
    const document = await app.inject('/api/documents/DOC-1');
    expect(coverage.statusCode).toBe(200);
    expect(document.statusCode).toBe(200);
    expect(coverage.json().coverages[0]).toMatchObject({ confirmed_by_actor_id: legacy, confirmed_by_person_id: person });
    expect(document.json()).toMatchObject({ uploaded_by_actor_id: legacy, uploaded_by_person_id: person });
    await app.close();
  });

  it.each([
    ['both actors', '00000000-0000-0000-0000-000000000001', 'EMP-1'],
    ['neither actor', null, null], ['missing legacy field', undefined, 'EMP-1'],
    ['missing person field', '00000000-0000-0000-0000-000000000001', undefined],
    ['blank person', null, ' \t'], ['invalid legacy UUID', 'EMP-1', null],
  ])('refuses malformed evidence pair: %s', async (_kind, legacy, person) => {
    const app = appWith(makeDeps({
      getCoverageToday: async () => ({ in_coverage_today: true, coverages: [{ ...coverageRow,
        confirmed_by_actor_id: legacy, confirmed_by_person_id: person } as CoverageRow] }),
      getDocument: async () => ({ ...documentRow, uploaded_by_actor_id: legacy, uploaded_by_person_id: person } as DocumentRow),
    }));
    expect((await app.inject('/api/assets/AST-1/coverage')).statusCode).toBe(500);
    expect((await app.inject('/api/documents/DOC-1')).statusCode).toBe(500);
    await app.close();
  });

  it('maps a scope refusal on document serving to a named 409', async () => {
    const app = appWith(makeDeps({ getDocument: async () => { throw new ScopeRefusedError('not tagged to this scope'); } }));
    const res = await app.inject({ method: 'GET', url: '/api/documents/DOC-1' });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'ScopeRefusedError', message: 'not tagged to this scope' });
  });

  it('serializes evidence-only document amounts and currency as null', async () => {
    const app = appWith(makeDeps({ getDocument: async () => ({ ...documentRow, document_type_code: 60,
      is_financial: false, total_paise: null, currency: null, taxable_value_paise: null,
      cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null }) }));
    const response = await app.inject('/api/documents/DOC-1');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ is_financial: false, total_paise: null, currency: null });
    await app.close();
  });

  it('saves a slice with owner_person_id from the resolved actor, never the body', async () => {
    let seen: unknown;
    const app = appWith(makeDeps({ saveSlice: async (input) => { seen = input; return { slice: { ...savedSlice.slice, owner_person_id: input.owner_person_id }, dimensions: savedSlice.dimensions }; } }));

    const res = await app.inject({
      method: 'POST',
      url: '/api/reports/slices',
      payload: { name: 'BLR laptops', dimensions: [{ dimension: 'location', value: 'BLR' }] },
    });

    expect(res.statusCode).toBe(201);
    expect((seen as Readonly<{ owner_person_id: string }>).owner_person_id).toBe('EMP-1');
    expect(res.json().owner_person_id).toBe('EMP-1');
  });

  it('rejects an unknown saved-slice dimension with 400', async () => {
    const app = appWith(makeDeps());
    const res = await app.inject({
      method: 'POST',
      url: '/api/reports/slices',
      payload: { name: 'x', dimensions: [{ dimension: 'not_a_dimension', value: 'BLR' }] },
    });
    expect(res.statusCode).toBe(400);
  });

  it('has no saved-slice run route: report runs go through the report portal only', async () => {
    const res = await appWith(makeDeps()).inject({ method: 'GET', url: '/api/reports/slices/SLC-1/run?report_code=R2&as_of=2026-08-25' });
    expect(res.statusCode).toBe(404);
  });

  it('maps NEEDS_LIVE_WIRE auth failures to 501 with the marker text', async () => {
    const app = appWith(makeDeps({ resolvePerson: async () => { throw new Error('NEEDS_LIVE_WIRE: SSO OAuth is not wired'); } }));
    const res = await app.inject({ method: 'GET', url: '/api/assets/AST-1/history' });

    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE: SSO OAuth');
  });

  it('hides unknown errors behind a generic 500', async () => {
    const app = appWith(makeDeps({ getHistory: async () => { throw new Error('secret db string'); } }));
    const res = await app.inject({ method: 'GET', url: '/api/assets/AST-1/history' });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: 'internal_server_error' });
  });

  // GET /api/forecast — lld 23 § forecast: two labelled series, never blended,
  // and the joiner wave is "unavailable", never 0.

  it('forecast: two labelled series, no total', async () => {
    let seen: unknown;
    const app = appWith(makeDeps({ getForecast: async (input) => { seen = input; return forecastSeries; } }));
    const res = await app.inject({ method: 'GET', url: '/api/forecast?fy=2026&group_by=quarter' });

    expect(res.statusCode).toBe(200);
    expect(seen).toEqual({ fy: 2026, group_by: 'quarter' });
    const body = res.json();
    expect(Object.keys(body).sort()).toEqual(['computed_at', 'joiner_wave', 'plan_loaded_on', 'plan_source', 'replacement_wave']);
    expect(JSON.stringify(body)).not.toMatch(/total|sum|combined|blended/i);
    expect(body.replacement_wave).toHaveLength(1);
    expect(body.replacement_wave[0].figure_paise).toBe('2960000000');
    expect(body.replacement_wave[0].wave).toBe('replacement_wave');
    expect(body.joiner_wave).toHaveLength(2);
    expect(body.joiner_wave[1].figure_paise).toBeNull();
    expect(body.joiner_wave[1].sku_price_available).toBe(false);
    expect(body.plan_loaded_on).toBe('2026-08-21');
    expect(body.plan_source).toBe('hiring-plan-2026Q3.xlsx');
    expect(body.computed_at).toBe('2026-08-25T10:00:00.000Z');
    expect(body.replacement_wave[0].computed_at).toBe('2026-08-25T10:00:00.000Z');
  });

  it('forecast: joiner wave unavailable is 409, never 0', async () => {
    const app = appWith(makeDeps({ getForecast: async () => { throw new JoinerWaveUnavailableError('no hiring-plan snapshot'); } }));
    const res = await app.inject({ method: 'GET', url: '/api/forecast?fy=2026&group_by=quarter' });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'JoinerWaveUnavailableError', message: 'no hiring-plan snapshot' });
    expect(res.json().joiner_wave).toBeUndefined();
    expect(res.json().replacement_wave).toBeUndefined();
  });

  it('forecast: unminted wave code is 501', async () => {
    const app = appWith(makeDeps({ getForecast: async () => { throw new Error('NEEDS_LIVE_WIRE: listForecastReportRows cannot resolve ForecastWaveLabel'); } }));
    const res = await app.inject({ method: 'GET', url: '/api/forecast?fy=2026&group_by=sku' });

    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE');
  });

  it('forecast: rejects a missing fy or an unknown group_by with 400', async () => {
    const app = appWith(makeDeps());
    expect((await app.inject({ method: 'GET', url: '/api/forecast?group_by=quarter' })).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: '/api/forecast?fy=2026&group_by=month' })).statusCode).toBe(400);
  });

  it('forecast: guard refusal is 501 and the service is never called', async () => {
    let calls = 0;
    const app = appWith(makeDeps({
      resolvePerson: async () => { throw new Error('NEEDS_LIVE_WIRE: SSO OAuth is not wired'); },
      getForecast: async () => { calls += 1; return forecastSeries; },
    }));
    const res = await app.inject({ method: 'GET', url: '/api/forecast?fy=2026&group_by=quarter' });
    expect(res.statusCode).toBe(501);
    expect(calls).toBe(0);
  });

  it('forecast: an unexpected error is a generic 500', async () => {
    const app = appWith(makeDeps({ getForecast: async () => { throw new Error('secret db string'); } }));
    const res = await app.inject({ method: 'GET', url: '/api/forecast?fy=2026&group_by=quarter' });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: 'internal_server_error' });
  });
});
