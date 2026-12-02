import { describe, expect, it } from 'vitest';
import {
  AssetAcquisitionUnavailableError,
  FinanceRollupReadersUnavailableError,
  HolderUncertaintyError,
  InvalidRunRateBasisError,
  MixedCurrencyError,
  OverlappingDialVersionsError,
  PeopleFeedUnhealthyError,
  RunRateComponentUnavailableError,
  SeatAssignmentSourceUnavailableError,
  UnsetDialError,
  createFinanceRollup,
  getBookValue,
  getFleetRunRate,
  getOrphanSpend,
  needsLiveWireFinanceRollupReaders,
  type AssetAcquisition,
  type AssetAcquisitionReader,
  type BookValueDeps,
  type DepreciationDialVersion,
  type DepreciationPolicyReader,
  type ElapsedMonths,
  type FinanceRollupReaders,
  type FleetRunRateDeps,
  type OrphanSpendDeps,
  type PeopleFeedHealth,
  type PersonHolderStatus,
  type RecurringCostRead,
  type SeatAssignmentRead,
} from '../finance-rollup.js';
import { paise } from '../../shared/money.js';

// ---------------------------------------------------------------------------
// getBookValue
// ---------------------------------------------------------------------------

const ACQUISITION: AssetAcquisition = {
  asset_id: 'asset-1',
  asset_class: 'end_user',
  acquisition_paise: 120_000n,
  currency: 'INR',
  purchase_date: '2023-12-15',
  in_service_date: '2024-01-01',
  provenance: 'invoice-store:inv-1',
};

function acquisitionReader(row: AssetAcquisition | null = ACQUISITION): AssetAcquisitionReader {
  return { findAssetAcquisition: async () => row };
}

/** A month-lookup fake: exact 1/1 rationals keyed by the [from, to] window the test controls. */
function policyReader(
  versions: readonly DepreciationDialVersion[],
  months: ReadonlyMap<string, number>,
): DepreciationPolicyReader {
  return {
    listDepreciationDialVersions: async () => versions,
    attributeElapsedMonths: async (from_date: string, to_date: string): Promise<ElapsedMonths> => {
      const key = `${from_date}|${to_date}`;
      const value = months.get(key);
      if (value === undefined) {
        throw new Error(`test fixture gap: no elapsed-months entry for ${key}`);
      }
      return { months_numerator: BigInt(value), months_denominator: 1n, convention: 'fixture: calendar month count' };
    },
  };
}

const VERSION_A: DepreciationDialVersion = {
  policy_version_id: 'v1',
  method_alias: 'SLM',
  life_months: 36,
  salvage_percent: 5n,
  effective_from: '2024-01-01',
  effective_to: '2025-01-01',
};

const VERSION_B: DepreciationDialVersion = {
  policy_version_id: 'v2',
  method_alias: 'SLM',
  life_months: 24,
  salvage_percent: 5n,
  effective_from: '2025-01-01',
  effective_to: null,
};

describe('getBookValue', () => {
  it('computes straight-line depreciation exactly against one dial version', async () => {
    const deps: BookValueDeps = {
      acquisition: acquisitionReader(),
      policy: policyReader([VERSION_A], new Map([['2024-01-01|2025-01-01', 12]])),
    };
    const result = await getBookValue(deps, { asset_id: 'asset-1', as_of: '2025-01-01' });
    // salvage = 120000 * 5% = 6000; depreciable base = 114000; 12/36 of it = 38000.
    expect(result.accumulated_depreciation_paise).toBe(38_000n);
    expect(result.book_value_paise).toBe(82_000n);
    expect(result.method_alias).toBe('SLM');
    expect(result.policy_version_id).toBe('v1');
    expect(result.currency).toBe('INR');
    expect(result.provenance.acquisition).toBe('invoice-store:inv-1');
  });

  it('a mid-life dial change spreads the residual over the new life, never restating the booked period', async () => {
    const deps: BookValueDeps = {
      acquisition: acquisitionReader(),
      policy: policyReader(
        [VERSION_A, VERSION_B],
        new Map([
          ['2024-01-01|2025-01-01', 12],
          ['2025-01-01|2025-07-01', 6],
        ]),
      ),
    };
    const result = await getBookValue(deps, { asset_id: 'asset-1', as_of: '2025-07-01' });
    // Window A charges 38000 exactly as the single-version test (booked period unchanged).
    // Window B: basis 82000, salvage remains acquisition*5%=6000, depreciable 76000, 6/12 = 38000.
    expect(result.accumulated_depreciation_paise).toBe(38_000n + 38_000n);
    expect(result.book_value_paise).toBe(44_000n);
    expect(result.policy_versions_applied).toEqual(['v1', 'v2']);
    expect(result.policy_version_id).toBe('v2');
  });

  it('throws AssetAcquisitionUnavailableError when no purchase evidence row exists', async () => {
    const deps: BookValueDeps = { acquisition: acquisitionReader(null), policy: policyReader([], new Map()) };
    await expect(getBookValue(deps, { asset_id: 'asset-1', as_of: '2025-01-01' })).rejects.toThrow(
      AssetAcquisitionUnavailableError,
    );
  });

  it('throws UnsetDialError naming the dial when method_alias is unset', async () => {
    const unset: DepreciationDialVersion = { ...VERSION_A, method_alias: null };
    const deps: BookValueDeps = {
      acquisition: acquisitionReader(),
      policy: policyReader([unset], new Map([['2024-01-01|2025-01-01', 12]])),
    };
    const err = await getBookValue(deps, { asset_id: 'asset-1', as_of: '2025-01-01' }).catch((e) => e);
    expect(err).toBeInstanceOf(UnsetDialError);
    expect((err as UnsetDialError).dial).toBe('depreciation.method_alias');
  });

  it('throws UnsetDialError naming the dial when salvage_percent is unset', async () => {
    const unset: DepreciationDialVersion = { ...VERSION_A, salvage_percent: null };
    const deps: BookValueDeps = {
      acquisition: acquisitionReader(),
      policy: policyReader([unset], new Map([['2024-01-01|2025-01-01', 12]])),
    };
    const err = await getBookValue(deps, { asset_id: 'asset-1', as_of: '2025-01-01' }).catch((e) => e);
    expect(err).toBeInstanceOf(UnsetDialError);
    expect((err as UnsetDialError).dial).toBe('depreciation.salvage_percent');
  });

  it('throws UnsetDialError (N38 gap) when no dial version covers part of the span', async () => {
    // VERSION_A ends 2025-01-01, nothing published from there to as_of.
    const deps: BookValueDeps = {
      acquisition: acquisitionReader(),
      policy: policyReader([VERSION_A], new Map([['2024-01-01|2025-01-01', 12]])),
    };
    const err = await getBookValue(deps, { asset_id: 'asset-1', as_of: '2025-07-01' }).catch((e) => e);
    expect(err).toBeInstanceOf(UnsetDialError);
    expect((err as UnsetDialError).dial).toBe('depreciation.dial_version_gap');
  });

  it('throws OverlappingDialVersionsError when two versions cover the same period', async () => {
    const overlapping: DepreciationDialVersion = { ...VERSION_B, effective_from: '2024-06-01' };
    const deps: BookValueDeps = {
      acquisition: acquisitionReader(),
      policy: policyReader(
        [VERSION_A, overlapping],
        new Map([
          ['2024-01-01|2025-01-01', 12],
          ['2024-06-01|2025-07-01', 13],
        ]),
      ),
    };
    await expect(getBookValue(deps, { asset_id: 'asset-1', as_of: '2025-07-01' })).rejects.toThrow(
      OverlappingDialVersionsError,
    );
  });

  it('needsLiveWireDepreciationPolicyReader refuses with NEEDS_LIVE_WIRE / N38', async () => {
    const readers = needsLiveWireFinanceRollupReaders();
    const err = await readers.policy.listDepreciationDialVersions({
      asset_class: 'end_user',
      from_date: '2024-01-01',
      to_date: '2025-01-01',
    }).catch((e) => e);
    expect(err).toBeInstanceOf(UnsetDialError);
    expect((err as Error).message).toContain('N38');
  });
});

// ---------------------------------------------------------------------------
// getFleetRunRate
// ---------------------------------------------------------------------------

function seatAssignmentReader(read: SeatAssignmentRead): { listBilledSeatAssignments: () => Promise<SeatAssignmentRead> } {
  return { listBilledSeatAssignments: async () => read };
}

function seatPricingReader(
  prices: ReadonlyMap<string, { amount_paise: bigint; currency: string }>,
): FleetRunRateDeps['seatPricing'] {
  const priceFor = async (product_id: string) => {
      const price = prices.get(product_id);
      if (!price) throw new Error(`test fixture gap: no price for ${product_id}`);
      return { unit_price: paise(price.amount_paise, price.currency), fx_rate: null, fx_date: null };
  };
  return { getSeatUnitPrice: priceFor, getSeatUnitPriceForPeriod: priceFor, getSeatUnitPriceAsOf: priceFor };
}

function recurringCostReader(read: RecurringCostRead): FleetRunRateDeps['recurringCosts'] {
  return { listRecurringCostLines: async () => read };
}

const EVIDENCED_SEATS: SeatAssignmentRead = {
  status: 'evidenced',
  source: 'licence-engine:seat_current',
  seats: [
    { seat_id: 's1', product_id: 'prodA', holder_kind: 'person', holder_person_id: 'p1', billing_starts_on: '2024-01-01' },
    { seat_id: 's2', product_id: 'prodA', holder_kind: 'person', holder_person_id: 'p2', billing_starts_on: '2024-01-01' },
    { seat_id: 's3', product_id: 'prodA', holder_kind: 'person', holder_person_id: 'p3', billing_starts_on: '2024-01-01' },
    { seat_id: 's4', product_id: 'prodB', holder_kind: 'person', holder_person_id: 'p4', billing_starts_on: '2024-01-01' },
    { seat_id: 's5', product_id: 'prodB', holder_kind: 'person', holder_person_id: 'p5', billing_starts_on: '2024-01-01' },
  ],
};

const EVIDENCED_RECURRING: RecurringCostRead = {
  status: 'evidenced',
  source: 'service-history+warranty',
  lines: [
    { line_id: 'r1', kind: 'repairs', description: null, recurring_paise: 500n, currency: 'INR', provenance: 'service-history:r1' },
    { line_id: 'r2', kind: 'coverage', description: null, recurring_paise: 200n, currency: 'INR', provenance: 'warranty:r2' },
    { line_id: 'r3', kind: 'insurance', description: null, recurring_paise: 100n, currency: 'INR', provenance: 'warranty:r3' },
  ],
};

const PRICES = new Map([
  ['prodA', { amount_paise: 1_000n, currency: 'INR' }],
  ['prodB', { amount_paise: 1_500n, currency: 'INR' }],
]);

describe('getFleetRunRate', () => {
  it('sums evidenced seats and recurring lines exactly, fleet basis', async () => {
    const deps: FleetRunRateDeps = {
      seatAssignments: seatAssignmentReader(EVIDENCED_SEATS),
      seatPricing: seatPricingReader(PRICES),
      recurringCosts: recurringCostReader(EVIDENCED_RECURRING),
    };
    const result = await getFleetRunRate(deps, { period: '2025-Q1', currency: 'INR' });
    expect(result.licences_paise).toBe(3n * 1_000n + 2n * 1_500n);
    expect(result.repairs_paise).toBe(500n);
    expect(result.coverage_paise).toBe(200n);
    expect(result.insurance_paise).toBe(100n);
    expect(result.total_paise).toBe(6_800n);
    expect(result.basis).toBe('fleet');
    expect(result.basis_denominator).toBeNull();
  });

  it('divides once, half up, at each component total for a per_head basis', async () => {
    const deps: FleetRunRateDeps = {
      seatAssignments: seatAssignmentReader(EVIDENCED_SEATS),
      seatPricing: seatPricingReader(PRICES),
      recurringCosts: recurringCostReader(EVIDENCED_RECURRING),
    };
    const result = await getFleetRunRate(deps, { period: '2025-Q1', currency: 'INR', basis: 'per_head', basis_denominator: 4 });
    expect(result.licences_paise).toBe(1_500n);
    expect(result.repairs_paise).toBe(125n);
    expect(result.coverage_paise).toBe(50n);
    expect(result.insurance_paise).toBe(25n);
    expect(result.total_paise).toBe(1_700n);
    expect(result.basis_denominator).toBe(4);
  });

  it('refuses a blank period', async () => {
    const deps: FleetRunRateDeps = {
      seatAssignments: seatAssignmentReader(EVIDENCED_SEATS),
      seatPricing: seatPricingReader(PRICES),
      recurringCosts: recurringCostReader(EVIDENCED_RECURRING),
    };
    await expect(getFleetRunRate(deps, { period: '  ', currency: 'INR' })).rejects.toThrow(InvalidRunRateBasisError);
  });

  it('refuses a blank currency', async () => {
    const deps: FleetRunRateDeps = {
      seatAssignments: seatAssignmentReader(EVIDENCED_SEATS),
      seatPricing: seatPricingReader(PRICES),
      recurringCosts: recurringCostReader(EVIDENCED_RECURRING),
    };
    await expect(getFleetRunRate(deps, { period: '2025-Q1', currency: ' ' })).rejects.toThrow(InvalidRunRateBasisError);
  });

  it('refuses per_head basis with no positive basis_denominator', async () => {
    const deps: FleetRunRateDeps = {
      seatAssignments: seatAssignmentReader(EVIDENCED_SEATS),
      seatPricing: seatPricingReader(PRICES),
      recurringCosts: recurringCostReader(EVIDENCED_RECURRING),
    };
    await expect(getFleetRunRate(deps, { period: '2025-Q1', currency: 'INR', basis: 'per_head' })).rejects.toThrow(
      InvalidRunRateBasisError,
    );
  });

  it('refuses rather than sums unlike currencies (seat price side)', async () => {
    const deps: FleetRunRateDeps = {
      seatAssignments: seatAssignmentReader(EVIDENCED_SEATS),
      seatPricing: seatPricingReader(new Map([['prodA', { amount_paise: 1_000n, currency: 'USD' }], ['prodB', { amount_paise: 1_500n, currency: 'INR' }]])),
      recurringCosts: recurringCostReader(EVIDENCED_RECURRING),
    };
    await expect(getFleetRunRate(deps, { period: '2025-Q1', currency: 'INR' })).rejects.toThrow(MixedCurrencyError);
  });

  it('refuses rather than sums unlike currencies (recurring-line side)', async () => {
    const deps: FleetRunRateDeps = {
      seatAssignments: seatAssignmentReader(EVIDENCED_SEATS),
      seatPricing: seatPricingReader(PRICES),
      recurringCosts: recurringCostReader({
        status: 'evidenced',
        source: 'service-history+warranty',
        lines: [{ line_id: 'r1', kind: 'repairs', description: null, recurring_paise: 500n, currency: 'USD', provenance: 'x' }],
      }),
    };
    await expect(getFleetRunRate(deps, { period: '2025-Q1', currency: 'INR' })).rejects.toThrow(MixedCurrencyError);
  });

  it('refuses rather than zero-fills an unavailable billed-seat source', async () => {
    const deps: FleetRunRateDeps = {
      seatAssignments: seatAssignmentReader({ status: 'unavailable', reason: 'licence_seat_current unapplied' }),
      seatPricing: seatPricingReader(PRICES),
      recurringCosts: recurringCostReader(EVIDENCED_RECURRING),
    };
    await expect(getFleetRunRate(deps, { period: '2025-Q1', currency: 'INR' })).rejects.toThrow(
      SeatAssignmentSourceUnavailableError,
    );
  });

  it('refuses rather than zero-fills an unavailable recurring-cost component', async () => {
    const deps: FleetRunRateDeps = {
      seatAssignments: seatAssignmentReader(EVIDENCED_SEATS),
      seatPricing: seatPricingReader(PRICES),
      recurringCosts: recurringCostReader({ status: 'unavailable', reason: 'service-history unwired' }),
    };
    await expect(getFleetRunRate(deps, { period: '2025-Q1', currency: 'INR' })).rejects.toThrow(
      RunRateComponentUnavailableError,
    );
  });

  it('needsLiveWireSeatPricingReader refuses with NEEDS_LIVE_WIRE / N40', async () => {
    const readers = needsLiveWireFinanceRollupReaders();
    await expect(readers.seatPricing.getSeatUnitPrice('prodA')).rejects.toThrow('N40');
  });
});

// ---------------------------------------------------------------------------
// getOrphanSpend
// ---------------------------------------------------------------------------

const HEALTHY: PeopleFeedHealth = { healthy: true, checked_at: new Date('2025-01-11T00:00:00Z'), detail: 'fixture: last sync ok' };
const UNHEALTHY: PeopleFeedHealth = { healthy: false, checked_at: new Date('2025-01-11T00:00:00Z'), reason: 'fixture: breaker open' };

function peopleFeedHealthReader(health: PeopleFeedHealth): OrphanSpendDeps['peopleFeedHealth'] {
  return { getPeopleFeedHealth: async () => health };
}

function personLiveStatusReader(rows: ReadonlyMap<string, PersonHolderStatus | null>): OrphanSpendDeps['personLiveStatus'] {
  return {
    getPersonHolderStatus: async (person_id: string) => (rows.has(person_id) ? rows.get(person_id)! : null),
  };
}

describe('getOrphanSpend', () => {
  it('lists a person-held seat whose holder exited before as_of, with days_orphaned and unit price', async () => {
    const deps: OrphanSpendDeps = {
      peopleFeedHealth: peopleFeedHealthReader(HEALTHY),
      seatAssignments: seatAssignmentReader({
        status: 'evidenced',
        source: 'licence-engine:seat_current',
        seats: [{ seat_id: 's1', product_id: 'prodA', holder_kind: 'person', holder_person_id: 'p1', billing_starts_on: '2024-01-01' }],
      }),
      seatPricing: seatPricingReader(PRICES),
      personLiveStatus: personLiveStatusReader(
        new Map([['p1', { person_id: 'p1', employee_status: 'exited', date_of_exit: '2025-01-01', provenance: 'people-read:p1' }]]),
      ),
    };
    const result = await getOrphanSpend(deps, { as_of: '2025-01-11' });
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].seat_id).toBe('s1');
    expect(result.lines[0].unit_price).toEqual(paise(1_000n, 'INR'));
    expect(result.lines[0].days_orphaned).toBe(10);
    expect(result.people_feed.healthy).toBe(true);
  });

  it('never counts a location-held or org-held line as orphan', async () => {
    const deps: OrphanSpendDeps = {
      peopleFeedHealth: peopleFeedHealthReader(HEALTHY),
      seatAssignments: seatAssignmentReader({
        status: 'evidenced',
        source: 'licence-engine:seat_current',
        seats: [
          { seat_id: 's-loc', product_id: 'prodA', holder_kind: 'location', holder_person_id: null, billing_starts_on: '2024-01-01' },
          { seat_id: 's-org', product_id: 'prodA', holder_kind: 'org', holder_person_id: null, billing_starts_on: '2024-01-01' },
        ],
      }),
      seatPricing: seatPricingReader(PRICES),
      personLiveStatus: personLiveStatusReader(new Map()),
    };
    const result = await getOrphanSpend(deps, { as_of: '2025-01-11' });
    expect(result.lines).toHaveLength(0);
  });

  it('never counts an active holder as orphan', async () => {
    const deps: OrphanSpendDeps = {
      peopleFeedHealth: peopleFeedHealthReader(HEALTHY),
      seatAssignments: seatAssignmentReader({
        status: 'evidenced',
        source: 'licence-engine:seat_current',
        seats: [{ seat_id: 's1', product_id: 'prodA', holder_kind: 'person', holder_person_id: 'p1', billing_starts_on: '2024-01-01' }],
      }),
      seatPricing: seatPricingReader(PRICES),
      personLiveStatus: personLiveStatusReader(
        new Map([['p1', { person_id: 'p1', employee_status: 'active', date_of_exit: null, provenance: 'people-read:p1' }]]),
      ),
    };
    const result = await getOrphanSpend(deps, { as_of: '2025-01-11' });
    expect(result.lines).toHaveLength(0);
  });

  it('refuses on an unhealthy people feed, before any seat is examined', async () => {
    const deps: OrphanSpendDeps = {
      peopleFeedHealth: peopleFeedHealthReader(UNHEALTHY),
      seatAssignments: seatAssignmentReader({ status: 'unavailable', reason: 'should never be reached' }),
      seatPricing: seatPricingReader(PRICES),
      personLiveStatus: personLiveStatusReader(new Map()),
    };
    await expect(getOrphanSpend(deps, { as_of: '2025-01-11' })).rejects.toThrow(PeopleFeedUnhealthyError);
  });

  it('refuses rather than zero-fills an unavailable billed-seat source', async () => {
    const deps: OrphanSpendDeps = {
      peopleFeedHealth: peopleFeedHealthReader(HEALTHY),
      seatAssignments: seatAssignmentReader({ status: 'unavailable', reason: 'licence_seat_current unapplied' }),
      seatPricing: seatPricingReader(PRICES),
      personLiveStatus: personLiveStatusReader(new Map()),
    };
    await expect(getOrphanSpend(deps, { as_of: '2025-01-11' })).rejects.toThrow(SeatAssignmentSourceUnavailableError);
  });

  it('refuses rather than assumes orphan when a person-held seat carries no holder_person_id', async () => {
    const deps: OrphanSpendDeps = {
      peopleFeedHealth: peopleFeedHealthReader(HEALTHY),
      seatAssignments: seatAssignmentReader({
        status: 'evidenced',
        source: 'licence-engine:seat_current',
        seats: [{ seat_id: 's1', product_id: 'prodA', holder_kind: 'person', holder_person_id: null, billing_starts_on: '2024-01-01' }],
      }),
      seatPricing: seatPricingReader(PRICES),
      personLiveStatus: personLiveStatusReader(new Map()),
    };
    await expect(getOrphanSpend(deps, { as_of: '2025-01-11' })).rejects.toThrow(HolderUncertaintyError);
  });

  it('refuses rather than assumes orphan when the holder is unknown against a healthy feed', async () => {
    const deps: OrphanSpendDeps = {
      peopleFeedHealth: peopleFeedHealthReader(HEALTHY),
      seatAssignments: seatAssignmentReader({
        status: 'evidenced',
        source: 'licence-engine:seat_current',
        seats: [{ seat_id: 's1', product_id: 'prodA', holder_kind: 'person', holder_person_id: 'p-unknown', billing_starts_on: '2024-01-01' }],
      }),
      seatPricing: seatPricingReader(PRICES),
      personLiveStatus: personLiveStatusReader(new Map()),
    };
    await expect(getOrphanSpend(deps, { as_of: '2025-01-11' })).rejects.toThrow(HolderUncertaintyError);
  });
});

// ---------------------------------------------------------------------------
// needsLiveWireFinanceRollupReaders / createFinanceRollup
// ---------------------------------------------------------------------------

describe('needsLiveWireFinanceRollupReaders / createFinanceRollup', () => {
  it('every needs-live-wire reader refuses rather than pretending a source exists', async () => {
    const readers = needsLiveWireFinanceRollupReaders();
    await expect(readers.acquisition.findAssetAcquisition('asset-1')).rejects.toThrow('NEEDS_LIVE_WIRE');
    await expect(
      readers.seatAssignments.listBilledSeatAssignments({ as_of: '2025-01-11' }),
    ).rejects.toThrow('NEEDS_LIVE_WIRE');
    await expect(
      readers.recurringCosts.listRecurringCostLines({ period: '2025-Q1', currency: 'INR' }),
    ).rejects.toThrow('NEEDS_LIVE_WIRE');
    await expect(readers.peopleFeedHealth.getPeopleFeedHealth()).rejects.toThrow('NEEDS_LIVE_WIRE');
    await expect(readers.personLiveStatus.getPersonHolderStatus('p1', '2025-01-11')).rejects.toThrow('NEEDS_LIVE_WIRE');
  });

  it('createFinanceRollup refuses when no readers are supplied', () => {
    expect(() => createFinanceRollup(null)).toThrow(FinanceRollupReadersUnavailableError);
    expect(() => createFinanceRollup(undefined)).toThrow(FinanceRollupReadersUnavailableError);
  });

  it('createFinanceRollup refuses and names each absent reader, never substituting a pretend adapter', () => {
    const readers = needsLiveWireFinanceRollupReaders();
    const partial: Partial<FinanceRollupReaders> = { acquisition: readers.acquisition, policy: readers.policy };
    let caught: Error | null = null;
    try {
      createFinanceRollup(partial);
    } catch (e) {
      caught = e as Error;
    }
    expect(caught).toBeInstanceOf(FinanceRollupReadersUnavailableError);
    expect(caught!.message).toContain('seatPricing');
    expect(caught!.message).toContain('peopleFeedHealth');
    expect(caught!.message).toContain('personLiveStatus');
    expect(caught!.message).toContain('seatAssignments');
    expect(caught!.message).toContain('recurringCosts');
  });

  it('createFinanceRollup, fully wired with fixtures, computes the same exact fleet run rate as the bare function', async () => {
    const full: FinanceRollupReaders = {
      acquisition: acquisitionReader(),
      policy: policyReader([VERSION_A], new Map([['2024-01-01|2025-01-01', 12]])),
      seatAssignments: seatAssignmentReader(EVIDENCED_SEATS),
      seatPricing: seatPricingReader(PRICES),
      recurringCosts: recurringCostReader(EVIDENCED_RECURRING),
      peopleFeedHealth: peopleFeedHealthReader(HEALTHY),
      personLiveStatus: personLiveStatusReader(
        new Map(
          ['p1', 'p2', 'p3', 'p4', 'p5'].map((person_id) => [
            person_id,
            { person_id, employee_status: 'active', date_of_exit: null, provenance: `people-read:${person_id}` },
          ]),
        ),
      ),
    };
    const rollup = createFinanceRollup(full);
    const runRate = await rollup.getFleetRunRate({ period: '2025-Q1', currency: 'INR' });
    expect(runRate.total_paise).toBe(6_800n);

    const bookValue = await rollup.getBookValue({ asset_id: 'asset-1', as_of: '2025-01-01' });
    expect(bookValue.book_value_paise).toBe(82_000n);

    const orphans = await rollup.getOrphanSpend({ as_of: '2025-01-11' });
    expect(orphans.lines).toHaveLength(0);
  });
});
