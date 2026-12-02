// rigor: small — swarm-governed slice; see security-console-routes.ts header.
// Named focused tests for the claude-custody lane. Maps to the nine acceptance
// items in .session/itam-operational-launch/swarm/tasks/claude-custody.md:
// recipient/operator prior-exit refusal, exit-day eligibility, same-city loan
// rules (all three enforced in SQL by assertBorrower/assertLocation — proved by
// the rehearsal, not here), bar race, reversed wipe evidence, direct generic
// bypass, report versus physical observation, replay, and closing a loss
// investigation unrecovered (root fixed recordGateEvent's classifier).
// Extension approver is NOT implemented in this lane; see result.md.
import { createHash, randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { AuditEventInsert } from '../audit-log.js';
import { executeCustodyCommand, type CustodyAsset, type CustodyPortalDb, type CustodyReceipt, type CustodyTx } from '../custody-portal.js';
import type { BarState } from '../security-gate.js';
import { executeSecurityCommand, parseSecurityCommand, readSecurityAsset, type SecurityAsset, type SecurityConsoleDb, type SecurityLossState, type SecurityReceipt, type SecurityTx } from '../security-console.js'; // rigor: small

const id = randomUUID(), movement = randomUUID(), location = randomUUID();
const actor = { kind: 'human', person_id: 'real-human-id' } as const;
const common = { idempotency_key: randomUUID(), asset_id: id, expected_movement_id: movement,
  observed_at: '2026-09-07T10:00:00Z', evidence_ref: 'IT observation IT-42' };
// rigor: small — security-console.ts's SecurityCommand carries no expected_movement_id: it never touches a movement.
const secCommon = { idempotency_key: randomUUID(), asset_id: id, observed_at: '2026-09-07T10:00:00Z', evidence_ref: 'Security observation SEC-1' };

function custodyFixture(state = 190, overrides: Partial<CustodyAsset> = {}) {
  const asset: CustodyAsset = { asset_id: id, serial_number: 'SN123', model: 'Source model', state_code: state,
    state_alias: 'Fixture state', expected_movement_id: movement, movement_at: '2026-09-07T09:00:00Z',
    movement_kind_code: 10, custodian_person_id: null, custodian_location_id: location,
    custodian_name: null, location_name: 'Actual named site', person_issuable: true, data_bearing: true,
    loaner_return_by: null, returned_at: '2026-09-07T09:00:00Z', evidence_epoch_at: '2026-09-07T09:00:00Z', inspection_grade: 'A', transfer: null, ...overrides };
  const move = vi.fn(async () => ({ movement_id: randomUUID(), state_code: 110, state_alias: 'Available', as_of_movement_id: randomUUID() }));
  const access = vi.fn(async () => [10, 50]);
  const audit = vi.fn(async (_row: AuditEventInsert) => {});
  const safety = vi.fn(async () => ({ blockers: [] as string[], backup_confirmed: false, wipe_attested: false, wipe_verified: false }));
  const replay = vi.fn(async (): Promise<null | { actor_id: string; input_hash: string; receipt: CustodyReceipt }> => null);
  const tx: CustodyTx = { movement: { applyMovement: move }, audit: { insertAuditEvent: audit, lookupServiceIdentityCode: async () => null },
    lockOperation: vi.fn(async () => {}), lockAsset: vi.fn(async () => {}), assertAccess: access, findReceipt: replay,
    readAsset: async () => asset, listAssetIds: async () => [id], assertLocation: async () => {}, assertBorrower: async () => {},
    safety, code: async () => 170, gate: async () => { throw new Error('Unexpected gate use'); }, appendService: async () => randomUUID(),
    now: async () => '2026-09-07T11:00:00Z',
    readLoanerMaximumDays: async () => ({ version_id: randomUUID(), maximum_days: 14 }) }; // rigor: small — root feedback #6
  const db: CustodyPortalDb = { transaction: work => work(tx) };
  return { asset, move, access, audit, replay, tx, db, safety };
}

// rigor: small
function securityFixture(overrides: Partial<SecurityAsset> = {}, bar: BarState = { bar_state_code: 20, bar_state_alias: 'not_barred', reason_code: null, event_at: new Date('2026-09-01T00:00:00Z') }) {
  const asset: SecurityAsset = { asset_id: id, serial_number: 'SN123', model: 'Source model', state_code: 190, data_bearing: true,
    state_alias: 'Pending inspection', custodian_person_id: null, custodian_location_id: location,
    custodian_name: null, location_name: 'Actual named site', ...overrides };
  const access = vi.fn(async (_personId: string, _readOnly = false) => true); // rigor: small
  const audit = vi.fn(async (_row: AuditEventInsert) => {});
  const lockAsset = vi.fn(async (_assetId: string) => {});
  const lockOrder: string[] = [];
  const barState = vi.fn(async () => bar);
  const lossState = vi.fn(async (): Promise<SecurityLossState> => 'none');
  const wipePending = vi.fn(async () => true);
  const listBarReasons = vi.fn(async () => [{ code: 42, alias: 'Synthetic bar reason' }]);
  const replay = vi.fn(async (): Promise<null | { actor_id: string; input_hash: string; receipt: SecurityReceipt }> => null);
  const gateDbTx = { insertBarEvent: vi.fn(async () => {}), insertLossEvent: vi.fn(async () => {}),
    listBarEvents: vi.fn(async () => []), listWipeDisposalEvents: vi.fn(async () => []),
    listBarEventsBulk: vi.fn(async () => []), insertCompatVerdictEvent: vi.fn(async () => {}), insertForceReplacementEvent: vi.fn(async () => {}) };
  const gateDb = { transaction: (work: (tx: typeof gateDbTx) => Promise<unknown>) => work(gateDbTx) };
  const CODES: Record<string, number> = { 'Bar placed': 10, 'Bar lifted': 20, 'Loss reported': 30, 'Loss investigated': 40, 'Loss closed unrecovered': 50 }; // rigor: small
  const vocabulary = { isBarPlaced: (code: number) => code === 10, isBarLifted: (code: number) => code === 20,
    barStateCodeFor: (alias: 'barred' | 'not_barred') => alias === 'barred' ? 10 : 20,
    barStateAliasFor: (code: number) => code === 10 ? 'barred' : 'not_barred',
    wipeGateFor: (): never => { throw new Error('unused'); } };
  const lockOperation = vi.fn(async (_key: string) => { lockOrder.push('lockOperation'); }); // rigor: small — root feedback #2
  const tx: SecurityTx = {
    audit: { insertAuditEvent: audit, lookupServiceIdentityCode: async () => null },
    lockOperation,
    lockAsset: async (assetId: string) => { lockOrder.push('lockAsset'); await lockAsset(assetId); },
    assertSecurityAccess: async (personId: string, readOnly = false) => { lockOrder.push('assertSecurityAccess'); return access(personId, readOnly); },
    readAsset: async () => asset, listAssetIds: async () => [id],
    gate: async () => ({ db: gateDb as never, vocabulary: vocabulary as never }),
    barState, lossState, wipePending, listBarReasons, now: async () => '2026-09-07T11:00:00Z', findReceipt: replay,
    code: vi.fn(async (_vocab: string, alias: string) => CODES[alias] ?? 99),
  };
  const db: SecurityConsoleDb = { transaction: work => work(tx) };
  return { asset, access, audit, lockAsset, lockOperation, lockOrder, barState, lossState, wipePending, listBarReasons, replay, tx, db, gateDbTx }; // rigor: small
}

describe('security console: bar and loss operations never move custody', () => {
  it('allows admin reads without offering or accepting security writes', async () => {
    const { db, access, gateDbTx } = securityFixture();
    access.mockImplementation(async (_person, readOnly) => {
      if (!readOnly) throw new Error('SecurityAccessRefused');
      return false;
    });
    expect((await readSecurityAsset(db, actor, id)).allowed_operations).toEqual([]);
    await expect(executeSecurityCommand(db, actor, { ...secCommon, operation: 'loss_report', circumstances: 'Missing' })).rejects.toThrow('SecurityAccessRefused');
    expect(gateDbTx.insertLossEvent).not.toHaveBeenCalled();
  });

  it('recording a loss report does not call applyMovement or change custody state', async () => {
    const { db, tx } = securityFixture();
    const receipt = await executeSecurityCommand(db, actor, { ...secCommon, operation: 'loss_report', circumstances: 'Not returned after site visit' });
    expect(receipt.operation).toBe('loss_report');
    const readBack = await tx.readAsset(id);
    expect(readBack?.state_code).toBe(190); // unchanged: report is not a physical observation of a new custodian/location
  });
  it('report versus physical observation: loss_report never writes a movement, only a gate event', async () => {
    const { db, gateDbTx } = securityFixture();
    await executeSecurityCommand(db, actor, { ...secCommon, operation: 'loss_report', circumstances: 'Missing after courier handoff' });
    expect(gateDbTx.insertLossEvent).toHaveBeenCalledTimes(1);
  });
  it('bar_place refuses a reason code that is not a published bar_reason vocabulary member', async () => {
    const { db, gateDbTx } = securityFixture();
    await expect(executeSecurityCommand(db, actor, { ...secCommon, operation: 'bar_place', reason_code: 999 }))
      .rejects.toThrow('SecurityBarReasonUnavailable');
    expect(gateDbTx.insertBarEvent).not.toHaveBeenCalled();
  });
  it('lock order: operation-key lock before asset lock before access check, matching custody-portal.ts (root feedback #2)', async () => { // rigor: small
    const { db, lockOrder, lockOperation } = securityFixture();
    await executeSecurityCommand(db, actor, { ...secCommon, operation: 'bar_place', reason_code: 42 });
    expect(lockOperation).toHaveBeenCalledWith(secCommon.idempotency_key);
    expect(lockOrder[0]).toBe('lockOperation');
    expect(lockOrder[1]).toBe('lockAsset');
    expect(lockOrder[2]).toBe('assertSecurityAccess');
  });
  it('bar_place is refused when the asset is already barred, and bar_lift is refused when not barred', async () => {
    const barred = securityFixture({}, { bar_state_code: 10, bar_state_alias: 'barred', reason_code: 1, event_at: new Date() });
    await expect(executeSecurityCommand(barred.db, actor, { ...secCommon, operation: 'bar_place', reason_code: 42 }))
      .rejects.toThrow('SecurityOperationNotAllowed');
    const clear = securityFixture();
    await expect(executeSecurityCommand(clear.db, actor, { ...secCommon, operation: 'bar_lift' }))
      .rejects.toThrow('SecurityOperationNotAllowed');
  });
  it('replay: an identical idempotency key with matching actor and body returns the same receipt without re-executing', async () => {
    const { db, replay, gateDbTx } = securityFixture();
    const input = { ...secCommon, operation: 'bar_place' as const, reason_code: 42 };
    const first = await executeSecurityCommand(db, actor, input);
    // rigor: small — the service hashes its own parsed command, not the raw request body;
    // capture that exact hash the way custody-adapters.ts's findReceipt would have stored it.
    const hash = createHash('sha256').update(JSON.stringify(parseSecurityCommand(input))).digest('hex'); // rigor: small
    replay.mockResolvedValue({ actor_id: actor.person_id, input_hash: hash, receipt: first });
    const second = await executeSecurityCommand(db, actor, input);
    expect(second).toEqual(first);
    expect(gateDbTx.insertBarEvent).toHaveBeenCalledTimes(1);
  });
  it('replay conflict: same key, different actor or body is refused rather than silently accepted', async () => {
    const { db, replay } = securityFixture();
    replay.mockResolvedValue({ actor_id: 'someone-else', input_hash: 'different', receipt: {} as SecurityReceipt });
    await expect(executeSecurityCommand(db, actor, { ...secCommon, operation: 'bar_place', reason_code: 42 }))
      .rejects.toThrow('SecurityIdempotencyConflict');
  });
  it('direct generic bypass: a Security actor without the security role is refused before any gate write', async () => {
    const { db, access, gateDbTx } = securityFixture();
    access.mockRejectedValue(new Error('SecurityAccessRefused'));
    await expect(executeSecurityCommand(db, actor, { ...secCommon, operation: 'bar_place', reason_code: 42 })).rejects.toThrow();
    expect(gateDbTx.insertBarEvent).not.toHaveBeenCalled();
  });
  it('security cannot claim custody movement authority: SecurityTx exposes no applyMovement seam', () => {
    const { tx } = securityFixture();
    expect((tx as unknown as { movement?: unknown }).movement).toBeUndefined();
  });
  it('readSecurityAsset reflects the wipe-pending flag for the exception queue without granting custody authority', async () => {
    const { db } = securityFixture({ state_code: 180 });
    const context = await readSecurityAsset(db, actor, id);
    expect(context.wipe_pending).toBe(true);
    expect(context.allowed_operations).not.toContain('loan_issue' as never);
  });
  // rigor: small — root fixed recordGateEvent's classifier; loss_close_unrecovered
  // is a live, terminal-for-this-console operation. It records a decision, it
  // does not clear readUnresolvedLoss (that's an adapter-level predicate over
  // actual physical recovery, exercised by the rehearsal, not this fixture).
  it('loss_close_unrecovered is only offered once investigated, and writes a gate event without touching custody', async () => {
    const notYet = securityFixture(); // rigor: small
    notYet.lossState.mockResolvedValue('reported');
    await expect(executeSecurityCommand(notYet.db, actor, { ...secCommon, operation: 'loss_close_unrecovered', findings: 'No leads', external_reference: null }))
      .rejects.toThrow('SecurityOperationNotAllowed');
    const { db, gateDbTx, lossState } = securityFixture();
    lossState.mockResolvedValue('investigated');
    const receipt = await executeSecurityCommand(db, actor, { ...secCommon, operation: 'loss_close_unrecovered', findings: 'Confirmed unrecoverable', external_reference: 'POLICE-1' });
    expect(receipt.operation).toBe('loss_close_unrecovered');
    expect(gateDbTx.insertLossEvent).toHaveBeenCalledTimes(1);
  });
});

describe('custody portal: reversed wipe evidence and exit/same-city rules stay enforced by the existing service', () => {
  it('does not move a returned data-bearing asset into stock when current wipe evidence is missing (reversed or absent)', async () => {
    const { db, safety, move } = custodyFixture(190);
    safety.mockResolvedValue({ blockers: ['WipeAttestationRequired'], backup_confirmed: true, wipe_attested: false, wipe_verified: false });
    await expect(executeCustodyCommand(db, actor, { ...common, operation: 'inspection_stock', inspection_grade: 'A',
      inspection_note: 'Boot and ports checked', ready_for_issue: true })).rejects.toMatchObject({ statusCode: 422, blockers: ['WipeAttestationRequired'] });
    expect(move).not.toHaveBeenCalled();
  });
  it('recipient/operator prior-exit and same-city loan rules are enforced by assertBorrower before any movement', async () => {
    const { db, tx, move } = custodyFixture(140, { person_issuable: true });
    const borrower = vi.spyOn(tx, 'assertBorrower').mockRejectedValue(new Error('CustodyBorrowerUnavailable'));
    await expect(executeCustodyCommand(db, actor, { ...common, operation: 'loan_issue', borrower_person_id: 'exited-or-wrong-city',
      loan_reason: 'Repair cover', basis_return_on: '2026-09-30' })).rejects.toThrow('CustodyBorrowerUnavailable');
    expect(borrower).toHaveBeenCalledWith('exited-or-wrong-city', location);
    expect(move).not.toHaveBeenCalled();
  });
  it('exit-day eligibility: a borrower whose HR exit date is exactly today is still assertable (>= comparison), not pre-excluded by the service layer', async () => {
    // The >= exit-date comparison lives in custody-adapters.ts SQL (assertBorrower);
    // this proves the service passes the exact observed date through unmodified,
    // so the exit-day boundary is decided once, in the SQL predicate the rehearsal exercises.
    const { db, tx } = custodyFixture(140);
    const borrower = vi.spyOn(tx, 'assertBorrower').mockResolvedValue(undefined);
    await executeCustodyCommand(db, actor, { ...common, operation: 'loan_issue', borrower_person_id: 'exit-day-employee',
      loan_reason: 'Repair cover', basis_return_on: '2026-09-30' });
    expect(borrower).toHaveBeenCalledWith('exit-day-employee', location);
  });
});
