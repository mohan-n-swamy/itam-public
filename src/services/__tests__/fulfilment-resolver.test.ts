// fulfilment-resolver tests — behaviour plus at least one assertion per named
// refusal (house rule). Narrow in-memory fakes for FulfilmentResolverDeps, no
// DB (house pattern, sync-health.test.ts).

import { describe, expect, it } from 'vitest';
import {
  assertRungNineReachable,
  NeedsLiveWireError,
  resolveFulfilment,
  RungNineGuardError,
  type CurrentAssetCoverage,
  type Diagnosis,
  type FulfilmentQuery,
  type FulfilmentResolverDeps,
  type FulfilmentVerdict,
  type ReallocationCandidate,
  type RefurbishedOption,
  type RentalOption,
  type RepairHistory,
  type RungOutcome,
  type StockCandidate,
  type Upgradeability,
} from '../fulfilment-resolver.js';

// A deps fake where every rung's read defaults to "no candidate / refuses",
// so a test overrides only the rung(s) it cares about and the ladder walks
// cleanly down to whatever is configured.
function makeDeps(overrides: Partial<FulfilmentResolverDeps> = {}): FulfilmentResolverDeps {
  const base: FulfilmentResolverDeps = {
    getCurrentAssetCoverage: async (): Promise<CurrentAssetCoverage | null> => ({
      asset_id: 'asset-1',
      in_coverage_today: false,
      fault_covered: false,
    }),
    getUpgradeability: async (): Promise<Upgradeability | null> => ({
      memory_upgradeable: false,
      max_memory_gb: null,
      storage_upgradeable: false,
      max_storage_gb: null,
    }),
    // Default is deliberately at the 50% threshold (refused, R19) so tests that
    // don't care about rung 3 still walk past it to whatever rung they target.
    getRepairHistory: async (): Promise<RepairHistory | null> => ({
      asset_id: 'asset-1',
      repair_cost_paise: 200_000_00n,
    }),
    getReplacementSkuPriceToday: async () => ({ amount_paise: 200_000_00n, currency: 'INR' }),
    findReadyToDeployStock: async (): Promise<readonly StockCandidate[]> => [],
    findReallocationCandidates: async (): Promise<readonly ReallocationCandidate[]> => [],
    findRentalOption: async (): Promise<RentalOption | null> => null,
    findRefurbishedOption: async (): Promise<RefurbishedOption | null> => null,
  };
  return { ...base, ...overrides };
}

function baseQuery(overrides: Partial<FulfilmentQuery> = {}): FulfilmentQuery {
  return {
    request_id: 'req-1',
    requester_person_id: 'PV-0001',
    sku_code: 2,
    office_city: 'Bangalore',
    trigger_code: 50,
    diagnosis: { hardware_constraint_shown: true },
    ...overrides,
  };
}

// C17-probe (2026-08-25): a mutation flipping a recorded rung NUMBER (outcome(1,...)
// -> outcome(99,...)) survived this suite -- reasons were asserted, rung identity was
// not. Every recorded outcome's rung must be the rung that actually ruled.
function expectRungIdentity(verdict: FulfilmentVerdict): void {
  for (const r of verdict.rungs) {
    expect(r.rung).toBeGreaterThanOrEqual(0);
    expect(r.rung).toBeLessThanOrEqual(9);
  }
  // rungs are recorded in walk order, each at most once
  const seen = verdict.rungs.map((r: RungOutcome): number => r.rung);
  expect([...seen].sort((a: number, b: number): number => a - b)).toEqual(seen);
}

function findRung(verdict: FulfilmentVerdict, rung: number): RungOutcome | undefined {
  return verdict.rungs.find((r: RungOutcome): boolean => r.rung === rung);
}

describe('fulfilment-resolver: resolveFulfilment (the ladder, cheapest first, short-circuiting)', () => {
  it('marks provisional coverage and repair rungs unevaluable without reading a raiser subject', async () => {
    let coverageReads = 0; let repairReads = 0;
    const verdict = await resolveFulfilment(makeDeps({ getCurrentAssetCoverage: async () => { coverageReads++; return null; },
      getRepairHistory: async () => { repairReads++; return null; } }), baseQuery({ requester_person_id: null,
      beneficiary_unreconciled: true, diagnosis: { hardware_constraint_shown: true } }));
    expect(findRung(verdict, 1)).toMatchObject({ outcome: 'unevaluable', reason_code: 'beneficiary_unreconciled' });
    expect(findRung(verdict, 3)).toMatchObject({ outcome: 'unevaluable', reason_code: 'beneficiary_unreconciled' });
    expect([coverageReads, repairReads]).toEqual([0, 0]);
  });

  it('selects rung 0 and stops there when diagnosis shows no hardware constraint', async () => {
    const deps = makeDeps();
    const verdict = await resolveFulfilment(deps, baseQuery({ diagnosis: { hardware_constraint_shown: false } }));
    expect(verdict.selected_rung).toBe(0);
    expect(verdict.rungs).toHaveLength(1);
    expect(verdict.rungs[0]).toMatchObject({ rung: 0, outcome: 'passed' });
  });

  it('records rung 0 refused and moves on when diagnosis shows a genuine hardware constraint', async () => {
    const deps = makeDeps();
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 0)).toMatchObject({ outcome: 'refused', reason_code: 'hardware_constraint_shown' });
    expect(verdict.selected_rung).not.toBe(0);
  });

  it('marks rung 0 unevaluable when no diagnosis is present, and continues the ladder', async () => {
    const deps = makeDeps();
    const verdict = await resolveFulfilment(deps, baseQuery({ diagnosis: undefined }));
    expect(findRung(verdict, 0)).toMatchObject({ rung: 0, outcome: 'unevaluable', reason_code: 'no_diagnosis' });
  });

  it('selects rung 1 when in coverage and the fault is covered', async () => {
    const deps = makeDeps({
      getCurrentAssetCoverage: async () => ({ asset_id: 'a1', in_coverage_today: true, fault_covered: true }),
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(verdict.selected_rung).toBe(1);
    expect(findRung(verdict, 0)).toMatchObject({ outcome: 'refused' });
  });

  it('marks rung 1 unevaluable when the requester holds no current asset', async () => {
    const deps = makeDeps({
      getCurrentAssetCoverage: async () => null,
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 1)).toMatchObject({ rung: 1, outcome: 'unevaluable', reason_code: 'no_current_asset' });
    expectRungIdentity(verdict);
  });

  // C17-probe (2026-08-25): mutating the FIRST outcome(1,...) — the out_of_coverage
  // refusal — survived the suite: this path had zero tests. The rung identity check
  // (expectRungIdentity) rides along so a wrong rung number can never survive again.
  it('refuses at rung 1 when the asset is out of coverage today', async () => {
    const deps = makeDeps({
      getCurrentAssetCoverage: async () => ({ asset_id: 'a1', in_coverage_today: false, fault_covered: true }),
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 1)).toMatchObject({ rung: 1, outcome: 'refused', reason_code: 'out_of_coverage' });
    expectRungIdentity(verdict);
  });

  it('marks rung 1 unevaluable on an unknown coverage verdict — never treated as not-covered', async () => {
    const deps = makeDeps({
      getCurrentAssetCoverage: async () => ({ asset_id: 'a1', in_coverage_today: true, fault_covered: 'unknown' }),
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 1)).toMatchObject({ outcome: 'unevaluable', reason_code: 'coverage_verdict_unknown' });
  });

  it('selects rung 2 when the SKU accepts a memory or storage upgrade', async () => {
    const deps = makeDeps({
      getUpgradeability: async () => ({
        memory_upgradeable: true,
        max_memory_gb: 32,
        storage_upgradeable: false,
        max_storage_gb: null,
      }),
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(verdict.selected_rung).toBe(2);
  });

  it('marks rung 2 unevaluable (never a quiet pass) when catalog carries no upgradeability row for the SKU', async () => {
    const deps = makeDeps({ getUpgradeability: async () => null });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 2)).toMatchObject({
      outcome: 'unevaluable',
      reason_code: 'no_upgradeability_attribute',
    });
  });

  it('refuses rung 2 on soldered memory and a sealed chassis', async () => {
    const deps = makeDeps({
      getUpgradeability: async () => ({
        memory_upgradeable: false,
        max_memory_gb: null,
        storage_upgradeable: false,
        max_storage_gb: null,
      }),
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 2)).toMatchObject({ outcome: 'refused', reason_code: 'soldered_sealed' });
  });

  it('selects rung 3 (paid repair) when repair cost is well under 50% of the replacement SKU price today', async () => {
    const deps = makeDeps({
      getRepairHistory: async () => ({ asset_id: 'a1', repair_cost_paise: 10_000_00n }),
      getReplacementSkuPriceToday: async () => ({ amount_paise: 200_000_00n, currency: 'INR' }),
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(verdict.selected_rung).toBe(3);
  });

  it('refuses rung 3 (uses the replacement SKU price TODAY, R19 — never book value) when repair cost is at or above 50%', async () => {
    const deps = makeDeps({
      getRepairHistory: async () => ({ asset_id: 'a1', repair_cost_paise: 120_000_00n }),
      getReplacementSkuPriceToday: async () => ({ amount_paise: 200_000_00n, currency: 'INR' }),
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 3)).toMatchObject({
      outcome: 'refused',
      reason_code: 'repair_at_or_above_replacement_threshold',
    });
  });

  it('marks rung 3 unevaluable when a repair is on record with no cost captured — never compared to a guess', async () => {
    const deps = makeDeps({ getRepairHistory: async () => ({ asset_id: 'a1', repair_cost_paise: null }) });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 3)).toMatchObject({ outcome: 'unevaluable', reason_code: 'no_repair_cost_recorded' });
  });

  it('propagates an unpriced replacement SKU (catalog N37) unchanged — rung 3 never compares against a guess', async () => {
    const deps = makeDeps({
      getReplacementSkuPriceToday: async () => {
        throw new Error('NEEDS_LIVE_WIRE: N37 — all four SKU unit prices unresolved');
      },
    });
    await expect(resolveFulfilment(deps, baseQuery())).rejects.toThrow('NEEDS_LIVE_WIRE: N37');
  });

  it('selects rung 4 when ready-to-deploy stock exists in the requester\'s office_city, city-scoped', async () => {
    const deps = makeDeps({
      findReadyToDeployStock: async (skuCode: number, city: string) => (city === 'Bangalore' ? [{ asset_id: 'a9' }] : []),
    });
    const verdict = await resolveFulfilment(deps, baseQuery({ office_city: 'Bangalore' }));
    expect(verdict.selected_rung).toBe(4);
  });

  it('refuses rung 4 when stock exists elsewhere but nothing is in the requester\'s city — nothing outside it counts', async () => {
    const deps = makeDeps({
      findReadyToDeployStock: async (skuCode: number, city: string) => (city === 'Mumbai' ? [{ asset_id: 'a9' }] : []),
    });
    const verdict = await resolveFulfilment(deps, baseQuery({ office_city: 'Bangalore' }));
    expect(findRung(verdict, 4)).toMatchObject({ outcome: 'refused', reason_code: 'no_stock_in_city' });
  });

  it('throws NEEDS_LIVE_WIRE N74 when rung 5 actually reaches a reallocation candidate (the disruption test is undecided)', async () => {
    const deps = makeDeps({
      findReallocationCandidates: async () => [{ asset_id: 'a2', holder_person_id: 'PV-0002', holder_active: true }],
    });
    await expect(resolveFulfilment(deps, baseQuery())).rejects.toThrow(NeedsLiveWireError);
    await expect(resolveFulfilment(deps, baseQuery())).rejects.toThrow('N74');
  });

  it('refuses rung 5 without throwing when no reallocation candidate exists at all', async () => {
    const deps = makeDeps({ findReallocationCandidates: async () => [] });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 5)).toMatchObject({ outcome: 'refused', reason_code: 'no_reallocation_candidate' });
  });

  it('refuses rung 6 (loaner) on every closed trigger code — none names a temporary need', async () => {
    for (const trigger of [10, 20, 30, 40, 50] as const) {
      const deps = makeDeps({ findReallocationCandidates: async () => [] });
      const verdict = await resolveFulfilment(deps, baseQuery({ trigger_code: trigger }));
      expect(findRung(verdict, 6)).toMatchObject({ outcome: 'refused', reason_code: 'need_is_permanent' });
    }
  });

  it('throws NEEDS_LIVE_WIRE N73 when rung 7 actually reaches a rental option (the comparison window is undecided)', async () => {
    const deps = makeDeps({
      findReallocationCandidates: async () => [],
      findRentalOption: async () => ({ connection_id: 'c1', monthly_cost_paise: 5_000_00n }),
    });
    await expect(resolveFulfilment(deps, baseQuery())).rejects.toThrow(NeedsLiveWireError);
    await expect(resolveFulfilment(deps, baseQuery())).rejects.toThrow('N73');
  });

  it('refuses rung 7 without throwing when no rental option exists at all', async () => {
    const deps = makeDeps({ findReallocationCandidates: async () => [], findRentalOption: async () => null });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 7)).toMatchObject({ outcome: 'refused', reason_code: 'no_rental_option' });
  });

  it('selects rung 8 (refurbished) when available on acceptable warranty terms', async () => {
    const deps = makeDeps({
      findReallocationCandidates: async () => [],
      findRentalOption: async () => null,
      findRefurbishedOption: async () => ({ asset_id: 'a3', warranty_terms_acceptable: true }),
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(verdict.selected_rung).toBe(8);
  });

  it('refuses rung 8 when a refurbished unit exists but warranty terms are unacceptable', async () => {
    const deps = makeDeps({
      findReallocationCandidates: async () => [],
      findRentalOption: async () => null,
      findRefurbishedOption: async () => ({ asset_id: 'a3', warranty_terms_acceptable: false }),
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(findRung(verdict, 8)).toMatchObject({ outcome: 'refused', reason_code: 'refurbished_warranty_unacceptable' });
  });

  it('reaches the terminal rung 9 (new purchase) only when every rung above it refused, and records all ten', async () => {
    const deps = makeDeps({
      findReallocationCandidates: async () => [],
      findRentalOption: async () => null,
      findRefurbishedOption: async () => null,
    });
    const verdict = await resolveFulfilment(deps, baseQuery());
    expect(verdict.selected_rung).toBe(9);
    expect(verdict.rungs).toHaveLength(10);
    expect(verdict.rungs.slice(0, 9).every((r: RungOutcome): boolean => r.outcome === 'refused')).toBe(true);
    expect(findRung(verdict, 9)).toMatchObject({ outcome: 'passed', reason_code: 'new_purchase' });
  });
});

describe('fulfilment-resolver: assertRungNineReachable (the gate, throws RungNineGuardError)', () => {
  it('passes silently on a verdict that never reached rung 9', () => {
    const verdict: FulfilmentVerdict = {
      selected_rung: 4,
      rungs: [
        { rung: 0, outcome: 'refused', reason_code: 'x', reason_detail: 'x' },
        { rung: 4, outcome: 'passed', reason_code: 'x', reason_detail: 'x' },
      ],
    };
    expect(() => assertRungNineReachable(verdict, 'req-1')).not.toThrow();
  });

  it('throws when rung 9 is selected but a rung below it is missing from the record', () => {
    const rungs: RungOutcome[] = [];
    for (let rung = 0; rung <= 9; rung += 1) {
      if (rung === 6) continue; // rung 6 never recorded
      rungs.push({
        rung: rung as RungOutcome['rung'],
        outcome: rung === 9 ? 'passed' : 'refused',
        reason_code: 'x',
        reason_detail: 'x',
      });
    }
    const verdict: FulfilmentVerdict = { selected_rung: 9, rungs };
    expect(() => assertRungNineReachable(verdict, 'req-9')).toThrow(RungNineGuardError);
    expect(() => assertRungNineReachable(verdict, 'req-9')).toThrow('rung 6 recorded');
  });

  it('throws when rung 9 is selected but a rung below it is recorded as unevaluable — an unevaluated rung is never a ruled-out rung', () => {
    const rungs: RungOutcome[] = [];
    for (let rung = 0; rung <= 9; rung += 1) {
      rungs.push({
        rung: rung as RungOutcome['rung'],
        outcome: rung === 9 ? 'passed' : rung === 2 ? 'unevaluable' : 'refused',
        reason_code: 'x',
        reason_detail: 'x',
      });
    }
    const verdict: FulfilmentVerdict = { selected_rung: 9, rungs };
    expect(() => assertRungNineReachable(verdict, 'req-9')).toThrow(RungNineGuardError);
    expect(() => assertRungNineReachable(verdict, 'req-9')).toThrow('unevaluable');
  });

  it('does not throw when rung 9 is selected and every rung above is recorded refused, with a reason', () => {
    const rungs: RungOutcome[] = [];
    for (let rung = 0; rung <= 9; rung += 1) {
      rungs.push({
        rung: rung as RungOutcome['rung'],
        outcome: rung === 9 ? 'passed' : 'refused',
        reason_code: 'x',
        reason_detail: 'x',
      });
    }
    const verdict: FulfilmentVerdict = { selected_rung: 9, rungs };
    expect(() => assertRungNineReachable(verdict, 'req-9')).not.toThrow();
  });
});

// Compile-time-only reference so `Diagnosis` stays exercised by the test file
// even where a test builds the query literal inline.
const _diagnosisShape: Diagnosis = { hardware_constraint_shown: false };
void _diagnosisShape;
