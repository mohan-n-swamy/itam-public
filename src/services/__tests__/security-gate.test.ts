import { describe, expect, it } from 'vitest';
import {
  ACTOR_KIND_HUMAN,
  ACTOR_KIND_SERVICE,
  AttesterVerifierMatchError,
  BackupRequiredBeforeWipeError,
  BarredAssetReissueRefusedError,
  DisposalCertificateRequiredError,
  WipeRequiredBeforeEwasteError,
  WipeRequiredBeforeReissueError,
  applyMovementWithSecurityGate,
  assertAssetMayBeReissued,
  assertEwasteHandoverAllowed,
  filterBarredFromPool,
  isBarred,
  isBarredBulk,
  raiseForceReplacement,
  recordGateEvent,
  refuseEndpointSyncVerdictWriter,
  type BarEventRow,
  type CompatVerdictEventRow,
  type ForceReplacementEventRow,
  type GateActor,
  type LossEventRow,
  type SecurityGateDb,
  type SecurityGateTx,
  type SecurityGateVocabulary,
  type WipeDisposalEventRow,
} from '../security-gate.js';
import type { ApplyMovementInput, MovementDb, MovementResultRow } from '../movement.js';

const BAR_PLACED = 101;
const BAR_LIFTED = 102;
const BACKUP_CONFIRMED = 201;
const WIPE_ATTESTED = 202;
const WIPE_VERIFIED = 203;
const ITAD_CERTIFICATE_ATTACHED = 204;
const LOSS_CLOSED_UNRECOVERED = 303;

const SECURITY: GateActor = { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: 'P-SEC' };
const IT: GateActor = { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: 'P-IT' };
const ENDPOINT_SYNC: GateActor = { actor_kind_code: ACTOR_KIND_SERVICE, actor_id: 'endpoint-sync' };
const T0 = new Date('2026-08-24T04:00:00.000Z');
const T1 = new Date('2026-08-24T05:00:00.000Z');

const VOCABULARY: SecurityGateVocabulary = {
  isBarPlaced: (event_kind_code: number): boolean => event_kind_code === BAR_PLACED,
  isBarLifted: (event_kind_code: number): boolean => event_kind_code === BAR_LIFTED,
  barStateCodeFor: (alias: 'barred' | 'not_barred'): number => (alias === 'barred' ? 10 : 20),
  barStateAliasFor: (code: number): string => (code === 10 ? 'barred' : 'not_barred'),
  wipeGateFor: (event_kind_code: number) => {
    if (event_kind_code === BACKUP_CONFIRMED) return 'backup_confirmed';
    if (event_kind_code === WIPE_ATTESTED) return 'wipe_attested';
    if (event_kind_code === WIPE_VERIFIED) return 'wipe_verified';
    if (event_kind_code === ITAD_CERTIFICATE_ATTACHED) return 'itad_certificate_attached';
    throw new Error(`unknown event kind ${event_kind_code}`);
  },
};

type MemoryDb = SecurityGateDb &
  Readonly<{
    bars: BarEventRow[];
    compatVerdicts: CompatVerdictEventRow[];
    wipes: WipeDisposalEventRow[];
    forceReplacements: ForceReplacementEventRow[];
    losses: LossEventRow[];
  }>;

function makeDb(): MemoryDb {
  const bars: BarEventRow[] = [];
  const compatVerdicts: CompatVerdictEventRow[] = [];
  const wipes: WipeDisposalEventRow[] = [];
  const forceReplacements: ForceReplacementEventRow[] = [];
  const losses: LossEventRow[] = [];
  const tx: SecurityGateTx = {
    listBarEvents: async (asset_id: string): Promise<readonly BarEventRow[]> =>
      bars.filter((row: BarEventRow): boolean => row.asset_id === asset_id),
    listBarEventsBulk: async (asset_ids: readonly string[]): Promise<readonly BarEventRow[]> =>
      bars.filter((row: BarEventRow): boolean => asset_ids.includes(row.asset_id)),
    insertBarEvent: async (row: BarEventRow): Promise<void> => {
      bars.push(row);
    },
    insertCompatVerdictEvent: async (row: CompatVerdictEventRow): Promise<void> => {
      compatVerdicts.push(row);
    },
    listWipeDisposalEvents: async (asset_id: string): Promise<readonly WipeDisposalEventRow[]> =>
      wipes.filter((row: WipeDisposalEventRow): boolean => row.asset_id === asset_id),
    insertWipeDisposalEvent: async (row: WipeDisposalEventRow): Promise<void> => {
      wipes.push(row);
    },
    insertForceReplacementEvent: async (row: ForceReplacementEventRow): Promise<void> => {
      forceReplacements.push(row);
    },
    insertLossEvent: async (row: LossEventRow): Promise<void> => {
      losses.push(row);
    },
  };
  return {
    bars,
    compatVerdicts,
    wipes,
    forceReplacements,
    losses,
    transaction: async <T>(fn: (tx: SecurityGateTx) => Promise<T>): Promise<T> => fn(tx),
  };
}

function issueInput(asset_id = 'asset-1'): ApplyMovementInput {
  return {
    asset_id,
    from_state_code: 110,
    to_state_code: 120,
    action_code: 10,
    custodian_kind_code: 10,
    custodian_person_id: 'P-001',
    custodian_location_id: null,
    actor_kind_code: 10,
    actor_id: 'P-IT',
    origin_system_code: 40,
    movement_kind_code: 10,
    event_at: T0,
    attribute_delta: {},
  };
}

function movementDb(calls: ApplyMovementInput[] = []): MovementDb {
  return {
    applyMovement: async (input: ApplyMovementInput): Promise<MovementResultRow> => {
      calls.push(input);
      return { movement_id: 'm1', state_code: input.to_state_code, state_alias: 'Issued to person', as_of_movement_id: 'm1' };
    },
  };
}

async function appendBackupAndWipe(db: SecurityGateDb, asset_id = 'asset-1'): Promise<void> {
  await recordGateEvent(db, VOCABULARY, {
    family: 'wipe_disposal',
    asset_id,
    event_kind_code: BACKUP_CONFIRMED,
    actor: IT,
    event_at: T0,
    recorded_at: T0,
  });
  await recordGateEvent(db, VOCABULARY, {
    family: 'wipe_disposal',
    asset_id,
    event_kind_code: WIPE_ATTESTED,
    actor: IT,
    event_at: T1,
    recorded_at: T1,
  });
}

describe('security-gate: bar reads', () => {
  it('a reversed lift and reversed wipe no longer authorize reuse', async () => {
    const db = makeDb();
    await recordGateEvent(db, VOCABULARY, { family: 'bar', asset_id: 'asset-1', event_kind_code: BAR_PLACED,
      reason_code: 77, actor: SECURITY, event_at: T0, recorded_at: T0 });
    const lifted = await recordGateEvent(db, VOCABULARY, { family: 'bar', asset_id: 'asset-1', event_kind_code: BAR_LIFTED,
      reason_code: null, actor: SECURITY, event_at: T1, recorded_at: T1 });
    await recordGateEvent(db, VOCABULARY, { family: 'bar', asset_id: 'asset-1', event_kind_code: BAR_LIFTED,
      reason_code: null, actor: SECURITY, event_at: T1, recorded_at: T1, corrects_event_id: lifted });
    expect((await isBarred(db, VOCABULARY, 'asset-1')).bar_state_alias).toBe('barred');
    await appendBackupAndWipe(db, 'asset-2');
    const wipe = db.wipes.find(row => row.event_kind_code === WIPE_ATTESTED)!;
    db.wipes.push({ ...wipe, event_id: 'wipe-reversal', corrects_event_id: wipe.event_id });
    await expect(assertAssetMayBeReissued(db, VOCABULARY, 'asset-2')).rejects.toThrow(WipeRequiredBeforeReissueError);
  });
  it('derives isBarred from the latest append-only bar event', async () => {
    const db = makeDb();
    await recordGateEvent(db, VOCABULARY, { family: 'bar', asset_id: 'a1', event_kind_code: BAR_PLACED, reason_code: 77, actor: SECURITY, event_at: T0, recorded_at: T0 });
    await recordGateEvent(db, VOCABULARY, { family: 'bar', asset_id: 'a1', event_kind_code: BAR_LIFTED, reason_code: null, actor: SECURITY, event_at: T1, recorded_at: T1 });

    const state = await isBarred(db, VOCABULARY, 'a1');
    expect(state.bar_state_alias).toBe('not_barred');
    expect(state.reason_code).toBeNull();
  });

  it('derives isBarredBulk per id without inventing a stored flag', async () => {
    const db = makeDb();
    await recordGateEvent(db, VOCABULARY, { family: 'bar', asset_id: 'a1', event_kind_code: BAR_PLACED, reason_code: 77, actor: SECURITY, event_at: T0, recorded_at: T0 });

    const states = await isBarredBulk(db, VOCABULARY, ['a1', 'a2']);
    expect(states.get('a1')?.bar_state_alias).toBe('barred');
    expect(states.get('a2')?.bar_state_alias).toBe('not_barred');
  });
});

describe('security-gate: enforcement tests named by C14b', () => {
  it('filters a barred asset out of a pool-read result', async () => {
    const db = makeDb();
    await recordGateEvent(db, VOCABULARY, { family: 'bar', asset_id: 'barred', event_kind_code: BAR_PLACED, reason_code: 88, actor: SECURITY, event_at: T0, recorded_at: T0 });

    const pool = await filterBarredFromPool(db, VOCABULARY, [{ asset_id: 'barred' }, { asset_id: 'clear' }]);
    expect(pool).toEqual([{ asset_id: 'clear' }]);
  });

  it('refuses applyMovement issue of a barred asset before the movement write', async () => {
    const db = makeDb();
    const calls: ApplyMovementInput[] = [];
    await recordGateEvent(db, VOCABULARY, { family: 'bar', asset_id: 'asset-1', event_kind_code: BAR_PLACED, reason_code: 88, actor: SECURITY, event_at: T0, recorded_at: T0 });

    await expect(applyMovementWithSecurityGate(movementDb(calls), db, VOCABULARY, issueInput())).rejects.toThrow(
      BarredAssetReissueRefusedError,
    );
    expect(calls).toHaveLength(0);
  });
});

describe('security-gate: recordGateEvent', () => {
  it('writes one row in each applied family shape', async () => {
    const db = makeDb();
    await recordGateEvent(db, VOCABULARY, { family: 'bar', asset_id: 'a1', event_kind_code: BAR_PLACED, reason_code: 1, actor: SECURITY, event_at: T0, recorded_at: T0 });
    await recordGateEvent(db, VOCABULARY, { family: 'compat_verdict', asset_id: 'a1', compat_verdict_code: 2, verdict_source_code: 3, captured_on: '2026-08-24', actor: SECURITY, event_at: T0, recorded_at: T0 });
    await recordGateEvent(db, VOCABULARY, { family: 'wipe_disposal', asset_id: 'a1', event_kind_code: BACKUP_CONFIRMED, actor: IT, event_at: T0, recorded_at: T0 });
    await recordGateEvent(db, VOCABULARY, { family: 'loss', asset_id: 'a1', event_kind_code: 301, circumstances: 'reported missing', actor: SECURITY, event_at: T0, recorded_at: T0 });

    expect(db.bars).toHaveLength(1);
    expect(db.compatVerdicts).toHaveLength(1);
    expect(db.wipes).toHaveLength(1);
    expect(db.losses).toHaveLength(1);
  });

  it('refuses endpoint-sync verdict writes because no service identity holds verdict-write rights', async () => {
    const db = makeDb();
    await expect(
      recordGateEvent(db, VOCABULARY, {
        family: 'compat_verdict',
        asset_id: 'a1',
        compat_verdict_code: 2,
        verdict_source_code: 3,
        captured_on: '2026-08-24',
        actor: ENDPOINT_SYNC,
      }),
    ).rejects.toThrow('NEEDS_LIVE_WIRE: endpoint-sync verdict writer refused');
    expect(() => refuseEndpointSyncVerdictWriter()).toThrow('C14-SUPERSEDED');
  });

  it('appends investigation closure without manufacturing wipe or disposal evidence', async () => {
    const db = makeDb();
    const eventId = await recordGateEvent(db, VOCABULARY, {
      family: 'loss', asset_id: 'a1', event_kind_code: LOSS_CLOSED_UNRECOVERED, actor: SECURITY,
    });
    expect(db.losses).toHaveLength(1);
    expect(db.losses[0]).toMatchObject({ event_id: eventId, asset_id: 'a1', event_kind_code: LOSS_CLOSED_UNRECOVERED });
    expect(db.wipes).toEqual([]);
  });
});

describe('security-gate: wipe gate refusals', () => {
  it('refuses wipe_attested before backup_confirmed', async () => {
    const db = makeDb();
    await expect(
      recordGateEvent(db, VOCABULARY, { family: 'wipe_disposal', asset_id: 'a1', event_kind_code: WIPE_ATTESTED, actor: IT }),
    ).rejects.toThrow(BackupRequiredBeforeWipeError);
  });

  it('refuses same actor for wipe_attested and wipe_verified', async () => {
    const db = makeDb();
    await appendBackupAndWipe(db);

    await expect(
      recordGateEvent(db, VOCABULARY, { family: 'wipe_disposal', asset_id: 'asset-1', event_kind_code: WIPE_VERIFIED, actor: IT }),
    ).rejects.toThrow(AttesterVerifierMatchError);
  });

  it('refuses re-issue until wiped with the contract wording', async () => {
    const db = makeDb();
    await recordGateEvent(db, VOCABULARY, { family: 'wipe_disposal', asset_id: 'asset-1', event_kind_code: BACKUP_CONFIRMED, actor: IT });

    await expect(assertAssetMayBeReissued(db, VOCABULARY, 'asset-1')).rejects.toThrow(WipeRequiredBeforeReissueError);
    await expect(assertAssetMayBeReissued(db, VOCABULARY, 'asset-1')).rejects.toThrow('no re-issue until wiped');
  });

  it('refuses e-waste handover before wipe and before certificate', async () => {
    const db = makeDb();
    await expect(assertEwasteHandoverAllowed(db, VOCABULARY, 'asset-1')).rejects.toThrow(WipeRequiredBeforeEwasteError);

    await appendBackupAndWipe(db);
    await recordGateEvent(db, VOCABULARY, { family: 'wipe_disposal', asset_id: 'asset-1', event_kind_code: WIPE_VERIFIED, actor: SECURITY });
    await expect(assertEwasteHandoverAllowed(db, VOCABULARY, 'asset-1')).rejects.toThrow(DisposalCertificateRequiredError);
    await expect(assertEwasteHandoverAllowed(db, VOCABULARY, 'asset-1')).rejects.toThrow('ITAD certificate attached');
  });
});

describe('security-gate: raiseForceReplacement', () => {
  it('raises a request with the caller-supplied existing trigger_code and records the force-replacement event', async () => {
    const db = makeDb();
    const row = await raiseForceReplacement(db, {
      raiseReplacementRequest: async (input) => ({ request_id: `req-${input.trigger_code}` }),
    }, { asset_id: 'a1', trigger_code: 20, actor: SECURITY, now: T0 });

    expect(row.trigger_code).toBe(20);
    expect(row.request_id).toBe('req-20');
    expect(db.forceReplacements).toHaveLength(1);
  });

  it('refuses to choose the N29 trigger mapping itself', async () => {
    const db = makeDb();
    await expect(
      raiseForceReplacement(db, { raiseReplacementRequest: async () => ({ request_id: 'never' }) }, { asset_id: 'a1', trigger_code: null, actor: SECURITY }),
    ).rejects.toThrow('NEEDS_LIVE_WIRE: N29 forced-replacement trigger mapping');
  });
});
