import { describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import { registerAdminRoutes } from '../../http/routes/admin-routes.js';
import { registerBulkRoutes } from '../../http/routes/bulk-routes.js';
import type { Queryable } from '../../db/pool.js';
import { BlastRadiusBarRefusedError, BulkNaturalKeyRefusedError, validateJob, type BulkJobRow, type BulkOperationContext, type BulkRunnerDb } from '../bulk-runner.js';
import { BULK_BUDGET_REFUSAL, BULK_DOCUMENT_REFUSAL, BULK_INTAKE_MAX_ROWS, bulkProcurementRefusals, createBulkProcurementIntakeOperation } from '../bulk-procurement-intake.js';
import { ProcurementRefusedError } from '../procurement-portal.js';

const ORDER = '11111111-1111-4111-8111-111111111111', SITE = '22222222-2222-4222-8222-222222222222', LINE = '33333333-3333-4333-8333-333333333333';
const DOCUMENT = '44444444-4444-4444-8444-444444444444', ACTOR = 'it-person';
const fields = { cpu: 'c', ram: '16 GB', disk: '512 GB', os: 'o', model: 'm', os_name: null, os_version: null, cpu_family: null, is_intel_mac: null };
let keyCounter = 0;
const key = () => `55555555-5555-4555-8555-${String(++keyCounter).padStart(12, '0')}`;
const receive = (serial: string, rest: Record<string, unknown> = {}) => ({ operation: 'receive', idempotency_key: key(), order_id: ORDER, line_id: LINE,
  serial_number: serial, captured_on: '2026-09-19', observed_at: '2026-09-19T05:00:00.000Z', confirmed_fields: fields, document_id: DOCUMENT,
  location_id: SITE, physically_present: true, ...rest });
const row = (data: Record<string, unknown>) => ({ natural_key_value: String(data.serial_number), data });
const job = (rest: Partial<BulkJobRow> = {}): BulkJobRow => ({ job_id: 'BJ-1', file_digest: 'd', operation_type: 'Asset intake against a PO',
  declared_scope: JSON.stringify({ order_id: ORDER, location_id: SITE }), natural_key_column: 'serial_number', drive_class: null, actor: ACTOR,
  idempotency_key: 'k', created_at: new Date(0), recorded_at: new Date(0), ...rest });

function fixture(options: { quantity?: number; received?: number; replayed?: string[]; order?: boolean; stage?: string } = {}) {
  const statements: string[] = [];
  const tx: Queryable = { query: async (sql: string, values?: readonly unknown[]) => {
    statements.push(sql.trim().split(/\s+/).slice(0, 4).join(' '));
    if (sql.includes('FROM itam.bulk_job_stage_current')) return { rows: [{ stage: options.stage ?? 'dry_run' }], rowCount: 1 };
    if (sql.includes('FROM itam.procurement_operation')) return { rows: options.replayed?.includes(String(values![0])) ? [{}] : [], rowCount: 0 };
    if (sql.includes('FROM itam.procurement_order_line l WHERE')) return { rows: [{ quantity: options.quantity ?? 5, received: options.received ?? 0 }], rowCount: 1 };
    if (sql.includes('FROM itam.procurement_order o WHERE')) return { rows: options.order === false ? [] : [{ order_id: ORDER }], rowCount: 1 };
    if (sql.includes('FROM itam.procurement_provisional')) return { rows: [{ asset_id: 'a1' }, { asset_id: 'a2' }], rowCount: 2 };
    if (sql.includes('clock_timestamp()')) return { rows: [{ now: new Date(0) }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  } } as Queryable;
  const calls: { command: Record<string, unknown>; actor: string }[] = [];
  let failure: Error | null = null;
  const operation = createBulkProcurementIntakeOperation(() => ({ execute: async (command: unknown, actor: string) => {
    calls.push({ command: command as Record<string, unknown>, actor });
    if (failure) throw failure;
    return { procurement_receipt_id: 'receipt', asset_id: 'asset', ownership_mode_code: 10, movement_ids: ['m1', 'm2'], audit_event_id: 'audit' };
  } }));
  const context = (rest: Partial<BulkJobRow> = {}): BulkOperationContext => ({ tx, actor: ACTOR, job: job(rest) });
  return { operation, context, calls, statements, fail: (error: Error | null) => { failure = error; } };
}

describe('bulk PO intake operation', () => {
  it('refuses a scope that is not exactly an order and a site keyed by serial number', async () => {
    const f = fixture();
    await expect(f.operation.scope(f.context())).resolves.toMatchObject({ count: 2, binding: null });
    for (const bad of [{ declared_scope: 'not json' }, { declared_scope: JSON.stringify({ order_id: ORDER }) },
      { declared_scope: JSON.stringify({ order_id: ORDER, location_id: SITE, extra: 1 }) }, { natural_key_column: 'asset_id' }]) {
      await expect(f.operation.scope(f.context(bad))).rejects.toThrow(/order_id and location_id/);
    }
    const missing = fixture({ order: false });
    await expect(missing.operation.scope(missing.context())).rejects.toThrow(BulkNaturalKeyRefusedError);
  });

  it('previews through the single-item command inside a savepoint that is always unwound', async () => {
    const f = fixture(), context = f.context(), data = receive('SERIAL1');
    const diff = await f.operation.preview(context, row(data));
    expect(diff).toMatchObject({ outcome: 'updated', reason: null, before: { received_quantity: 0, quantity: 5 }, after: { received_quantity: 1, serial_number: 'SERIAL1' } });
    // The natural key is the normalised serial, as the single-item path stores it.
    expect((await f.operation.preview(f.context(), row(receive('serial-2')))).outcome).toBe('rejected');
    expect(f.calls).toEqual([{ command: expect.objectContaining({ operation: 'receive', order_id: ORDER }), actor: ACTOR }]);
    const savepoints = f.statements.slice(0, f.statements.findIndex(sql => sql.startsWith('RELEASE')) + 1).filter(sql => /SAVEPOINT/.test(sql));
    expect(savepoints).toEqual(['SAVEPOINT bulk_intake_preview', 'ROLLBACK TO SAVEPOINT bulk_intake_preview', 'RELEASE SAVEPOINT bulk_intake_preview']);
  });

  it('rejects per row, never by throwing: other order or site, key mismatch, malformed payload, domain refusal', async () => {
    const f = fixture(), context = f.context();
    expect((await f.operation.preview(context, row(receive('GOOD')))).outcome).toBe('updated');
    const other = '99999999-9999-4999-8999-999999999999';
    for (const bad of [row(receive('S2', { order_id: other })), row(receive('S3', { location_id: other })),
      { natural_key_value: 'DIFFERENT', data: receive('S4') }, row(receive('S5', { physically_present: false })),
      row({ ...receive('S6'), actor: 'spoofed' }), row(receive('S7', { operation: 'order_approve' }))]) {
      const diff = await f.operation.preview(context, bad);
      expect(diff.outcome).toBe('rejected'); expect(diff.reason).toBeTruthy();
    }
    expect(f.calls).toHaveLength(1);
    f.fail(new ProcurementRefusedError('ProcurementReceiptSeparationRefused', 422));
    expect(await f.operation.preview(context, row(receive('S8')))).toMatchObject({ outcome: 'rejected', reason: 'ProcurementReceiptSeparationRefused' });
    expect(f.statements.filter(sql => sql.startsWith('ROLLBACK TO'))).toHaveLength(2);
  });

  it('unwinds the savepoint and rethrows a failure that is not a domain refusal', async () => {
    const f = fixture(); f.fail(new Error('connection lost'));
    await expect(f.operation.preview(f.context(), row(receive('S1')))).rejects.toThrow('connection lost');
    expect(f.statements.filter(sql => sql.startsWith('ROLLBACK TO'))).toHaveLength(1);
  });

  it('refuses a file that claims more units than the line has left, and a reused idempotency key', async () => {
    const f = fixture({ quantity: 2, received: 1 }), context = f.context(), first = receive('S1');
    expect((await f.operation.preview(context, row(first))).outcome).toBe('updated');
    expect(await f.operation.preview(context, row(receive('S2')))).toMatchObject({ outcome: 'rejected', reason: expect.stringMatching(/claims more units/) });
    expect(await f.operation.preview(context, row({ ...receive('S3'), idempotency_key: first.idempotency_key }))).toMatchObject({ outcome: 'rejected', reason: expect.stringMatching(/idempotency key/) });
    // A new stage call starts a new file view.
    expect((await f.operation.preview(f.context(), row(receive('S4')))).outcome).toBe('updated');
  });

  it('counts no file claim at execute, where a row the runner skips must not starve a confirmed unit', async () => {
    // Quantity 2: A previews updated but the runner skips it (retained outcome was rejected); B and C are confirmed.
    const f = fixture({ quantity: 2, stage: 'execute' }), context = f.context();
    for (const serial of ['A', 'B', 'C']) expect((await f.operation.preview(context, row(receive(serial)))).outcome).toBe('updated');
    // Positive control: the same three rows at dry run still refuse the third.
    const dry = fixture({ quantity: 2 }), dryContext = dry.context();
    for (const serial of ['A', 'B']) expect((await dry.operation.preview(dryContext, row(receive(serial)))).outcome).toBe('updated');
    expect((await dry.operation.preview(dryContext, row(receive('C')))).reason).toMatch(/claims more units/);
  });

  it('refuses the whole stage past the row ceiling that keeps execute inside the advisory lock budget', async () => {
    const f = fixture({ quantity: 10000 }), context = f.context();
    for (let index = 0; index < BULK_INTAKE_MAX_ROWS; index += 1) expect((await f.operation.preview(context, row(receive(`S${index}`)))).outcome).toBe('updated');
    await expect(f.operation.preview(context, row(receive('OVER')))).rejects.toThrow(BulkNaturalKeyRefusedError);
    await expect(f.operation.preview(context, row(receive('OVER2')))).rejects.toThrow(/at most 500 rows/);
  });

  it('reports an exact replay as unchanged and executes with the job actor only', async () => {
    const data = receive('S1'), f = fixture({ replayed: [data.idempotency_key], quantity: 1, received: 1 }), context = f.context();
    expect(await f.operation.preview(context, row(data))).toMatchObject({ outcome: 'unchanged', after: { procurement_receipt_id: 'receipt' } });
    expect(await f.operation.execute(context, row(data))).toEqual({ movement_row_id: 'm1', audit_row_id: 'audit' });
    expect(f.calls.every(call => call.actor === ACTOR)).toBe(true);
    await expect(f.operation.execute(context, row(receive('S2', { order_id: '99999999-9999-4999-8999-999999999999' })))).rejects.toThrow(BulkNaturalKeyRefusedError);
  });

  it('enforces no bar while none is published', async () => {
    const f = fixture();
    await expect(f.operation.assertBar(f.context(), 1, 2)).rejects.toThrow(BlastRadiusBarRefusedError);
    await expect(f.operation.assertBar(f.context(), 1, 2)).rejects.toThrow(/NEEDS_LIVE_WIRE N58/);
  });
});

describe('non-asset procurement templates stay refused with the missing decision named', () => {
  it('names the undecided population for documents and budgets and never borrows the asset denominator', async () => {
    const data = { natural_key_value: 'x', data: {} };
    await expect(bulkProcurementRefusals.validators['Invoice and document attachment']()).rejects.toThrow(BULK_DOCUMENT_REFUSAL);
    await expect(bulkProcurementRefusals.dryRunComputers['Budget lines for a quarter']()).rejects.toThrow(BULK_BUDGET_REFUSAL);
    for (const message of [BULK_DOCUMENT_REFUSAL, BULK_BUDGET_REFUSAL]) {
      // Explicit, never leading: admin-routes answers a leading marker 501.
      expect(message).toMatch(/NEEDS_LIVE_WIRE/); expect(message.startsWith('NEEDS_LIVE_WIRE')).toBe(false);
      expect(message).toMatch(/Missing decisions?: the population and bar/); expect(message).toMatch(/not reinterpreted/);
    }
    expect(BULK_BUDGET_REFUSAL).toMatch(/FinanceLead/);
    // Through the runner: the refusal surfaces before any row outcome is written.
    const written: unknown[] = []; let stage = 'parse';
    const db = { transaction: async (fn: (tx: BulkRunnerDb) => Promise<unknown>) => fn(db), inner: { query: async () => ({ rows: [], rowCount: 0 }) },
      lockJob: async () => {}, assertActorAuthorized: async () => {}, findJob: async () => job({ operation_type: 'Budget lines for a quarter' }),
      findCurrentStage: async () => stage, insertStage: async () => {}, insertRowOutcome: async (r: unknown) => { written.push(r); } } as unknown as BulkRunnerDb;
    await expect(validateJob({ db, validators: bulkProcurementRefusals.validators as never, operations: {} }, { job_id: 'BJ-1', rows: [data], actor: ACTOR }))
      .rejects.toThrow(/Budget lines for a quarter' stays refused/);
    expect(written).toEqual([]);
    // Through the mounted validate route: a 4xx carrying the decision, never a bare 500.
    const server = Fastify();
    registerBulkRoutes(server, { resolvePerson: async () => ACTOR, bulk: {} as never, bulkRunner: { db, validators: bulkProcurementRefusals.validators as never,
      dryRunComputers: bulkProcurementRefusals.dryRunComputers as never, singleItemServices: {}, operations: {} } });
    const response = await server.inject({ method: 'POST', url: '/api/bulk/jobs/BJ-1/validate', payload: { rows: [data] } });
    expect(response.statusCode).toBe(422); expect(response.json().message).toBe(BULK_BUDGET_REFUSAL); await server.close();
    // The dry-run route is mounted by admin-routes, whose error map differs: a validated job reaching the refusing computer is 422 too.
    stage = 'validate';
    const admin = Fastify();
    registerAdminRoutes(admin, { resolvePerson: async () => ACTOR, bulkRunner: { db, validators: bulkProcurementRefusals.validators as never,
      dryRunComputers: bulkProcurementRefusals.dryRunComputers as never, singleItemServices: {}, operations: {} } } as never);
    const dryRun = await admin.inject({ method: 'POST', url: '/api/bulk/jobs/BJ-1/dry-run', payload: { rows: [data], addressed_scope_count: 1 } });
    expect(dryRun.statusCode).toBe(422); expect(dryRun.json()).toEqual({ error: 'RefusedOperationError', message: BULK_BUDGET_REFUSAL }); await admin.close();
  });
});
