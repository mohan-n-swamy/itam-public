import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BulkJobRow, BulkOperationContext, BulkOperationType } from '../bulk-runner.js';

const bar = vi.hoisted(() => ({ value: { bar_percent: 20, status: 'published', policy_version_id: 'policy-1' } as Record<string, unknown> }));
const owning = vi.hoisted(() => ({ software: vi.fn(), session: vi.fn((tx: unknown) => ({ tx })), sponsored: vi.fn(), catalog: vi.fn(), procurement: vi.fn(), approval: vi.fn() }));
vi.mock('../bulk-portal.js', () => ({ readBlastRadiusBar: async () => bar.value }));
vi.mock('../bulk-approval.js', () => ({ assertRetainedBulkApproval: owning.approval }));
vi.mock('../software-portal.js', async original => ({ ...(await original<typeof import('../software-portal.js')>()),
  createSqlSoftwareSession: owning.session, runSoftwareCommand: owning.software }));
vi.mock('../sponsored-portal.js', async original => ({ ...(await original<typeof import('../sponsored-portal.js')>()), executeSponsoredCommand: owning.sponsored }));
vi.mock('../catalog-portal.js', async original => ({ ...(await original<typeof import('../catalog-portal.js')>()), createCatalogPortal: () => ({ execute: owning.catalog }) }));
vi.mock('../procurement-portal.js', async original => ({ ...(await original<typeof import('../procurement-portal.js')>()), createProcurementPortal: () => ({ execute: owning.procurement }) }));

const { createBulkLicensingOperations, BULK_LICENSING_TYPES } = await import('../bulk-licensing.js');
const { SoftwareRefusedError } = await import('../software-portal.js');

const actor = 'it-person', product = 'product-1', key = '11111111-1111-4111-8111-111111111111', request = '22222222-2222-4222-8222-222222222222';
const audit1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', audit2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', audit9 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9';
const assignment: BulkOperationType = 'Seat assignment for a team';
function fixture(type: BulkOperationType, declared_scope: unknown, natural_key_column: string, replayed = false, existing = false) {
  const sql: string[] = [], values: unknown[][] = [];
  const tx = { query: async (text: string, params: unknown[] = []) => { sql.push(text); values.push(params);
    return { rows: text.includes('audit_event') ? (replayed ? [{}] : []) : text.includes('itam.procurement_') ? (existing ? [{}] : [])
      : [{ now: new Date('2026-09-20T00:00:00Z') }] }; } };
  const job = { job_id: 'BJ-1', operation_type: type, declared_scope: JSON.stringify(declared_scope), natural_key_column } as BulkJobRow;
  return { sql, values, context: { tx, actor, job } as unknown as BulkOperationContext };
}
const seatRow = (person = 'person-1', over: Record<string, unknown> = {}) => ({ natural_key_value: person, data: { operation: 'manual_seat_entry',
  idempotency_key: key, product_id: product, person_id: person, request_id: request, vendor_seat_external_id: 'console-1', evidence_ref: 'Synthetic console evidence', ...over } });

beforeEach(() => { Object.values(owning).forEach(mock => mock.mockReset()); owning.session.mockImplementation((tx: unknown) => ({ tx }));
  bar.value = { bar_percent: 20, status: 'published', policy_version_id: 'policy-1' }; });

describe('bulk licensing operations', () => {
  it('wires exactly the five command-backed bulk types', () => {
    expect(BULK_LICENSING_TYPES).toEqual(['Seat assignment for a team', 'Seat reclaim after a restructure', 'Sponsored non-HR people',
      'SKU and catalogue definitions', 'Vendor and contract records']);
    expect(Object.keys(createBulkLicensingOperations())).toEqual(BULK_LICENSING_TYPES);
  });

  it('previews through the owning command inside a rolled-back savepoint with the human actor and no vendor adapter', async () => {
    const { sql, context } = fixture(assignment, { product_id: product }, 'person_id');
    owning.software.mockResolvedValue({ audit_event_id: audit1, vendor_call_outcome: 'pending', event: { event_id: 'never-shown' } });
    const diff = await createBulkLicensingOperations()[assignment]!.preview(context, seatRow());
    expect(diff.outcome).toBe('updated');
    expect(diff.after).toMatchObject({ result: { vendor_call_outcome: 'pending' }, requested: { operation: 'manual_seat_entry', person_id: 'person-1' } });
    expect(JSON.stringify(diff.after)).not.toContain('never-shown');
    expect(String((diff.after as Record<string, unknown>).bulk_population)).toMatch(/NEEDS_DECISION/);
    expect(owning.session).toHaveBeenCalledWith(context.tx);
    expect(owning.software).toHaveBeenCalledWith({ tx: context.tx }, seatRow().data, actor);
    expect(sql.filter(text => text.includes('SAVEPOINT'))).toEqual(['SAVEPOINT bulk_preview', 'ROLLBACK TO SAVEPOINT bulk_preview; RELEASE SAVEPOINT bulk_preview']);
  });

  it('turns an owning refusal into a per-row rejection and rolls back; other failures propagate after rollback', async () => {
    const { sql, context } = fixture(assignment, { product_id: product }, 'person_id'), operation = createBulkLicensingOperations()[assignment]!;
    owning.software.mockResolvedValue({ audit_event_id: audit1 });
    expect((await operation.preview(context, seatRow())).outcome).toBe('updated');
    owning.software.mockRejectedValue(new SoftwareRefusedError('NoApprovedRequestError', 422, 'no approved request_id'));
    expect(await operation.preview(context, seatRow())).toMatchObject({ outcome: 'rejected', reason: 'no approved request_id' });
    owning.software.mockRejectedValue(new Error('connection lost'));
    await expect(operation.preview(context, seatRow())).rejects.toThrow(/connection lost/);
    expect(sql.filter(text => text.startsWith('ROLLBACK TO SAVEPOINT')).length).toBe(3);
  });

  it('refuses a foreign product, foreign person key, foreign operation and malformed command before the owning command runs', async () => {
    const { context } = fixture(assignment, { product_id: product }, 'person_id'), operation = createBulkLicensingOperations()[assignment]!;
    owning.software.mockResolvedValue({ audit_event_id: audit1 });
    expect((await operation.preview(context, seatRow())).outcome).toBe('updated');
    owning.software.mockClear();
    for (const row of [seatRow('person-1', { product_id: 'other-product' }), { ...seatRow(), natural_key_value: 'person-2' },
      { natural_key_value: 'person-1', data: { operation: 'reclaim_seat', idempotency_key: key, product_id: product, person_id: 'person-1', evidence_ref: 'Synthetic' } },
      seatRow('person-1', { actor_person_id: 'spoofed' })]) {
      expect((await operation.preview(context, row)).outcome).toBe('rejected');
      await expect(operation.execute(context, row)).rejects.toThrow(/declared scope|SoftwareInputRefusedError/);
    }
    expect(owning.software).not.toHaveBeenCalled();
  });

  it('reports a stored receipt as unchanged and a registration as created', async () => {
    const replay = fixture(assignment, { product_id: product }, 'person_id', true);
    owning.software.mockResolvedValue({ audit_event_id: audit1 });
    expect((await createBulkLicensingOperations()[assignment]!.preview(replay.context, seatRow())).outcome).toBe('unchanged');
    const { context } = fixture('Sponsored non-HR people', { operation: 'register' }, 'idempotency_key');
    owning.sponsored.mockResolvedValue({ audit_event_id: audit2, state_code: 10 });
    const row = { natural_key_value: key, data: { operation: 'register', idempotency_key: key, observed_at: '2026-09-20T00:00:00Z',
      evidence_ref: 'Synthetic sponsor letter', full_name: 'Synthetic contractor', sponsor_person_id: 'sponsor-1', end_date: '2026-12-31' } };
    const diff = await createBulkLicensingOperations()['Sponsored non-HR people']!.preview(context, row);
    expect(diff).toMatchObject({ outcome: 'created', after: { result: { state_code: 10 } } });
    expect(owning.sponsored.mock.calls[0]![1]).toEqual({ kind: 'human', person_id: actor });
  });

  it('refuses malformed scope, wrong natural-key column and procurement orders', async () => {
    const operations = createBulkLicensingOperations();
    for (const [type, scope, column] of [[assignment, { product_id: product, location_id: 'x' }, 'person_id'], [assignment, { product_id: product }, 'asset_id'],
      ['Vendor and contract records', { operation: 'order_create' }, 'reference'], ['Vendor and contract records', { operation: 'vendor_create' }, 'vendor_id'],
      ['SKU and catalogue definitions', { operation: 'sku_authorise' }, 'sku_code']] as const) {
      await expect(operations[type]!.scope(fixture(type, scope, column).context)).rejects.toThrow(/scope is|natural key is|does not carry/);
    }
  });

  it('keeps an undecided population previewable and refuses confirm and execute naming the missing decision', async () => {
    const { context } = fixture('Seat reclaim after a restructure', { product_id: product }, 'person_id'), operation = createBulkLicensingOperations()['Seat reclaim after a restructure']!;
    expect(await operation.scope(context)).toMatchObject({ count: 0, binding: null, undecided: expect.stringMatching(/NEEDS_DECISION.*Seat reclaim after a restructure/) });
    await expect(operation.assertBar(context, 3, 0)).resolves.toBeUndefined();
    await expect(operation.assertBar(context, 3, 0, { dry_run_id: 'dry' } as never)).rejects.toThrow(/NEEDS_DECISION.*Seat reclaim after a restructure/);
    bar.value = { bar_percent: null, status: 'refused-unset', reason: 'NEEDS_LIVE_WIRE N58' };
    await expect(operation.assertBar(context, 0, 0)).rejects.toThrow(/NEEDS_LIVE_WIRE N58/);
    expect(owning.approval).not.toHaveBeenCalled();
  });

  it('applies the published share to a supplied population: at the bar passes, above it needs the retained approval', async () => {
    const { context } = fixture(assignment, { product_id: product }, 'person_id');
    const operation = createBulkLicensingOperations(async (_tx, scope) => ({ count: 5, members: [scope.product_id] }))[assignment]!;
    const scope = await operation.scope(context);
    expect(scope).toMatchObject({ count: 5, binding: { policy_version_id: 'policy-1' } });
    await operation.assertBar(context, 1, 5, { dry_run_id: 'dry' } as never);
    expect(owning.approval).not.toHaveBeenCalled();
    owning.approval.mockRejectedValue(new Error('requires FinanceLead approval'));
    await expect(operation.assertBar(context, 2, 5, { dry_run_id: 'dry' } as never)).rejects.toThrow(/requires FinanceLead/);
    await expect(operation.assertBar(context, 1, 0, { dry_run_id: 'dry' } as never)).rejects.toThrow(/scope is unavailable/);
  });

  it('never cites an audit row the owning command did not return, and probes the replay by uuid', async () => {
    const { sql, values, context } = fixture(assignment, { product_id: product }, 'person_id'), operation = createBulkLicensingOperations()[assignment]!;
    for (const receipt of [{}, { audit_event_id: undefined }, { audit_event_id: 'undefined' }, { audit_event_id: 7 }]) {
      owning.software.mockResolvedValue(receipt);
      expect(await operation.preview(context, seatRow())).toMatchObject({ outcome: 'rejected', reason: expect.stringMatching(/no audit reference/) });
      await expect(operation.execute(context, seatRow())).rejects.toThrow(/no audit reference/);
    }
    expect(sql.some(text => text.includes('audit_event'))).toBe(false);
    owning.software.mockResolvedValue({ audit_event_id: audit1 });
    expect((await operation.preview(context, seatRow())).outcome).toBe('updated');
    const probe = sql.findIndex(text => text.includes('audit_event'));
    expect(sql[probe]).toMatch(/event_id=\$1::uuid/); expect(sql[probe]).not.toMatch(/::text/); expect(values[probe]).toEqual([audit1]);
  });

  it('refuses a created row whose business key already exists unless its own key replays', async () => {
    const vendorRow = (idempotency_key = key) => ({ natural_key_value: 'Synthetic Vendor', data: { operation: 'vendor_create', idempotency_key, legal_name: 'Synthetic Vendor', trading_name: null,
      category: 'Software', contact: 'c', escalation_contact: 'e', payment_terms: 'p', service_terms: 's', warranty_counterparty: false, owner_person_id: 'owner-1', reason: 'Synthetic onboarding' } });
    const type = 'Vendor and contract records' as const, operation = createBulkLicensingOperations()[type]!;
    owning.procurement.mockResolvedValue({ audit_event_id: audit9, state_code: 1010 });
    const fresh = fixture(type, { operation: 'vendor_create' }, 'legal_name');
    expect((await operation.preview(fresh.context, vendorRow())).outcome).toBe('created');
    expect((await operation.preview(fresh.context, { ...vendorRow(request), natural_key_value: 'Second Vendor', data: { ...vendorRow(request).data, legal_name: 'Second Vendor' } })).outcome).toBe('created');
    // One lock per stage transaction, not one per row.
    expect(fresh.sql.filter(text => text.includes('pg_advisory_xact_lock')).length).toBe(1);
    const lookup = fresh.sql.findIndex(text => text.includes('itam.procurement_vendor_event'));
    expect(fresh.values[lookup]).toEqual(['Synthetic Vendor', null]);
    const duplicate = fixture(type, { operation: 'vendor_create' }, 'legal_name', false, true);
    expect(await operation.preview(duplicate.context, vendorRow(request))).toMatchObject({ outcome: 'rejected', reason: expect.stringMatching(/legal_name 'Synthetic Vendor' already exists/) });
    const replay = fixture(type, { operation: 'vendor_create' }, 'legal_name', true, true);
    expect((await operation.preview(replay.context, vendorRow())).outcome).toBe('unchanged');
  });

  it('passes a renewal its own contract_id for the reference lookup and refuses a second row claiming the same previous period', async () => {
    const type = 'Vendor and contract records' as const, operation = createBulkLicensingOperations()[type]!;
    const contractRow = (idempotency_key: string, reference: string, renews: boolean) => ({ natural_key_value: reference, data: { operation: 'contract_create', idempotency_key,
      contract_id: renews ? audit1 : null, previous_period_id: renews ? audit2 : null, vendor_id: request, document_id: key, reference, contract_type: 'Support', owner_person_id: 'owner-1',
      conditions: 'Synthetic conditions', starts_on: '2027-01-01', ends_on: '2027-12-31', notice_days: 30, value_paise: '1200000', auto_renew: false, currency: 'INR' } });
    owning.procurement.mockResolvedValue({ audit_event_id: audit9 });
    const fresh = fixture(type, { operation: 'contract_create' }, 'reference');
    expect((await operation.preview(fresh.context, contractRow(key, 'CTR-1', true))).outcome).toBe('created');
    const lookup = fresh.sql.findIndex(text => text.includes('itam.procurement_contract_period'));
    expect(fresh.sql[lookup]).toContain('contract_id IS DISTINCT FROM $2::uuid'); expect(fresh.values[lookup]).toEqual(['CTR-1', audit1]);
    owning.procurement.mockClear();
    expect(await operation.preview(fresh.context, contractRow(request, 'CTR-2', true))).toMatchObject({ outcome: 'rejected', reason: 'Conflicts with an earlier row in this file' });
    expect(owning.procurement).not.toHaveBeenCalled();
    // A first period claims no previous period, so two of them never conflict in the file; its lookup passes no contract_id.
    const first = fixture(type, { operation: 'contract_create' }, 'reference');
    expect((await operation.preview(first.context, contractRow(key, 'CTR-3', false))).outcome).toBe('created');
    expect((await operation.preview(first.context, contractRow(request, 'CTR-4', false))).outcome).toBe('created');
    expect(first.values[first.sql.findIndex(text => text.includes('itam.procurement_contract_period'))]).toEqual(['CTR-3', null]);
    const held = fixture(type, { operation: 'contract_create' }, 'reference', false, true);
    expect(await operation.preview(held.context, contractRow(request, 'CTR-1', false))).toMatchObject({ outcome: 'rejected', reason: expect.stringMatching(/reference 'CTR-1' already exists/) });
    // A renewal rejected for a held reference claims nothing: the valid renewal of the same previous period after it is still created.
    expect(await operation.preview(held.context, contractRow(key, 'CTR-1', true))).toMatchObject({ outcome: 'rejected', reason: expect.stringMatching(/already exists/) });
    (held.context as { tx: unknown }).tx = fresh.context.tx; owning.procurement.mockClear();
    expect((await operation.preview(held.context, contractRow(request, 'CTR-5', true))).outcome).toBe('created');
    expect(owning.procurement).toHaveBeenCalledTimes(1);
    expect(await operation.preview(held.context, contractRow(key, 'CTR-6', true))).toMatchObject({ outcome: 'rejected', reason: 'Conflicts with an earlier row in this file' });
  });

  it('refuses a later row that claims a unique value an accepted earlier row of the same file holds', async () => {
    const type = 'Sponsored non-HR people' as const, operation = createBulkLicensingOperations()[type]!, { context } = fixture(type, { operation: 'register' }, 'idempotency_key');
    const register = (idempotency_key: string, company_email?: string) => ({ natural_key_value: idempotency_key, data: { operation: 'register', idempotency_key, observed_at: '2026-09-20T00:00:00Z',
      evidence_ref: 'Synthetic sponsor letter', full_name: 'Synthetic contractor', sponsor_person_id: 'sponsor-1', end_date: '2026-12-31', ...(company_email ? { company_email } : {}) } });
    owning.sponsored.mockResolvedValue({ audit_event_id: audit2, state_code: 10 });
    expect((await operation.preview(context, register(key, 'Shared@Example.invalid'))).outcome).toBe('created');
    owning.sponsored.mockClear();
    expect(await operation.preview(context, register(request, 'shared@example.invalid'))).toMatchObject({ outcome: 'rejected', reason: 'Conflicts with an earlier row in this file' });
    expect(owning.sponsored).not.toHaveBeenCalled();
    expect((await operation.preview(context, register(audit1))).outcome).toBe('created');
    // A new stage loop has a new context: nothing carries over.
    expect((await operation.preview(fixture(type, { operation: 'register' }, 'idempotency_key').context, register(request, 'shared@example.invalid'))).outcome).toBe('created');
  });

  it('executes through the same command and returns its audit row', async () => {
    const { sql, context } = fixture('Vendor and contract records', { operation: 'vendor_transition' }, 'vendor_id');
    owning.procurement.mockResolvedValue({ audit_event_id: audit9, state_code: 1020 });
    const vendor = '33333333-3333-4333-8333-333333333333';
    const row = { natural_key_value: vendor, data: { operation: 'vendor_transition', idempotency_key: key, vendor_id: vendor, expected_event_id: request, state_code: 1020, reason: 'Synthetic activation' } };
    expect(await createBulkLicensingOperations()['Vendor and contract records']!.execute(context, row)).toEqual({ movement_row_id: null, audit_row_id: audit9 });
    expect(owning.procurement).toHaveBeenCalledWith(row.data, actor);
    expect(sql).toEqual([]);
  });
});
