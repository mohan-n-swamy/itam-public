// rigor: small — HTTP-level tests for finance-portal-routes.ts (corrected
// scope; recovery-case endpoints removed per root-feedback.md 2026-09-07:
// recovery-case is an explicit Phase1 cut, specs/001-itam-phase1/
// C29-CUT-PHASE1.md). Covers denied employee reads/writes, acquisition
// source mismatch, and the budget-line/breach-check write surfaces that
// money-routes.ts never exposed.

import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerFinancePortalRoutes, type FinancePortalRouteDeps } from '../routes/finance-portal-routes.js';
import {
  FinancePortalRefusedError,
  loadFinanceBudgetLine,
  evaluateAndRecordBreach,
} from '../../services/finance-portal.js';
import { BudgetNotLoadedError, PoolCheckNotRecordedError, type BreachCheck, type BudgetDb } from '../../services/budget.js';
import type { CatalogDb } from '../../services/catalog.js';
import type { AssetAcquisition } from '../../services/finance-rollup.js';

function buildDeps(overrides: Partial<FinancePortalRouteDeps> = {}): FinancePortalRouteDeps {
  return {
    resolvePerson: async () => 'EMP-1',
    getAcquisitionFact: async () => { throw new Error('unused in this test'); },
    getHistoricalPolicyBoundary: async () => ({ available: false, as_of: '2026-01-01', reason: 'unused' }),
    // rigor: small — same governed slice.
    listFinanceBudgetLines: async () => [],
    loadFinanceBudgetLine: async () => ({ budget_line_id: 'BL-1' }),
    evaluateAndRecordBreach: async () => ({
      sku_price_available: true, would_breach: false, budget_line_id: 'BL-1',
      budget_paise: 42_00_000_00n, actual_paise: 0n, committed_paise: 0n,
      remaining_before_paise: 42_00_000_00n, remaining_after_paise: 41_50_000_00n,
      currency: 'INR', computed_at: new Date('2026-09-07T10:00:00.000Z'),
    } satisfies BreachCheck),
    ...overrides,
  };
}

async function buildApp(overrides: Partial<FinancePortalRouteDeps> = {}) {
  const app = Fastify();
  registerFinancePortalRoutes(app, buildDeps(overrides));
  await app.ready();
  return app;
}

describe('finance-portal-routes: denied employee reads/writes', () => {
  it('an unresolvable caller never reaches the acquisition read', async () => {
    const app = await buildApp({
      resolvePerson: async () => { throw new Error('NEEDS_LIVE_WIRE: SSO OAuth is not wired'); },
      getAcquisitionFact: async () => { throw new Error('service must not be called when auth fails'); },
    });
    const response = await app.inject({ method: 'GET', url: '/api/finance-portal/acquisition?asset_id=AST-1' });
    expect(response.statusCode).toBe(501);
  });

  it('an unresolvable caller never reaches the budget-line write', async () => {
    const app = await buildApp({
      resolvePerson: async () => { throw new Error('NEEDS_LIVE_WIRE: SSO OAuth is not wired'); },
      loadFinanceBudgetLine: async () => { throw new Error('service must not be called when auth fails'); },
    });
    const response = await app.inject({
      method: 'POST', url: '/api/finance-portal/budget-lines',
      payload: { fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ', budget_paise: '4200000000', idempotency_key: 'k-1' },
    });
    expect(response.statusCode).toBe(501);
  });

  it('an unresolvable caller never reaches the breach-check write', async () => {
    const app = await buildApp({
      resolvePerson: async () => { throw new Error('NEEDS_LIVE_WIRE: SSO OAuth is not wired'); },
      evaluateAndRecordBreach: async () => { throw new Error('service must not be called when auth fails'); },
    });
    const response = await app.inject({
      method: 'POST', url: '/api/finance-portal/breach-check',
      payload: { request_id: 'REQ-1', sku_code: 1, fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ' },
    });
    expect(response.statusCode).toBe(501);
  });
});

describe('finance-portal-routes: acquisition source mismatch', () => {
  it('maps AcquisitionSourceMismatchError to a 409 with the class name', async () => {
    const app = await buildApp({
      getAcquisitionFact: async () => { throw new FinancePortalRefusedError('AcquisitionSourceMismatchError: mismatch'); },
    });
    const response = await app.inject({ method: 'GET', url: '/api/finance-portal/acquisition?asset_id=AST-1&expected_source_reference=doc-111' });
    expect(response.statusCode).toBe(409);
    expect(response.json().error).toMatch(/FinancePortalRefusedError/);
  });

  it('serves the acquisition fact as decimal-string paise, never a JS number', async () => {
    const fact: AssetAcquisition = {
      asset_id: 'AST-1', asset_class: 'end_user', acquisition_paise: 9_007_199_254_740_993n, currency: 'INR',
      purchase_date: '2026-01-01', in_service_date: '2026-01-05', provenance: 'invoice-store:doc-999',
    };
    const app = await buildApp({ getAcquisitionFact: async () => fact });
    const response = await app.inject({ method: 'GET', url: '/api/finance-portal/acquisition?asset_id=AST-1' });
    expect(response.statusCode).toBe(200);
    expect(response.json().acquisition_paise).toBe('9007199254740993');
    expect(typeof response.json().acquisition_paise).toBe('string');
  });
});

describe('finance-portal-routes: historical policy boundary', () => {
  it('serves the unavailable shape with its reason, never a fabricated policy', async () => {
    const app = await buildApp({
      getHistoricalPolicyBoundary: async () => ({ available: false, as_of: '2026-01-01', reason: 'before the first published version' }),
    });
    const response = await app.inject({ method: 'GET', url: '/api/finance-portal/policy-boundary?as_of=2026-01-01' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ available: false, as_of: '2026-01-01' });
  });
});

// rigor: small — same governed slice.
describe('finance-portal-routes: budget-line listing', () => {
  it('serializes budget_paise as a decimal string and dates as ISO', async () => {
    const app = await buildApp({
      listFinanceBudgetLines: async (fy, filters) => {
        expect(fy).toBe(2026);
        expect(filters?.quarter).toBe(2);
        return [{
          budget_line_id: 'BL-1', fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ',
          budget_paise: 42_00_000_00n, currency: 'INR', loaded_by_actor_id: 'meera',
          valid_from: new Date('2026-04-01T00:00:00.000Z'), valid_to: null,
        }];
      },
    });
    const response = await app.inject({ method: 'GET', url: '/api/finance-portal/budget-lines?fy=2026&quarter=2' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([{
      budget_line_id: 'BL-1', fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ',
      budget_paise: '420000000', currency: 'INR', loaded_by_actor_id: 'meera',
      valid_from: '2026-04-01T00:00:00.000Z', valid_to: null,
    }]);
  });

  it('an unresolvable caller never reaches the listing service', async () => {
    const app = await buildApp({
      resolvePerson: async () => { throw new Error('NEEDS_LIVE_WIRE: SSO OAuth is not wired'); },
      listFinanceBudgetLines: async () => { throw new Error('service must not be called when auth fails'); },
    });
    const response = await app.inject({ method: 'GET', url: '/api/finance-portal/budget-lines?fy=2026' });
    expect(response.statusCode).toBe(501);
  });
});

describe('finance-portal-routes: budget-line write and validation', () => {
  it('the legacy finance write services refuse by design (422) without touching DB state', async () => {
    let dbTouches = 0;
    let catalogTouches = 0;
    const db = new Proxy({} as BudgetDb, {
      get() {
        dbTouches += 1;
        throw new Error('budget DB must not be touched by an unsupported write');
      },
    });
    const catalog = new Proxy({} as CatalogDb, {
      get() {
        catalogTouches += 1;
        throw new Error('catalog DB must not be touched by an unsupported write');
      },
    });
    const app = await buildApp({
      loadFinanceBudgetLine: (input) => loadFinanceBudgetLine(db, input),
      evaluateAndRecordBreach: (input) => evaluateAndRecordBreach(db, catalog, input),
    });

    const budget = await app.inject({
      method: 'POST', url: '/api/finance-portal/budget-lines',
      payload: { fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ', budget_paise: '4200000000', idempotency_key: 'k-refused' },
    });
    const breach = await app.inject({
      method: 'POST', url: '/api/finance-portal/breach-check',
      payload: { request_id: 'REQ-1', sku_code: 1, fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ' },
    });

    expect(budget.statusCode).toBe(422);
    expect(budget.json().message).toMatch(/LegacyBudgetLoadRefused/);
    expect(breach.statusCode).toBe(422);
    expect(breach.json().message).toMatch(/CallerScopedBreachCheckRefused/);
    expect(dbTouches).toBe(0);
    expect(catalogTouches).toBe(0);
  });

  it('rejects a malformed budget_paise body before the service is called', async () => {
    const app = await buildApp({ loadFinanceBudgetLine: async () => { throw new Error('service must not be called on schema-invalid input'); } });
    const response = await app.inject({
      method: 'POST', url: '/api/finance-portal/budget-lines',
      payload: { fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ', budget_paise: 'not-a-number', idempotency_key: 'k-2' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('serves the created budget_line_id on 201', async () => {
    const app = await buildApp();
    const response = await app.inject({
      method: 'POST', url: '/api/finance-portal/budget-lines',
      payload: { fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ', budget_paise: '4200000000', idempotency_key: 'k-3' },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ budget_line_id: 'BL-1' });
  });

  it('maps BudgetNotLoadedError to a 409', async () => {
    const app = await buildApp({
      loadFinanceBudgetLine: async () => { throw new BudgetNotLoadedError('no budget line'); },
    });
    const response = await app.inject({
      method: 'POST', url: '/api/finance-portal/budget-lines',
      payload: { fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ', budget_paise: '4200000000', idempotency_key: 'k-4' },
    });
    expect(response.statusCode).toBe(409);
  });
});

describe('finance-portal-routes: breach-check — absent price versus zero', () => {
  it('maps PoolCheckNotRecordedError to a 409, refusing to be asked before the pool check', async () => {
    const app = await buildApp({
      evaluateAndRecordBreach: async () => { throw new PoolCheckNotRecordedError('no pool check'); },
    });
    const response = await app.inject({
      method: 'POST', url: '/api/finance-portal/breach-check',
      payload: { request_id: 'REQ-1', sku_code: 1, fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ' },
    });
    expect(response.statusCode).toBe(409);
  });

  it('serves would_breach: null for an unpriced SKU, never a numeric zero', async () => {
    const app = await buildApp({
      evaluateAndRecordBreach: async () => ({
        sku_price_available: false, would_breach: null, budget_line_id: 'BL-1',
        budget_paise: 42_00_000_00n, actual_paise: 0n, committed_paise: 0n,
        remaining_before_paise: 42_00_000_00n, remaining_after_paise: null,
        currency: 'INR', computed_at: new Date('2026-09-07T10:00:00.000Z'),
      }),
    });
    const response = await app.inject({
      method: 'POST', url: '/api/finance-portal/breach-check',
      payload: { request_id: 'REQ-1', sku_code: 1, fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ' },
    });
    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.sku_price_available).toBe(false);
    expect(body.would_breach).toBeNull();
    expect(body.remaining_after_paise).toBeNull();
  });

  it('serves paise fields as decimal strings beyond Number.MAX_SAFE_INTEGER', async () => {
    const huge = 9_007_199_254_740_993n;
    const app = await buildApp({
      evaluateAndRecordBreach: async () => ({
        sku_price_available: true, would_breach: false, budget_line_id: 'BL-1',
        budget_paise: huge, actual_paise: 0n, committed_paise: 0n,
        remaining_before_paise: huge, remaining_after_paise: huge - 1000n,
        currency: 'INR', computed_at: new Date('2026-09-07T10:00:00.000Z'),
      }),
    });
    const response = await app.inject({
      method: 'POST', url: '/api/finance-portal/breach-check',
      payload: { request_id: 'REQ-1', sku_code: 1, fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ' },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json().budget_paise).toBe('9007199254740993');
  });
});
