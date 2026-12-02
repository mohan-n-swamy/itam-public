// sync-health tests — behaviour plus one assertion per named refusal (house rule).
// The db and code-table fakes follow src/shared/__tests__/substrate.test.ts: narrow
// in-memory implementations of the injected interfaces, no DB.

import { describe, expect, it } from 'vitest';
import {
  assertNoOverride,
  BreakerMirrorDivergenceError,
  getFeedHealth,
  needsLiveWireStalenessPolicy,
  needsLiveWireSyncCodeTable,
  OverrideRefusedError,
  recordBreakerTransition,
  recordSyncRun,
  retrySource,
  snoozeAlert,
  SyncRunConflictError,
  type BreakerTransitionRow,
  type StalenessPolicy,
  type SyncCodeTable,
  type SyncHealthDb,
  type SyncRunRow,
} from '../sync-health.js';

// The fake code table stands in for the C5a code_alias seed. The integers are
// arbitrary here on purpose — no source decides them yet (needsLiveWireSyncCodeTable).
const CODES: SyncCodeTable = {
  codeFor: (vocabulary, alias) => {
    if (vocabulary === 'sync_outcome') return alias === 'success' ? 10 : 20;
    return alias === 'open' ? 20 : 10; // breaker_state
  },
  aliasFor: (vocabulary, code) => {
    if (vocabulary === 'sync_outcome') return code === 10 ? 'success' : 'failure';
    return code === 20 ? 'open' : 'closed'; // breaker_state
  },
};

type MemoryDb = SyncHealthDb & Readonly<{ runs: SyncRunRow[]; transitions: BreakerTransitionRow[] }>;

function makeDb(): MemoryDb {
  const runs: SyncRunRow[] = [];
  const transitions: BreakerTransitionRow[] = [];
  const db: MemoryDb = {
    runs,
    transitions,
    insertSyncRun: async (row: SyncRunRow): Promise<void> => {
      runs.push(row);
    },
    insertBreakerTransition: async (row: BreakerTransitionRow): Promise<void> => {
      transitions.push(row);
    },
    listSyncRuns: async (source_code: string): Promise<readonly SyncRunRow[]> =>
      runs.filter((row: SyncRunRow): boolean => row.source_code === source_code),
    listBreakerTransitions: async (source_code: string): Promise<readonly BreakerTransitionRow[]> =>
      transitions.filter((row: BreakerTransitionRow): boolean => row.source_code === source_code),
    findSyncRun: async (sync_run_id: string): Promise<SyncRunRow | null> =>
      runs.find((row: SyncRunRow): boolean => row.sync_run_id === sync_run_id) ?? null,
    findSyncRunByIdempotencyKey: async (idempotency_key: string): Promise<SyncRunRow | null> =>
      runs.find((row: SyncRunRow): boolean => row.idempotency_key === idempotency_key) ?? null,
  };
  return db;
}

const T0 = new Date('2026-08-20T04:00:00.000Z');

function runInput(overrides: Partial<Parameters<typeof recordSyncRun>[2]> = {}): Parameters<typeof recordSyncRun>[2] {
  return {
    source_code: 'hrms.employee_master',
    outcome: 'success',
    breaker_verdict: 'closed',
    idempotency_key: 'run-1',
    started_at: T0,
    finished_at: new Date('2026-08-20T04:01:00.000Z'),
    rows_seen: 6082,
    error_code: null,
    ...overrides,
  };
}

describe('sync-health: recordSyncRun (append-only run records)', () => {
  it('inserts one append-only row per attempt carrying every contract field', async () => {
    const db = makeDb();
    const row = await recordSyncRun(db, CODES, runInput());

    expect(row).toMatchObject({
      source_code: 'hrms.employee_master',
      started_at: T0,
      finished_at: new Date('2026-08-20T04:01:00.000Z'),
      outcome_code: 10,
      rows_seen: 6082,
      breaker_verdict_code: 10,
      error_code: null,
      idempotency_key: 'run-1',
    });
    expect(db.runs).toHaveLength(1);
  });

  it('refuses a duplicate idempotency key — an attempt is never re-written', async () => {
    const db = makeDb();
    await recordSyncRun(db, CODES, runInput());
    await expect(recordSyncRun(db, CODES, runInput({ started_at: new Date() }))).rejects.toThrow(
      SyncRunConflictError,
    );
    await expect(recordSyncRun(db, CODES, runInput())).rejects.toThrow('uniqueness on idempotency keys');
    expect(db.runs).toHaveLength(1);
  });

  it('refuses to register any mdm-sync source (no verified Bitdefender or Scrut reader)', async () => {
    const db = makeDb();
    await expect(
      recordSyncRun(db, CODES, runInput({ source_code: 'mdm-sync', idempotency_key: 'm1' })),
    ).rejects.toThrow(OverrideRefusedError);
    await expect(
      recordSyncRun(db, CODES, runInput({ source_code: 'mdm-sync.devices', idempotency_key: 'm2' })),
    ).rejects.toThrow(
      'No mdm-sync source is registered unless a later verified Bitdefender or Scrut reader exists.',
    );
    expect(db.runs).toHaveLength(0);
  });
});

describe('sync-health: recordBreakerTransition (mirrored, never owned)', () => {
  it('appends a transition that carries the source run id', async () => {
    const db = makeDb();
    const run = await recordSyncRun(db, CODES, runInput());
    const transition = await recordBreakerTransition(
      db,
      CODES,
      { source_code: run.source_code, sync_run_id: run.sync_run_id, breaker_state: 'open', breaker_reason_code: 30 },
      new Date('2026-08-20T05:00:00.000Z'),
    );
    expect(transition.breaker_state_code).toBe(20);
    expect(transition.sync_run_id).toBe(run.sync_run_id);
    expect(db.transitions).toHaveLength(1);
  });

  it('refuses a publish whose run id does not trace to a recorded run — divergence, not a silent mirror', async () => {
    const db = makeDb();
    await expect(
      recordBreakerTransition(db, CODES, {
        source_code: 'hrms.employee_master',
        sync_run_id: '',
        breaker_state: 'open',
        breaker_reason_code: null,
      }),
    ).rejects.toThrow(BreakerMirrorDivergenceError);
    await expect(
      recordBreakerTransition(db, CODES, {
        source_code: 'hrms.employee_master',
        sync_run_id: '00000000-0000-0000-0000-000000000000',
        breaker_state: 'open',
        breaker_reason_code: null,
      }),
    ).rejects.toThrow('must not diverge from the owning integration');
    expect(db.transitions).toHaveLength(0);
  });
});

describe('sync-health: getFeedHealth (the projection)', () => {
  it('is red from birth for a source with no run rows — never unknown-green', async () => {
    const db = makeDb();
    const health = await getFeedHealth({ db, codes: CODES }, 'hrms.employee_master', T0);
    expect(health.health).toBe('red');
    expect(health.health_reason).toContain('red from registration');
    expect(health.last_ok_at).toBeNull();
    expect(health.last_attempt_at).toBeNull();
    expect(health.staleness_seconds).toBeNull();
  });

  it('is red with no stamp when every attempt failed — no run has said so', async () => {
    const db = makeDb();
    await recordSyncRun(db, CODES, runInput({ outcome: 'failure', error_code: 42, breaker_verdict: 'closed' }));
    const health = await getFeedHealth({ db, codes: CODES }, 'hrms.employee_master', T0);
    expect(health.health).toBe('red');
    expect(health.health_reason).toContain('no stamp means stale');
    expect(health.last_error_code).toBe(42);
    expect(health.consecutive_failures).toBe(1);
  });

  it('is green because a run succeeded and said so; last_ok_at is the last good run, never the last attempt', async () => {
    const db = makeDb();
    await recordSyncRun(db, CODES, runInput({ idempotency_key: 'ok-1' }));
    await recordSyncRun(
      db,
      CODES,
      runInput({ idempotency_key: 'fail-1', outcome: 'failure', error_code: 42, started_at: new Date('2026-08-21T04:00:00.000Z'), finished_at: new Date('2026-08-21T04:00:30.000Z') }),
    );

    const health = await getFeedHealth({ db, codes: CODES }, 'hrms.employee_master', new Date('2026-08-21T06:00:00.000Z'));
    expect(health.last_ok_at).toEqual(new Date('2026-08-20T04:01:00.000Z'));
    expect(health.last_attempt_at).toEqual(new Date('2026-08-21T04:00:30.000Z'));
    expect(health.staleness_seconds).toBe(25 * 3600 + 59 * 60); // 25h59m since the good run, not the failed attempt
    expect(health.consecutive_failures).toBe(1);
    expect(health.health).toBe('green');
  });

  it('publishes red while the newest transition says the breaker is open, and green again once a newer one closes it', async () => {
    const db = makeDb();
    const okRun = await recordSyncRun(db, CODES, runInput({ idempotency_key: 'ok-1' }));
    await recordBreakerTransition(db, CODES, {
      source_code: okRun.source_code,
      sync_run_id: okRun.sync_run_id,
      breaker_state: 'open',
      breaker_reason_code: 30,
    }, new Date('2026-08-20T05:00:00.000Z'));

    const red = await getFeedHealth({ db, codes: CODES }, 'hrms.employee_master', new Date('2026-08-20T06:00:00.000Z'));
    expect(red.health).toBe('red');
    expect(red.breaker_state_code).toBe(20);
    expect(red.breaker_opened_at).toEqual(new Date('2026-08-20T05:00:00.000Z'));
    expect(red.breaker_reason_code).toBe(30);

    // A newer transition closes it: current state is the newest row per source.
    const okRun2 = await recordSyncRun(db, CODES, runInput({ idempotency_key: 'ok-2', started_at: new Date('2026-08-20T07:00:00.000Z'), finished_at: new Date('2026-08-20T07:01:00.000Z') }));
    await recordBreakerTransition(db, CODES, {
      source_code: okRun2.source_code,
      sync_run_id: okRun2.sync_run_id,
      breaker_state: 'closed',
      breaker_reason_code: null,
    }, new Date('2026-08-20T07:01:00.000Z'));

    const green = await getFeedHealth({ db, codes: CODES }, 'hrms.employee_master', new Date('2026-08-20T08:00:00.000Z'));
    expect(green.health).toBe('green');
    expect(green.breaker_opened_at).toBeNull();
    expect(green.breaker_reason_code).toBeNull();
  });

  it('publishes a diverged mirror as red, never last-known-green', async () => {
    const db = makeDb();
    const okRun = await recordSyncRun(db, CODES, runInput({ idempotency_key: 'ok-1' }));
    await recordBreakerTransition(db, CODES, {
      source_code: okRun.source_code,
      sync_run_id: okRun.sync_run_id,
      breaker_state: 'closed',
      breaker_reason_code: null,
    }, T0);

    // A transition whose run id no longer traces back to any recorded run (a
    // mirror drifted from the owning integration) — the projection must not trust
    // the last-known green.
    db.transitions.push({
      breaker_transition_id: 'ghost-transition',
      source_code: 'hrms.employee_master',
      sync_run_id: '00000000-0000-0000-0000-000000000000',
      breaker_state_code: 10,
      breaker_reason_code: null,
      transitioned_at: T0,
    });
    const health = await getFeedHealth({ db, codes: CODES }, 'hrms.employee_master', T0);
    expect(health.health).toBe('red');
    expect(health.health_reason).toContain('never last-known-green');
  });

  it('publishes red past an injected maximum age, and invents no threshold when the policy is absent', async () => {
    const db = makeDb();
    await recordSyncRun(db, CODES, runInput({ idempotency_key: 'ok-1' }));
    const now = new Date('2026-08-24T04:00:00.000Z'); // ~4 days after the good run

    const policy: StalenessPolicy = { maxAgeSecondsFor: () => 3 * 24 * 3600 };
    const stale = await getFeedHealth({ db, codes: CODES, policy }, 'hrms.employee_master', now);
    expect(stale.health).toBe('red');
    expect(stale.health_reason).toContain('maximum age publishes red, never as last-known-green');

    const unpolicied = await getFeedHealth({ db, codes: CODES }, 'hrms.employee_master', now);
    expect(unpolicied.health).toBe('green');
    expect(unpolicied.staleness_seconds).toBe(4 * 24 * 3600 - 60);
  });
});

describe('sync-health: retry and snooze never turn red green', () => {
  it('a retry delegates to the owning job and its new run row is the only trace — no health write', async () => {
    const db = makeDb();
    const events: string[] = [];
    await retrySource(
      {
        triggerRun: async (source_code: string, actor: string): Promise<void> => {
          events.push(`retry:${source_code}:${actor}`);
          await recordSyncRun(db, CODES, runInput({ idempotency_key: 'retry-1' }));
        },
      },
      { source_code: 'hrms.employee_master', actor: 'mohan' },
    );
    expect(events).toEqual(['retry:hrms.employee_master:mohan']);
    expect(db.runs).toHaveLength(1); // written by the run via recordSyncRun, not by retrySource
    await expect(
      retrySource({ triggerRun: async (): Promise<void> => undefined }, { source_code: 's', actor: '' }),
    ).rejects.toThrow('retry refused');
  });

  it('snoozeAlert requires actor, reason_code and until, and mints no snooze store (NEEDS_LIVE_WIRE)', () => {
    expect(() =>
      snoozeAlert({ source_code: 's', actor: '', reason_code: 'investigating', until: new Date('2026-09-01T00:00:00Z') }),
    ).toThrow('snooze refused');
    expect(() =>
      snoozeAlert({ source_code: 's', actor: 'mohan', reason_code: '', until: new Date('2026-09-01T00:00:00Z') }),
    ).toThrow(OverrideRefusedError);
    expect(() =>
      snoozeAlert({ source_code: 's', actor: 'mohan', reason_code: 'investigating', until: new Date('2026-09-01T00:00:00Z') }),
    ).toThrow('NEEDS_LIVE_WIRE: the alert-snooze store');
  });

  it('snoozing the alert leaves the projection red', async () => {
    const db = makeDb();
    await recordSyncRun(db, CODES, runInput({ outcome: 'failure', error_code: 42 }));
    expect(() =>
      snoozeAlert({ source_code: 'hrms.employee_master', actor: 'mohan', reason_code: 'investigating', until: new Date('2026-09-01T00:00:00Z') }),
    ).toThrow('NEEDS_LIVE_WIRE');
    const health = await getFeedHealth({ db, codes: CODES }, 'hrms.employee_master', T0);
    expect(health.health).toBe('red'); // no code path exists that could have turned it green
  });
});

describe('sync-health: the named override refusals, one per contract line', () => {
  it('throws OverrideRefusedError carrying the contract wording for every named refusal', () => {
    expect(() => assertNoOverride('acknowledge_red_green')).toThrow(OverrideRefusedError);
    expect(() => assertNoOverride('acknowledge_red_green')).toThrow('No acknowledge turns red green.');
    expect(() => assertNoOverride('admin_write_last_ok_at')).toThrow('No admin write fabricates last_ok_at.');
    expect(() => assertNoOverride('editable_is_healthy')).toThrow('No editable is_healthy field.');
    expect(() => assertNoOverride('manual_green_button')).toThrow('No manual green button.');
    expect(() => assertNoOverride('healthy_from_absent_evidence')).toThrow('No source with absent evidence reports healthy.');
    expect(() => assertNoOverride('mdm_sync_registration')).toThrow(
      'No mdm-sync source is registered unless a later verified Bitdefender or Scrut reader exists.',
    );
    expect(() => assertNoOverride('staleness_limit_on_s15')).toThrow('No staleness limit is edited on S15; S15 mirrors R read-only.');
    expect(() => assertNoOverride('in_product_deadman')).toThrow('No in-product deadman replaces the external deadman.');
  });

  it('the FeedHealth projection exposes no editable is_healthy field at all', async () => {
    const db = makeDb();
    const health = await getFeedHealth({ db, codes: CODES }, 'hrms.employee_master', T0);
    expect('is_healthy' in health).toBe(false);
  });
});

describe('sync-health: live-wire seams name the undecided, never guess', () => {
  it('the default code table refuses to invent code_alias integers', () => {
    const codes = needsLiveWireSyncCodeTable();
    expect(() => codes.codeFor('sync_outcome', 'success')).toThrow('NEEDS_LIVE_WIRE');
    expect(() => codes.aliasFor('breaker_state', 10)).toThrow('code_alias');
  });

  it('the default staleness policy refuses to inherit the S8 mock sample values', () => {
    expect(() => needsLiveWireStalenessPolicy().maxAgeSecondsFor('hrms.employee_master')).toThrow(
      'NEEDS_LIVE_WIRE: per-source maximum-age threshold values',
    );
  });
});
