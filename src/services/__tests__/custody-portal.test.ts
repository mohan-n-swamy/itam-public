import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { AuditEventInsert } from '../audit-log.js';
import { previewCustodyTransfer, executeCustodyCommand, loanReturnBy, parseCustodyCommand, readCustodyAsset, type CustodyAsset,
  type CustodyPortalDb, type CustodyReceipt, type CustodyTx } from '../custody-portal.js';

const id = randomUUID(), movement = randomUUID(), location = randomUUID();
const actor = { kind: 'human', person_id: 'real-human-id' } as const;
const common = { idempotency_key: randomUUID(), asset_id: id, expected_movement_id: movement,
  observed_at: '2026-09-07T10:00:00Z', evidence_ref: 'IT observation IT-42' };
const loan = { operation: 'loan_issue', borrower_person_id: 'employee', loan_reason: 'Repair cover', basis_return_on: '2026-09-30' };
function fixture(state = 140, overrides: Partial<CustodyAsset> = {}) {
  const asset: CustodyAsset = { asset_id: id, serial_number: 'SN123', model: 'Source model', state_code: state,
    state_alias: 'Fixture state', expected_movement_id: movement, movement_at: '2026-09-07T09:00:00Z',
    movement_kind_code: 10, custodian_person_id: null, custodian_location_id: location,
    custodian_name: null, location_name: 'Actual named site', person_issuable: true, data_bearing: true,
    loaner_return_by: null, returned_at: null, evidence_epoch_at: '2026-09-07T09:00:00Z', inspection_grade: 'A', transfer: null, ...overrides };
  const move = vi.fn(async () => ({ movement_id: randomUUID(), state_code: 120, state_alias: 'Issued', as_of_movement_id: randomUUID() }));
  const access = vi.fn(async () => [10]);
  const audit = vi.fn(async (_row: AuditEventInsert) => {});
  const safety = vi.fn(async () => ({ blockers: [] as string[], backup_confirmed: false, wipe_attested: false, wipe_verified: false }));
  const replay = vi.fn(async (): Promise<null | { actor_id: string; input_hash: string; receipt: CustodyReceipt }> => null);
  const tx: CustodyTx = { movement: { applyMovement: move }, audit: { insertAuditEvent: audit, lookupServiceIdentityCode: async () => null },
    lockOperation: vi.fn(async () => {}), lockAsset: vi.fn(async () => {}), assertAccess: access, findReceipt: replay,
    readAsset: async () => asset, listAssetIds: async () => [id], assertLocation: async () => {}, assertBorrower: async () => {},
    safety, readLoanerMaximumDays: async () => ({ version_id: randomUUID(), maximum_days: 14 }),
    code: async () => 170, gate: async () => { throw new Error('Unexpected gate use'); }, appendService: async () => randomUUID(),
    now: async () => '2026-09-07T11:00:00Z' };
  const db: CustodyPortalDb = { transaction: work => work(tx) };
  return { asset, move, access, audit, replay, tx, db, safety };
}
describe('custody commands', () => {
  it.each(['actor_id', 'state_code', 'action_code', 'movement_kind_code', 'loaner_return_by', 'external_id'])(
    'refuses caller-selected %s rather than discarding it', key => {
      expect(() => parseCustodyCommand({ ...common, ...loan, [key]: 'forged' }))
        .toThrow('CustodyInputRefusedError');
    });
  it('requires an explicit positive physical receipt and normalized exact serial', () => {
    expect(() => parseCustodyCommand({ ...common, operation: 'transfer_receive', serial_number: 'sn-123', physically_present: false })).toThrow();
    expect(parseCustodyCommand({ ...common, operation: 'transfer_receive', serial_number: 'sn-123', physically_present: true }))
      .toMatchObject({ serial_number: 'SN123' });
  });
  it('keeps legacy returns compatible but validates optional physical receipt as a pair', () => {
    const input = { ...common, operation: 'asset_return', location_id: location };
    expect(parseCustodyCommand(input)).toMatchObject({ operation: 'asset_return' });
    for (const extra of [{ serial_number: 'SN123' }, { physically_present: true }, { serial_number: 'SN123', physically_present: false }])
      expect(() => parseCustodyCommand({ ...input, ...extra })).toThrow('CustodyInputRefusedError');
  });
  it.each([120, 130])('records matched physical return evidence in movement and audit from %i', async state => {
    const { db, move, audit } = fixture(state);
    const input = { ...common, operation: 'asset_return', location_id: location, serial_number: 'sn-123', physically_present: true };
    await executeCustodyCommand(db, actor, input);
    expect(move).toHaveBeenCalledWith(expect.objectContaining({ to_state_code: 190,
      attribute_delta: { custody_operation: expect.objectContaining({ serial_number: 'SN123', physically_present: true, evidence_ref: common.evidence_ref }) } }));
    expect(JSON.parse(audit.mock.calls[0]![0]!.delta).after).toMatchObject({ serial_number: 'SN123', physically_present: true });
    move.mockClear();
    await expect(executeCustodyCommand(db, actor, { ...input, serial_number: 'WRONG' })).rejects.toThrow('CustodyReceiptSerialConflict');
    expect(move).not.toHaveBeenCalled();
  });
  it('links a loan to exactly one basis, checks it with the borrower and carries it in the movement and audit', async () => {
    const report = randomUUID(), request = randomUUID();
    expect(parseCustodyCommand({ ...common, ...loan, fault_report_id: report.toUpperCase() })).toMatchObject({ fault_report_id: report });
    for (const extra of [{ fault_report_id: report, request_id: request }, { fault_report_id: 'FR-1' }, { request_id: '' }])
      expect(() => parseCustodyCommand({ ...common, ...loan, ...extra })).toThrow('CustodyInputRefusedError');
    expect(() => parseCustodyCommand({ ...common, operation: 'loaner_pool_entry', ready_for_loan: true, recovered_machine: true, fault_report_id: report })).toThrow('CustodyInputRefusedError');
    const { db, tx, move, audit } = fixture(140);
    await expect(executeCustodyCommand(db, actor, { ...common, ...loan, request_id: request })).rejects.toThrow('CustodyLoanBasisUnavailable');
    expect(move).not.toHaveBeenCalled();
    const basis = vi.fn(async () => {}); (tx as { assertLoanBasis?: unknown }).assertLoanBasis = basis;
    await executeCustodyCommand(db, actor, { ...common, ...loan, request_id: request });
    expect(basis).toHaveBeenCalledWith({ kind: 'request', id: request }, 'employee');
    expect(move).toHaveBeenCalledWith(expect.objectContaining({ attribute_delta: expect.objectContaining({ custody_operation: expect.objectContaining({ request_id: request }) }) }));
    expect(JSON.parse(audit.mock.calls[0]![0]!.delta).after).toMatchObject({ request_id: request });
    move.mockClear(); basis.mockRejectedValueOnce(new Error('CustodyLoanBasisBorrowerConflict'));
    await expect(executeCustodyCommand(db, actor, { ...common, ...loan, fault_report_id: report })).rejects.toThrow('CustodyLoanBasisBorrowerConflict');
    expect(move).not.toHaveBeenCalled();
    await executeCustodyCommand(db, actor, { ...common, ...loan }); expect(basis).toHaveBeenCalledTimes(2);
  });
  it('reads a loan link only for an asset issued as a loan, never for an ordinary issue of the same unit', async () => {
    const link = { kind: 'fault_report' as const, id: randomUUID(), basis_landed_at: null, swap_back_due: false };
    for (const [kind, expected, calls] of [[20, link, 1], [10, null, 0]] as const) {
      const { db, tx } = fixture(120, { movement_kind_code: kind, custodian_person_id: 'employee', custodian_location_id: null });
      const read = vi.fn(async () => link); (tx as { readLoanLink?: unknown }).readLoanLink = read;
      expect((await readCustodyAsset(db, actor, common.asset_id)).loan_link).toEqual(expected);
      expect(read).toHaveBeenCalledTimes(calls);
    }
  });
  it('refuses impossible calendar dates', () => {
    expect(() => parseCustodyCommand({ ...common, ...loan, observed_at: '2026-02-30T10:00:00Z' })).toThrow();
  });
  it('uses the published cap and India calendar date across month and year boundaries', () => {
    expect(loanReturnBy('2026-02-28T20:00:00Z', 14)).toBe('2026-03-15');
    expect(loanReturnBy('2026-12-31T18:00:00Z', 14)).toBe('2027-01-14');
    expect(loanReturnBy('2026-09-07T10:00:00Z', 14, '2026-09-09')).toBe('2026-09-09');
    expect(loanReturnBy('2026-09-07T10:00:00Z', 7)).toBe('2026-09-14');
  });
  it('retains the initiating human and correlates movement with audit', async () => {
    const { db, move, audit } = fixture();
    const result = await executeCustodyCommand(db, actor, { ...common, ...loan });
    expect(move).toHaveBeenCalledWith(expect.objectContaining({ actor_kind_code: 10, actor_id: actor.person_id,
      from_state_code: 140, to_state_code: 120, movement_kind_code: 20, loaner_return_by: '2026-09-21' }));
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ actor_person_id: actor.person_id, entity_id: id }));
    const recorded = JSON.parse(audit.mock.calls[0]![0]!.delta);
    expect(recorded.after.movement_id).toBe(result.movement_id);
    expect(recorded.after.custody_operation_key).toBe(common.idempotency_key);
  });
  it('checks authorization after acquiring the asset lock', async () => {
    const { db, tx, access, move } = fixture();
    access.mockRejectedValue(new Error('Role revoked while waiting'));
    await expect(executeCustodyCommand(db, actor, { ...common, ...loan })).rejects.toThrow('Role revoked');
    expect(vi.mocked(tx.lockAsset).mock.invocationCallOrder[0]).toBeLessThan(access.mock.invocationCallOrder[0]!);
    expect(move).not.toHaveBeenCalled();
  });
  it('refuses a stale movement even when the custody state is unchanged', async () => {
    const { db, move } = fixture();
    await expect(executeCustodyCommand(db, actor, { ...common, expected_movement_id: randomUUID(), ...loan }))
      .rejects.toThrow('CustodyVersionConflict');
    expect(move).not.toHaveBeenCalled();
  });
  it('does not move a returned data-bearing asset when current wipe evidence is missing', async () => {
    const { db, safety, move } = fixture(190);
    safety.mockResolvedValue({ blockers: ['WipeAttestationRequired'], backup_confirmed: true, wipe_attested: false, wipe_verified: false });
    await expect(executeCustodyCommand(db, actor, { ...common, operation: 'inspection_stock', inspection_grade: 'A',
      inspection_note: 'Boot and ports checked', ready_for_issue: true })).rejects.toMatchObject({ statusCode: 422, blockers: ['WipeAttestationRequired'] });
    expect(move).not.toHaveBeenCalled();
  });
  it('cannot receive a different serial against the selected manifest unit', async () => {
    const { db, move } = fixture(170, { transfer: { dispatch_movement_id: movement, source_location_id: location, destination_location_id: randomUUID(),
      carrier: 'Carrier', courier_reference: 'REF-42', dispatched_at: '2026-09-07T09:00:00Z' } });
    await expect(executeCustodyCommand(db, actor, { ...common, operation: 'transfer_receive', serial_number: 'WRONG', physically_present: true }))
      .rejects.toThrow('CustodyReceiptSerialConflict');
    expect(move).not.toHaveBeenCalled();
  });
});

it('bulk preview uses the same transfer gates without entity or audit writes', async () => {
  const f = fixture(110), input = { ...common, operation: 'transfer_dispatch', source_location_id: location,
    destination_location_id: randomUUID(), carrier: 'Carrier', courier_reference: 'Receipt' };
  const preview = await previewCustodyTransfer(f.db, actor, input);
  expect(preview.unchanged).toBe(false); expect(preview.after.state_code).toBe(170);
  expect(f.move).not.toHaveBeenCalled(); expect(f.audit).not.toHaveBeenCalled();
  for (const changed of [ { ...input, expected_movement_id: randomUUID() }, { ...input, source_location_id: randomUUID() },
    { ...input, observed_at: '2026-09-08T10:00:00Z' } ]) {
    await expect(previewCustodyTransfer(f.db, actor, changed)).rejects.toThrow();
    await expect(executeCustodyCommand(f.db, actor, changed)).rejects.toThrow();
  }
  expect(f.move).not.toHaveBeenCalled(); expect(f.audit).not.toHaveBeenCalled();
});
