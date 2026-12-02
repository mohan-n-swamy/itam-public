import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  completePortalComponentUpgrade, submitRequest, decidePortalRequest, executePortalRequest, fulfilPortalRequest, readPortalRequest, submitPortalRequest, verifyPortalRequest,
  DuplicateIdempotencyKeyError, RequestAccessError, RequestConflictError, RequestInputError,
  type SubmitRequestInput, type ItamRequestRow, type PortalPerson, type PortalRequestRead, type RequestCurrentRow, type RequestEventRow,
  listPortalRequests, type RequestPortalDb, type RequestPortalTx, type StateTransitionRow,
} from '../request-workflow.js';
import type { ProvisionalPersonRow } from '../provisional-person.js';
import type { FulfilmentVerdict } from '../fulfilment-resolver.js';

const transitions: StateTransitionRow[] = [...(readFileSync('migrations/M03-state-transition-seed.up.sql', 'utf8') + readFileSync('migrations/M41-owner-first-upgrades.up.sql', 'utf8') + readFileSync('migrations/M42-component-upgrades.up.sql', 'utf8'))
  .matchAll(/\('request',\s*(\d+),\s*(\d+),\s*'([^']+)'/g)]
  .map(([, from, to, actor_role]) => ({ domain_code: 'request', from_state_code: Number(from), to_state_code: Number(to), actor_role, guard: 'M03' }));

function harness() {
  const person = (person_id: string, roles: number[] = []): PortalPerson => ({ person_id, name: person_id,
    company_email: `${person_id}@example.test`, roles, office_city: 'Bengaluru', date_of_joining: '2026-09-01' });
  let data = { exitOnComponentRead: false, componentHeld: true, componentWrites: 0, componentAsset: { asset_id: '00000000-0000-4000-8000-000000000001', ram_gb: 8, serial_number: 'OWNSERIAL', expected_capture_id: null as string | null, expected_movement_id: 'before-movement', os: 'Windows 11', model: 'Latitude', cpu: 'Intel' }, requests: [] as ItamRequestRow[], events: [] as RequestEventRow[], currents: [] as RequestCurrentRow[],
    people: [person('employee'), person('employee2'), person('manager'), person('other'), person('it', [10]),
      person('finance1', [40]), person('finance2', [40]), person('security', [50]), person('sysadmin', [70]),
      person('it2', [10]), person('hiring')],
    provisionals: [] as ProvisionalPersonRow[], beneficiaryFields: new Map<string, { company_email: string | null; office_city: string | null }>(), managerQualified: ['hiring'], stock: true, movements: [] as string[], issuedTo: [] as string[], attestations: [] as string[], rungWrites: 0, failProjection: false, inactive: [] as string[] };
  let tail = Promise.resolve();
  const getPerson: RequestPortalTx['getPerson'] = async (id, authorise = false) => {
    const row = data.people.find(p => p.person_id === id);
    if (!row || (authorise && data.inactive.includes(id))) throw new RequestAccessError('Employee unavailable');
    return { ...row, active: !data.inactive.includes(id) };
  };
  const tx: RequestPortalTx = {
    getPerson,
    getComponentAsset: async () => { if (data.exitOnComponentRead) data.inactive.push('employee'); if (!data.componentHeld) throw new RequestAccessError('No longer held'); return { ...data.componentAsset }; },
    completeComponentUpgrade: async input => { data.componentWrites++; data.componentAsset.ram_gb = input.installed_ram_gb;
      data.movements.push('component-attribute-movement'); return { capture_id: 'new-capture', service_event_id: 'component-service', movement_id: 'component-attribute-movement', audit_event_ids: ['component-audit'] }; },
    getOwnedAssetSnapshot: async (asset, person) => asset === '00000000-0000-4000-8000-000000000001' && person === 'employee'
      ? { asset_id: asset, serial_number: 'OWN-SERIAL', ram: '8 GB', model: 'Windows laptop' } : null,
    getUpgradeRouting: async () => ({ owner_person_id: 'manager', CoFounder_person_id: 'other' }),
    getProvisional: async id => data.provisionals.find(p => p.provisional_id === id) ?? null,
    createProvisional: async (input, created_by_person_id, created_at) => {
      const row: ProvisionalPersonRow = { provisional_id: `prov-${data.provisionals.length + 1}`, ...input,
        created_by_person_id, reconciled_person_id: null, confirmed_by_person_id: null, confirmed_at: null,
        confirmation_key: null, confirmed_hrms_employee_id: null, confirm_audit_event_id: null, created_at };
      data.provisionals.push(row); return row;
    },
    isCurrentManager: async id => data.managerQualified.includes(id),
    getEligibleBeneficiary: async id => getPerson(id),
    getBeneficiaryFields: async id => data.beneficiaryFields.get(id) ?? null,
    resolveProvisionalCity: async location => location?.trim().toLowerCase() === 'bengaluru' ? 'Bengaluru' : null,
    approval: { getHierarchyRow: async id => ({ person_id: id, hrms_employee_id: id, name: id, company_email: `${id}@example.test`,
      manager_person_id: 'manager', manager_email: 'manager@example.test', manager_resolved_name: 'Manager', manager_status: 'active',
      l2_person_id: null, l2_email: null, l2_manager_name: null, l2_status: null,
      hod_person_id: null, hod_email: null, hod_status: null, effective_manager_email: 'manager@example.test' }) },
    getRoleMembers: async code => data.people.filter(p => p.roles.includes(code) && !data.inactive.includes(p.person_id))
      .map(p => ({ person_id: p.person_id, company_email: p.company_email, leg_rule: code === 40 ? 'finance-grant' : 'security-grant' })),
    getActorRoleCode: async role => ({ IT: 10, Employee: 20, Manager: 30, Finance: 40, Security: 50 })[role],
    listRequestIds: async (viewer, filters) => data.requests.filter(r => (r.requester_employee_id === viewer.person_id || viewer.roles.includes(10)
      || data.provisionals.find(p => p.provisional_id === r.beneficiary_provisional_id)?.hiring_manager_person_id === viewer.person_id)
      && (filters.beneficiary_kind !== 'provisional' || data.provisionals.find(p => p.provisional_id === r.beneficiary_provisional_id)?.reconciled_person_id === null)
      && (filters.beneficiary_kind !== 'reconciled' || data.provisionals.find(p => p.provisional_id === r.beneficiary_provisional_id)?.reconciled_person_id !== null)
      && (filters.beneficiary_id === undefined || (filters.beneficiary_kind === 'reconciled'
        ? data.provisionals.find(p => p.provisional_id === r.beneficiary_provisional_id)?.reconciled_person_id === filters.beneficiary_id
        : r.beneficiary_provisional_id === filters.beneficiary_id))).map(r => r.request_id),
    confirmSku: async (id, sku) => { data.requests = data.requests.map(r => r.request_id === id ? { ...r, sku_code: sku } : r); },
    assetExists: async () => true,
    stockAvailable: async () => data.stock,
    saveAttestation: async request => { data.attestations.push(request.request_id); },
    saveFulfilment: async (_id, verdict) => { data.rungWrites += verdict.rungs.length; },
    issueStock: async (id, recipient) => { if (!data.stock) return null; data.stock = false; data.movements.push(id); data.issuedTo.push(recipient.person_id); return `movement-${data.movements.length}`; },
    workflow: {
      transaction: async fn => fn(tx.workflow), lockRequest: async () => {}, lockSubmission: async () => {},
      insertRequest: async row => { data.requests.push(row); },
      findRequest: async id => data.requests.find(r => r.request_id === id) ?? null,
      findRequestByIdempotencyKey: async key => data.requests.find(r => r.idempotency_key === key) ?? null,
      updateRequestReference: async (id, ref) => {
        data.requests = data.requests.map(r => r.request_id === id ? { ...r, request_ref: ref } : r);
        return data.requests.find(r => r.request_id === id)!;
      },
      nextRequestReference: async year => `REQ-${year}-${String(data.requests.length).padStart(5, '0')}`,
      insertRequestEvent: async row => { const event = { ...row, event_id: BigInt(data.events.length + 1) }; data.events.push(event); return event; },
      upsertRequestCurrent: async row => {
        if (data.failProjection) throw new Error('projection failed');
        data.currents = [...data.currents.filter(r => r.request_id !== row.request_id), row];
      },
      findRequestCurrent: async id => data.currents.find(r => r.request_id === id) ?? null,
      listRequestEvents: async id => data.events.filter(r => r.request_id === id),
      findStateTransition: async input => transitions.find(t => t.from_state_code === input.from_state_code && t.to_state_code === input.to_state_code && t.actor_role === input.actor_role) ?? null,
      hasFinanceApprovalEvent: async id => data.events.some(e => e.request_id === id && e.event_kind === 'approval' && e.approval_leg === 'finance'),
    },
  };
  const db: RequestPortalDb = { transaction: fn => {
    const run = tail.then(async () => {
      const before = structuredClone(data);
      try { return await fn(tx); } catch (error) { data = before; throw error; }
    });
    tail = run.then(() => {}, () => {});
    return run;
  } };
  return { db, get data() { return data; } };
}

// Seed pre-amendment tickets directly to retain coverage of the legacy 210 verification path.
async function legacySubmit(db: RequestPortalDb, input: SubmitRequestInput): Promise<PortalRequestRead> {
  const result = await db.transaction(tx => submitRequest(tx.workflow, { ...input, actor: { actor_employee_id: input.requester_employee_id, actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 } }));
  return (await readPortalRequest(db, result.request.request_id, input.requester_employee_id))!;
}
const submit = (db: RequestPortalDb, employee = 'employee', trigger = 30) => (trigger === 30 ? submitPortalRequest : legacySubmit)(db, {
  idempotency_key: `tap-${employee}`, requester_employee_id: employee, trigger_code: trigger, sku_code: null, platform_choice: null,
  actor: { actor_employee_id: employee, actor_role: 'forged-admin', actor_role_code: 999, origin_system_code: 999 },
});
const verify = (db: RequestPortalDb, request: PortalRequestRead) => verifyPortalRequest(db, {
  request_id: request.request.request_id, person_id: 'it', expected_state_code: 210,
  evidence: { evidence_ref: 'verified HR and loaner register', sku_code: 3, facts: { new_joiner_confirmed: true, no_healthy_loaner_in_city: true } },
});
const decision = (db: RequestPortalDb, request: PortalRequestRead, person_id: string, action: 'approve' | 'reject' | 'cancel' = 'approve') =>
  decidePortalRequest(db, { request_id: request.request.request_id, person_id, action,
    expected_state_code: request.stamp.request_state_code, ...(action === 'reject' ? { reason: 'Need does not hold' } : {}) });
const verdict = (selected: 4 | 9): FulfilmentVerdict => ({ selected_rung: selected,
  rungs: Array.from({ length: selected + 1 }, (_, rung) => ({ rung: rung as 0,
    outcome: rung === selected ? 'passed' : selected === 9 ? 'refused' : 'unevaluable',
    reason_code: `rung_${rung}`, reason_detail: 'IT recorded the source observation' })) });
const fulfil = (db: RequestPortalDb, request: PortalRequestRead, selected: 4 | 9 = 4) => fulfilPortalRequest(db, {
  request_id: request.request.request_id, person_id: 'it', expected_state_code: request.stamp.request_state_code,
  fulfilment: { evidence_ref: 'recorded stock inspection', asset_id: 'asset', city_confirmed: true, verdict: verdict(selected) },
});

describe('authenticated request operations', () => {
  it('submits, verifies, approves, fulfils from stock, and commits issue with real actor roles', async () => {
    const h = harness();
    let read = await submit(h.db);
    expect(read.stamp.request_state_code).toBe(210);
    expect(read.events[0]).toMatchObject({ actor_employee_id: 'employee', actor_role_code: 20, origin_system_code: 10 });
    read = await verify(h.db, read);
    expect(read.stamp.request_state_code).toBe(220);
    read = await decision(h.db, read, 'manager');
    expect(read.stamp.request_state_code).toBe(230);
    read = await fulfil(h.db, read);
    expect(read.stamp.request_state_code).toBe(250);
    read = await executePortalRequest(h.db, { request_id: read.request.request_id, person_id: 'it', expected_state_code: 250 });
    expect(read.stamp).toMatchObject({ request_state_code: 260, terminal_outcome: 'issued' });
    expect(h.data.movements).toEqual(['asset']);
    expect(h.data.events.filter(e => e.event_kind === 'approval')).toHaveLength(1);
    // Original submission remains idempotent after IT confirms a previously null SKU.
    expect((await submit(h.db)).request.request_id).toBe(read.request.request_id);
    expect(h.data.requests).toHaveLength(1);
  });

  it('refuses outsider reads, owner approval, unrelated approval, and sysadmin inheritance', async () => {
    const h = harness(); const pending = await verify(h.db, await submit(h.db));
    await expect(readPortalRequest(h.db, pending.request.request_id, 'other')).rejects.toThrow(RequestAccessError);
    const adminRead = await readPortalRequest(h.db, pending.request.request_id, 'sysadmin');
    expect(adminRead!.allowed_actions).toEqual([]);
    h.data.inactive.push('sysadmin');
    await expect(readPortalRequest(h.db, pending.request.request_id, 'sysadmin')).rejects.toThrow(RequestAccessError);
    h.data.inactive.splice(h.data.inactive.indexOf('sysadmin'), 1);
    for (const who of ['employee', 'other', 'sysadmin', 'finance1']) await expect(decision(h.db, pending, who)).rejects.toThrow(RequestAccessError);
    expect(h.data.events.filter(e => e.event_kind === 'approval')).toHaveLength(0);
  });

  it.each(['finance1', 'finance2'])('allows either equal Finance holder: %s', async who => {
    const h = harness();
    const pending = await fulfil(h.db, await decision(h.db, await verify(h.db, await submit(h.db)), 'manager'), 9);
    expect(pending.stamp.request_state_code).toBe(240);
    expect(pending.approvers.map(p => p.person_id)).toEqual(['finance1', 'finance2']);
    expect((await decision(h.db, pending, who)).stamp.request_state_code).toBe(250);
  });

  it('does not treat unevaluated rungs as permission to buy', async () => {
    const h = harness(); const pending = await decision(h.db, await verify(h.db, await submit(h.db)), 'manager');
    const base = verdict(9);
    const proof: FulfilmentVerdict = { ...base, rungs: base.rungs.map((rung, index) => index === 1 ? { ...rung, outcome: 'unevaluable' } : rung) };
    await expect(fulfilPortalRequest(h.db, { request_id: pending.request.request_id, person_id: 'it', expected_state_code: 230,
      fulfilment: { evidence_ref: 'unresolved coverage', verdict: proof } })).rejects.toThrow('unevaluable');
    expect(h.data.rungWrites).toBe(0);
  });

  it('rolls back approval when the matching transition/projection fails', async () => {
    const h = harness(); const pending = await verify(h.db, await submit(h.db));
    const before = h.data.events.length; h.data.failProjection = true;
    await expect(decision(h.db, pending, 'manager')).rejects.toThrow('projection failed');
    expect(h.data.events).toHaveLength(before);
    expect(h.data.currents[0].request_state_code).toBe(220);
  });

  it('serializes competing decisions and rejects a stale second action', async () => {
    const h = harness(); const pending = await verify(h.db, await submit(h.db));
    const outcomes = await Promise.allSettled([decision(h.db, pending, 'manager'), decision(h.db, pending, 'manager', 'reject')]);
    expect(outcomes.filter(o => o.status === 'fulfilled')).toHaveLength(1);
    expect((outcomes.find(o => o.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(RequestConflictError);
    expect(h.data.events.filter(e => e.approval_leg !== null)).toHaveLength(1);
  });

  it('sends the loser of the last-unit race to Finance without a second issue', async () => {
    const h = harness();
    const ready: PortalRequestRead[] = [];
    for (const who of ['employee', 'employee2']) ready.push(await fulfil(h.db, await decision(h.db, await verify(h.db, await submit(h.db, who)), 'manager')));
    const results = await Promise.all(ready.map(r => executePortalRequest(h.db, { request_id: r.request.request_id, person_id: 'it', expected_state_code: 250 })));
    expect(results.map(r => r.stamp.request_state_code).sort()).toEqual([240, 260]);
    expect(h.data.movements).toHaveLength(1);
  });

  it('keeps rejection and withdrawal distinct and revokes an exited approver', async () => {
    const h = harness(); const first = await verify(h.db, await submit(h.db));
    h.data.inactive.push('manager');
    await expect(decision(h.db, first, 'manager')).rejects.toThrow(RequestAccessError);
    h.data.inactive.length = 0;
    expect((await decision(h.db, first, 'manager', 'reject')).stamp.terminal_outcome).toBe('rejected');
    const second = await submit(h.db, 'employee2');
    expect((await decision(h.db, second, 'employee2', 'cancel')).stamp.terminal_outcome).toBe('cancelled');
  });

  it('requires separate evidenced IT verification rather than a requester checkbox', async () => {
    const h = harness(); const pending = await submit(h.db, 'employee', 50);
    await expect(verifyPortalRequest(h.db, { request_id: pending.request.request_id, person_id: 'employee', expected_state_code: 210,
      evidence: { evidence_ref: 'self claim', sku_code: 3, facts: {} } })).rejects.toThrow(RequestAccessError);
    await expect(verifyPortalRequest(h.db, { request_id: pending.request.request_id, person_id: 'it', expected_state_code: 210,
      evidence: { evidence_ref: 'one screenshot', sku_code: 3, asset_id: 'asset', facts: { is_memory_bound_m1: true } } })).rejects.toThrow(RequestInputError);
    expect(h.data.attestations).toHaveLength(0);
  });

  const outgrownFacts = { workload_constraint_verified: true, constraint_details: 'Windows workload exhausts 8 GB RAM during normal work',
    measurement_from: '2026-01-01', measurement_to: '2026-01-08', workload_ref: 'Seven-day workload trace' };
  const upgradeInput = { idempotency_key: 'owner-first', requester_employee_id: 'employee', trigger_code: 50, sku_code: null,
    platform_choice: false, existing_asset_id: '00000000-0000-4000-8000-000000000001', request_reason: 'Normal work needs more memory',
    actor: { actor_employee_id: 'employee', actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 } };
  const ramPlan = { target_ram_gb: 16, quoted_cost_paise: 250000, remaining_life_until: '2099-01-01',
    eligibility_ref: 'IT lifecycle assessment', memory_upgradeable: true as const, max_memory_gb: 32, compatibility_ref: 'Physical slot and vendor specification inspected' };
  const ramVerdict: FulfilmentVerdict = { selected_rung: 2, rungs: [0, 1, 2].map(rung => ({ rung: rung as 0,
    outcome: rung === 2 ? 'passed' : 'refused', reason_code: 'observed', reason_detail: 'Source checked by IT' })) };
  async function componentReady(h: ReturnType<typeof harness>, plan = ramPlan) {
    let read = await submitPortalRequest(h.db, upgradeInput);
    read = await decision(h.db, read, 'manager');
    read = await verifyPortalRequest(h.db, { request_id: read.request.request_id, person_id: 'it', expected_state_code: 230,
      evidence: { evidence_ref: 'Measured evidence', asset_id: upgradeInput.existing_asset_id, sku_code: 3, facts: outgrownFacts } });
    read = await decision(h.db, read, 'security');
    return fulfilPortalRequest(h.db, { request_id: read.request.request_id, person_id: 'it', expected_state_code: 230,
      fulfilment: { evidence_ref: 'Component quote', asset_id: upgradeInput.existing_asset_id, verdict: ramVerdict, component_upgrade: plan } });
  }
  const completionInput = (read: PortalRequestRead) => ({ request_id: read.request.request_id, person_id: 'it', expected_state_code: 250,
    idempotency_key: '00000000-0000-4000-8000-000000000009', serial_number: 'own-serial', observed_at: new Date().toISOString(),
    evidence_ref: 'Installation receipt and functional test', installed_ram_gb: 16, functional_check_passed: true as const, actual_cost_paise: 200000 });
  it('requires Finance and completes RAM without stock issue, then replays exactly once', async () => {
    const h = harness(); let read = await componentReady(h);
    expect(read.stamp.request_state_code).toBe(240);
    await expect(completePortalComponentUpgrade(h.db, completionInput(read))).rejects.toThrow(RequestConflictError);
    read = await decision(h.db, read, 'finance1');
    const itRead = (await readPortalRequest(h.db, read.request.request_id, 'it'))!;
    expect(itRead.allowed_actions).toContain('complete_component');
    expect(itRead.allowed_actions).not.toContain('execute');
    const input = completionInput(read);
    await expect(completePortalComponentUpgrade(h.db, { ...input, person_id: 'employee' })).rejects.toThrow(RequestAccessError);
    read = await completePortalComponentUpgrade(h.db, input);
    expect(read.stamp).toMatchObject({ request_state_code: 265, terminal_outcome: 'component_upgraded' });
    expect(h.data.componentAsset.ram_gb).toBe(16); expect(h.data.issuedTo).toEqual([]);
    expect(read.events.find(e => e.event_kind === 'execution_attempt')!.delta.component_completion).toMatchObject({ service_event_id: 'component-service', capture_id: 'new-capture' });
    expect((await completePortalComponentUpgrade(h.db, input)).stamp.request_state_code).toBe(265);
    expect(h.data.componentWrites).toBe(1);
    await expect(completePortalComponentUpgrade(h.db, { ...input, actual_cost_paise: 1 })).rejects.toThrow(RequestConflictError);
  });
  it.each(['serial', 'cost', 'target', 'functional', 'held', 'capture', 'finance', 'rollback', 'exited', 'exit-at-lock'])('refuses unsafe RAM completion and leaves observations untouched: %s', async failure => {
    const h = harness(); let read = await componentReady(h); read = await decision(h.db, read, 'finance1');
    const input = completionInput(read);
    if (failure === 'serial') input.serial_number = 'WRONG';
    if (failure === 'cost') input.actual_cost_paise = 250001;
    if (failure === 'target') input.installed_ram_gb = 32;
    if (failure === 'held') h.data.componentHeld = false;
    if (failure === 'exited') h.data.inactive.push('employee');
    if (failure === 'exit-at-lock') h.data.exitOnComponentRead = true;
    if (failure === 'capture') h.data.componentAsset.expected_capture_id = 'changed';
    if (failure === 'finance') h.data.events = h.data.events.filter(e => e.approval_leg !== 'finance');
    if (failure === 'rollback') h.data.failProjection = true;
    await expect(completePortalComponentUpgrade(h.db, failure === 'functional' ? { ...input, functional_check_passed: false as never } : input)).rejects.toThrow();
    expect(h.data.componentWrites).toBe(0); expect(h.data.componentAsset.ram_gb).toBe(8);
    expect(h.data.currents[0].request_state_code).toBe(250);
  });
  it('rechecks requester eligibility after locking the component-plan asset', async () => {
    const h = harness(); h.data.exitOnComponentRead = true;
    await expect(componentReady(h)).rejects.toThrow(RequestAccessError);
    expect(h.data.rungWrites).toBe(0); expect(h.data.componentWrites).toBe(0);
    expect(h.data.currents[0].request_state_code).toBe(230);
  });
  it.each(['life', 'maximum', 'not-upgradeable', 'mac', 'same-size'])('refuses unsupported component plans: %s', async failure => {
    const h = harness(); const plan = { ...ramPlan };
    if (failure === 'life') plan.remaining_life_until = new Date().toISOString().slice(0, 10);
    if (failure === 'maximum') plan.max_memory_gb = 8;
    if (failure === 'not-upgradeable') plan.memory_upgradeable = false as never;
    if (failure === 'mac') h.data.componentAsset.model = 'MacBook M1';
    if (failure === 'same-size') h.data.componentAsset.ram_gb = 16;
    await expect(componentReady(h, plan)).rejects.toThrow(RequestInputError);
    expect(h.data.rungWrites).toBe(0); expect(h.data.componentWrites).toBe(0);
  });
  it.each(['manager', 'other'])('routes new upgrades to one owner or override before separate IT evidence: %s', async approver => {
    const h = harness();
    let read = await submitPortalRequest(h.db, upgradeInput);
    expect(read.stamp.request_state_code).toBe(220);
    expect(read.approvers.map(p => p.person_id)).toEqual(['manager', 'other']);
    expect(read.events[0].delta.request_context).toMatchObject({ asset_id: upgradeInput.existing_asset_id,
      reason: upgradeInput.request_reason, asset_snapshot: { ram: '8 GB' } });
    expect((await readPortalRequest(h.db, read.request.request_id, 'it'))!.allowed_actions).not.toContain('verify');
    read = await decidePortalRequest(h.db, { request_id: read.request.request_id, person_id: approver, action: 'approve', expected_state_code: 220, reason: 'Yes: justified workload' });
    expect(read.stamp.request_state_code).toBe(230);
    expect(read.events.find(e => e.event_kind === 'approval')?.delta.reason).toBe('Yes: justified workload');
    expect((await readPortalRequest(h.db, read.request.request_id, 'it'))!.allowed_actions).toContain('verify');
    expect((await readPortalRequest(h.db, read.request.request_id, 'it'))!.allowed_actions).not.toContain('fulfil');
    await expect(readPortalRequest(h.db, read.request.request_id, approver === 'manager' ? 'other' : 'manager')).resolves.not.toBeNull();
    const evidence = { evidence_ref: 'Measured evidence', asset_id: upgradeInput.existing_asset_id, sku_code: 3, facts: outgrownFacts };
    await expect(verifyPortalRequest(h.db, { request_id: read.request.request_id, person_id: 'it', expected_state_code: 230,
      evidence: { ...evidence, asset_id: 'different' } })).rejects.toThrow('submitted asset');
    h.data.people = h.data.people.map(p => p.person_id === 'sysadmin' ? { ...p, company_email: 'staff2@ops.example.org' } : p);
    read = await verifyPortalRequest(h.db, { request_id: read.request.request_id, person_id: 'sysadmin', expected_state_code: 230, evidence });
    expect(read.stamp.request_state_code).toBe(225);
    read = await decision(h.db, read, 'security');
    expect(read.stamp.request_state_code).toBe(230);
    expect((await readPortalRequest(h.db, read.request.request_id, 'sysadmin'))!.allowed_actions).toContain('fulfil');
    expect((await submitPortalRequest(h.db, upgradeInput)).request.request_id).toBe(read.request.request_id);
    await expect(submitPortalRequest(h.db, { ...upgradeInput, request_reason: 'Changed reason' })).rejects.toThrow(DuplicateIdempotencyKeyError);
  });
  it('keeps active CoFounder approval available after the snapshotted owner exits', async () => {
    const h = harness(); const read = await submitPortalRequest(h.db, upgradeInput);
    h.data.inactive.push('manager');
    const loaded = await readPortalRequest(h.db, read.request.request_id, 'other');
    expect(loaded!.approvers.map(p => p.person_id)).toEqual(['other']);
    expect(loaded!.allowed_actions).toContain('approve');
    expect((await decision(h.db, loaded!, 'other')).stamp.request_state_code).toBe(230);
  });
  it('refuses missing, unowned or unsupported request context and oversized approval notes', async () => {
    const h = harness();
    await expect(submitPortalRequest(h.db, { ...upgradeInput, existing_asset_id: undefined })).rejects.toThrow(RequestInputError);
    await expect(submitPortalRequest(h.db, { ...upgradeInput, request_reason: ' ' })).rejects.toThrow(RequestInputError);
    await expect(submitPortalRequest(h.db, { ...upgradeInput, request_reason: 'x'.repeat(2001) })).rejects.toThrow(RequestInputError);
    await expect(submitPortalRequest(h.db, { ...upgradeInput, existing_asset_id: '00000000-0000-4000-8000-000000000002' })).rejects.toThrow(RequestAccessError);
    const read = await submitPortalRequest(h.db, upgradeInput);
    await expect(decidePortalRequest(h.db, { request_id: read.request.request_id, person_id: 'manager', action: 'approve', expected_state_code: 220, reason: 'x'.repeat(1001) })).rejects.toThrow(RequestInputError);
  });

  it('accepts evidenced non-M1 workload constraints and retains manager approval', async () => {
    const h = harness(); const pending = await submit(h.db, 'employee', 50);
    const evidence = { evidence_ref: 'IT workload review', sku_code: 3, asset_id: 'windows-device', facts: outgrownFacts };
    await expect(verifyPortalRequest(h.db, { request_id: pending.request.request_id, person_id: 'employee', expected_state_code: 210,
      evidence })).rejects.toThrow(RequestAccessError);
    const verified = await verifyPortalRequest(h.db, { request_id: pending.request.request_id, person_id: 'it', expected_state_code: 210, evidence });
    expect(verified.stamp.request_state_code).toBe(220);
    expect(verified.approvers.map(person => person.person_id)).toEqual(['manager']);
    expect(h.data.attestations).toHaveLength(1);
    expect(h.data.events.find(event => event.event_kind === 'evidence_attestation')?.delta.facts).toEqual(outgrownFacts);
    expect(h.data.movements).toHaveLength(0);
  });

  it.each([
    ['false attestation', { workload_constraint_verified: false }, 'asset'],
    ['missing attestation', { workload_constraint_verified: undefined }, 'asset'],
    ['missing details', { constraint_details: undefined }, 'asset'],
    ['blank details', { constraint_details: ' ' }, 'asset'],
    ['long details', { constraint_details: 'x'.repeat(2001) }, 'asset'],
    ['blank workload reference', { workload_ref: ' ' }, 'asset'],
    ['long workload reference', { workload_ref: 'x'.repeat(2001) }, 'asset'],
    ['short measurement', { measurement_to: '2026-01-07' }, 'asset'],
    ['invalid measurement', { measurement_from: '2026-02-30', measurement_to: '2026-03-08' }, 'asset'],
    ['future measurement', { measurement_to: '2099-01-08' }, 'asset'],
    ['missing asset', {}, undefined],
    ['generic failure cannot fall back to legacy', { workload_constraint_verified: false, is_memory_bound_m1: true,
      memory_pressure_verified: true, swap_verified: true }, 'asset'],
  ] as const)('refuses outgrown evidence: %s', async (_label, changes, asset_id) => {
    const h = harness(); const pending = await submit(h.db, 'employee', 50);
    const facts = Object.fromEntries(Object.entries({ ...outgrownFacts, ...changes }).filter(([, value]) => value !== undefined));
    await expect(verifyPortalRequest(h.db, { request_id: pending.request.request_id, person_id: 'it', expected_state_code: 210,
      evidence: { evidence_ref: 'IT workload review', sku_code: 3, asset_id, facts } })).rejects.toThrow(RequestInputError);
    expect(h.data.attestations).toHaveLength(0);
    expect(h.data.currents[0].request_state_code).toBe(210);
  });

  it('binds joiner replay, snapshots both IT-raised need approvers, scopes the hiring manager, and issues only after reconciliation', async () => {
    const h = harness();
    const input = { idempotency_key: 'joiner-1', requester_employee_id: 'it', trigger_code: 30, sku_code: null, platform_choice: null,
      beneficiary: { full_name: 'New Joiner', start_date: '2026-10-01', role_text: null, level_text: null,
        location_text: 'Bengaluru', hiring_manager_person_id: 'hiring' },
      actor: { actor_employee_id: 'it', actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 } } as const;
    const pending = await submitPortalRequest(h.db, input);
    expect((await submitPortalRequest(h.db, input)).request.request_id).toBe(pending.request.request_id);
    await expect(submitPortalRequest(h.db, { ...input, beneficiary: { ...input.beneficiary, full_name: 'Changed' } })).rejects.toThrow(DuplicateIdempotencyKeyError);
    expect(h.data.provisionals).toHaveLength(1);
    const queued = await listPortalRequests(h.db, { beneficiary_id: pending.request.beneficiary_provisional_id!, beneficiary_kind: 'provisional' }, 'hiring');
    expect(queued).toHaveLength(1);
    h.data.people[h.data.people.findIndex(person => person.person_id === 'it')] = { ...h.data.people.find(person => person.person_id === 'it')!, roles: [] };
    let read = await verifyPortalRequest(h.db, { request_id: pending.request.request_id, person_id: 'it2', expected_state_code: 210,
      evidence: { evidence_ref: 'HR joiner confirmation', sku_code: 3, facts: { new_joiner_confirmed: true, no_healthy_loaner_in_city: true } } });
    expect(read.approvers.map(a => a.person_id).sort()).toEqual(['hiring', 'manager']);
    read = await decision(h.db, read, 'manager');
    expect(read.stamp.request_state_code).toBe(220);
    expect(read.allowed_actions).not.toContain('approve');
    expect(read.allowed_actions).not.toContain('reject');
    read = await decision(h.db, read, 'hiring');
    read = await fulfilPortalRequest(h.db, { request_id: read.request.request_id, person_id: 'it2', expected_state_code: 230,
      fulfilment: { evidence_ref: 'recorded stock inspection', asset_id: 'asset', city_confirmed: true, verdict: verdict(4) } });
    await expect(executePortalRequest(h.db, { request_id: read.request.request_id, person_id: 'it2', expected_state_code: 250 })).rejects.toThrow(RequestConflictError);
    h.data.provisionals[0] = { ...h.data.provisionals[0]!, reconciled_person_id: 'employee2' };
    h.data.beneficiaryFields.set('employee2', { company_email: null, office_city: null });
    expect((await readPortalRequest(h.db, pending.request.request_id, 'hiring'))!.beneficiary).toMatchObject({
      reconciled_person_id: 'employee2', company_email: null, office_city: null,
    });
    expect(await listPortalRequests(h.db, { beneficiary_id: pending.request.beneficiary_provisional_id!, beneficiary_kind: 'provisional' }, 'hiring')).toHaveLength(0);
    expect(await listPortalRequests(h.db, { beneficiary_id: 'employee2', beneficiary_kind: 'reconciled' }, 'hiring')).toHaveLength(1);
    read = await executePortalRequest(h.db, { request_id: read.request.request_id, person_id: 'it2', expected_state_code: 250 });
    expect(read.stamp.request_state_code).toBe(260);
    expect(h.data.issuedTo).toEqual(['employee2']);
  });

  it('does not grant submit authority by naming yourself as hiring manager', async () => {
    const h = harness();
    await expect(submitPortalRequest(h.db, { idempotency_key: 'forged-manager', requester_employee_id: 'employee', trigger_code: 30,
      sku_code: null, platform_choice: null, beneficiary: { full_name: 'Joiner', start_date: '2026-10-01', role_text: null,
        level_text: null, location_text: 'Bengaluru', hiring_manager_person_id: 'employee' },
      actor: { actor_employee_id: 'employee', actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 } })).rejects.toThrow(RequestAccessError);
  });

  it('permits an exact named manager to reuse an already-assigned provisional row without a new direct-report lookup', async () => {
    const h = harness();
    const created = await submitPortalRequest(h.db, { idempotency_key: 'it-created-row', requester_employee_id: 'it', trigger_code: 30,
      sku_code: null, platform_choice: null, beneficiary: { full_name: 'Joiner', start_date: '2026-10-01', role_text: null,
        level_text: null, location_text: 'Bengaluru', hiring_manager_person_id: 'hiring' },
      actor: { actor_employee_id: 'it', actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 } });
    h.data.managerQualified.length = 0;
    await expect(submitPortalRequest(h.db, { idempotency_key: 'manager-reuse', requester_employee_id: 'hiring', trigger_code: 30,
      sku_code: null, platform_choice: null, beneficiary_provisional_id: created.request.beneficiary_provisional_id!,
      actor: { actor_employee_id: 'hiring', actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 } })).resolves.toMatchObject({
        request: { beneficiary_provisional_id: created.request.beneficiary_provisional_id },
      });
  });

  it('keeps legacy manager routing approvable and permits cancellation while manager approval is pending', async () => {
    const h = harness();
    const pending = await verify(h.db, await submit(h.db));
    const last = h.data.events.length - 1;
    h.data.events[last] = { ...h.data.events[last]!, delta: { routing: { manager_person_id: 'manager' } } };
    expect((await decision(h.db, pending, 'manager')).stamp.request_state_code).toBe(230);
    const another = await verify(h.db, await submit(h.db, 'employee2'));
    expect((await decision(h.db, another, 'employee2', 'cancel')).stamp.terminal_outcome).toBe('cancelled');
  });

  it('preserves the immutable L2 routing leg while labeling an additional named manager as manager', async () => {
    const h = harness();
    const pending = await verify(h.db, await submit(h.db));
    const last = h.data.events.length - 1;
    h.data.events[last] = { ...h.data.events[last]!, delta: { routing: {
      manager_person_id: 'manager', leg_rule: 'L2', required_manager_person_ids: ['manager', 'hiring'],
    } } };
    const read = await readPortalRequest(h.db, pending.request.request_id, 'manager');
    expect(read?.approvers.map(({ person_id, leg_rule }) => ({ person_id, leg_rule }))).toEqual([
      { person_id: 'manager', leg_rule: 'L2' }, { person_id: 'hiring', leg_rule: 'manager' },
    ]);
  });

  it.each([
    [10, 3, null, { os: 'Windows 10 Pro' }, true],
    [10, 3, null, { purchase_date: '2000-01-01' }, true],
    [10, 3, null, { purchase_date: '2099-01-01', os: 'Windows 11' }, false],
    [20, 3, null, { repair_cost_paise: '50000', replacement_price_paise: '100000' }, true],
    [20, 3, null, { repair_cost_paise: '49999', replacement_price_paise: '100000', repairs_last_12_months: 2 }, false],
    [20, 3, null, { repairs_last_12_months: 3 }, true],
    [40, 1, null, { became_developer: true }, true],
    [40, 3, null, { became_developer: true }, false],
    [40, 2, true, { promotion_confirmed: true, grade: '3A' }, true],
    [40, 2, true, { promotion_confirmed: true, grade: '2A' }, false],
    [50, 1, null, { is_memory_bound_m1: true, memory_pressure_verified: true, swap_verified: true,
      measurement_from: '2026-01-01', measurement_to: '2026-01-08', workload_ref: 'Real workload trace' }, true],
    [50, 1, null, { is_memory_bound_m1: true, memory_pressure_verified: true, swap_verified: true,
      measurement_from: '2026-01-01', measurement_to: '2026-01-07', workload_ref: 'Real workload trace' }, false],
    [50, 1, null, { is_memory_bound_m1: false, memory_pressure_verified: true, swap_verified: true,
      measurement_from: '2026-01-01', measurement_to: '2026-01-08', workload_ref: 'Real workload trace' }, false],
    [50, 1, null, { is_memory_bound_m1: true, memory_pressure_verified: false, swap_verified: true,
      measurement_from: '2026-01-01', measurement_to: '2026-01-08', workload_ref: 'Real workload trace' }, false],
    [50, 1, null, { is_memory_bound_m1: true, memory_pressure_verified: true, swap_verified: false,
      measurement_from: '2026-01-01', measurement_to: '2026-01-08', workload_ref: 'Real workload trace' }, false],
  ] as const)('enforces original trigger %s evidence and SKU boundary %#', async (trigger, sku, platform, facts, valid) => {
    const h = harness();
    const pending = await legacySubmit(h.db, { idempotency_key: 'policy-boundary', requester_employee_id: 'employee',
      trigger_code: trigger, sku_code: null, platform_choice: platform,
      actor: { actor_employee_id: 'employee', actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 } });
    const action = verifyPortalRequest(h.db, { request_id: pending.request.request_id, person_id: 'it', expected_state_code: 210,
      evidence: { evidence_ref: 'Verified policy boundary evidence', asset_id: 'asset', sku_code: sku, facts } });
    if (valid) expect((await action).stamp.request_state_code).toBe(220);
    else { await expect(action).rejects.toThrow(RequestInputError); expect(h.data.currents[0].request_state_code).toBe(210); }
  });
});
