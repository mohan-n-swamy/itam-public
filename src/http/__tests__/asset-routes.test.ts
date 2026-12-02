import { createApp } from '../app.js';
import type { DbHandle } from '../../db/pool.js';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerAssetRoutes, type AssetRouteDeps } from '../routes/asset-routes.js';
import {
  DuplicateNormalisedSerialError,
  MergeSelfRefusedError,
  NeedsLiveWireError,
  type AssetRow,
  type AssetWithState,
} from '../../services/asset-registry.js';
import {
  IllegalTransitionRefusedError,
  EventAtMissingRefusedError,
  type ApplyMovementInput,
  type BirthInput,
  type IssueInput,
  type LoanInput,
  type MovementResultRow,
  type ReturnInput,
} from '../../services/movement.js';

const baseAsset: AssetRow = {
  asset_id: 'asset-1',
  serial_number: 'SN-001',
  asset_tag: 'ORG-0001',
  asset_class_code: 10,
  person_issuable: true,
  location_bound: false,
  data_bearing: true,
  vendor_or_seller: 'Apple',
  invoice_number: 'INV-1',
  po_reference: 'PO-1',
  purchase_date: '2026-01-15',
  warranty_until: '2027-01-15',
  applecare_until: null,
  insurance_until: null,
  cpu: null,
  ram: null,
  disk: null,
  os: null,
  model: 'MacBook Air',
  config_source_code: null,
  config_captured_at: null,
  merged_into_id: null,
  active: true,
  created_at: '2026-08-24T00:00:00.000Z',
};

const assetWithState: AssetWithState = {
  ...baseAsset,
  state_code: 110,
  state_alias: 'Available',
  as_of_movement_id: 'movement-1',
};

const movementRow: MovementResultRow = {
  movement_id: 'movement-2',
  state_code: 120,
  state_alias: 'Issued to person',
  as_of_movement_id: 'movement-2',
};

function makeDeps(overrides: Partial<AssetRouteDeps> = {}): AssetRouteDeps {
  return {
    resolvePerson: async () => 'EMP-1',
    registerAsset: async (input) => ({ ...baseAsset, ...input, asset_id: 'asset-1' }),
    getAsset: async () => assetWithState,
    listAssets: async () => ({ rows: [assetWithState], next_cursor: null }),
    mergeAssets: async (input) => ({
      ...baseAsset,
      asset_id: input.losing_asset_id,
      active: false,
      merged_into_id: input.winning_asset_id,
    }),
    birth: async () => ({ ...movementRow, state_code: 110, state_alias: 'Available' }),
    issue: async () => movementRow,
    returnAsset: async () => ({ ...movementRow, state_code: 190, state_alias: 'Pending Inspection' }),
    loan: async () => movementRow,
    applyMovement: async () => movementRow,
    ...overrides,
  };
}

function appWith(deps: AssetRouteDeps) {
  const app = Fastify({ logger: false });
  registerAssetRoutes(app, deps);
  return app;
}

describe('asset routes', () => {
  it('registers an asset with birth provenance through injected deps', async () => {
    let seen: unknown;
    const app = appWith(
      makeDeps({
        registerAsset: async (input) => {
          seen = input;
          return { ...baseAsset, ...input, asset_id: 'asset-new' };
        },
      }),
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/assets',
      payload: {
        asset_class_code: 10,
        person_issuable: true,
        location_bound: false,
        data_bearing: true,
        vendor_or_seller: 'Apple',
        invoice_number: 'INV-9',
        po_reference: 'PO-9',
        purchase_date: '2026-02-01',
        serial_number: null,
      },
    });

    expect(res.statusCode).toBe(201);
    expect(seen).toMatchObject({
      vendor_or_seller: 'Apple',
      invoice_number: 'INV-9',
      po_reference: 'PO-9',
      purchase_date: '2026-02-01',
    });
    expect(res.json().asset_id).toBe('asset-new');
  });

  it('maps DuplicateNormalisedSerialError to 409 with the class name', async () => {
    const app = appWith(
      makeDeps({
        registerAsset: async () => {
          throw new DuplicateNormalisedSerialError('SN001');
        },
      }),
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/assets',
      payload: {
        asset_class_code: 10,
        person_issuable: true,
        location_bound: false,
        data_bearing: true,
        serial_number: 'SN-001',
      },
    });

    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('DuplicateNormalisedSerialError');
  });

  it('gets an asset by id', async () => {
    let ref: unknown;
    const app = appWith(
      makeDeps({
        getAsset: async (input) => {
          ref = input;
          return assetWithState;
        },
      }),
    );

    const res = await app.inject({ method: 'GET', url: '/api/assets/asset-1' });

    expect(res.statusCode).toBe(200);
    expect(ref).toEqual({ asset_id: 'asset-1' });
    expect(res.json().state_code).toBe(110);
  });

  it('gets an asset by serial', async () => {
    let ref: unknown;
    const app = appWith(
      makeDeps({
        getAsset: async (input) => {
          ref = input;
          return assetWithState;
        },
      }),
    );

    const res = await app.inject({ method: 'GET', url: '/api/assets/by-serial/SN-001' });

    expect(res.statusCode).toBe(200);
    expect(ref).toEqual({ raw_serial: 'SN-001' });
  });

  it('returns 404 when the asset is missing', async () => {
    const app = appWith(makeDeps({ getAsset: async () => null }));
    const res = await app.inject({ method: 'GET', url: '/api/assets/missing' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: 'not_found' });
  });

  // Probe C-route-1 (2026-08-25): flipping the refusal 409 to 418 survived this
  // suite -- the mapping existed with no test on it. A database refusal must
  // surface as 409 carrying the error's own name.
  it('maps a custody refusal to 409 with the error name', async () => {
    class IllegalTransitionRefusedError extends Error {
      constructor() { super('IllegalTransitionRefusedError'); this.name = 'IllegalTransitionRefusedError'; }
    }
    const app = appWith(
      makeDeps({
        issue: async () => { throw new IllegalTransitionRefusedError(); },
      }),
    );
    const res = await app.inject({
      method: 'POST',
      url: '/api/assets/asset-1/movements',
      payload: {
        kind: 'issue',
        from_state_code: 110,
        action_code: 10,
        custodian_kind_code: 10,
        custodian_person_id: 'EMP-2',
        custodian_location_id: null,
        origin_system_code: 10,
        movement_kind_code: 10,
        event_at: new Date().toISOString(),
      },
      headers: { authorization: 'Bearer t' },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('IllegalTransitionRefusedError');
  });

  it('issues a custody move with actor = resolved person_id', async () => {
    const box: { seen: IssueInput | null } = { seen: null };
    const app = appWith(
      makeDeps({
        issue: async (input) => {
          box.seen = input;
          return movementRow;
        },
      }),
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/assets/asset-1/movements',
      payload: {
        kind: 'issue',
        from_state_code: 110,
        action_code: 10,
        custodian_kind_code: 10,
        custodian_person_id: 'EMP-2',
        custodian_location_id: null,
        origin_system_code: 10,
        movement_kind_code: 10,
        event_at: '2026-08-20T04:00:00.000Z',
      },
    });

    expect(res.statusCode).toBe(201);
    expect(box.seen?.actor_id).toBe('EMP-1');
    expect(box.seen?.actor_kind_code).toBe(10);
    expect(box.seen?.asset_id).toBe('asset-1');
    expect(box.seen?.event_at).toEqual(new Date('2026-08-20T04:00:00.000Z'));
    expect(res.json().movement_id).toBe('movement-2');
  });

  it('ignores a caller-supplied actor kind and uses the authenticated human kind', async () => {
    const box: { seen: IssueInput | null } = { seen: null };
    const app = appWith(
      makeDeps({
        issue: async (input) => {
          box.seen = input;
          return movementRow;
        },
      }),
    );
    const res = await app.inject({
      method: 'POST',
      url: '/api/assets/asset-1/movements',
      payload: {
        kind: 'issue',
        from_state_code: 110,
        action_code: 10,
        custodian_kind_code: 10,
        custodian_person_id: 'EMP-2',
        actor_kind_code: 20,
        origin_system_code: 10,
        movement_kind_code: 10,
        event_at: '2026-08-20T04:00:00.000Z',
      },
    });

    expect(res.statusCode).toBe(201);
    expect(box.seen?.actor_kind_code).toBe(10);
  });

  it('dispatches birth / return / loan / apply kinds', async () => {
    const calls: string[] = [];
    const app = appWith(
      makeDeps({
        birth: async (input: BirthInput) => {
          calls.push(`birth:${input.actor_id}`);
          return { ...movementRow, state_code: 110 };
        },
        returnAsset: async (input: ReturnInput) => {
          calls.push(`return:${input.actor_id}`);
          return { ...movementRow, state_code: 190 };
        },
        loan: async (input: LoanInput) => {
          calls.push(`loan:${input.actor_id}`);
          return movementRow;
        },
        applyMovement: async (input: ApplyMovementInput) => {
          calls.push(`apply:${input.to_state_code}:${input.actor_id}`);
          return movementRow;
        },
      }),
    );

    const base = {
      action_code: 10,
      custodian_kind_code: 10 as const,
      custodian_person_id: 'EMP-2',
      custodian_location_id: null,
      origin_system_code: 10,
      movement_kind_code: 10,
      event_at: '2026-08-20T04:00:00.000Z',
    };

    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/assets/asset-1/movements',
          payload: { kind: 'birth', ...base },
        })
      ).statusCode,
    ).toBe(201);

    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/assets/asset-1/movements',
          payload: { kind: 'return', from_state_code: 120, ...base },
        })
      ).statusCode,
    ).toBe(201);

    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/assets/asset-1/movements',
          payload: {
            kind: 'loan',
            from_state_code: 140,
            action_code: 10,
            custodian_person_id: 'EMP-2',
            origin_system_code: 10,
            event_at: '2026-08-20T04:00:00.000Z',
            loaner_return_by: '2026-09-03',
          },
        })
      ).statusCode,
    ).toBe(201);

    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/assets/asset-1/movements',
          payload: { kind: 'apply', from_state_code: 110, to_state_code: 120, ...base },
        })
      ).statusCode,
    ).toBe(201);

    expect(calls).toEqual(['birth:EMP-1', 'return:EMP-1', 'loan:EMP-1', 'apply:120:EMP-1']);
  });

  it('maps IllegalTransitionRefusedError to 409 with the error name', async () => {
    const app = appWith(
      makeDeps({
        issue: async () => {
          throw new IllegalTransitionRefusedError();
        },
      }),
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/assets/asset-1/movements',
      payload: {
        kind: 'issue',
        from_state_code: 110,
        action_code: 10,
        custodian_kind_code: 10,
        custodian_person_id: 'EMP-2',
        origin_system_code: 10,
        movement_kind_code: 10,
        event_at: '2026-08-20T04:00:00.000Z',
      },
    });

    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('IllegalTransitionRefusedError');
    expect(res.json().message).toContain('no matching state_transition row');
  });

  it('maps EventAtMissingRefusedError to 422', async () => {
    const app = appWith(
      makeDeps({
        applyMovement: async () => {
          throw new EventAtMissingRefusedError();
        },
      }),
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/assets/asset-1/movements',
      payload: {
        kind: 'apply',
        from_state_code: 110,
        to_state_code: 120,
        action_code: 10,
        custodian_kind_code: 10,
        custodian_person_id: 'EMP-2',
        origin_system_code: 10,
        movement_kind_code: 10,
      },
    });

    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('EventAtMissingRefusedError');
  });

  it('parses *_paise strings in attribute_delta to bigint; 400 on non-integer', async () => {
    let delta: unknown;
    const app = appWith(
      makeDeps({
        applyMovement: async (input) => {
          delta = input.attribute_delta;
          return movementRow;
        },
      }),
    );

    const ok = await app.inject({
      method: 'POST',
      url: '/api/assets/asset-1/movements',
      payload: {
        kind: 'apply',
        from_state_code: 110,
        to_state_code: 120,
        action_code: 10,
        custodian_kind_code: 10,
        custodian_person_id: 'EMP-2',
        origin_system_code: 10,
        movement_kind_code: 10,
        event_at: '2026-08-20T04:00:00.000Z',
        attribute_delta: { repair_cost_paise: '90071992547409930000', note: 'ok' },
      },
    });
    expect(ok.statusCode).toBe(201);
    expect(delta).toEqual({ repair_cost_paise: 90071992547409930000n, note: 'ok' });

    const bad = await app.inject({
      method: 'POST',
      url: '/api/assets/asset-1/movements',
      payload: {
        kind: 'apply',
        from_state_code: 110,
        to_state_code: 120,
        action_code: 10,
        custodian_kind_code: 10,
        custodian_person_id: 'EMP-2',
        origin_system_code: 10,
        movement_kind_code: 10,
        event_at: '2026-08-20T04:00:00.000Z',
        attribute_delta: { repair_cost_paise: '12.34' },
      },
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().message).toContain('repair_cost_paise must be an integer paise string');
  });

  it('merges with actor_id = resolved person_id', async () => {
    let seenActor: string | null = null;
    const app = appWith(
      makeDeps({
        mergeAssets: async (input) => {
          seenActor = input.actor_id;
          return { ...baseAsset, asset_id: input.losing_asset_id, active: false, merged_into_id: input.winning_asset_id };
        },
      }),
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/assets/merge',
      payload: {
        losing_asset_id: 'asset-a',
        winning_asset_id: 'asset-b',
        reason: 'duplicate serial after intake',
        merged_at: '2026-08-25T10:00:00.000Z',
      },
    });

    expect(res.statusCode).toBe(200);
    expect(seenActor).toBe('EMP-1');
    expect(res.json().merged_into_id).toBe('asset-b');
  });

  it('maps MergeSelfRefusedError to 409', async () => {
    const app = appWith(
      makeDeps({
        mergeAssets: async () => {
          throw new MergeSelfRefusedError();
        },
      }),
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/assets/merge',
      payload: {
        losing_asset_id: 'asset-a',
        winning_asset_id: 'asset-a',
        reason: 'self',
        merged_at: '2026-08-25T10:00:00.000Z',
      },
    });

    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('MergeSelfRefusedError');
  });

  it('maps NEEDS_LIVE_WIRE from resolvePerson to 501 with the marker', async () => {
    const app = appWith(
      makeDeps({
        resolvePerson: async () => {
          throw new NeedsLiveWireError('SSO OAuth is not wired');
        },
      }),
    );

    const res = await app.inject({ method: 'GET', url: '/api/assets/asset-1' });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE: SSO OAuth is not wired');
  });

  it('maps other auth failures to 401', async () => {
    const app = appWith(
      makeDeps({
        resolvePerson: async () => {
          throw new Error('token expired');
        },
      }),
    );

    const res = await app.inject({ method: 'GET', url: '/api/assets/asset-1' });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'unauthenticated' });
  });

  it('hides unknown errors with 500 and no leakage', async () => {
    const app = appWith(
      makeDeps({
        getAsset: async () => {
          throw new Error('secret db connection string');
        },
      }),
    );

    const res = await app.inject({ method: 'GET', url: '/api/assets/asset-1' });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: 'internal_server_error' });
  });

  it('does not mistake an unknown custom-named error for a contract refusal', async () => {
    class UnexpectedAdapterError extends Error {
      override name = 'UnexpectedAdapterError';
    }
    const app = appWith(
      makeDeps({
        getAsset: async () => {
          throw new UnexpectedAdapterError('secret adapter detail');
        },
      }),
    );

    const res = await app.inject({ method: 'GET', url: '/api/assets/asset-1' });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: 'internal_server_error' });
  });
});

describe('GET /api/assets', () => {
  it('preserves a bounded literal search alongside class/state and refuses malformed searches', async () => {
    let query: unknown;
    const app = appWith(makeDeps({ listAssets: async q => { query = q; return { rows: [], next_cursor: null }; } }));
    try {
      expect((await app.inject('/api/assets?q=%20TAG%25_%20&state_code=110')).statusCode).toBe(200);
      expect(query).toEqual({ limit: 50, q: 'TAG%_', state_code: 110 });
      for (const value of ['', '  ', 'a'.repeat(201), '\u0000', 'line\nbreak']) {
        expect((await app.inject('/api/assets?q=' + encodeURIComponent(value))).statusCode).toBe(400);
      }
      expect((await app.inject('/api/assets?q=one&q=two')).statusCode).toBe(400);
    } finally { await app.close(); }
  });
  it('passes supported filters and returns rows without fabricated totals', async () => {
    let query: unknown;
    const app = appWith(makeDeps({ listAssets: async (q) => { query = q; return { rows: [assetWithState], next_cursor: null }; } }));
    const response = await app.inject('/api/assets?limit=2&asset_class_code=10&state_code=110');
    expect(response.statusCode).toBe(200);
    expect(query).toEqual({ limit: 2, asset_class_code: 10, state_code: 110 });
    expect(Object.keys(response.json()).sort()).toEqual(['next_cursor', 'rows']);
    await app.close();
  });
  it('passes recorded-evidence filters without coercing unknown values', async () => {
    let query: unknown;
    const app = appWith(makeDeps({ listAssets: async q => { query = q; return { rows: [], next_cursor: null }; } }));
    try {
      expect((await app.inject('/api/assets?purchase_year=unknown&configuration=recorded&holder_kind=person&inspection=missing&scan=recorded&verified_custody=false')).statusCode).toBe(200);
      expect(query).toEqual({ limit: 50, purchase_year: 'unknown', configuration: 'recorded', holder_kind: 'person', inspection: 'missing', scan: 'recorded', verified_custody: false });
      expect((await app.inject('/api/assets?custody_state_missing=true')).statusCode).toBe(200);
      expect(query).toEqual({ limit: 50, custody_state_missing: true });
      for (const bad of ['scan=yes', 'holder_kind=all', 'inspection=good', 'purchase_year=26', 'verified_custody=0', 'custody_state_missing=0', 'location_id=guess']) {
        expect((await app.inject('/api/assets?' + bad)).statusCode).toBe(400);
      }
    } finally { await app.close(); }
  });
  it('preserves and deduplicates repeated filter values, refusing any invalid member or oversized field', async () => {
    let query: unknown;
    let reads = 0;
    const app = appWith(makeDeps({ listAssets: async q => { reads++; query = q; return { rows: [], next_cursor: null }; } }));
    try {
      const filters = {
        asset_class_code: ['10', '20', '10'], state_code: ['110', '120'], purchase_year: ['2026', 'unknown'],
        configuration: ['recorded', 'missing'], holder_kind: ['person', 'location', 'unrecorded'],
        inspection: ['recorded', 'missing'], scan: ['recorded', 'missing'],
        verified_custody: ['true', 'false'], custody_state_missing: ['true', 'false'],
      };
      const params = new URLSearchParams();
      for (const [key, values] of Object.entries(filters)) for (const value of values) params.append(key, value);
      expect((await app.inject('/api/assets?' + params)).statusCode).toBe(200);
      expect(query).toEqual({ limit: 50, ...filters, asset_class_code: [10, 20], state_code: [110, 120],
        verified_custody: [true, false], custody_state_missing: [true, false] });
      for (const [key, values] of Object.entries(filters)) {
        for (const bad of ['', 'invalid']) {
          expect((await app.inject(`/api/assets?${key}=${values[0]}&${key}=${bad}`)).statusCode).toBe(400);
        }
        expect((await app.inject('/api/assets?' + Array(33).fill(`${key}=${values[0]}`).join('&'))).statusCode).toBe(400);
      }
      expect(reads).toBe(1);
    } finally { await app.close(); }
  });
  it.each(['after=bad', 'limit=0', 'limit=101', 'limit=1.5', 'limit=2&limit=3', 'city=BLR', 'office_city=BLR', 'state_code=available', 'state_code=999', 'asset_class_code=32768'])('refuses invalid query %s before reading', async (query) => {
    let reads = 0;
    const app = appWith(makeDeps({ listAssets: async () => { reads++; return { rows: [], next_cursor: null }; } }));
    expect((await app.inject('/api/assets?' + query)).statusCode).toBe(400);
    expect(reads).toBe(0); await app.close();
  });
  it('refuses unauthenticated reads before list DB work', async () => {
    let reads = 0;
    const app = appWith(makeDeps({ resolvePerson: async () => { throw new Error('Unauthenticated'); }, listAssets: async () => { reads++; return { rows: [], next_cursor: null }; } }));
    expect((await app.inject('/api/assets')).statusCode).toBe(401);
    expect(reads).toBe(0); await app.close();
  });
});

describe('asset list in composed app', () => {
  it('does not silently drop unsupported filters through Fastify', async () => {
    let reads = 0;
    const db: DbHandle = { query: async () => { reads++; return { rows: [], rowCount: 0 }; }, transaction: async (fn) => fn(db), end: async () => {} };
    const app = createApp(db, { resolvePerson: async () => 'EMP-1' });
    try {
      for (const query of ['office_city=BLR', 'unknown=value']) {
        expect((await app.inject('/api/assets?' + query)).statusCode).toBe(400);
      }
      expect(reads).toBe(0);
    } finally { await app.close(); }
  });
  it('defaults to fifty rows and forwards a valid UUID cursor', async () => {
    let query: unknown;
    const after = 'AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE';
    const app = appWith(makeDeps({ listAssets: async (q) => { query = q; return { rows: [], next_cursor: null }; } }));
    try {
      expect((await app.inject('/api/assets?after=' + after)).statusCode).toBe(200);
      expect(query).toEqual({ limit: 50, after });
    } finally { await app.close(); }
  });
});

describe('complete asset movement history', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  it('keeps corrections, attribute-only rows and unknown event dates in adapter order', async () => {
    const movements = [
      { movement_id: 'original', asset_id: id, event_at: '2026-09-01T00:00:00.000Z', corrects_movement_id: null },
      { movement_id: 'correction', asset_id: id, event_at: '2026-09-02T00:00:00.000Z', corrects_movement_id: 'original', attribute_delta: { model: 'corrected' } },
      { movement_id: 'import', asset_id: id, event_at: null, origin_system_code: 40 },
    ];
    const app = appWith(makeDeps({ getAssetMovements: async assetId => { expect(assetId).toBe(id); return movements; } }));
    try {
      const response = await app.inject({ method: 'GET', url: `/api/assets/${id}/movements` });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ asset_id: id, movements });
    } finally { await app.close(); }
  });
  it.each([
    ['absent asset', { getAsset: async () => null }, id, 404],
    ['invalid ID', {}, 'invalid', 400],
    ['unauthenticated', { resolvePerson: async () => { throw new Error('no session'); } }, id, 401],
  ] as const)('refuses %s without reading history', async (_name, overrides, assetId, status) => {
    const app = appWith(makeDeps({ ...overrides, getAssetMovements: async () => { throw new Error('unexpected history read'); } }));
    try { expect((await app.inject({ method: 'GET', url: `/api/assets/${assetId}/movements` })).statusCode).toBe(status); }
    finally { await app.close(); }
  });
  it('distinguishes empty history from unavailable or failed reads', async () => {
    for (const [read, status, body] of [
      [async () => [], 200, { asset_id: id, movements: [] }],
      [undefined, 503, { error: 'movements_unavailable' }],
      [async () => { throw new Error('database failed'); }, 500, { error: 'internal_server_error' }],
    ] as const) {
      const app = appWith(makeDeps({ getAssetMovements: read }));
      try { const response = await app.inject({ method: 'GET', url: `/api/assets/${id}/movements` });
        expect(response.statusCode).toBe(status); expect(response.json()).toEqual(body);
      } finally { await app.close(); }
    }
  });
});
