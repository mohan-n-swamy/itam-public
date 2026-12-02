import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import type { DbHandle, Queryable } from '../../db/pool.js';
import { createEstatePortal, EstateRefusedError } from '../../services/estate-portal.js';
import { parseReconciliationCommand, ReconciliationRefusedError } from '../../services/reconciliation-portal.js';
import { registerReconciliationRoutes, type ReconciliationRouteDeps } from '../routes/reconciliation-routes.js';
import { CycleAlreadyClosedError, CycleNotFoundError, InvalidCycleWindowError, ObservationConflictError,
  SerialNotNormalisedError } from '../../services/reconciliation.js';

// Fake session row the portal's authorization read returns; roles are the live
// authorization copy the service re-reads, never client-supplied.
type Session = { status: string; not_exited: boolean; feed_fresh: boolean; roles: number[] };
const active = (roles: number[]): Session => ({ status: 'active', not_exited: true, feed_fresh: true, roles });
const AT = '2026-09-07T00:00:00.000000Z';
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function personItem(n: number) {
  return { person_id: `p${String(n).padStart(4, '0')}`, employee_id: `HR-${n}`, name: `Employee ${n}`,
    company_email: null, status: 'active', department: null, designation: null, city: null,
    date_of_joining: null, date_of_exit: null };
}

function fakeDb(session: Session, captured: string[], peopleCount = 0) {
  const keys = Array.from({ length: peopleCount }, (_, i) => `p${String(i + 1).padStart(4, '0')}`);
  const tx: Queryable = { query: vi.fn(async (sql: string, values: unknown[] = []) => {
    captured.push(sql);
    if (sql.startsWith('SET TRANSACTION')) return { rows: [] };
    if (sql.includes('FROM itam.people_employee p LEFT JOIN itam.sync_state')) {
      return { rows: session.status === 'missing' ? [] : [{ status: session.status, date_of_exit: null, computed_at: AT,
        people_feed_as_of: AT, feed_fresh: session.feed_fresh, roles: session.roles, not_exited: session.not_exited }] };
    }
    if (sql.includes('FROM itam.people_employee p WHERE p.person_id=$1')) {
      return { rows: [{ hrms_employee_id: 'HR-1', unique_id: true }] };
    }
    if (sql.includes('WITH entries AS')) {
      const after = values.at(-2) as string | null; const limitPlus = values.at(-1) as number;
      let start = 0;
      if (after !== null) { start = keys.indexOf(after) + 1; if (start === 0) throw new Error('cursor key outside the fixture'); }
      const slice = keys.slice(start, start + limitPlus);
      return { rows: [{ total: keys.length, results: slice.map(key => ({ key, item: personItem(Number(key.slice(1))) })) }] };
    }
    if (sql.includes('GROUP BY a.asset_class_code,c.state_code')) {
      return { rows: [{ asset_class_code: 10, state_code: null, verified_custody: false, count: 2 }] };
    }
    if (sql.includes('GROUP BY a.asset_class_code,a.cpu,a.ram,a.disk,a.os')) {
      return { rows: [{ asset_class_code: 10, cpu: 'Intel Core i5', ram: '8 GB', disk: '256 GB', os: 'Windows 11', count: 2 }] };
    }
    if (sql.includes('GROUP BY custody_kind,l.name,l.city')) {
      return { rows: [{ custody_kind: 'location', location_name: 'Central Lab 1', city: 'Bangalore', count: 2 }] };
    }
    if (sql.includes('FROM itam.people_employee GROUP BY status')) return { rows: [{ status: 'active', count: 3 }] };
    if (sql.includes('FROM itam.request r')) return { rows: [] };
    if (sql.includes('FROM itam.asset_import_row i')) {
      return { rows: [{ source_rows: 4, linked_rows: 3, linked_assets: 2, flagged_rows: 1 }] };
    }
    throw new Error(`unstubbed SQL: ${sql.slice(0, 120)}`);
  }) } as unknown as Queryable;
  return { db: { transaction: async <T>(fn: (t: Queryable) => Promise<T>) => fn(tx), query: vi.fn(), end: vi.fn() } as unknown as DbHandle, tx };
}

describe('kimi-estate: estate portal authorization against the live HR copy', () => {
  it('lets an employee read only their own holdings, never the directory', async () => {
    const captured: string[] = [];
    const portal = createEstatePortal(fakeDb(active([]), captured).db);
    await expect(portal.people({}, 'employee-1')).rejects.toMatchObject({ name: 'EstateAccessRefusedError', statusCode: 403 });
    expect(captured.some(sql => sql.includes('WITH entries AS'))).toBe(false);
    const own = await portal.holdings('employee-1', {}, 'employee-1');
    expect(own.source_assignment_match).toBe('exact_employee_id');
    expect(captured.join('\n')).not.toContain('source_reconciliation_confirmation');
    await expect(portal.holdings('employee-2', {}, 'employee-1')).rejects.toMatchObject({ name: 'EstateAccessRefusedError', statusCode: 403 });
    await expect(portal.audit({}, 'employee-1')).rejects.toMatchObject({ statusCode: 403 });
  });

  it('scopes Finance to the portfolio and Security/IT to organizational reads', async () => {
    const financeSql: string[] = [];
    const finance = createEstatePortal(fakeDb(active([40]), financeSql).db);
    await expect(finance.people({}, 'fin-1')).rejects.toMatchObject({ statusCode: 403 });
    await expect(finance.audit({}, 'fin-1')).rejects.toMatchObject({ statusCode: 403 });
    const summary = await finance.summary({}, 'fin-1');
    expect(summary.active_registered_assets).toBe(2);
    expect(summary.configuration_breakdown).toEqual([
      { asset_class_code: 10, cpu: 'Intel Core i5', ram: '8 GB', disk: '256 GB', os: 'Windows 11', count: 2 },
    ]);
    expect(summary.custody_breakdown).toEqual([
      { custody_kind: 'location', location_name: 'Central Lab 1', city: 'Bangalore', count: 2 },
    ]);
    // Imported identities count without a separate operator confirmation;
    // accepting source data does not turn it into observed physical custody.
    expect(summary.unverified_custody_assets).toBe(2);
    expect(summary.verified_custody_assets).toBe(0);
    expect(financeSql.join('\n')).not.toContain('source_reconciliation_confirmation');
    const summarySql = financeSql.find(sql => sql.includes('GROUP BY a.asset_class_code'))!;
    // Cancelled provisional identities never reach portfolio counts.
    expect(summarySql).toContain('procurement_cancellation');
    expect(summarySql).toContain('origin_system_code');
    const security = createEstatePortal(fakeDb(active([50]), []).db);
    await security.people({}, 'sec-1');
    await security.audit({}, 'sec-1');
    await expect(security.summary({}, 'sec-1')).resolves.toBeTruthy();
  });

  it('allows active admin organizational reads and full operational audit', async () => {
    const { db, tx } = fakeDb(active([70]), []);
    const portal = createEstatePortal(db);
    await portal.people({}, 'admin-1');
    await portal.holdings('employee-2', {}, 'admin-1');
    await portal.summary({}, 'admin-1');
    await portal.audit({}, 'admin-1');
    const auditCall = vi.mocked(tx.query).mock.calls.find(([sql]) => String(sql).includes('FROM itam.audit_event e'))!;
    expect(auditCall[1]![4]).toBe(false);
    for (const session of [active([]), { ...active([70]), feed_fresh: false }, { ...active([70]), not_exited: false }]) {
      await expect(createEstatePortal(fakeDb(session, []).db).people({}, 'admin-1')).rejects.toMatchObject({ statusCode: 403 });
    }
  });

  it('refuses every scope when the people feed is stale or the actor left', async () => {
    const staleDb = fakeDb({ status: 'active', not_exited: true, feed_fresh: false, roles: [10, 50] }, []);
    const stalePortal = createEstatePortal(staleDb.db);
    await expect(stalePortal.people({}, 'it-1')).rejects.toMatchObject({ name: 'EstatePeopleFeedRefusedError', statusCode: 403 });
    await expect(stalePortal.summary({}, 'it-1')).rejects.toMatchObject({ name: 'EstatePeopleFeedRefusedError', statusCode: 403 });
    const exited = createEstatePortal(fakeDb({ status: 'active', not_exited: false, feed_fresh: true, roles: [10] }, []).db);
    await expect(exited.people({}, 'it-1')).rejects.toMatchObject({ name: 'EstateAccessRefusedError', statusCode: 403 });
  });

  it('pages the drilldown with a real cursor contract', async () => {
    const portal = createEstatePortal(fakeDb(active([10]), [], 26).db);
    const first = await portal.people({ limit: '25' }, 'it-1');
    expect(first.items).toHaveLength(25); expect(first.total).toBe(26);
    expect(first.next_cursor).not.toBeNull();
    const second = await portal.people({ limit: '25', after: first.next_cursor! }, 'it-1');
    expect(second.items).toHaveLength(1); expect(second.next_cursor).toBeNull();
    expect(second.items[0]).toMatchObject({ person_id: 'p0026' });
  });

  it('marks ledger-only and workbook-only custody as unverified in the SQL contract', async () => {
    const captured: string[] = [];
    const portal = createEstatePortal(fakeDb(active([10]), captured).db);
    await portal.holdings('employee-1', {}, 'employee-1');
    const holdingsSql = captured.find(sql => sql.includes('WITH entries AS'))!;
    expect(holdingsSql).toContain('origin_system_code <> 40');
    expect(holdingsSql).toContain('m.event_at IS NOT NULL');
  });

  it('exposes source rows in stable sheet/row order for ItOpsLead review', async () => {
    const captured: string[] = [];
    const portal = createEstatePortal(fakeDb(active([70]), captured).db);
    await portal.reconciliation({ limit: '25' }, 'sysadmin-1');
    const sql = captured.find(statement => statement.includes('FROM itam.legacy_import_staging s'))!;
    expect(sql).toContain("s.sheet_tab || ':' || lpad(s.sheet_row_number::text, 10, '0')");
    expect(sql).toContain("s.row_payload->>11");
    expect(sql).toContain("s.row_payload->>15");
    expect(sql).toContain("s.row_payload->>16");
    expect(sql).toContain("s.row_payload->>12");
    expect(sql).toContain("s.status_raw");
    expect(sql).toContain("s.site_raw");
  });
});

describe('kimi-estate: reconciliation command boundary', () => {
  const open = () => ({ operation: 'open', idempotency_key: randomUUID(), reason: 'Quarterly drive',
    site_ids: [uid(1)], asset_ids: [uid(2), uid(3)], scanner_person_ids: ['it-1'],
    window_start: '2026-01-01T09:00:00+05:30', window_end: '2026-01-31T18:30:00+05:30' });

  it('accepts an India Jan 1 window and normalises instants', () => {
    const command = parseReconciliationCommand(open());
    expect(command.operation).toBe('open');
    if (command.operation !== 'open') throw new Error('unreachable');
    expect(command.window_start).toBe('2026-01-01T03:30:00.000Z');
    expect(command.window_end).toBe('2026-01-31T13:00:00.000Z');
  });

  it.each([
    [{ ...open(), window_start: '2026-02-30T09:00:00Z' }, 'invalid calendar date'],
    [{ ...open(), window_end: '2026-01-01T09:00:00+05:30' }, 'window not after start'],
    [{ ...open(), actor_person_id: 'forged' }, 'extra forged key'],
    [{ ...open(), site_ids: [] }, 'empty sites'],
    [{ ...open(), site_ids: [uid(1), uid(1)] }, 'duplicate sites'],
    [{ operation: 'scan', idempotency_key: randomUUID(), reason: 'Scan', cycle_id: uid(4), location_id: uid(1),
      serial_number: 'SN-1', custodian_person_id: null, observed_at: '2026-01-02T10:00:00+05:30',
      physically_present: true, custodian_checked: false }, 'custodian not checked'],
  ] as const)('refuses %s', (input, _why) => {
    expect(() => parseReconciliationCommand(input)).toThrowError(ReconciliationRefusedError);
  });

  it('requires explicit physical confirmation fields for a scan', () => {
    const scan = { operation: 'scan', idempotency_key: randomUUID(), reason: 'Floor walk', cycle_id: uid(4),
      location_id: uid(1), serial_number: 'sn-42 ', custodian_person_id: null, observed_at: '2026-01-02T10:00:00+05:30',
      physically_present: true, custodian_checked: true };
    const command = parseReconciliationCommand(scan);
    if (command.operation !== 'scan') throw new Error('unreachable');
    expect(command.serial_number).toBe('SN42');
    expect(command.custodian_person_id).toBeNull();
  });
});

describe('kimi-estate: reconciliation HTTP refusal mapping', () => {
  function server(error: unknown) {
    const app = Fastify();
    const deps: ReconciliationRouteDeps = { resolvePerson: vi.fn(async () => 'it-1'),
      execute: vi.fn(async () => { throw error; }),
      options: vi.fn(async () => ({ sites: [], scanners: [], allowed_operations: [] })),
      list: vi.fn(async () => ({ rows: [], next_cursor: null })), detail: vi.fn(async () => { throw error; }),
      observations: vi.fn(async () => ({ rows: [], next_cursor: null })) };
    registerReconciliationRoutes(app, deps); return { app, deps };
  }
  const body = () => ({ operation: 'compute', idempotency_key: randomUUID(), cycle_id: randomUUID(), reason: 'Publish drive result' });

  it.each([
    [new CycleNotFoundError('no'), 404, 'CycleNotFoundError'],
    [new CycleAlreadyClosedError('no'), 409, 'CycleAlreadyClosedError'],
    [new ObservationConflictError('no'), 409, 'ObservationConflictError'],
    [new InvalidCycleWindowError('no'), 400, 'InvalidCycleWindowError'],
    [new SerialNotNormalisedError('no'), 400, 'SerialNotNormalisedError'],
    [new ReconciliationRefusedError('ReconciliationCoveragePolicyUnavailable', 422), 422, 'ReconciliationCoveragePolicyUnavailable'],
  ] as const)('maps %s to an actionable refusal', async (error, code, name) => {
    const { app } = server(error);
    try { const response = await app.inject({ method: 'POST', url: '/api/reconciliation/operations', payload: body() });
      expect(response.statusCode).toBe(code); expect(response.json()).toEqual({ error: name }); }
    finally { await app.close(); }
  });

  it('refuses a stale session before any cycle read or write', async () => {
    const { app, deps } = server(new Error('unreachable'));
    vi.mocked(deps.resolvePerson).mockRejectedValue(new Error('private session detail'));
    try {
      expect((await app.inject('/api/reconciliation/cycles')).statusCode).toBe(401);
      expect((await app.inject(`/api/reconciliation/cycles/${randomUUID()}`)).statusCode).toBe(401);
      expect((await app.inject({ method: 'POST', url: '/api/reconciliation/operations', payload: body() })).statusCode).toBe(401);
      expect(deps.list).not.toHaveBeenCalled(); expect(deps.detail).not.toHaveBeenCalled(); expect(deps.execute).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });

  it('returns detail refusals with their own status, not a generic 500', async () => {
    const { app } = server(new CycleNotFoundError('no'));
    try { const response = await app.inject(`/api/reconciliation/cycles/${randomUUID()}`);
      expect(response.statusCode).toBe(404); expect(response.json()).toEqual({ error: 'CycleNotFoundError' }); }
    finally { await app.close(); }
  });
});

describe('kimi-estate: error names stay bounded', () => {
  it('portal input refusals never leak internals', () => {
    expect(() => parseReconciliationCommand({ operation: 'open' })).toThrowError('ReconciliationInputRefused');
    expect(() => parseReconciliationCommand(null)).toThrowError(ReconciliationRefusedError);
    expect(() => parseReconciliationCommand(['open'])).toThrowError(ReconciliationRefusedError);
  });
  it('estate refusals carry only the named error and status', () => {
    const error = new EstateRefusedError('EstateAccessRefusedError', 403);
    expect(error.message).toBe('EstateAccessRefusedError');
    expect(JSON.stringify({ error: error.name })).toBe('{"error":"EstateAccessRefusedError"}');
  });
});
