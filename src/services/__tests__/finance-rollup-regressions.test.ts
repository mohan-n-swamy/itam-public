import { describe, expect, it } from 'vitest';
import {
  getBookValue, getOrphanSpend, UnsetDialError, HolderUncertaintyError,
  getFleetRunRate, type FleetRunRateDeps,
  type BookValueDeps, type DepreciationDialVersion, type OrphanSpendDeps,
} from '../finance-rollup.js';

const now = new Date('2026-09-05T00:00:00Z');
const version = (id: string, from: string, to: string | null): DepreciationDialVersion => ({
  policy_version_id: id, method_alias: 'SLM', life_months: 36,
  salvage_percent: 5n, effective_from: from, effective_to: to,
});
function bookDeps(versions: readonly DepreciationDialVersion[]): BookValueDeps {
  return {
    acquisition: { findAssetAcquisition: async () => ({
      asset_id: 'a', asset_class: 'end_user', acquisition_paise: 360_000n,
      currency: 'INR', purchase_date: '2024-01-01', in_service_date: '2024-01-01', provenance: 'invoice:a',
    }) },
    policy: {
      listDepreciationDialVersions: async () => versions,
      // Fixture supplies exact full-year periods; no production partial-year convention is chosen.
      attributeElapsedMonths: async (from, to) => ({
        months_numerator: BigInt((Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12),
        months_denominator: 1n, convention: 'fixture: whole years only',
      }),
    },
  };
}
describe('finance-rollup: regression cases', () => {
  it('refuses a missing published schedule instead of returning undecreased acquisition', async () => {
    await expect(getBookValue(bookDeps([]), { asset_id: 'a', as_of: '2026-01-01' }, now)).rejects.toThrow(UnsetDialError);
  });
  it('identical dials split across versions give the same book value as one version', async () => {
    const single = await getBookValue(bookDeps([version('v1', '2024-01-01', null)]), { asset_id: 'a', as_of: '2026-01-01' }, now);
    const split = await getBookValue(bookDeps([
      version('v1', '2024-01-01', '2025-01-01'), version('v2', '2025-01-01', null),
    ]), { asset_id: 'a', as_of: '2026-01-01' }, now);
    expect(single.book_value_paise).toBe(132_000n);
    expect(split.book_value_paise).toBe(single.book_value_paise);
  });
  const orphanDeps = (billing: string, status: 'exited' | 'missing' = 'exited'): OrphanSpendDeps => ({
    peopleFeedHealth: { getPeopleFeedHealth: async () => ({ healthy: true, checked_at: now, detail: 'fixture feed' }) },
    seatAssignments: { listBilledSeatAssignments: async () => ({ status: 'evidenced', source: 'invoice:seat', seats: [{
      seat_id: 's', product_id: 'p', holder_kind: 'person', holder_person_id: 'employee', billing_starts_on: billing,
    }] }) },
    personLiveStatus: { getPersonHolderStatus: async () => ({ person_id: 'employee', employee_status: status,
      date_of_exit: status === 'exited' ? '2026-01-01' : null, provenance: 'people:employee' }) },
    seatPricing: {
      getSeatUnitPrice: async () => ({ unit_price: { amount_paise: 100n, currency: 'INR' }, fx_rate: null, fx_date: null }),
      getSeatUnitPriceAsOf: async () => ({ unit_price: { amount_paise: 100n, currency: 'INR' }, fx_rate: null, fx_date: null }),
    },
  });
  it('excludes a line whose billing begins after the requested date', async () => {
    const result = await getOrphanSpend(orphanDeps('2026-10-01'), { as_of: '2026-09-05' }, now);
    expect(result.lines).toEqual([]);
  });
  it('refuses uncertain missing holders instead of reporting an empty orphan list', async () => {
    await expect(getOrphanSpend(orphanDeps('2026-01-01', 'missing'), { as_of: '2026-09-05' }, now)).rejects.toThrow(HolderUncertaintyError);
  });
  it('requires period-priced licences instead of treating a list price as recurring cost', async () => {
    const source = orphanDeps('2026-01-01');
    const deps: FleetRunRateDeps = {
      seatAssignments: source.seatAssignments, seatPricing: source.seatPricing,
      recurringCosts: { listRecurringCostLines: async () => ({ status: 'evidenced', source: 'fixture', lines: [] }) },
    };
    await expect(getFleetRunRate(deps, { period: 'annual', currency: 'INR' }, now)).rejects.toThrow('N40');
  });
  it('passes period to source readers and rounds the overall normalized total once', async () => {
    const source = orphanDeps('2026-01-01');
    let periodSeen: string | undefined;
    let seatScope: unknown;
    const result = await getFleetRunRate({
      seatAssignments: { listBilledSeatAssignments: async (scope) => {
        seatScope = scope; return source.seatAssignments.listBilledSeatAssignments(scope);
      } },
      seatPricing: { ...source.seatPricing, getSeatUnitPriceForPeriod: async (_product, period) => {
        periodSeen = period;
        return { unit_price: { amount_paise: 1n, currency: 'INR' }, fx_rate: null, fx_date: null };
      } },
      recurringCosts: { listRecurringCostLines: async () => ({ status: 'evidenced', source: 'repair:1', lines: [{
        line_id: 'r', kind: 'repairs', description: null, recurring_paise: 1n, currency: 'INR', provenance: 'repair:r',
      }] }) },
    }, { period: 'annual', currency: 'INR', basis: 'per_head', basis_denominator: 2 }, now);
    expect(periodSeen).toBe('annual');
    expect(seatScope).toEqual({ period: 'annual' });
    expect(result.total_paise).toBe(1n);
    expect(result.rounding_adjustment_paise).toBe(-1n);
  });
});
