import { describe, expect, it } from 'vitest';
import type { DbHandle, Queryable } from '../../pool.js';
import { NeedsLiveWireError } from '../../../services/asset-registry.js';
import type { ApplyMovementInput } from '../../../services/movement.js';
import {
  createAssetRegistryDb,
  createAuditDb,
  createMovementDb,
  createPeopleReadDb,
  open_markers,
  readAssetMovements,
} from '../spine-adapters.js';

type Captured = Readonly<{ text: string; values: readonly unknown[] | undefined }>;

function sql(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

class CapturingQueryable implements Queryable {
  readonly calls: Captured[] = [];
  rowsQueue: unknown[][] = [];
  error: Error | null = null;

  async query(
    text: string,
    values?: readonly unknown[],
  ): Promise<{ rows: any[]; rowCount: number | null }> {
    this.calls.push({ text, values });
    if (this.error !== null) {
      throw this.error;
    }
    const rows = (this.rowsQueue.shift() ?? []) as any[];
    return { rows, rowCount: rows.length };
  }
}

function fakeHandle(q: CapturingQueryable): DbHandle {
  return {
    query: (text: string, values?: readonly unknown[]) => q.query(text, values),
    transaction: async <T,>(fn: (tx: Queryable) => Promise<T>): Promise<T> => fn(q),
    end: async (): Promise<void> => undefined,
  };
}

const ASSET_ID = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const MOVEMENT_ID = '11111111-1111-4111-8111-111111111111';
const CREATED_AT = new Date('2026-08-24T12:00:00.000Z');
const CONFIG_AT = new Date('2026-08-20T08:30:00.000Z');

function cannedAssetRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    asset_id: ASSET_ID,
    serial_number: 'SN-1',
    asset_tag: 'ORG-1',
    asset_class_code: 10,
    person_issuable: true,
    location_bound: false,
    data_bearing: true,
    vendor_or_seller: 'Vendor',
    invoice_number: 'INV-1',
    po_reference: 'PO-1',
    purchase_date: new Date('2026-01-15T00:00:00.000Z'),
    warranty_until: '2027-01-15',
    applecare_until: null,
    insurance_until: null,
    cpu: 'M2',
    ram: '16GB',
    disk: '512GB',
    os: 'macOS',
    model: 'MBA',
    config_source_code: 10,
    config_captured_at: CONFIG_AT,
    merged_into_id: null,
    active: true,
    created_at: CREATED_AT,
    ...overrides,
  };
}

const movementInput: ApplyMovementInput = {
  asset_id: ASSET_ID,
  from_state_code: 110,
  to_state_code: 120,
  action_code: 10,
  custodian_kind_code: 10,
  custodian_person_id: 'p1',
  custodian_location_id: null,
  actor_kind_code: 10,
  actor_id: 'actor-1',
  origin_system_code: 40,
  movement_kind_code: 10,
  event_at: new Date('2026-08-24T10:00:00.000Z'),
  attribute_delta: { k: 'v' },
  corrects_movement_id: null,
  trigger_code: null,
  loaner_return_by: null,
  external_id: null,
  record_hash: null,
};

describe('spine-adapters open_markers', () => {
  it('names the unapplied-table methods', () => {
    expect(open_markers.some((m: string) => m.includes('recordMergeEvent'))).toBe(true);
    expect(open_markers.some((m: string) => m.includes('reassignDependentsForMerge'))).toBe(true);
    // insertAuditEvent is deliberately NOT here: M13 (partition C6a) applied
    // itam.audit_event, so the method inserts for real. This assertion is the
    // rail that stops the marker being reinstated once the table exists.
    expect(open_markers.some((m: string) => m.includes('insertAuditEvent'))).toBe(false);
  });
});

describe('createAssetRegistryDb', () => {
  it('insertAsset: SQL names asset columns; maps Date → string; params ordered', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([cannedAssetRow()]);
    const db = createAssetRegistryDb(fakeHandle(q));

    const row = await db.transaction(async (tx) =>
      tx.insertAsset({
        serial_number: 'SN-1',
        asset_tag: 'ORG-1',
        normalised_serial: 'SN1',
        asset_class_code: 10,
        person_issuable: true,
        location_bound: false,
        data_bearing: true,
        vendor_or_seller: 'Vendor',
        invoice_number: 'INV-1',
        po_reference: 'PO-1',
        purchase_date: '2026-01-15',
        warranty_until: '2027-01-15',
        applecare_until: null,
        insurance_until: null,
        cpu: 'M2',
        ram: '16GB',
        disk: '512GB',
        os: 'macOS',
        model: 'MBA',
        config_source_code: 10,
        config_captured_at: '2026-08-20T08:30:00.000Z',
      }),
    );

    expect(q.calls).toHaveLength(1);
    expect(q.calls[0]!.text).toMatch(/INSERT INTO asset/i);
    expect(q.calls[0]!.text).toMatch(/serial_number/);
    expect(q.calls[0]!.text).toMatch(/RETURNING/);
    expect(q.calls[0]!.text).not.toMatch(/normalised_serial/);
    expect(q.calls[0]!.values).toEqual([
      'SN-1',
      'ORG-1',
      10,
      true,
      false,
      true,
      'Vendor',
      'INV-1',
      'PO-1',
      '2026-01-15',
      '2027-01-15',
      null,
      null,
      'M2',
      '16GB',
      '512GB',
      'macOS',
      'MBA',
      10,
      '2026-08-20T08:30:00.000Z',
    ]);
    expect(row.asset_id).toBe(ASSET_ID);
    expect(row.purchase_date).toBe('2026-01-15');
    expect(row.created_at).toBe('2026-08-24T12:00:00.000Z');
    expect(row.config_captured_at).toBe('2026-08-20T08:30:00.000Z');
  });

  it('findAssetById joins asset + asset_current_state + code_alias and maps state', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([
      cannedAssetRow({
        state_code: 110,
        state_alias: 'Available',
        as_of_movement_id: MOVEMENT_ID,
      }),
    ]);
    const db = createAssetRegistryDb(fakeHandle(q));
    const found = await db.transaction(async (tx) => tx.findAssetById(ASSET_ID));

    expect(q.calls[0]!.text).toMatch(/FROM asset a/i);
    expect(q.calls[0]!.text).toMatch(/asset_current_state/);
    expect(q.calls[0]!.text).toMatch(/code_alias/);
    expect(q.calls[0]!.text).toMatch(/a\.asset_id = \$1/);
    expect(q.calls[0]!.values).toEqual([ASSET_ID]);
    expect(found).toMatchObject({
      asset_id: ASSET_ID,
      state_code: 110,
      state_alias: 'Available',
      as_of_movement_id: MOVEMENT_ID,
      created_at: '2026-08-24T12:00:00.000Z',
    });
  });

  it('findAssetByNormalisedSerial uses normalise_serial()', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([cannedAssetRow({ state_code: null, state_alias: null, as_of_movement_id: null })]);
    const db = createAssetRegistryDb(fakeHandle(q));
    await db.transaction(async (tx) => tx.findAssetByNormalisedSerial('SN1'));
    expect(q.calls[0]!.text).toMatch(/normalise_serial\(a\.serial_number\) = \$1/);
    expect(q.calls[0]!.values).toEqual(['SN1']);
  });

  it('findAssetByTag filters asset_tag', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([]);
    const db = createAssetRegistryDb(fakeHandle(q));
    const found = await db.transaction(async (tx) => tx.findAssetByTag('ORG-9'));
    expect(found).toBeNull();
    expect(q.calls[0]!.text).toMatch(/a\.asset_tag = \$1/);
    expect(q.calls[0]!.values).toEqual(['ORG-9']);
  });

  it('updateAssetIdentity / markAssetMerged UPDATE asset with ordered params', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([cannedAssetRow({ serial_number: 'NEW', asset_tag: 'T2' })]);
    q.rowsQueue.push([cannedAssetRow({ active: false, merged_into_id: ASSET_ID })]);
    const db = createAssetRegistryDb(fakeHandle(q));

    await db.transaction(async (tx) => {
      await tx.updateAssetIdentity({ asset_id: ASSET_ID, serial_number: 'NEW', asset_tag: 'T2' });
      await tx.markAssetMerged({ losing_asset_id: 'lose-id', winning_asset_id: ASSET_ID });
    });

    expect(q.calls[0]!.text).toMatch(/UPDATE asset/i);
    expect(q.calls[0]!.text).toMatch(/serial_number = \$2/);
    expect(q.calls[0]!.values).toEqual([ASSET_ID, 'NEW', 'T2']);
    expect(q.calls[1]!.text).toMatch(/merged_into_id = \$2/);
    expect(q.calls[1]!.text).toMatch(/active = false/);
    expect(q.calls[1]!.values).toEqual(['lose-id', ASSET_ID]);
  });

  it('reassignDependentsForMerge and recordMergeEvent throw NeedsLiveWireError', async () => {
    const q = new CapturingQueryable();
    const db = createAssetRegistryDb(fakeHandle(q));
    const mergeInput = {
      losing_asset_id: 'a',
      winning_asset_id: 'b',
      actor_id: 'x',
      reason: 'dup',
      merged_at: '2026-08-24T00:00:00.000Z',
    };

    await expect(
      db.transaction(async (tx) => tx.reassignDependentsForMerge(mergeInput)),
    ).rejects.toBeInstanceOf(NeedsLiveWireError);
    await expect(
      db.transaction(async (tx) => tx.recordMergeEvent(mergeInput)),
    ).rejects.toThrow(/NEEDS_LIVE_WIRE/);
    expect(q.calls).toHaveLength(0);
  });

  it('applyMovement calls applyMovement() with 18 params in order', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([
      {
        movement_id: MOVEMENT_ID,
        state_code: 120,
        state_alias: 'Issued to person',
        as_of_movement_id: MOVEMENT_ID,
      },
    ]);
    const db = createAssetRegistryDb(fakeHandle(q));
    const result = await db.transaction(async (tx) =>
      tx.applyMovement({
        ...movementInput,
        event_at: '2026-08-24T10:00:00.000Z',
      }),
    );

    expect(sql(q.calls[0]!.text)).toBe(
      'SELECT * FROM applyMovement( $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18 )',
    );
    expect(q.calls[0]!.values).toHaveLength(18);
    expect(q.calls[0]!.values).toEqual([
      ASSET_ID,
      110,
      120,
      10,
      10,
      'p1',
      null,
      10,
      'actor-1',
      40,
      10,
      '2026-08-24T10:00:00.000Z',
      { k: 'v' },
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(result).toEqual({
      movement_id: MOVEMENT_ID,
      state_code: 120,
      state_alias: 'Issued to person',
      as_of_movement_id: MOVEMENT_ID,
    });
  });

  it('propagates db errors untranslated', async () => {
    const q = new CapturingQueryable();
    q.error = new Error('IllegalTransitionRefusedError');
    const db = createAssetRegistryDb(fakeHandle(q));
    await expect(
      db.transaction(async (tx) => tx.findAssetById(ASSET_ID)),
    ).rejects.toThrow('IllegalTransitionRefusedError');
  });
});

describe('createMovementDb', () => {
  it('applyMovement: 18-param SELECT * FROM applyMovement; maps row; propagates errors', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([
      {
        movement_id: MOVEMENT_ID,
        state_code: '120',
        state_alias: null,
        as_of_movement_id: MOVEMENT_ID,
      },
    ]);
    const db = createMovementDb(q);
    const result = await db.applyMovement(movementInput);

    expect(sql(q.calls[0]!.text)).toBe(
      'SELECT * FROM applyMovement( $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18 )',
    );
    expect(q.calls[0]!.values).toHaveLength(18);
    expect(q.calls[0]!.values).toEqual([
      ASSET_ID,
      110,
      120,
      10,
      10,
      'p1',
      null,
      10,
      'actor-1',
      40,
      10,
      movementInput.event_at,
      { k: 'v' },
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(result.state_code).toBe(120);
    expect(result.state_alias).toBeNull();

    q.error = new Error('DeadCustodianRefusedError');
    await expect(db.applyMovement(movementInput)).rejects.toThrow('DeadCustodianRefusedError');
  });
});

describe('createAuditDb', () => {
  it('insertAuditEvent inserts into audit_event on the caller\'s queryable (M13/C6a applied)', async () => {
    const q = new CapturingQueryable();
    const db = createAuditDb(q);
    await db.insertAuditEvent({
      actor_kind_code: 10,
      actor_person_id: 'p1',
      service_identity_code: null,
      action_code: 1,
      entity_type_code: 1,
      entity_id: 'e1',
      event_at: '2026-08-24T00:00:00.000Z',
      recorded_at: '2026-08-24T00:00:00.000Z',
      request_id: null,
      delta: '{}',
    });

    expect(q.calls).toHaveLength(1);
    const call = q.calls[0]!;
    expect(call.text).toMatch(/INSERT INTO audit_event/);
    // Direct insert callers retain the database-generated ID fallback.
    expect(call.text).toMatch(/gen_random_uuid\(\)/);
    // No transaction control of its own: the insert rides the caller's open
    // domain-write transaction (24-svc-watchers.md).
    expect(call.text).not.toMatch(/\b(BEGIN|COMMIT)\b/);
    expect(call.values).toEqual([
      10,
      'p1',
      null,
      1,
      1,
      'e1',
      '2026-08-24T00:00:00.000Z',
      '2026-08-24T00:00:00.000Z',
      null,
      '{}',
      null,
      null,
    ]);
  });

  it('insertAuditEvent lets a database refusal reach the caller, so the domain write cannot commit', async () => {
    const q = new CapturingQueryable();
    q.error = new Error('new row for relation "audit_event" violates check constraint "audit_event_actor_pairing"');
    const db = createAuditDb(q);
    await expect(
      db.insertAuditEvent({
        actor_kind_code: 10,
        actor_person_id: null,
        service_identity_code: null,
        action_code: 1,
        entity_type_code: 1,
        entity_id: 'e1',
        event_at: '2026-08-24T00:00:00.000Z',
        recorded_at: '2026-08-24T00:00:00.000Z',
        request_id: null,
        delta: '{}',
      }),
    ).rejects.toThrow(/audit_event_actor_pairing/);
  });

  it('lookupServiceIdentityCode reads code_alias service_identity; maps code; null on miss', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([{ code: 10 }]);
    const db = createAuditDb(q);
    await expect(db.lookupServiceIdentityCode('hrms-sync')).resolves.toBe(10);
    expect(q.calls[0]!.text).toMatch(/FROM code_alias/);
    expect(q.calls[0]!.text).toMatch(/service_identity/);
    expect(q.calls[0]!.values).toEqual(['hrms-sync']);

    q.rowsQueue.push([]);
    await expect(db.lookupServiceIdentityCode('unknown')).resolves.toBeNull();
  });

  it('lookupServiceIdentityCode propagates db errors untranslated', async () => {
    const q = new CapturingQueryable();
    q.error = new Error('connection reset');
    await expect(createAuditDb(q).lookupServiceIdentityCode('x')).rejects.toThrow('connection reset');
  });
});

describe('createPeopleReadDb', () => {
  it('getPersonEmployee: people_employee columns; DATE→string; null miss', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([
      {
        person_id: 'p1',
        first_name: 'Asha',
        last_name: 'Rao',
        company_email: 'staff11@ops.example.org',
        status: 'active',
        date_of_joining: new Date('2024-01-10T00:00:00.000Z'),
        date_of_exit: null,
        departments_hierarchy: 'Engineering',
        sub_function: 'Platform',
        designation: 'SDE2',
        office_city: 'Bengaluru',
        office_state: 'Karnataka',
      },
    ]);
    const db = createPeopleReadDb(q);
    const person = await db.getPersonEmployee('p1');
    expect(q.calls[0]!.text).toMatch(/FROM people_employee/);
    expect(q.calls[0]!.text).toMatch(/first_name/);
    expect(q.calls[0]!.values).toEqual(['p1']);
    expect(person).toEqual({
      person_id: 'p1',
      first_name: 'Asha',
      last_name: 'Rao',
      company_email: 'staff11@ops.example.org',
      status: 'active',
      date_of_joining: '2024-01-10',
      date_of_exit: null,
      departments_hierarchy: 'Engineering',
      sub_function: 'Platform',
      designation: 'SDE2',
      office_city: 'Bengaluru',
      office_state: 'Karnataka',
    });

    q.rowsQueue.push([]);
    await expect(db.getPersonEmployee('missing')).resolves.toBeNull();
  });

  it('gethrmsSyncState: sync_state keyed hrms.employee_master; Date round-trip', async () => {
    const synced = new Date('2026-03-31T23:00:00.000Z');
    const q = new CapturingQueryable();
    q.rowsQueue.push([
      {
        source: 'hrms.employee_master',
        last_synced_at: synced,
        status: 'ok',
        error: null,
        records_synced: 900,
      },
    ]);
    const db = createPeopleReadDb(q);
    const state = await db.gethrmsSyncState();
    expect(q.calls[0]!.text).toMatch(/FROM sync_state/);
    expect(q.calls[0]!.values).toEqual(['hrms.employee_master']);
    expect(state?.last_synced_at).toEqual(synced);
    expect(state?.records_synced).toBe(900);
  });

  it('getMovementEvent: people_movement_event; UUID string + Date detected_at', async () => {
    const detected = new Date('2026-04-01T01:00:00.000Z');
    const eventId = 'aaaaaaaa-0000-0000-0000-000000000001';
    const q = new CapturingQueryable();
    q.rowsQueue.push([
      {
        event_id: eventId,
        person_id: 'p1',
        event_type: 'leaver',
        payload: { source: 'hrms', date_of_exit: '2026-04-01' },
        detected_at: detected,
      },
    ]);
    const db = createPeopleReadDb(q);
    const event = await db.getMovementEvent(eventId);
    expect(q.calls[0]!.text).toMatch(/FROM people_movement_event/);
    expect(q.calls[0]!.values).toEqual([eventId]);
    expect(event).toEqual({
      event_id: eventId,
      person_id: 'p1',
      event_type: 'leaver',
      payload: { source: 'hrms', date_of_exit: '2026-04-01' },
      detected_at: detected,
    });
  });

  it('propagates db errors untranslated', async () => {
    const q = new CapturingQueryable();
    q.error = new Error('relation "people_employee" does not exist');
    await expect(createPeopleReadDb(q).getPersonEmployee('p1')).rejects.toThrow(
      'relation "people_employee" does not exist',
    );
  });
});

describe('asset list SQL', () => {
  it('binds OR choices within each field and AND predicates across fields', async () => {
    const q = new CapturingQueryable();
    await createAssetRegistryDb(fakeHandle(q)).readAssetPage({ limit: 2, asset_class_code: [10, 20], state_code: [110, 120],
      purchase_year: ['2026', 'unknown'], configuration: ['recorded', 'missing'], holder_kind: ['person', 'location'],
      inspection: ['missing'], scan: ['recorded'], verified_custody: [true, false], custody_state_missing: [false] });
    expect(q.calls[0]!.values).toEqual([null, [10, 20], [110, 120], 3, null, ['2026', 'unknown'],
      ['recorded', 'missing'], ['person', 'location'], ['missing'], ['recorded'], [true, false], null, [false]]);
    expect(q.calls[0]!.text.match(/ANY\(/g)).toHaveLength(9);
    expect(q.calls[0]!.text).not.toContain(' OR ($');
  });
  it('uses active rows, strict UUID cursor, exact filters and stable order with lookahead', async () => {
    const q = new CapturingQueryable();
    await createAssetRegistryDb(fakeHandle(q)).readAssetPage({ limit: 2, after: ASSET_ID, asset_class_code: 10, state_code: 110 });
    expect(sql(q.calls[0]!.text)).toContain('WHERE a.active AND NOT EXISTS');
    expect(sql(q.calls[0]!.text)).toContain('itam.procurement_provisional');
    expect(sql(q.calls[0]!.text)).toContain('AND ($1::uuid IS NULL OR a.asset_id > $1::uuid)');
    expect(sql(q.calls[0]!.text)).toContain('a.asset_class_code = ANY($2::smallint[])');
    expect(sql(q.calls[0]!.text)).toContain('s.state_code = ANY($3::smallint[])');
    expect(sql(q.calls[0]!.text)).toContain('ORDER BY a.asset_id ASC LIMIT $4');
    expect(q.calls[0]!.text).not.toMatch(/OFFSET|COUNT\(/i);
    expect(q.calls[0]!.values).toEqual([ASSET_ID, [10], [110], 3, null, null, null, null, null, null, null, null, null]);
  });
});

it('reads all asset movements without filtering correction/attribute rows or applying a cap', async () => {
  const rows = [{ movement_id: 'a', event_at: null, attribute_delta: { model: 'corrected' } }];
  const db = { query: async (text: string, values?: readonly unknown[]) => {
    expect(values).toEqual(['asset-id']);
    expect(sql(text)).toContain('FROM itam.movement WHERE asset_id = $1 ORDER BY event_at ASC NULLS LAST, movement_id ASC');
    expect(text).not.toMatch(/LIMIT|OFFSET|DELETE|UPDATE/i);
    expect(text).toContain('corrects_movement_id, attribute_delta');
    return { rows, rowCount: 1 };
  } };
  expect(await readAssetMovements(db, 'asset-id')).toEqual(rows);
});
