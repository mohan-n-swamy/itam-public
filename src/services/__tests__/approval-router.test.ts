import { describe, expect, it } from 'vitest';
import {
  appendRoutingDecision,
  ApproverEmailMissingError,
  ChainUnresolvableError,
  FinanceGrantMissingError,
  InvalidTriggerCodeError,
  PoolCheckNotRecordedError,
  resolveApprovalChain,
  StaleSubstrateRefusedError,
  TRIGGER_EOL,
  TRIGGER_NEW_JOINER,
  type ApprovalRouterDb,
  type HierarchyRow,
  type PoolCheckResult,
  type RequestRef,
  type ResolvedChain,
  type RoleGrantRow,
} from '../approval-router.js';

const NOW = new Date('2026-08-24T10:00:00.000Z');
const FRESH_WATERMARK = { read_at: new Date('2026-08-24T09:55:00.000Z') };
const STALE_WATERMARK = { read_at: new Date('2026-08-24T08:00:00.000Z') };
const BOUND_MS = 30 * 60 * 1000; // 30 minutes

function baseRequest(overrides: Partial<RequestRef> = {}): RequestRef {
  return { request_id: 'REQ-1', requester_person_id: 'P-REQ', asset_id: null, ...overrides };
}

function hierarchyRow(overrides: Partial<HierarchyRow> = {}): HierarchyRow {
  return {
    person_id: 'P-REQ',
    hrms_employee_id: 'DBX-REQ',
    name: 'Requester Person',
    company_email: 'requester@ops.example.org',
    manager_person_id: 'P-MGR',
    manager_email: 'manager@ops.example.org',
    manager_resolved_name: 'Manager Person',
    manager_status: 'active',
    l2_person_id: 'P-L2',
    l2_email: 'l2@ops.example.org',
    l2_manager_name: 'L2 Person',
    l2_status: 'active',
    hod_person_id: 'P-HOD',
    hod_email: 'hod@ops.example.org',
    hod_status: 'active',
    effective_manager_email: 'manager@ops.example.org',
    ...overrides,
  };
}

type FakeDbConfig = Readonly<{
  hierarchy?: HierarchyRow | null;
  watermark?: Readonly<{ read_at: Date }> | null;
  poolCheck?: PoolCheckResult | null;
  grants?: Readonly<Record<string, RoleGrantRow | null>>;
  grantTargets?: Readonly<Record<string, Readonly<{ person_id: string; company_email: string | null; status: 'active' | 'pending' | 'missing' | 'exited' }> | null>>;
}>;

function fakeDb(config: FakeDbConfig): ApprovalRouterDb {
  const grants = config.grants ?? {};
  const grantTargets = config.grantTargets ?? {};
  return {
    getHierarchyRow: async () => config.hierarchy ?? null,
    getSubstrateWatermark: async () => config.watermark ?? FRESH_WATERMARK,
    getPoolCheckResult: async () => (config.poolCheck === undefined ? { requires_purchase: false } : config.poolCheck),
    getRoleGrant: async (code) => (code in grants ? grants[code] : null),
    getGrantTargetPerson: async (hrms_employee_id) =>
      hrms_employee_id in grantTargets ? grantTargets[hrms_employee_id] : null,
  };
}

const FINANCE_GRANT: RoleGrantRow = { role_grant_code: 'FINANCE_APPROVER', hrms_employee_id: 'DBX-FIN' };
const FINANCE_TARGET = { person_id: 'P-FIN', company_email: 'staff1@ops.example.org', status: 'active' as const };

describe('approval-router: resolveApprovalChain', () => {
  it('resolves the manager leg only when no purchase is required (pool check satisfied, no asset)', async () => {
    const db = fakeDb({ hierarchy: hierarchyRow(), poolCheck: { requires_purchase: false } });
    const chain: ResolvedChain = await resolveApprovalChain(db, {
      request: baseRequest(),
      trigger_code: TRIGGER_NEW_JOINER,
      staleSubstrateBoundMs: BOUND_MS,
      now: NOW,
    });
    expect(chain.approvers).toEqual([{ person_id: 'P-MGR', company_email: 'manager@ops.example.org', leg_rule: 'manager' }]);
  });

  it('resolves manager + finance-grant legs when the pool check requires a purchase', async () => {
    const db = fakeDb({
      hierarchy: hierarchyRow(),
      poolCheck: { requires_purchase: true },
      grants: { FINANCE_APPROVER: FINANCE_GRANT },
      grantTargets: { 'DBX-FIN': FINANCE_TARGET },
    });
    const chain = await resolveApprovalChain(db, {
      request: baseRequest(),
      trigger_code: TRIGGER_EOL,
      staleSubstrateBoundMs: BOUND_MS,
      now: NOW,
    });
    expect(chain.approvers).toEqual([
      { person_id: 'P-MGR', company_email: 'manager@ops.example.org', leg_rule: 'manager' },
      { person_id: 'P-FIN', company_email: 'staff1@ops.example.org', leg_rule: 'finance-grant' },
    ]);
  });

  it('escalates to L2 when the manager is exited', async () => {
    const db = fakeDb({
      hierarchy: hierarchyRow({ manager_status: 'exited', effective_manager_email: 'l2@ops.example.org' }),
      poolCheck: { requires_purchase: false },
    });
    const chain = await resolveApprovalChain(db, {
      request: baseRequest(),
      trigger_code: TRIGGER_EOL,
      staleSubstrateBoundMs: BOUND_MS,
      now: NOW,
    });
    expect(chain.approvers).toEqual([{ person_id: 'P-L2', company_email: 'l2@ops.example.org', leg_rule: 'L2' }]);
  });

  it('escalates to HOD when both manager and L2 are exited', async () => {
    const db = fakeDb({
      hierarchy: hierarchyRow({ manager_status: 'exited', l2_status: 'exited', effective_manager_email: 'hod@ops.example.org' }),
      poolCheck: { requires_purchase: false },
    });
    const chain = await resolveApprovalChain(db, {
      request: baseRequest(),
      trigger_code: TRIGGER_EOL,
      staleSubstrateBoundMs: BOUND_MS,
      now: NOW,
    });
    expect(chain.approvers).toEqual([{ person_id: 'P-HOD', company_email: 'hod@ops.example.org', leg_rule: 'HOD' }]);
  });

  // --- The six named refusals -------------------------------------------

  it('throws InvalidTriggerCodeError for a trigger code outside the closed set', async () => {
    const db = fakeDb({ hierarchy: hierarchyRow() });
    await expect(
      resolveApprovalChain(db, { request: baseRequest(), trigger_code: 999, staleSubstrateBoundMs: BOUND_MS, now: NOW }),
    ).rejects.toThrow(InvalidTriggerCodeError);
  });

  it('throws ChainUnresolvableError when manager, L2 and HOD are all exited (the null-chain, all-exited cause)', async () => {
    const db = fakeDb({
      hierarchy: hierarchyRow({ manager_status: 'exited', l2_status: 'exited', hod_status: 'exited', effective_manager_email: null }),
    });
    await expect(
      resolveApprovalChain(db, { request: baseRequest(), trigger_code: TRIGGER_EOL, staleSubstrateBoundMs: BOUND_MS, now: NOW }),
    ).rejects.toThrow(ChainUnresolvableError);
  });

  it('throws ApproverEmailMissingError when a non-exited chain member has no company_email (the null-chain, data-quality cause)', async () => {
    const db = fakeDb({
      hierarchy: hierarchyRow({ manager_status: 'active', manager_email: null, effective_manager_email: null }),
    });
    await expect(
      resolveApprovalChain(db, { request: baseRequest(), trigger_code: TRIGGER_EOL, staleSubstrateBoundMs: BOUND_MS, now: NOW }),
    ).rejects.toThrow(ApproverEmailMissingError);
  });

  it('throws StaleSubstrateRefusedError past the staleness bound', async () => {
    const db = fakeDb({ hierarchy: hierarchyRow(), watermark: STALE_WATERMARK });
    await expect(
      resolveApprovalChain(db, { request: baseRequest(), trigger_code: TRIGGER_EOL, staleSubstrateBoundMs: BOUND_MS, now: NOW }),
    ).rejects.toThrow(StaleSubstrateRefusedError);
  });

  it('throws PoolCheckNotRecordedError when request-workflow has recorded no pool-check result', async () => {
    const db = fakeDb({ hierarchy: hierarchyRow(), poolCheck: null });
    await expect(
      resolveApprovalChain(db, { request: baseRequest(), trigger_code: TRIGGER_EOL, staleSubstrateBoundMs: BOUND_MS, now: NOW }),
    ).rejects.toThrow(PoolCheckNotRecordedError);
  });

  it('throws FinanceGrantMissingError when the FINANCE_APPROVER grant is absent', async () => {
    const db = fakeDb({ hierarchy: hierarchyRow(), poolCheck: { requires_purchase: true }, grants: {} });
    await expect(
      resolveApprovalChain(db, { request: baseRequest(), trigger_code: TRIGGER_EOL, staleSubstrateBoundMs: BOUND_MS, now: NOW }),
    ).rejects.toThrow(FinanceGrantMissingError);
  });

  it('throws FinanceGrantMissingError when the FINANCE_APPROVER grant target has exited', async () => {
    const db = fakeDb({
      hierarchy: hierarchyRow(),
      poolCheck: { requires_purchase: true },
      grants: { FINANCE_APPROVER: FINANCE_GRANT },
      grantTargets: { 'DBX-FIN': { person_id: 'P-FIN', company_email: 'staff1@ops.example.org', status: 'exited' } },
    });
    await expect(
      resolveApprovalChain(db, { request: baseRequest(), trigger_code: TRIGGER_EOL, staleSubstrateBoundMs: BOUND_MS, now: NOW }),
    ).rejects.toThrow(FinanceGrantMissingError);
  });

  // --- The N19 / N34 / N30 named wires, and the appendRoutingDecision wire -

  it('N19: throws NEEDS_LIVE_WIRE when no staleness bound is supplied', async () => {
    const db = fakeDb({ hierarchy: hierarchyRow() });
    await expect(
      resolveApprovalChain(db, {
        request: baseRequest(),
        trigger_code: TRIGGER_EOL,
        staleSubstrateBoundMs: Number.NaN,
        now: NOW,
      }),
    ).rejects.toThrow(/NEEDS_LIVE_WIRE: N19/);
  });

  it('N34: the FinanceGrantMissingError message names N34 rather than hard-coding a hrms_employee_id', async () => {
    const db = fakeDb({ hierarchy: hierarchyRow(), poolCheck: { requires_purchase: true }, grants: {} });
    await expect(
      resolveApprovalChain(db, { request: baseRequest(), trigger_code: TRIGGER_EOL, staleSubstrateBoundMs: BOUND_MS, now: NOW }),
    ).rejects.toThrow(/N34/);
  });

  it('N30: throws NEEDS_LIVE_WIRE naming the security-exception predicate when a request touches an asset', async () => {
    const db = fakeDb({ hierarchy: hierarchyRow(), poolCheck: { requires_purchase: false } });
    await expect(
      resolveApprovalChain(db, {
        request: baseRequest({ asset_id: 'ASSET-99' }),
        trigger_code: TRIGGER_EOL,
        staleSubstrateBoundMs: BOUND_MS,
        now: NOW,
      }),
    ).rejects.toThrow(/NEEDS_LIVE_WIRE: N30/);
  });

  it('appendRoutingDecision: throws NEEDS_LIVE_WIRE naming the routing-decision representation wire', () => {
    expect(() => appendRoutingDecision('REQ-1', { approvers: [] })).toThrow(/NEEDS_LIVE_WIRE/);
  });
});
