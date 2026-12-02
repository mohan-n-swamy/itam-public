// movement tests — a fake db.applyMovement that raises each named SQL exception
// (house rule: one refusal assertion per named refusal), plus one passthrough
// success per entry point so the field-fixing convenience wrappers are proven,
// not assumed. No live database; MovementDb is the narrow injected seam.

import { describe, expect, it } from 'vitest';
import {
  ActorMissingError,
  applyMovement,
  birth,
  DeadCustodianRefusedError,
  EventAtMissingRefusedError,
  ExternalCorrectionRequiredRefusedError,
  ExternalIdMissingRefusedError,
  IllegalTransitionRefusedError,
  issue,
  loan,
  returnAsset,
  ServiceActorOnWipeRefusedError,
  type ApplyMovementInput,
  type MovementDb,
  type MovementResultRow,
} from '../movement.js';

const T0 = new Date('2026-08-20T04:00:00.000Z');

function baseInput(overrides: Partial<ApplyMovementInput> = {}): ApplyMovementInput {
  return {
    asset_id: 'asset-1',
    from_state_code: 110,
    to_state_code: 120,
    action_code: 10,
    custodian_kind_code: 10,
    custodian_person_id: 'person-1',
    custodian_location_id: null,
    actor_kind_code: 10,
    actor_id: 'it-admin-1',
    origin_system_code: 10,
    movement_kind_code: 10,
    event_at: T0,
    attribute_delta: null,
    corrects_movement_id: null,
    trigger_code: null,
    loaner_return_by: null,
    external_id: null,
    record_hash: null,
    ...overrides,
  };
}

const RESULT_ROW: MovementResultRow = {
  movement_id: 'movement-1',
  state_code: 120,
  state_alias: 'Issued to person',
  as_of_movement_id: 'movement-1',
};

/** Fake db that always raises the named SQL exception string, mirroring a
 * bare `RAISE EXCEPTION '<Name>'` with no format arguments. */
function refusingDb(name: string): MovementDb {
  return {
    applyMovement: async (): Promise<MovementResultRow> => {
      throw new Error(name);
    },
  };
}

/** Fake db that records the input it was called with and returns a fixed row. */
function recordingDb(): { db: MovementDb; calls: ApplyMovementInput[] } {
  const calls: ApplyMovementInput[] = [];
  return {
    calls,
    db: {
      applyMovement: async (input: ApplyMovementInput): Promise<MovementResultRow> => {
        calls.push(input);
        return RESULT_ROW;
      },
    },
  };
}

describe('movement: applyMovement (thin passthrough)', () => {
  it('passes success through unchanged', async () => {
    const { db } = recordingDb();
    const row = await applyMovement(db, baseInput());
    expect(row).toEqual(RESULT_ROW);
  });

  it('forwards every field to db.applyMovement without altering it', async () => {
    const { db, calls } = recordingDb();
    const input = baseInput({ external_id: 'ext-1', record_hash: 'hash-1', trigger_code: 30 });
    await applyMovement(db, input);
    expect(calls).toEqual([input]);
  });

  it('rethrows an unrecognised error unchanged — it invents no translation', async () => {
    const db = refusingDb('AssetMissingRefusedError');
    await expect(applyMovement(db, baseInput())).rejects.toThrow('AssetMissingRefusedError');
    await expect(applyMovement(db, baseInput())).rejects.not.toBeInstanceOf(IllegalTransitionRefusedError);
  });

  it('translates IllegalTransitionRefusedError', async () => {
    const db = refusingDb('IllegalTransitionRefusedError');
    await expect(applyMovement(db, baseInput())).rejects.toBeInstanceOf(IllegalTransitionRefusedError);
    await expect(applyMovement(db, baseInput())).rejects.toThrow('no matching state_transition row');
  });

  it('translates DeadCustodianRefusedError', async () => {
    const db = refusingDb('DeadCustodianRefusedError');
    await expect(applyMovement(db, baseInput())).rejects.toBeInstanceOf(DeadCustodianRefusedError);
    await expect(applyMovement(db, baseInput())).rejects.toThrow('not a live person or a live location');
  });

  it('translates ActorMissingError', async () => {
    const db = refusingDb('ActorMissingError');
    await expect(applyMovement(db, baseInput())).rejects.toBeInstanceOf(ActorMissingError);
    await expect(applyMovement(db, baseInput())).rejects.toThrow('actor_kind_code must be 10');
  });

  it('translates ServiceActorOnWipeRefusedError', async () => {
    const db = refusingDb('ServiceActorOnWipeRefusedError');
    await expect(applyMovement(db, baseInput())).rejects.toBeInstanceOf(ServiceActorOnWipeRefusedError);
    await expect(applyMovement(db, baseInput())).rejects.toThrow('may not be the actor on a wipe row');
  });

  it('translates EventAtMissingRefusedError', async () => {
    const db = refusingDb('EventAtMissingRefusedError');
    await expect(applyMovement(db, baseInput())).rejects.toBeInstanceOf(EventAtMissingRefusedError);
    await expect(applyMovement(db, baseInput())).rejects.toThrow('event_at is required');
  });

  it('translates ExternalIdMissingRefusedError', async () => {
    const db = refusingDb('ExternalIdMissingRefusedError');
    await expect(applyMovement(db, baseInput())).rejects.toBeInstanceOf(ExternalIdMissingRefusedError);
    await expect(applyMovement(db, baseInput())).rejects.toThrow('requires both external_id and record_hash');
  });

  it('translates ExternalCorrectionRequiredRefusedError', async () => {
    const db = refusingDb('ExternalCorrectionRequiredRefusedError');
    await expect(applyMovement(db, baseInput())).rejects.toBeInstanceOf(ExternalCorrectionRequiredRefusedError);
    await expect(applyMovement(db, baseInput())).rejects.toThrow('a correction must carry corrects_movement_id');
  });

  it('carries the original SQL error as cause', async () => {
    const db = refusingDb('IllegalTransitionRefusedError');
    try {
      await applyMovement(db, baseInput());
      throw new Error('expected applyMovement to reject');
    } catch (error) {
      expect(error).toBeInstanceOf(IllegalTransitionRefusedError);
      expect((error as IllegalTransitionRefusedError).cause).toBeInstanceOf(Error);
      expect(((error as IllegalTransitionRefusedError).cause as Error).message).toBe(
        'IllegalTransitionRefusedError',
      );
    }
  });
});

describe('movement: birth (NULL -> 110 only, by delegation)', () => {
  it('passes from_state_code = null and to_state_code = 110 through to the db', async () => {
    const { db, calls } = recordingDb();
    await birth(db, {
      asset_id: 'asset-new',
      action_code: 10,
      custodian_kind_code: 20,
      custodian_person_id: null,
      custodian_location_id: 'location-1',
      actor_kind_code: 10,
      actor_id: 'it-admin-1',
      origin_system_code: 10,
      movement_kind_code: 30,
      event_at: T0,
      attribute_delta: null,
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.from_state_code).toBeNull();
    expect(calls[0]?.to_state_code).toBe(110);
  });

  it('does not itself decide the birth rule — a refusal for a bad target still surfaces from the db', async () => {
    const db = refusingDb('IllegalTransitionRefusedError');
    await expect(
      birth(db, {
        asset_id: 'asset-new',
        action_code: 10,
        custodian_kind_code: 20,
        custodian_person_id: null,
        custodian_location_id: 'location-1',
        actor_kind_code: 10,
        actor_id: 'it-admin-1',
        origin_system_code: 10,
        movement_kind_code: 30,
        event_at: T0,
        attribute_delta: null,
      }),
    ).rejects.toBeInstanceOf(IllegalTransitionRefusedError);
  });
});

describe('movement: issue (0110 -> 0120 person / 0110 -> 0130 location)', () => {
  it('targets 0120 for a person custodian', async () => {
    const { db, calls } = recordingDb();
    await issue(db, baseInput({ custodian_kind_code: 10, custodian_person_id: 'person-1', custodian_location_id: null }));
    expect(calls[0]?.to_state_code).toBe(120);
  });

  it('targets 0130 for a location custodian', async () => {
    const { db, calls } = recordingDb();
    await issue(
      db,
      baseInput({ custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: 'location-1' }),
    );
    expect(calls[0]?.to_state_code).toBe(130);
  });
});

describe('movement: returnAsset (every return edge lands in 0190)', () => {
  it('targets 0190 from a person-held asset', async () => {
    const { db, calls } = recordingDb();
    await returnAsset(db, baseInput({ from_state_code: 120 }));
    expect(calls[0]?.to_state_code).toBe(190);
  });

  it('targets 0190 from a location-held asset', async () => {
    const { db, calls } = recordingDb();
    await returnAsset(
      db,
      baseInput({ from_state_code: 130, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: 'location-1' }),
    );
    expect(calls[0]?.to_state_code).toBe(190);
  });
});

describe('movement: loan (0140 -> 0120, movement_kind_code fixed to 20)', () => {
  it('fixes to_state_code, movement_kind_code and custodian_kind_code, and forwards loaner_return_by unexamined', async () => {
    const { db, calls } = recordingDb();
    await loan(db, {
      asset_id: 'asset-1',
      from_state_code: 140,
      action_code: 10,
      custodian_person_id: 'person-1',
      custodian_location_id: null,
      actor_kind_code: 10,
      actor_id: 'it-admin-1',
      origin_system_code: 10,
      event_at: T0,
      attribute_delta: null,
      loaner_return_by: '2026-09-15',
    });
    expect(calls[0]?.to_state_code).toBe(120);
    expect(calls[0]?.movement_kind_code).toBe(20);
    expect(calls[0]?.custodian_kind_code).toBe(10);
    expect(calls[0]?.loaner_return_by).toBe('2026-09-15');
  });

  it('adds no loaner_return_by requirement of its own — the db is the one that would refuse', async () => {
    const db = refusingDb('IllegalTransitionRefusedError');
    await expect(
      loan(db, {
        asset_id: 'asset-1',
        from_state_code: 140,
        action_code: 10,
        custodian_person_id: 'person-1',
        custodian_location_id: null,
        actor_kind_code: 10,
        actor_id: 'it-admin-1',
        origin_system_code: 10,
        event_at: T0,
        attribute_delta: null,
        loaner_return_by: null,
      }),
    ).rejects.toBeInstanceOf(IllegalTransitionRefusedError);
  });
});
