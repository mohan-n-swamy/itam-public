import { describe, expect, it } from 'vitest';
import {
  ActorMissingError,
  type AuditDb,
  type AuditEventInsert,
  auditRetention,
  pii,
  recordAuditEvent,
  refuseAuditMutation,
  assertAuditReadScope,
  serializeAuditDelta,
} from '../audit-log.js';

// House fake (substrate.test.ts pattern): rows land in memory, the
// service_identity lookup mirrors the M02 seed and stays extensible by
// "seed row", never a closed set.
function makeDb(seed: Record<string, number> = {
  'hrms-sync': 10,
  'license-engine': 20,
  'reminder-engine': 30,
  'deepseek-triage': 40,
}) {
  const rows: AuditEventInsert[] = [];
  const identities = new Map(Object.entries(seed));
  const db: AuditDb = {
    insertAuditEvent: async (row: AuditEventInsert) => {
      rows.push(row);
    },
    lookupServiceIdentityCode: async (alias: string) => identities.get(alias) ?? null,
  };
  return { db, rows, identities };
}

const NOW = new Date('2026-08-24T04:00:00.000Z');

describe('audit-log service', () => {
  it('inserts one row for a human actor with actor_kind 10 and the person id, never an inferred kind', async () => {
    const { db, rows } = makeDb();
    const eventId = await recordAuditEvent(
      db,
      { kind: 'human', person_id: 'EMP001' },
      10, // action — Issue (M02 seed line 100)
      70, // entity_type — the caller's entity
      '0b6b0e6e-1b1b-4a1a-9a1a-000000000001',
      { before: { cost_centre: 'BLR-01' }, after: { cost_centre: 'BLR-02' } },
      'REQ-2026-00001',
      NOW,
      NOW,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({
      event_id: eventId,
      actor_kind_code: 10,
      actor_person_id: 'EMP001',
      service_identity_code: null,
      action_code: 10,
      entity_type_code: 70,
      entity_id: '0b6b0e6e-1b1b-4a1a-9a1a-000000000001',
      event_at: '2026-08-24T04:00:00.000Z',
      recorded_at: '2026-08-24T04:00:00.000Z',
      request_id: 'REQ-2026-00001',
      delta: '{"before":{"cost_centre":"BLR-01"},"after":{"cost_centre":"BLR-02"}}',
    });
    expect(eventId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('inserts a service actor with actor_kind 20 and the resolved service_identity_code, under the stored spelling', async () => {
    const { db, rows } = makeDb();
    await recordAuditEvent(
      db,
      { kind: 'service', service_identity: 'license-engine' },
      10,
      70,
      '0b6b0e6e-1b1b-4a1a-9a1a-000000000002',
      { before: null, after: { pool: 'free' } },
      undefined,
      NOW,
      NOW,
    );

    expect(rows[0]?.actor_kind_code).toBe(20);
    expect(rows[0]?.service_identity_code).toBe(20); // M02: license-engine = 20
    expect(rows[0]?.actor_person_id).toBeNull();
  });

  it('resolves a service identity added as a new seed row — the set is extensible, never closed', async () => {
    const { db, rows, identities } = makeDb();
    identities.set('bitdefender-reader', 50); // a later seed migration, not a contract break (watchers C2)
    await recordAuditEvent(
      db,
      { kind: 'service', service_identity: 'bitdefender-reader' },
      10,
      70,
      'e1',
      {},
      undefined,
      NOW,
      NOW,
    );
    expect(rows[0]?.service_identity_code).toBe(50);
  });

  it('keeps event_at distinct from recorded_at so a backfill cannot silently reorder history', async () => {
    const { db, rows } = makeDb();
    const eventAt = new Date('2026-04-01T10:30:00.000Z'); // when it actually happened
    const recordedAt = new Date('2026-08-24T04:00:00.000Z'); // when the row landed
    await recordAuditEvent(
      db,
      { kind: 'human', person_id: 'EMP001' },
      10,
      70,
      'e2',
      {},
      undefined,
      eventAt,
      recordedAt,
    );
    expect(rows[0]?.event_at).toBe('2026-04-01T10:30:00.000Z');
    expect(rows[0]?.recorded_at).toBe('2026-08-24T04:00:00.000Z');
  });

  it('redacts typed PII wrappers in toJSON — no email, phone or amount fixture survives serialisation', async () => {
    const { db, rows } = makeDb();
    await recordAuditEvent(
      db,
      { kind: 'human', person_id: 'EMP001' },
      30, // action — Correct references a prior row
      70,
      'e3',
      {
        before: { company_email: pii('staff1@ops.example.org'), phone: pii('+91 98YYY00000') },
        after: { seat_cost_paise: pii(599900n.toString()) },
        corrects_event_id: 'evt-wrong-1',
      },
      undefined,
      NOW,
      NOW,
    );

    const stored = rows[0]?.delta ?? '';
    expect(stored).toContain('[REDACTED]');
    expect(stored).not.toContain('staff1@ops.example.org');
    expect(stored).not.toContain('98YYY00000');
    expect(stored).not.toContain('599900');
    expect(JSON.parse(stored)).toEqual({
      before: { company_email: '[REDACTED]', phone: '[REDACTED]' },
      after: { seat_cost_paise: '[REDACTED]' },
      corrects_event_id: 'evt-wrong-1',
    });
  });

  it('carries export deltas: query scope, row count and format pass the allowlist', () => {
    expect(
      serializeAuditDelta({ query_scope: 'cost_centre=BLR-01', row_count: 42, format: 'csv' }),
    ).toBe('{"query_scope":"cost_centre=BLR-01","row_count":42,"format":"csv"}');
  });

  it('lets an audit-insert failure roll the domain write back — same transaction, by propagation', async () => {
    const committed: string[] = [];
    const failingDb: AuditDb = {
      insertAuditEvent: async () => {
        throw new Error('audit insert failed');
      },
      lookupServiceIdentityCode: async () => null,
    };

    // The caller's transaction shape: domain write then audit emit; a throw
    // from either discards the transaction (watchers.md § 3.6 row 2).
    const tx = async (): Promise<void> => {
      committed.push('domain-write');
      await recordAuditEvent(
        failingDb,
        { kind: 'human', person_id: 'EMP001' },
        10,
        70,
        'e4',
        {},
        undefined,
        NOW,
        NOW,
      );
      committed.push('commit');
    };

    await expect(tx()).rejects.toThrow('audit insert failed');
    expect(committed).toEqual(['domain-write']); // never reached 'commit'
  });

  it('refuses a null actor with ActorMissingError, and never defaults one', async () => {
    const { db, rows } = makeDb();
    await expect(
      recordAuditEvent(db, null, 10, 70, 'e5', {}, undefined, NOW, NOW),
    ).rejects.toThrow(ActorMissingError);
    await expect(
      recordAuditEvent(db, { kind: 'human', person_id: '' }, 10, 70, 'e6', {}, undefined, NOW, NOW),
    ).rejects.toThrow('a null actor is impossible');
    expect(rows).toHaveLength(0);
  });

  it('refuses a service identity absent from the seeded lookup, including the wrong spelling', async () => {
    const { db, rows } = makeDb();
    // 'licence-engine' is the prose spelling; the stored audit string is
    // 'license-engine' (lld.md:182, 22-svc-door.md:120). The miss must refuse.
    await expect(
      recordAuditEvent(
        db,
        { kind: 'service', service_identity: 'licence-engine' },
        10,
        70,
        'e7',
        {},
        undefined,
        NOW,
        NOW,
      ),
    ).rejects.toThrow('not in the seeded service_identity lookup');
    expect(rows).toHaveLength(0);
  });

  it('refuses delta keys outside the serialiser allowlist — a request body is never serialised', async () => {
    const { db, rows } = makeDb();
    await expect(
      recordAuditEvent(
        db,
        { kind: 'human', person_id: 'EMP001' },
        10,
        70,
        'e8',
        { request_body: { email: 'staff1@ops.example.org' } },
        undefined,
        NOW,
        NOW,
      ),
    ).rejects.toThrow("not in the serialiser allowlist");
    expect(rows).toHaveLength(0);
  });

  it('refuses update and delete with the contract wording', () => {
    expect(() => refuseAuditMutation('update')).toThrow('Update refused: audit rows are insert-only.');
    expect(() => refuseAuditMutation('delete')).toThrow('Delete refused: audit rows are insert-only.');
  });

  it('refuses reads beyond scope, employee reads pending N33, and any retention default pending N36', () => {
    expect(assertAuditReadScope).toBeDefined();
    expect(() => assertAuditReadScope('employee')).toThrow(
      'Employee audit read refused unless the permission matrix grants it: N33.',
    );
    expect(() => assertAuditReadScope('team')).toThrow(
      'Read beyond scope refused: deny by default, filtered in data access layer, never in the page component.',
    );
    expect(() => auditRetention()).toThrow(
      'Retention default refused: audit-log retention is NEEDS_LIVE_WIRE / N36.',
    );
    // The two granted scopes pass (watchers.md § 3.7: security/sysadmin org-wide,
    // finance spend attribution) — the value branch, not just the refusals.
    expect(() => assertAuditReadScope('org_wide')).not.toThrow();
    expect(() => assertAuditReadScope('spend_attribution')).not.toThrow();
  });

  it('exposes no UPDATE/DELETE surface at all — the export list is exactly the witness surface', async () => {
    const module = await import('../audit-log.js');
    expect(Object.keys(module).sort()).toEqual([
      'ACTOR_KIND_HUMAN',
      'ACTOR_KIND_SERVICE',
      'ActorMissingError',
      'PiiValue',
      'assertAuditReadScope',
      'auditRetention',
      'pii',
      'recordAuditEvent',
      'refuseAuditMutation',
      'serializeAuditDelta',
    ].sort());
    const mutating = Object.keys(module).filter((key) => /update|delete|upsert|edit/i.test(key));
    expect(mutating).toEqual([]);
  });
});
