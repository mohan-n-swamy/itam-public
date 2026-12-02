import { describe, expect, it } from 'vitest';
import {
  accuracyPercent,
  AccuracyNotComputedError,
  closeCycle,
  computeAccuracy,
  getAccuracyReport,
  CoverageFloorRefusedError,
  CycleAlreadyClosedError,
  CycleNotFoundError,
  FleetCountUnavailableError,
  getReconciliationCadenceDays,
  getVerifiedFleetCount,
  InvalidCycleWindowError,
  needsLiveWireCadencePolicy,
  needsLiveWireCoveragePolicy,
  needsLiveWireDiscrepancyCodeTable,
  ObservationConflictError,
  openCycle,
  recordObservation,
  summariseCycle,
  SerialNotNormalisedError,
  type DiscrepancyCodeTable,
  type DiscrepancyEventRow,
  type DiscrepancyKindAlias,
  type ReconciliationAccuracyReportRow,
  type ReconciliationCycleClosureRow,
  type ReconciliationCycleRow,
  type ReconciliationDb,
  type ReconciliationObservationRow,
  type RegisterAssetProjection,
  type RegisterRead,
} from '../reconciliation.js';

describe('reconciliation physical portal count semantics', () => {
  it('reads raw counts without publishing, inventing Missing, or counting a scan outside the frozen population', async () => {
    const db = makeDb(), cycle_id = await openTestCycle(db);
    const scoped = { asset_id: 'scoped', serial_normalised: 'SCOPED', location_code: 'BLR', custodian_person_id: null };
    const outside = { ...scoped, asset_id: 'outside', serial_normalised: 'OUTSIDE' };
    const register = { ...makeRegister([scoped, outside]), findInScopeAssets: async () => [scoped] };
    await recordObservation({ db, register, discrepancyCodeTable: makeCodeTable() }, { cycle_id, observation_kind: 'scan',
      serial_normalised: 'OUTSIDE', location_code: 'BLR', observed_at: NOW, idempotency_key: 'outside' });
    expect(await summariseCycle({ db, register, discrepancyCodeTable: makeCodeTable() }, cycle_id)).toMatchObject({
      matched_count: 0, in_scope_count: 1, covered_count: 0, missing_discrepancies_raised: [],
    });
    expect(db.discrepancies).toHaveLength(0); expect(db.reports).toHaveLength(0);
  });
  it('an explicit checked empty holder raises a mismatch and an actual city comparator supplies place evidence', async () => {
    const db = makeDb(), cycle_id = await openTestCycle(db);
    const register = { ...makeRegister([{ asset_id: 'held', serial_normalised: 'HELD', location_code: 'city:Bengaluru', custodian_person_id: 'holder' }]),
      matchesLocation: () => true };
    const result = await recordObservation({ db, register, discrepancyCodeTable: makeCodeTable() }, { cycle_id, observation_kind: 'scan',
      serial_normalised: 'HELD', location_code: 'actual-office-id', custodian_person_id: null, custodian_checked: true,
      observed_at: NOW, idempotency_key: 'checked-empty' });
    expect(result.discrepancies_raised.map(row => row.discrepancy_type_code)).toEqual([makeCodeTable().codeFor('custodian_mismatch')]);
  });
  it('ambiguous serials cannot turn two expected assets into two covered records', async () => {
    const db = makeDb(), cycle_id = await openTestCycle(db);
    const register = makeRegister(['one', 'two'].map(asset_id => ({ asset_id, serial_normalised: 'DUP', location_code: 'BLR', custodian_person_id: null })));
    await recordObservation({ db, register, discrepancyCodeTable: makeCodeTable() }, { cycle_id, observation_kind: 'scan', serial_normalised: 'DUP',
      location_code: 'BLR', observed_at: NOW, idempotency_key: 'duplicate' });
    expect(await summariseCycle({ db, register, discrepancyCodeTable: makeCodeTable() }, cycle_id)).toMatchObject({ in_scope_count: 2, covered_count: 0, matched_count: 0 });
  });
  it('retains the physical observation date separately from when its discrepancy was actually recorded', async () => {
    const db = makeDb(), cycle_id = await openTestCycle(db);
    const observed = new Date(NOW.getTime() - 3600_000);
    const result = await recordObservation({ db, register: makeRegister([]), discrepancyCodeTable: makeCodeTable() }, {
      cycle_id, observation_kind: 'scan', serial_normalised: 'UNKNOWN', location_code: 'BLR', observed_at: observed,
      recorded_at: NOW, idempotency_key: 'offline-captured' });
    expect(result.discrepancies_raised[0].event_at).toBe(observed);
    expect(result.discrepancies_raised[0].recorded_at).toBe(NOW);
  });
});

// ---------------------------------------------------------------------------
// In-memory fakes — no db access, no ssh, exactly the house pattern
// budget.test.ts / sync-health.test.ts use.
// ---------------------------------------------------------------------------

type MemoryDb = ReconciliationDb &
  Readonly<{
    cycles: ReconciliationCycleRow[];
    closures: ReconciliationCycleClosureRow[];
    observations: ReconciliationObservationRow[];
    discrepancies: DiscrepancyEventRow[];
    reports: ReconciliationAccuracyReportRow[];
  }>;

function makeDb(): MemoryDb {
  const db: MemoryDb = {
    cycles: [],
    closures: [],
    observations: [],
    discrepancies: [],
    reports: [],

    async transaction<T>(fn: (tx: ReconciliationDb) => Promise<T>): Promise<T> {
      return fn(db);
    },
    async insertCycle(row: ReconciliationCycleRow): Promise<void> {
      db.cycles.push(row);
    },
    async findCycle(cycle_id: string): Promise<ReconciliationCycleRow | null> {
      return db.cycles.find((row: ReconciliationCycleRow): boolean => row.cycle_id === cycle_id) ?? null;
    },
    async findCycleClosure(cycle_id: string): Promise<ReconciliationCycleClosureRow | null> {
      return db.closures.find((row: ReconciliationCycleClosureRow): boolean => row.cycle_id === cycle_id) ?? null;
    },
    async insertCycleClosure(row: ReconciliationCycleClosureRow): Promise<void> {
      db.closures.push(row);
    },
    async findObservationByIdempotencyKey(idempotency_key: string): Promise<ReconciliationObservationRow | null> {
      return (
        db.observations.find(
          (row: ReconciliationObservationRow): boolean => row.idempotency_key === idempotency_key,
        ) ?? null
      );
    },
    async insertObservation(row: ReconciliationObservationRow): Promise<void> {
      db.observations.push(row);
    },
    async listObservationsForCycle(cycle_id: string): Promise<readonly ReconciliationObservationRow[]> {
      return db.observations.filter((row: ReconciliationObservationRow): boolean => row.cycle_id === cycle_id);
    },
    async insertDiscrepancyEvent(row: DiscrepancyEventRow): Promise<void> {
      db.discrepancies.push(row);
    },
    async listDiscrepancyEventsForCycle(cycle_id: string): Promise<readonly DiscrepancyEventRow[]> {
      return db.discrepancies.filter((row: DiscrepancyEventRow): boolean => row.cycle_id === cycle_id);
    },
    async insertAccuracyReport(row: ReconciliationAccuracyReportRow): Promise<void> {
      db.reports.push(row);
    },
    async findLatestAccuracyReportForCycle(cycle_id: string): Promise<ReconciliationAccuracyReportRow | null> {
      return (
        db.reports
          .filter((row: ReconciliationAccuracyReportRow): boolean => row.cycle_id === cycle_id)
          .sort((a: ReconciliationAccuracyReportRow, b: ReconciliationAccuracyReportRow): number => b.computed_at.getTime() - a.computed_at.getTime())[0] ?? null
      );
    },
    async findLatestCompletedCycleReport(): Promise<
      Readonly<{ cycle_id: string; in_scope_count: number; computed_at: Date }> | null
    > {
      const completed = db.reports
        .filter((report: ReconciliationAccuracyReportRow): boolean =>
          db.closures.some((closure: ReconciliationCycleClosureRow): boolean => closure.cycle_id === report.cycle_id),
        )
        .sort(
          (a: ReconciliationAccuracyReportRow, b: ReconciliationAccuracyReportRow): number =>
            b.computed_at.getTime() - a.computed_at.getTime(),
        );
      const latest = completed[0];
      if (!latest) return null;
      return { cycle_id: latest.cycle_id, in_scope_count: latest.in_scope_count, computed_at: latest.computed_at };
    },
  };
  return db;
}

function makeRegister(assets: RegisterAssetProjection[]): RegisterRead {
  return {
    async findInScopeAssets(): Promise<readonly RegisterAssetProjection[]> {
      return assets;
    },
    async findBySerial(serial_normalised: string): Promise<readonly RegisterAssetProjection[]> {
      return assets.filter((asset: RegisterAssetProjection): boolean => asset.serial_normalised === serial_normalised);
    },
  };
}

/** A real code table for tests: any of the six kinds maps to a stable small
 * integer. This file's own logic never asserts a *specific* integer — only
 * that a kind resolves at all when a real table is supplied, and that the
 * default (needsLiveWireDiscrepancyCodeTable) refuses when it is not. */
function makeCodeTable(): DiscrepancyCodeTable {
  const codes: Record<DiscrepancyKindAlias, number> = {
    not_found_where_register_says: 1,
    found_where_register_does_not_say: 2,
    custodian_mismatch: 3,
    duplicate_serial: 4,
    duplicate_asset_tag: 5,
    unknown_asset_found_in_the_field: 6,
  };
  return { codeFor: (kind: DiscrepancyKindAlias): number => codes[kind] };
}

const NOW = new Date('2026-08-24T04:00:00.000Z');
const WINDOW_START = new Date('2026-08-01T00:00:00.000Z');
const WINDOW_END = new Date('2026-08-31T00:00:00.000Z');

async function openTestCycle(db: ReconciliationDb, assetFilter: unknown = {}): Promise<string> {
  const ref = await openCycle(db, {
    scope: { sites: ['BLR'], asset_filter: assetFilter },
    window_start: WINDOW_START,
    window_end: WINDOW_END,
    actor: 'it-lead-1',
    opened_at: NOW,
  });
  return ref.cycle_id;
}

// ---------------------------------------------------------------------------
// openCycle
// ---------------------------------------------------------------------------

describe('reconciliation: openCycle', () => {
  it('appends a cycle row carrying scope, sites and window', async () => {
    const db = makeDb();
    const ref = await openCycle(db, {
      scope: { sites: ['BLR', 'HYD'], asset_filter: { asset_class_code: 10 } },
      window_start: WINDOW_START,
      window_end: WINDOW_END,
      actor: 'it-lead-1',
      opened_at: NOW,
    });

    expect(db.cycles).toHaveLength(1);
    expect(db.cycles[0].cycle_id).toBe(ref.cycle_id);
    expect(db.cycles[0].scope.sites).toEqual(['BLR', 'HYD']);
    expect(db.cycles[0].window_start).toBe(WINDOW_START);
    expect(db.cycles[0].window_end).toBe(WINDOW_END);
    expect(db.cycles[0].opened_by_actor_id).toBe('it-lead-1');
  });

  it('throws InvalidCycleWindowError when window_end does not come after window_start', async () => {
    const db = makeDb();
    await expect(
      openCycle(db, {
        scope: { sites: ['BLR'], asset_filter: {} },
        window_start: WINDOW_END,
        window_end: WINDOW_START,
        actor: 'it-lead-1',
      }),
    ).rejects.toThrow(InvalidCycleWindowError);
    expect(db.cycles).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// closeCycle
// ---------------------------------------------------------------------------

describe('reconciliation: closeCycle', () => {
  it('throws CycleNotFoundError against an unopened cycle', async () => {
    const db = makeDb();
    await expect(closeCycle(db, 'no-such-cycle', 'it-lead-1', NOW)).rejects.toThrow(CycleNotFoundError);
  });

  it('appends a closure row', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);

    await closeCycle(db, cycle_id, 'it-lead-1', NOW);

    expect(db.closures).toHaveLength(1);
    expect(db.closures[0].cycle_id).toBe(cycle_id);
    expect(db.closures[0].closed_by_actor_id).toBe('it-lead-1');
  });

  it('throws CycleAlreadyClosedError on a second close — cycle_id IS the closure primary key', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    await closeCycle(db, cycle_id, 'it-lead-1', NOW);

    await expect(closeCycle(db, cycle_id, 'it-lead-2', NOW)).rejects.toThrow(CycleAlreadyClosedError);
    expect(db.closures).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// recordObservation
// ---------------------------------------------------------------------------

describe('reconciliation: recordObservation', () => {
  it('throws CycleNotFoundError against an unopened cycle', async () => {
    const db = makeDb();
    const register = makeRegister([]);
    await expect(
      recordObservation(
        { db, register, discrepancyCodeTable: makeCodeTable() },
        {
          cycle_id: 'no-such-cycle',
          observation_kind: 'scan',
          serial_normalised: 'SN1234',
          location_code: 'BLR-3F',
          observed_at: NOW,
          idempotency_key: 'idem-1',
        },
      ),
    ).rejects.toThrow(CycleNotFoundError);
  });

  it('throws SerialNotNormalisedError against a serial that is not its own normalisation', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([]);

    await expect(
      recordObservation(
        { db, register, discrepancyCodeTable: makeCodeTable() },
        {
          cycle_id,
          observation_kind: 'scan',
          serial_normalised: 'sn-1234',
          location_code: 'BLR-3F',
          observed_at: NOW,
          idempotency_key: 'idem-1',
        },
      ),
    ).rejects.toThrow(SerialNotNormalisedError);
  });

  it('a clean scan matching the register raises no discrepancy', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([
      { asset_id: 'asset-1', serial_normalised: 'SN1234', location_code: 'BLR-3F', custodian_person_id: null },
    ]);

    const result = await recordObservation(
      { db, register, discrepancyCodeTable: makeCodeTable() },
      {
        cycle_id,
        observation_kind: 'scan',
        serial_normalised: 'SN1234',
        location_code: 'BLR-3F',
        observed_at: NOW,
        idempotency_key: 'idem-1',
      },
    );

    expect(result.observation.observation_id).toBeTruthy();
    expect(result.discrepancies_raised).toHaveLength(0);
    expect(db.observations).toHaveLength(1);
    expect(db.discrepancies).toHaveLength(0);
  });

  it('is append-only: a re-scan of the same serial is a second observation row, never an overwrite', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([
      { asset_id: 'asset-1', serial_normalised: 'SN1234', location_code: 'BLR-3F', custodian_person_id: null },
    ]);
    const deps = { db, register, discrepancyCodeTable: makeCodeTable() };

    await recordObservation(deps, {
      cycle_id,
      observation_kind: 'scan',
      serial_normalised: 'SN1234',
      location_code: 'BLR-3F',
      observed_at: NOW,
      idempotency_key: 'idem-1',
    });
    await recordObservation(deps, {
      cycle_id,
      observation_kind: 'scan',
      serial_normalised: 'SN1234',
      location_code: 'BLR-3F',
      observed_at: new Date(NOW.getTime() + 60_000),
      idempotency_key: 'idem-2',
    });

    expect(db.observations).toHaveLength(2);
  });

  it('throws ObservationConflictError on a repeated idempotency_key — an offline queue drain cannot double count', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([
      { asset_id: 'asset-1', serial_normalised: 'SN1234', location_code: 'BLR-3F', custodian_person_id: null },
    ]);
    const deps = { db, register, discrepancyCodeTable: makeCodeTable() };

    await recordObservation(deps, {
      cycle_id,
      observation_kind: 'scan',
      serial_normalised: 'SN1234',
      location_code: 'BLR-3F',
      observed_at: NOW,
      idempotency_key: 'idem-shared',
    });

    await expect(
      recordObservation(deps, {
        cycle_id,
        observation_kind: 'scan',
        serial_normalised: 'SN1234',
        location_code: 'BLR-3F',
        observed_at: new Date(NOW.getTime() + 60_000),
        idempotency_key: 'idem-shared',
      }),
    ).rejects.toThrow(ObservationConflictError);
    expect(db.observations).toHaveLength(1);
  });

  it('raises unknown_asset_found_in_the_field when the serial has no register row at all', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([]);

    const result = await recordObservation(
      { db, register, discrepancyCodeTable: makeCodeTable() },
      {
        cycle_id,
        observation_kind: 'scan',
        serial_normalised: 'SNGHOST',
        location_code: 'BLR-3F',
        observed_at: NOW,
        idempotency_key: 'idem-1',
      },
    );

    expect(result.discrepancies_raised).toHaveLength(1);
    expect(result.discrepancies_raised[0].discrepancy_type_code).toBe(6);
    expect(result.discrepancies_raised[0].asset_id).toBeNull();
    expect(result.discrepancies_raised[0].observation_id).toBe(result.observation.observation_id);
    expect(result.discrepancies_raised[0].event_kind).toBe('raised');
  });

  it('raises duplicate_serial (one row per matching asset) when the register itself holds a duplicate', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([
      { asset_id: 'asset-1', serial_normalised: 'SNDUP', location_code: 'BLR-3F', custodian_person_id: null },
      { asset_id: 'asset-2', serial_normalised: 'SNDUP', location_code: 'BLR-4F', custodian_person_id: null },
    ]);

    const result = await recordObservation(
      { db, register, discrepancyCodeTable: makeCodeTable() },
      {
        cycle_id,
        observation_kind: 'scan',
        serial_normalised: 'SNDUP',
        location_code: 'BLR-3F',
        observed_at: NOW,
        idempotency_key: 'idem-1',
      },
    );

    expect(result.discrepancies_raised).toHaveLength(2);
    expect(result.discrepancies_raised.map((row: DiscrepancyEventRow): string | null => row.asset_id).sort()).toEqual([
      'asset-1',
      'asset-2',
    ]);
    for (const row of result.discrepancies_raised) {
      expect(row.discrepancy_type_code).toBe(4);
    }
  });

  it('raises found_where_register_does_not_say on a scan whose location disagrees with the register', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([
      { asset_id: 'asset-1', serial_normalised: 'SN1234', location_code: 'BLR-3F', custodian_person_id: null },
    ]);

    const result = await recordObservation(
      { db, register, discrepancyCodeTable: makeCodeTable() },
      {
        cycle_id,
        observation_kind: 'scan',
        serial_normalised: 'SN1234',
        location_code: 'HYD-1F',
        observed_at: NOW,
        idempotency_key: 'idem-1',
      },
    );

    expect(result.discrepancies_raised).toHaveLength(1);
    expect(result.discrepancies_raised[0].discrepancy_type_code).toBe(2);
    expect(result.discrepancies_raised[0].asset_id).toBe('asset-1');
  });

  it('raises custodian_mismatch on a scan naming a custodian the register disagrees with', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([
      { asset_id: 'asset-1', serial_normalised: 'SN1234', location_code: 'BLR-3F', custodian_person_id: 'person-1' },
    ]);

    const result = await recordObservation(
      { db, register, discrepancyCodeTable: makeCodeTable() },
      {
        cycle_id,
        observation_kind: 'scan',
        serial_normalised: 'SN1234',
        location_code: 'BLR-3F',
        custodian_person_id: 'person-2',
        observed_at: NOW,
        idempotency_key: 'idem-1',
      },
    );

    expect(result.discrepancies_raised).toHaveLength(1);
    expect(result.discrepancies_raised[0].discrepancy_type_code).toBe(3);
  });

  it('a holder_dispute ("I do not hold this") raises custodian_mismatch when the register still names them', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([
      { asset_id: 'asset-1', serial_normalised: 'SN1234', location_code: 'BLR-3F', custodian_person_id: 'person-1' },
    ]);

    const result = await recordObservation(
      { db, register, discrepancyCodeTable: makeCodeTable() },
      {
        cycle_id,
        observation_kind: 'holder_dispute',
        serial_normalised: 'SN1234',
        location_code: 'BLR-3F',
        custodian_person_id: 'person-1',
        observed_at: NOW,
        idempotency_key: 'idem-1',
      },
    );

    expect(result.observation.observation_kind).toBe('holder_dispute');
    expect(result.discrepancies_raised).toHaveLength(1);
    expect(result.discrepancies_raised[0].discrepancy_type_code).toBe(3);
  });

  it('discrepancy raising refuses NEEDS_LIVE_WIRE when no real code table is injected (R32c)', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([]);

    await expect(
      recordObservation(
        { db, register, discrepancyCodeTable: needsLiveWireDiscrepancyCodeTable() },
        {
          cycle_id,
          observation_kind: 'scan',
          serial_normalised: 'SNGHOST',
          location_code: 'BLR-3F',
          observed_at: NOW,
          idempotency_key: 'idem-1',
        },
      ),
    ).rejects.toThrow(/NEEDS_LIVE_WIRE/);
  });
});

// ---------------------------------------------------------------------------
// computeAccuracy
// ---------------------------------------------------------------------------

describe('reconciliation: computeAccuracy', () => {
  it('throws CycleNotFoundError against an unopened cycle', async () => {
    const db = makeDb();
    const register = makeRegister([]);
    await expect(
      computeAccuracy(
        { db, register, discrepancyCodeTable: makeCodeTable(), coveragePolicy: { minimumCoveragePercent: (): number => 0 } },
        'no-such-cycle',
      ),
    ).rejects.toThrow(CycleNotFoundError);
  });

  it('matched over in-scope, denominator stated explicitly, computed_at shown', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const assets: RegisterAssetProjection[] = [
      { asset_id: 'asset-1', serial_normalised: 'SN1', location_code: 'BLR-3F', custodian_person_id: null },
      { asset_id: 'asset-2', serial_normalised: 'SN2', location_code: 'BLR-3F', custodian_person_id: null },
    ];
    const register = makeRegister(assets);
    const deps = { db, register, discrepancyCodeTable: makeCodeTable() };

    await recordObservation(deps, {
      cycle_id,
      observation_kind: 'scan',
      serial_normalised: 'SN1',
      location_code: 'BLR-3F',
      observed_at: NOW,
      idempotency_key: 'idem-1',
    });

    const result = await computeAccuracy(
      { ...deps, coveragePolicy: { minimumCoveragePercent: (): number => 0 } },
      cycle_id,
      NOW,
    );

    expect(result.report.matched_count).toBe(1);
    expect(result.report.in_scope_count).toBe(2);
    expect(result.report.computed_at).toBe(NOW);
    expect(db.reports).toHaveLength(1);
    expect(db.reports[0]).toBe(result.report);
  });

  it('raises not_found_where_register_says for an in-scope asset never scanned this cycle — Missing is never closeable', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const assets: RegisterAssetProjection[] = [
      { asset_id: 'asset-1', serial_normalised: 'SN1', location_code: 'BLR-3F', custodian_person_id: null },
    ];
    const register = makeRegister(assets);
    const deps = { db, register, discrepancyCodeTable: makeCodeTable() };

    const result = await computeAccuracy(
      { ...deps, coveragePolicy: { minimumCoveragePercent: (): number => 0 } },
      cycle_id,
      NOW,
    );

    expect(result.missing_discrepancies_raised).toHaveLength(1);
    expect(result.missing_discrepancies_raised[0].discrepancy_type_code).toBe(1);
    expect(result.missing_discrepancies_raised[0].asset_id).toBe('asset-1');
    expect(result.missing_discrepancies_raised[0].observation_id).toBeNull();
    expect(result.report.matched_count).toBe(0);
  });

  it('a recomputed cycle never raises a second Missing row for the same still-missing asset', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const assets: RegisterAssetProjection[] = [
      { asset_id: 'asset-1', serial_normalised: 'SN1', location_code: 'BLR-3F', custodian_person_id: null },
    ];
    const register = makeRegister(assets);
    const deps = { db, register, discrepancyCodeTable: makeCodeTable(), coveragePolicy: { minimumCoveragePercent: (): number => 0 } };

    const first = await computeAccuracy(deps, cycle_id, NOW);
    expect(first.missing_discrepancies_raised).toHaveLength(1);

    const second = await computeAccuracy(deps, cycle_id, new Date(NOW.getTime() + 3_600_000));
    expect(second.missing_discrepancies_raised).toHaveLength(0);
    // Recomputation still appends a new accuracy_computed row (§3.3).
    expect(db.reports).toHaveLength(2);
    expect(db.discrepancies.filter((row: DiscrepancyEventRow): boolean => row.discrepancy_type_code === 1)).toHaveLength(1);
  });

  it('throws CoverageFloorRefusedError below the floor and never writes the report — no number is better than a flattering one', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const assets: RegisterAssetProjection[] = [
      { asset_id: 'asset-1', serial_normalised: 'SN1', location_code: 'BLR-3F', custodian_person_id: null },
      { asset_id: 'asset-2', serial_normalised: 'SN2', location_code: 'BLR-3F', custodian_person_id: null },
      { asset_id: 'asset-3', serial_normalised: 'SN3', location_code: 'BLR-3F', custodian_person_id: null },
      { asset_id: 'asset-4', serial_normalised: 'SN4', location_code: 'BLR-3F', custodian_person_id: null },
    ];
    const register = makeRegister(assets);
    const deps = { db, register, discrepancyCodeTable: makeCodeTable() };

    // Only 1 of 4 in-scope assets scanned: 25% coverage.
    await recordObservation(deps, {
      cycle_id,
      observation_kind: 'scan',
      serial_normalised: 'SN1',
      location_code: 'BLR-3F',
      observed_at: NOW,
      idempotency_key: 'idem-1',
    });

    await expect(
      computeAccuracy(
        { ...deps, coveragePolicy: { minimumCoveragePercent: (): number => 95 } },
        cycle_id,
        NOW,
      ),
    ).rejects.toThrow(CoverageFloorRefusedError);
    expect(db.reports).toHaveLength(0);
  });

  it('coverage floor refuses even the vacuous empty-scope case at 0% rather than 100%', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([]);
    const deps = { db, register, discrepancyCodeTable: makeCodeTable() };

    await expect(
      computeAccuracy({ ...deps, coveragePolicy: { minimumCoveragePercent: (): number => 1 } }, cycle_id, NOW),
    ).rejects.toThrow(CoverageFloorRefusedError);
  });

  it('the approved95% floor refuses18of20 and permits19of20 without inventing the missing scan', async () => {
    for (const scanned of [18, 19]) {
      const db = makeDb(), cycle_id = await openTestCycle(db);
      const assets = Array.from({ length: 20 }, (_, i) => ({ asset_id: `asset-${i}`, serial_normalised: `SN${i}`,
        location_code: 'BLR-3F', custodian_person_id: null }));
      const deps = { db, register: makeRegister(assets), discrepancyCodeTable: makeCodeTable(),
        coveragePolicy: { minimumCoveragePercent: () => 95 } };
      for (let i = 0; i < scanned; i++) await recordObservation(deps, { cycle_id, observation_kind: 'scan',
        serial_normalised: `SN${i}`, location_code: 'BLR-3F', observed_at: NOW, idempotency_key: `coverage-${i}` });
      if (scanned === 18) {
        await expect(computeAccuracy(deps, cycle_id, NOW)).rejects.toThrow(CoverageFloorRefusedError);
        expect(db.reports).toHaveLength(0);
      } else {
        await computeAccuracy(deps, cycle_id, NOW);
        expect(db.reports).toHaveLength(1);
        expect(db.reports[0]).toMatchObject({ matched_count: 19, in_scope_count: 20 });
      }
      expect(db.observations).toHaveLength(scanned);
    }
  });

  it('the coverage floor refuses NEEDS_LIVE_WIRE (N27) when no real policy is injected', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([]);

    await expect(
      computeAccuracy(
        { db, register, discrepancyCodeTable: makeCodeTable(), coveragePolicy: needsLiveWireCoveragePolicy() },
        cycle_id,
        NOW,
      ),
    ).rejects.toThrow(/NEEDS_LIVE_WIRE.*N27/);
  });
});

// ---------------------------------------------------------------------------
// getVerifiedFleetCount (N47)
// ---------------------------------------------------------------------------

describe('reconciliation: getVerifiedFleetCount', () => {
  it('throws FleetCountUnavailableError before any cycle has completed — no interim number to publish', async () => {
    const db = makeDb();
    await expect(getVerifiedFleetCount(db)).rejects.toThrow(FleetCountUnavailableError);
  });

  it('throws FleetCountUnavailableError when a cycle has an accuracy report but is not yet closed', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const register = makeRegister([
      { asset_id: 'asset-1', serial_normalised: 'SN1', location_code: 'BLR-3F', custodian_person_id: null },
    ]);
    await computeAccuracy(
      { db, register, discrepancyCodeTable: makeCodeTable(), coveragePolicy: { minimumCoveragePercent: (): number => 0 } },
      cycle_id,
      NOW,
    );

    await expect(getVerifiedFleetCount(db)).rejects.toThrow(FleetCountUnavailableError);
  });

  it('returns the most recently computed report of a closed cycle as the verified fleet count', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    const assets: RegisterAssetProjection[] = [
      { asset_id: 'asset-1', serial_normalised: 'SN1', location_code: 'BLR-3F', custodian_person_id: null },
      { asset_id: 'asset-2', serial_normalised: 'SN2', location_code: 'BLR-3F', custodian_person_id: null },
    ];
    const register = makeRegister(assets);
    const deps = { db, register, discrepancyCodeTable: makeCodeTable(), coveragePolicy: { minimumCoveragePercent: (): number => 0 } };
    await recordObservation(
      { db, register, discrepancyCodeTable: makeCodeTable() },
      {
        cycle_id,
        observation_kind: 'scan',
        serial_normalised: 'SN1',
        location_code: 'BLR-3F',
        observed_at: NOW,
        idempotency_key: 'idem-1',
      },
    );
    await computeAccuracy(deps, cycle_id, NOW);
    await closeCycle(db, cycle_id, 'it-lead-1', NOW);

    const fleet = await getVerifiedFleetCount(db);
    expect(fleet.cycle_id).toBe(cycle_id);
    expect(fleet.fleet_count).toBe(2);
    expect(fleet.computed_at).toBe(NOW);
  });
});

// ---------------------------------------------------------------------------
// N26 cadence — read-only accessor, not enforced anywhere
// ---------------------------------------------------------------------------

describe('reconciliation: N26 cycle cadence', () => {
  it('getReconciliationCadenceDays refuses NEEDS_LIVE_WIRE against the default policy', () => {
    expect((): number => getReconciliationCadenceDays(needsLiveWireCadencePolicy())).toThrow(
      /NEEDS_LIVE_WIRE.*N26/,
    );
  });

  it('resolves through a real injected policy', () => {
    expect(getReconciliationCadenceDays({ minimumIntervalDays: (): number => 90 })).toBe(90);
  });
});

// ---------------------------------------------------------------------------
// getAccuracyReport — the read seam S7/S21 use. Writes nothing.
// ---------------------------------------------------------------------------

describe('reconciliation: getAccuracyReport', () => {
  const report = (cycle_id: string, report_id: string, matched: number, in_scope: number, at: string): ReconciliationAccuracyReportRow => ({
    report_id,
    cycle_id,
    matched_count: matched,
    in_scope_count: in_scope,
    computed_at: new Date(at),
  });

  it('throws CycleNotFoundError for a cycle nobody opened', async () => {
    const db = makeDb();
    await expect(getAccuracyReport(db, 'no-such-cycle')).rejects.toThrow(CycleNotFoundError);
  });

  it('throws AccuracyNotComputedError for an open cycle with no report row — "not computed" is never 0', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    await expect(getAccuracyReport(db, cycle_id)).rejects.toThrow(AccuracyNotComputedError);
  });

  it('returns the LATEST report for the cycle and forms the ratio at read time; the store is untouched', async () => {
    const db = makeDb();
    const cycle_id = await openTestCycle(db);
    db.reports.push(report(cycle_id, 'rep-1', 100, 194, '2026-08-20T00:00:00.000Z'));
    db.reports.push(report(cycle_id, 'rep-2', 178, 194, '2026-08-23T04:40:00.000Z'));
    db.reports.push(report('other-cycle', 'rep-9', 1, 1, '2026-08-24T00:00:00.000Z'));
    const before = { reports: db.reports.length, discrepancies: db.discrepancies.length };

    const result = await getAccuracyReport(db, cycle_id);

    expect(result.report.report_id).toBe('rep-2');
    expect(result.accuracy_percent).toBeCloseTo((178 / 194) * 100, 10);
    expect(db.reports.length).toBe(before.reports);
    expect(db.discrepancies.length).toBe(before.discrepancies);
  });

  it('accuracyPercent: an empty scope is 0, never 100 (gate 3.7 point 2)', () => {
    expect(accuracyPercent(0, 0)).toBe(0);
    expect(Number.isNaN(accuracyPercent(0, 0))).toBe(false);
    expect(accuracyPercent(1, 4)).toBe(25);
  });
});
