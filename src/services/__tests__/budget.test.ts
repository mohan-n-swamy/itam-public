import { describe, expect, it } from 'vitest';
import {
  BudgetNotLoadedError,
  checkBreachForRequest,
  getAggregateBudgetPosition,
  getBudgetPosition,
  getForecast,
  InvalidLocationsError,
  InvalidBudgetAmountError,
  JoinerWaveUnavailableError,
  loadBudgetLine,
  MixedCurrencyError,
  PoolCheckNotRecordedError,
  recordBreachEvaluation,
  type BreachCheck,
  type BudgetBreachEvaluationRow,
  type BudgetDb,
  type BudgetLineRow,
  type ForecastReportRow,
  type ForecastWaveLabel,
  type HiringPlanSnapshotRow,
} from '../budget.js';
import { createBudgetAdapter, NeedsLiveWireError } from '../../db/adapters/money-adapters.js';
import { fakeSpendQueryable, currentManifest, type FakeSpend } from './finance-spend-fake.js';

type MemoryDb = BudgetDb &
  Readonly<{
    lines: BudgetLineRow[];
    evaluations: BudgetBreachEvaluationRow[];
    forecastRows: ForecastReportRow[];
    poolChecked: Set<string>;
    snapshot: HiringPlanSnapshotRow | null;
    actualByKey: Map<string, bigint>;
    committedByKey: Map<string, bigint>;
  }>;

function key(fy: number, quarter: number, category_code: number, location: string): string {
  return `${fy}|${quarter}|${category_code}|${location}`;
}

function makeDb(overrides?: Partial<{
  actualByKey: Map<string, bigint>;
  committedByKey: Map<string, bigint>;
  poolChecked: Set<string>;
  snapshot: HiringPlanSnapshotRow | null;
  forecastRows: ForecastReportRow[];
}>): MemoryDb {
  const db: MemoryDb = {
    lines: [],
    evaluations: [],
    forecastRows: overrides?.forecastRows ?? [],
    poolChecked: overrides?.poolChecked ?? new Set<string>(),
    snapshot: overrides?.snapshot === undefined ? null : overrides.snapshot,
    actualByKey: overrides?.actualByKey ?? new Map<string, bigint>(),
    committedByKey: overrides?.committedByKey ?? new Map<string, bigint>(),

    async transaction<T>(fn: (tx: BudgetDb) => Promise<T>): Promise<T> {
      return fn(db);
    },
    async listBudgetLines(fy, filters = {}) {
      return db.lines.filter(row => row.fy === fy && row.valid_to === null &&
        (filters.quarter === undefined || row.quarter === filters.quarter) &&
        (filters.category_code === undefined || row.category_code === filters.category_code) &&
        (filters.location === undefined || row.location === filters.location));
    },
    async findOpenBudgetLine(
      fy: number,
      quarter: number,
      category_code: number,
      location: string,
    ): Promise<BudgetLineRow | null> {
      return (
        db.lines.find(
          (row: BudgetLineRow): boolean =>
            row.fy === fy &&
            row.quarter === quarter &&
            row.category_code === category_code &&
            row.location === location &&
            row.valid_to === null,
        ) ?? null
      );
    },
    async insertBudgetLine(row: BudgetLineRow): Promise<void> {
      db.lines.push(row);
    },
    async closeBudgetLine(budget_line_id: string, valid_to: Date): Promise<void> {
      const idx = db.lines.findIndex((row: BudgetLineRow): boolean => row.budget_line_id === budget_line_id);
      if (idx === -1) throw new Error('closeBudgetLine: row not found');
      db.lines[idx] = { ...db.lines[idx], valid_to };
    },
    async readPublishedSpend(fy: number, quarter: number, category_code: number, locations: readonly string[]) {
      return { manifest_id: 'memory-manifest', by_location: new Map(locations.map(location => [location, {
        actual_paise: db.actualByKey.get(key(fy, quarter, category_code, location)) ?? 0n,
        committed_paise: db.committedByKey.get(key(fy, quarter, category_code, location)) ?? 0n }])) };
    },
    async hasPoolCheckRecorded(request_id: string): Promise<boolean> {
      return db.poolChecked.has(request_id);
    },
    async insertBreachEvaluation(row: BudgetBreachEvaluationRow): Promise<void> {
      db.evaluations.push(row);
    },
    async findLatestHiringPlanSnapshot(): Promise<HiringPlanSnapshotRow | null> {
      return db.snapshot;
    },
    async listForecastReportRows(
      fy: number,
      _group_by,
      wave: ForecastWaveLabel,
    ): Promise<readonly ForecastReportRow[]> {
      return db.forecastRows.filter((row: ForecastReportRow): boolean => row.fy === fy && row.wave === wave);
    },
  };
  return db;
}

const NOW = new Date('2026-08-24T04:00:00.000Z');

describe('budget: getBudgetPosition', () => {
  it('throws BudgetNotLoadedError when no open budget line exists for the key — an unloaded quarter is first-class, never a zero', async () => {
    const db = makeDb();
    await expect(getBudgetPosition(db, 2026, 2, 1, 'Bengaluru', NOW)).rejects.toThrow(BudgetNotLoadedError);
  });

  it('computes budget/actual/committed/burn/remaining at query time from lines + actuals, never a stored aggregate', async () => {
    const db = makeDb({
      actualByKey: new Map([[key(2026, 2, 1, 'Bengaluru'), 400_000_00n]]),
      committedByKey: new Map([[key(2026, 2, 1, 'Bengaluru'), 200_000_00n]]),
    });
    await db.insertBudgetLine({
      budget_line_id: 'line-1',
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
      budget_paise: 1_000_000_00n,
      currency: 'INR',
      loaded_by_actor_id: 'actor-1',
      valid_from: NOW,
      valid_to: null,
    });

    const position = await getBudgetPosition(db, 2026, 2, 1, 'Bengaluru', NOW);

    expect(position.budget_loaded).toBe(true);
    expect(position.budget_paise).toBe(1_000_000_00n);
    expect(position.actual_paise).toBe(400_000_00n);
    expect(position.committed_paise).toBe(200_000_00n);
    expect(position.burn_percent).toBe(60);
    expect(position.remaining_paise).toBe(400_000_00n);
    expect(position.projected_overrun_paise).toBeNull();
    expect(position.computed_at).toBe(NOW);
    expect(typeof position.budget_paise).toBe('bigint');
    expect(typeof position.actual_paise).toBe('bigint');
    expect(typeof position.committed_paise).toBe('bigint');
    expect(typeof position.remaining_paise).toBe('bigint');
  });

  it('projected_overrun_paise is the positive (actual + committed) − budget figure once spend exceeds budget, never a negative underrun value', async () => {
    const db = makeDb({
      actualByKey: new Map([[key(2026, 2, 1, 'Bengaluru'), 900_000_00n]]),
      committedByKey: new Map([[key(2026, 2, 1, 'Bengaluru'), 300_000_00n]]),
    });
    await db.insertBudgetLine({
      budget_line_id: 'line-1',
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
      budget_paise: 1_000_000_00n,
      currency: 'INR',
      loaded_by_actor_id: 'actor-1',
      valid_from: NOW,
      valid_to: null,
    });

    const position = await getBudgetPosition(db, 2026, 2, 1, 'Bengaluru', NOW);

    expect(position.projected_overrun_paise).toBe(200_000_00n);
    expect(position.remaining_paise).toBe(-200_000_00n);
  });

  it('a backdated actual changes the answer on the very next call, with no job to re-run', async () => {
    const db = makeDb({
      actualByKey: new Map([[key(2026, 2, 1, 'Bengaluru'), 100_000_00n]]),
    });
    await db.insertBudgetLine({
      budget_line_id: 'line-1',
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
      budget_paise: 1_000_000_00n,
      currency: 'INR',
      loaded_by_actor_id: 'actor-1',
      valid_from: NOW,
      valid_to: null,
    });

    const before = await getBudgetPosition(db, 2026, 2, 1, 'Bengaluru', NOW);
    expect(before.actual_paise).toBe(100_000_00n);

    db.actualByKey.set(key(2026, 2, 1, 'Bengaluru'), 500_000_00n);
    const after = await getBudgetPosition(db, 2026, 2, 1, 'Bengaluru', NOW);
    expect(after.actual_paise).toBe(500_000_00n);
  });
});

describe('budget: loadBudgetLine supersede-only write contract', () => {
  it('inserts the first line with valid_to null', async () => {
    const db = makeDb();
    await loadBudgetLine(db, {
      budget_line_id: 'line-1',
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
      budget_paise: 1_000_000_00n,
      loaded_by_actor_id: 'actor-1',
      valid_from: NOW,
    });

    expect(db.lines).toHaveLength(1);
    expect(db.lines[0].valid_to).toBeNull();
    expect(db.lines[0].budget_paise).toBe(1_000_000_00n);
  });

  it('supersedes an open line: closes the old row and inserts a new one — never edits the old row in place', async () => {
    const db = makeDb();
    await loadBudgetLine(db, {
      budget_line_id: 'line-1',
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
      budget_paise: 1_000_000_00n,
      loaded_by_actor_id: 'actor-1',
      valid_from: NOW,
    });

    const later = new Date('2026-08-25T04:00:00.000Z');
    await loadBudgetLine(db, {
      budget_line_id: 'line-2',
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
      budget_paise: 1_200_000_00n,
      loaded_by_actor_id: 'actor-1',
      valid_from: later,
    });

    expect(db.lines).toHaveLength(2);
    const openRows = db.lines.filter((row: BudgetLineRow): boolean => row.valid_to === null);
    expect(openRows).toHaveLength(1);
    expect(openRows[0].budget_line_id).toBe('line-2');
    expect(openRows[0].budget_paise).toBe(1_200_000_00n);

    const closed = db.lines.find((row: BudgetLineRow): boolean => row.budget_line_id === 'line-1')!;
    expect(closed.valid_to).toBe(later);
    // Every other column on the superseded row is unchanged.
    expect(closed.budget_paise).toBe(1_000_000_00n);
  });
});

describe('budget: checkBreachForRequest — the flag never blocks', () => {
  it('throws PoolCheckNotRecordedError when the pool-check gate has not run', async () => {
    const db = makeDb();
    await expect(
      checkBreachForRequest(db, {
        request_id: 'req-1',
        sku_unit_price_paise: 500_00n,
        fy: 2026,
        quarter: 2,
        category_code: 1,
        location: 'Bengaluru',
      }),
    ).rejects.toThrow(PoolCheckNotRecordedError);
  });

  it('throws BudgetNotLoadedError when the pool check ran but no budget line is loaded', async () => {
    const db = makeDb({ poolChecked: new Set(['req-1']) });
    await expect(
      checkBreachForRequest(db, {
        request_id: 'req-1',
        sku_unit_price_paise: 500_00n,
        fy: 2026,
        quarter: 2,
        category_code: 1,
        location: 'Bengaluru',
      }),
    ).rejects.toThrow(BudgetNotLoadedError);
  });

  it('an unpriced SKU renders sku_price_available=false and would_breach=null — never a zero, never a breach', async () => {
    const db = makeDb({ poolChecked: new Set(['req-1']) });
    await loadBudgetLine(db, {
      budget_line_id: 'line-1',
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
      budget_paise: 1_000_000_00n,
      loaded_by_actor_id: 'actor-1',
      valid_from: NOW,
    });

    const check = await checkBreachForRequest(db, {
      request_id: 'req-1',
      sku_unit_price_paise: null,
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
    });

    expect(check.sku_price_available).toBe(false);
    expect(check.would_breach).toBeNull();
    expect(check.remaining_after_paise).toBeNull();
  });

  it('a priced request that would breach still returns would_breach=true — the flag is informational, not a block', async () => {
    const db = makeDb({
      poolChecked: new Set(['req-1']),
      actualByKey: new Map([[key(2026, 2, 1, 'Bengaluru'), 900_000_00n]]),
    });
    await loadBudgetLine(db, {
      budget_line_id: 'line-1',
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
      budget_paise: 1_000_000_00n,
      loaded_by_actor_id: 'actor-1',
      valid_from: NOW,
    });

    const check = await checkBreachForRequest(db, {
      request_id: 'req-1',
      sku_unit_price_paise: 200_000_00n,
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
    });

    expect(check.sku_price_available).toBe(true);
    expect(check.would_breach).toBe(true);
    expect(check.remaining_after_paise).toBe(-100_000_00n);

    // The flag never blocks: recordBreachEvaluation still succeeds against would_breach=true.
    await recordBreachEvaluation(db, {
      evaluation_id: 'eval-1',
      request_id: 'req-1',
      budget_line_id: check.budget_line_id,
      check,
    });
    expect(db.evaluations).toHaveLength(1);
    expect(db.evaluations[0].would_breach).toBe(true);
  });

  it('a priced request within remaining budget returns would_breach=false', async () => {
    const db = makeDb({ poolChecked: new Set(['req-1']) });
    await loadBudgetLine(db, {
      budget_line_id: 'line-1',
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
      budget_paise: 1_000_000_00n,
      loaded_by_actor_id: 'actor-1',
      valid_from: NOW,
    });

    const check = await checkBreachForRequest(db, {
      request_id: 'req-1',
      sku_unit_price_paise: 500_00n,
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location: 'Bengaluru',
    });

    expect(check.would_breach).toBe(false);
  });
});

describe('budget: recordBreachEvaluation is append-only and enforces the unpriced invariant', () => {
  it('refuses to persist would_breach non-null against an unpriced evaluation', async () => {
    const db = makeDb();
    const badCheck: BreachCheck = {
      sku_price_available: false,
      would_breach: true,
      budget_line_id: 'line-1',
      budget_paise: 1_000_000_00n,
      actual_paise: 0n,
      committed_paise: 0n,
      remaining_before_paise: 1_000_000_00n,
      remaining_after_paise: null,
      currency: 'INR',
      computed_at: NOW,
    };
    await expect(
      recordBreachEvaluation(db, {
        evaluation_id: 'eval-bad',
        request_id: 'req-1',
        budget_line_id: 'line-1',
        check: badCheck,
      }),
    ).rejects.toThrow(/breach_unpriced_is_null/);
    expect(db.evaluations).toHaveLength(0);
  });

  it('appends the figures at that instant, in bigint paise', async () => {
    const db = makeDb();
    const check: BreachCheck = {
      sku_price_available: true,
      would_breach: false,
      budget_line_id: 'line-1',
      budget_paise: 1_000_000_00n,
      actual_paise: 100_00n,
      committed_paise: 50_00n,
      remaining_before_paise: 999_850_00n,
      remaining_after_paise: 999_350_00n,
      currency: 'INR',
      computed_at: NOW,
    };
    await recordBreachEvaluation(db, {
      evaluation_id: 'eval-1',
      request_id: 'req-1',
      budget_line_id: 'line-1',
      check,
    });

    expect(db.evaluations).toHaveLength(1);
    const row = db.evaluations[0];
    expect(row.budget_paise).toBe(1_000_000_00n);
    expect(row.actual_paise).toBe(100_00n);
    expect(row.committed_paise).toBe(50_00n);
    expect(row.remaining_before_paise).toBe(999_850_00n);
    expect(row.remaining_after_paise).toBe(999_350_00n);
    expect(typeof row.remaining_after_paise).toBe('bigint');
  });
});

describe('budget: getForecast — two labelled series, never blended', () => {
  it('throws JoinerWaveUnavailableError when no hiring-plan snapshot has been loaded — never a 0', async () => {
    const db = makeDb({ snapshot: null });
    await expect(getForecast(db, 2026, 'quarter', NOW)).rejects.toThrow(JoinerWaveUnavailableError);
  });

  it('returns replacement_wave and joiner_wave as separate series with no blended total field', async () => {
    const snapshot: HiringPlanSnapshotRow = {
      snapshot_id: 'snap-1',
      plan_loaded_on: '2026-08-01',
      plan_source: 'PeopleLead-plan-v1',
      recorded_at: NOW,
    };
    const forecastRows: ForecastReportRow[] = [
      {
        fy: 2026,
        quarter: 2,
        sku_code: 1,
        location: 'Bengaluru',
        wave: 'replacement_wave',
        figure_paise: 500_000_00n,
        currency: 'INR',
        computed_at: NOW,
        plan_loaded_on: null,
        plan_source: null,
        sku_price_available: true,
      },
      {
        fy: 2026,
        quarter: 2,
        sku_code: 1,
        location: 'Bengaluru',
        wave: 'joiner_wave',
        figure_paise: 300_000_00n,
        currency: 'INR',
        computed_at: NOW,
        plan_loaded_on: '2026-08-01',
        plan_source: 'PeopleLead-plan-v1',
        sku_price_available: true,
      },
    ];
    const db = makeDb({ snapshot, forecastRows });

    const series = await getForecast(db, 2026, 'quarter', NOW);

    expect(series.replacement_wave).toHaveLength(1);
    expect(series.joiner_wave).toHaveLength(1);
    expect(series.replacement_wave[0].figure_paise).toBe(500_000_00n);
    expect(series.joiner_wave[0].figure_paise).toBe(300_000_00n);
    expect(series.plan_loaded_on).toBe('2026-08-01');
    expect(series.plan_source).toBe('PeopleLead-plan-v1');
    expect(series.computed_at).toBe(NOW);
    // Gate 3.7: no field on the series carries a blended total.
    expect(Object.keys(series)).not.toContain('total_paise');
    expect(Object.keys(series)).not.toContain('total');
  });

  it('reports an unpriced SKU as an unpriced row with a null figure, never absorbed as zero paise', async () => {
    const snapshot: HiringPlanSnapshotRow = {
      snapshot_id: 'snap-1',
      plan_loaded_on: '2026-08-01',
      plan_source: 'PeopleLead-plan-v1',
      recorded_at: NOW,
    };
    const forecastRows: ForecastReportRow[] = [
      {
        fy: 2026,
        quarter: 2,
        sku_code: 3,
        location: 'Bengaluru',
        wave: 'replacement_wave',
        figure_paise: null,
        currency: 'INR',
        computed_at: NOW,
        plan_loaded_on: null,
        plan_source: null,
        sku_price_available: false,
      },
    ];
    const db = makeDb({ snapshot, forecastRows });

    const series = await getForecast(db, 2026, 'quarter', NOW);

    expect(series.replacement_wave[0].sku_price_available).toBe(false);
    expect(series.replacement_wave[0].figure_paise).toBeNull();
  });
});

describe('budget: getAggregateBudgetPosition', () => {
  async function addLine(
    db: MemoryDb,
    location: string,
    budget_paise: bigint,
    currency: string = 'INR',
  ): Promise<void> {
    await db.insertBudgetLine({
      budget_line_id: `line-${location}`,
      fy: 2026,
      quarter: 2,
      category_code: 1,
      location,
      budget_paise,
      currency,
      loaded_by_actor_id: 'actor-1',
      valid_from: NOW,
      valid_to: null,
    });
  }

  it.each([0n, -100n])('refuses nonpositive budget %s explicitly, including in an aggregate', async (amount) => {
    const db = makeDb();
    await addLine(db, 'Bengaluru', 100n);
    await addLine(db, 'Delhi', amount);
    await expect(getBudgetPosition(db, 2026, 2, 1, 'Delhi', NOW)).rejects.toThrow(InvalidBudgetAmountError);
    await expect(getAggregateBudgetPosition(db, 2026, 2, 1, ['Bengaluru', 'Delhi'], NOW)).rejects.toThrow(InvalidBudgetAmountError);
  });

  it('sums budget/actual/committed across unique locations into exact totals, with per-location positions alongside', async () => {
    const db = makeDb({
      actualByKey: new Map([
        [key(2026, 2, 1, 'Bengaluru'), 400_000_00n],
        [key(2026, 2, 1, 'Mumbai'), 150_000_00n],
      ]),
      committedByKey: new Map([
        [key(2026, 2, 1, 'Bengaluru'), 200_000_00n],
        [key(2026, 2, 1, 'Gurugram'), 50_000_00n],
      ]),
    });
    await addLine(db, 'Bengaluru', 1_000_000_00n);
    await addLine(db, 'Mumbai', 500_000_00n);
    await addLine(db, 'Gurugram', 250_000_00n);

    const result = await getAggregateBudgetPosition(db, 2026, 2, 1, ['Bengaluru', 'Mumbai', 'Gurugram'], NOW);

    expect(result.locations).toEqual(['Bengaluru', 'Mumbai', 'Gurugram']);
    expect(result.per_location.map((p) => p.budget_paise)).toEqual([1_000_000_00n, 500_000_00n, 250_000_00n]);
    expect(result.aggregate.budget_paise).toBe(1_750_000_00n);
    expect(result.aggregate.actual_paise).toBe(550_000_00n);
    expect(result.aggregate.committed_paise).toBe(250_000_00n);
    expect(result.aggregate.remaining_paise).toBe(950_000_00n);
    expect(result.aggregate.projected_overrun_paise).toBeNull();
    expect(result.aggregate.currency).toBe('INR');
  });

  it('rounds burn once at the total via divideHalfUp — never an average of per-city burn percents', async () => {
    const db = makeDb({
      actualByKey: new Map([[key(2026, 2, 1, 'Bengaluru'), 1n]]),
    });
    await addLine(db, 'Bengaluru', 8n);
    await addLine(db, 'Mumbai', 8n);

    const result = await getAggregateBudgetPosition(db, 2026, 2, 1, ['Bengaluru', 'Mumbai'], NOW);

    // total 1/16 = 6.25% -> 6; averaging per-city burns (13 and 0) would give 7.
    expect(result.aggregate.burn_percent).toBe(6);
    expect(result.per_location[0].burn_percent).toBe(13);
    expect(result.per_location[1].burn_percent).toBe(0);
  });

  it('recomputes overrun at the total so one city\'s overrun nets against another\'s headroom', async () => {
    const db = makeDb({
      actualByKey: new Map([
        [key(2026, 2, 1, 'Bengaluru'), 150_000_00n],
        [key(2026, 2, 1, 'Mumbai'), 50_000_00n],
      ]),
    });
    await addLine(db, 'Bengaluru', 100_000_00n);
    await addLine(db, 'Mumbai', 100_000_00n);

    const result = await getAggregateBudgetPosition(db, 2026, 2, 1, ['Bengaluru', 'Mumbai'], NOW);

    expect(result.per_location[0].projected_overrun_paise).toBe(50_000_00n);
    expect(result.per_location[1].projected_overrun_paise).toBeNull();
    // total spend 200_000_00 against total budget 200_000_00: no overrun at the whole.
    expect(result.aggregate.projected_overrun_paise).toBeNull();
    expect(result.aggregate.remaining_paise).toBe(0n);
  });

  it('keeps paise sums exact beyond Number.MAX_SAFE_INTEGER', async () => {
    const big = 9_000_000_000_000_000_000n; // ~9e18, past the 2^53 safe-integer line
    const db = makeDb({
      actualByKey: new Map([[key(2026, 2, 1, 'Bengaluru'), big]]),
    });
    await addLine(db, 'Bengaluru', big);
    await addLine(db, 'Mumbai', big);

    const result = await getAggregateBudgetPosition(db, 2026, 2, 1, ['Bengaluru', 'Mumbai'], NOW);

    expect(result.aggregate.budget_paise).toBe(big * 2n);
    expect(result.aggregate.actual_paise).toBe(big);
    expect(result.aggregate.remaining_paise).toBe(big);
    expect(result.aggregate.burn_percent).toBe(50);
    expect(typeof result.aggregate.budget_paise).toBe('bigint');
  });

  it('refuses to sum unlike currencies', async () => {
    const db = makeDb();
    await addLine(db, 'Bengaluru', 100n, 'INR');
    await addLine(db, 'Singapore', 100n, 'SGD');

    await expect(getAggregateBudgetPosition(db, 2026, 2, 1, ['Bengaluru', 'Singapore'], NOW)).rejects.toThrow(
      MixedCurrencyError,
    );
  });

  it('rejects duplicate, blank and empty location lists — each would double-count or key on nothing', async () => {
    const db = makeDb();
    await addLine(db, 'Bengaluru', 100n);

    await expect(
      getAggregateBudgetPosition(db, 2026, 2, 1, ['Bengaluru', 'Bengaluru'], NOW),
    ).rejects.toThrow(InvalidLocationsError);
    await expect(getAggregateBudgetPosition(db, 2026, 2, 1, [], NOW)).rejects.toThrow(InvalidLocationsError);
    await expect(getAggregateBudgetPosition(db, 2026, 2, 1, ['Bengaluru', '  '], NOW)).rejects.toThrow(
      InvalidLocationsError,
    );
  });

  it('propagates BudgetNotLoadedError when any one location has no open budget line — a missing budget is a refusal, never a zero', async () => {
    const db = makeDb();
    await addLine(db, 'Bengaluru', 100n);

    await expect(getAggregateBudgetPosition(db, 2026, 2, 1, ['Bengaluru', 'Chennai'], NOW)).rejects.toThrow(
      BudgetNotLoadedError,
    );
  });

  it('stamps one computed_at across the aggregate and every per-location position', async () => {
    const db = makeDb();
    await addLine(db, 'Bengaluru', 100n);
    await addLine(db, 'Mumbai', 200n);

    const result = await getAggregateBudgetPosition(db, 2026, 2, 1, ['Bengaluru', 'Mumbai'], NOW);

    expect(result.computed_at).toBe(NOW);
    expect(result.aggregate.computed_at).toBe(NOW);
    for (const position of result.per_location) {
      expect(position.computed_at).toBe(NOW);
    }
  });
});

// rigor: small — governed by the root .rigor.md 2026-09-19 Phase1 continuation (slice finance-spend-budget-wire).
describe('budget: position over the real adapter reads the published Finance spend manifest', () => {
  const budget_line = { budget_line_id: 'line-1', fy: 2026, quarter: 3, category_code: 7, location: 'Synthetic Finance location', budget_paise: '40000000',
    currency: 'INR', loaded_by_actor_id: 'actor', valid_from: NOW, valid_to: null };
  const handle = (state: FakeSpend) => { const q = fakeSpendQueryable(state);
    return { ...q, db: createBudgetAdapter({ query: q.query, transaction: work => work(q), end: async () => {} }) }; };
  const position = (state: FakeSpend) => getBudgetPosition(handle(state).db, 2026, 3, 7, 'Synthetic Finance location', NOW);

  it('serves actual, committed, burn, remaining and overrun from a current manifest', async () => {
    const state: FakeSpend = { budget_line, sums: { actual_paise: '25000000', committed_paise: '10000000' } }; state.manifest = await currentManifest(state);
    expect(await position(state)).toMatchObject({ actual_paise: 25000000n, committed_paise: 10000000n, burn_percent: 88, remaining_paise: 5000000n, projected_overrun_paise: null });
    expect(await position({ ...state, sums: { actual_paise: '35000000', committed_paise: '10000000' } })).toMatchObject({ remaining_paise: -5000000n, projected_overrun_paise: 5000000n });
  });

  it('a missing or stale manifest refuses with the NEEDS_LIVE_WIRE marker the money route maps to 501, never a zero position', async () => {
    const state: FakeSpend = { budget_line, sums: { actual_paise: '1', committed_paise: '1' } }, manifest = await currentManifest(state);
    expect((await position({ ...state, manifest })).actual_paise).toBe(1n); // positive control
    const cases: [FakeSpend, RegExp][] = [[{ ...state, manifest: null }, /^NEEDS_LIVE_WIRE: no Finance spend manifest/],
      [{ ...state, manifest, orders: [{ order_id: 'o1' }] }, /^NEEDS_LIVE_WIRE: Recorded invoices or approved orders changed/],
      [{ ...state, manifest, publication_id: 'pub-2' }, /^NEEDS_LIVE_WIRE: The Finance category and location publication changed/]];
    for (const [broken, message] of cases) {
      const error = await position(broken).catch(e => e);
      expect(error).toBeInstanceOf(NeedsLiveWireError); expect(error.message).toMatch(message);
    }
  });

  it('a position is one head-manifest check and one sum; an aggregate over many locations is still one of each', async () => {
    const state: FakeSpend = { budget_line, sums_by_location: { A: { actual_paise: '25000000', committed_paise: '10000000' } } }; state.manifest = await currentManifest(state);
    const one = handle(state); await getBudgetPosition(one.db, 2026, 3, 7, 'A', NOW);
    expect([one.headReads(), one.sumCalls.length]).toEqual([1, 1]);
    const many = handle(state), result = await getAggregateBudgetPosition(many.db, 2026, 3, 7, ['A', 'B'], NOW);
    expect([many.headReads(), many.sumCalls]).toEqual([1, [['manifest-1', 2026, 3, 7, ['A', 'B']]]]);
    expect(result.per_location.map(p => [p.actual_paise, p.committed_paise])).toEqual([[25000000n, 10000000n], [0n, 0n]]);
    expect(result.aggregate).toMatchObject({ budget_paise: 80000000n, actual_paise: 25000000n, committed_paise: 10000000n, burn_percent: 44 });
  });

  it('an aggregate over a stale manifest refuses whole, and an unloaded city stays the budget refusal before any spend read', async () => {
    const state: FakeSpend = { budget_line, sums: { actual_paise: '1', committed_paise: '1' } }, manifest = await currentManifest(state);
    expect((await getAggregateBudgetPosition(handle({ ...state, manifest }).db, 2026, 3, 7, ['A', 'B'], NOW)).aggregate.actual_paise).toBe(2n); // positive control
    await expect(getAggregateBudgetPosition(handle({ ...state, manifest, orders: [{ order_id: 'o1' }] }).db, 2026, 3, 7, ['A', 'B'], NOW)).rejects.toThrow(/^NEEDS_LIVE_WIRE: Recorded invoices or approved orders changed/);
    const unloaded = handle({ ...state, manifest, budget_line: null });
    await expect(getAggregateBudgetPosition(unloaded.db, 2026, 3, 7, ['A', 'B'], NOW)).rejects.toThrow(BudgetNotLoadedError);
    expect(unloaded.headReads()).toBe(0);
  });
});
