import { describe, expect, it } from 'vitest';
import type { Queryable } from '../../pool.js';
import { getSkuDetailForCard } from '../../../services/catalog.js';
import {
  createRequestPortalDb,
  createApprovalRouterDb,
  createCatalogDb,
  createFulfilmentResolverDeps,
  createRequestWorkflowDb,
  open_markers,
} from '../door-adapters.js';

type CapturedQuery = Readonly<{ text: string; values: readonly unknown[] | undefined }>;

function sql(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

class CapturingQueryable implements Queryable {
  readonly calls: CapturedQuery[] = [];
  private readonly replies: { rows: unknown[]; rowCount: number | null }[];

  constructor(replies: { rows: unknown[]; rowCount?: number | null }[] = []) {
    this.replies = replies.map((reply: { rows: unknown[]; rowCount?: number | null }) => ({
      rows: reply.rows,
      rowCount: reply.rowCount ?? reply.rows.length,
    }));
  }

  async query(text: string, values?: readonly unknown[]): Promise<{ rows: any[]; rowCount: number | null }> {
    this.calls.push({ text, values });
    const reply = this.replies.shift();
    if (!reply) return { rows: [], rowCount: 0 };
    return { rows: reply.rows as any[], rowCount: reply.rowCount };
  }
}

class ThrowingQueryable implements Queryable {
  constructor(private readonly error: Error) {}

  async query(_text: string, _values?: readonly unknown[]): Promise<{ rows: any[]; rowCount: number | null }> {
    throw this.error;
  }
}

class CapturingHandle extends CapturingQueryable {
  async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
    return fn(this);
  }

  async end(): Promise<void> {}
}

describe('door pg adapters', () => {
  it('resolves the catalogue calendar boundary when the composed app returns PostgreSQL DATE strings', async () => {
    const q = new CapturingQueryable([{ rows: [{ sku_code: 3, active: true, spec_text: 'Source specification', platform_choice_allowed: false }] },
      { rows: [
        { sku_code: 3, effective_from: '2026-09-07', superseded_on: null, sku_alias: 'Current specification', unit_price_paise: null },
        { sku_code: 3, effective_from: '2026-08-01', superseded_on: '2026-09-07', sku_alias: 'Superseded specification', unit_price_paise: null },
      ] }]);
    const card = await getSkuDetailForCard(createCatalogDb(q), 3, new Date('2026-09-07T00:00:00.000Z'));
    expect(card.sku_alias).toBe('Current specification');
    expect(card.unit_price).toBe('NEEDS_LIVE_WIRE');
    expect(q.calls[1].text).toContain('effective_from::text');
  });

  it('RequestWorkflowDb inserts request with M47 request columns and ordered params', async () => {
    const now = new Date('2026-08-25T01:02:03.000Z');
    const db = new CapturingHandle();
    await createRequestWorkflowDb(db).insertRequest({
      request_id: '11111111-1111-4111-8111-111111111111',
      idempotency_key: 'idem-1',
      request_ref: null,
      requester_employee_id: 'person-1',
      trigger_code: 10,
      sku_code: 2,
      platform_choice: true,
      created_at: now,
    });

    expect(sql(db.calls[0]!.text)).toBe(
      'INSERT INTO request ( request_id, idempotency_key, request_ref, requester_employee_id, trigger_code, sku_code, platform_choice, beneficiary_provisional_id, created_at, software_product_id ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
    );
    expect(db.calls[0]?.text).not.toContain('itam.request');
    expect(db.calls[0]?.values).toEqual([
      '11111111-1111-4111-8111-111111111111',
      'idem-1',
      null,
      'person-1',
      10,
      2,
      true,
      null,
      now,
      null,
    ]);
  });

  it('RequestWorkflowDb findRequestByIdempotencyKey filters exact idempotency_key column', async () => {
    const createdAt = new Date('2026-08-25T01:02:03.000Z');
    const db = new CapturingHandle([
      {
        rows: [
          {
            request_id: '11111111-1111-4111-8111-111111111111',
            idempotency_key: 'idem-1',
            request_ref: null,
            requester_employee_id: 'person-1',
            trigger_code: 10,
            sku_code: 2,
            platform_choice: true,
            created_at: createdAt,
          },
        ],
      },
    ]);

    const row = await createRequestWorkflowDb(db).findRequestByIdempotencyKey('idem-1');

    expect(sql(db.calls[0]!.text)).toBe(
      'SELECT request_id, idempotency_key, request_ref, requester_employee_id, trigger_code, sku_code, platform_choice, beneficiary_provisional_id, created_at, software_product_id FROM request WHERE idempotency_key = $1',
    );
    expect(db.calls[0]?.values).toEqual(['idem-1']);
    expect(row?.idempotency_key).toBe('idem-1');
  });

  it('RequestWorkflowDb maps request_event bigint strings to bigint and Date through', async () => {
    const eventAt = new Date('2026-08-25T02:03:04.000Z');
    const db = new CapturingHandle([
      {
        rows: [
          {
            event_id: '9223372036854775806',
            request_id: 'req-1',
            event_kind: 'approval',
            approval_leg: 'finance',
            from_state_code: null,
            to_state_code: null,
            actor_employee_id: 'person-2',
            actor_role_code: 7,
            origin_system_code: 8,
            event_at: eventAt,
            corrects_event_id: '9',
            delta: { ok: true },
          },
        ],
      },
    ]);

    const row = await createRequestWorkflowDb(db).insertRequestEvent({
      request_id: 'req-1',
      event_kind: 'approval',
      approval_leg: 'finance',
      from_state_code: null,
      to_state_code: null,
      actor_employee_id: 'person-2',
      actor_role_code: 7,
      origin_system_code: 8,
      event_at: eventAt,
      corrects_event_id: 9n,
      delta: { ok: true },
    });

    expect(db.calls[0]?.text).toContain('INSERT INTO request_event');
    expect(db.calls[0]?.values).toEqual(['req-1', 'approval', 'finance', null, null, 'person-2', 7, 8, eventAt, 9n, { ok: true }]);
    expect(row.event_id).toBe(9223372036854775806n);
    expect(row.corrects_event_id).toBe(9n);
    expect(row.event_at).toBe(eventAt);
  });

  it('CatalogDb reads M07 catalog_sku_version columns and maps bigint price', async () => {
    const effective = new Date('2026-08-25T00:00:00.000Z');
    const db = new CapturingQueryable([
      {
        rows: [
          {
            sku_code: 2,
            effective_from: effective,
            sku_alias: 'MacBook Air',
            unit_price_paise: '123456',
            superseded_on: null,
          },
        ],
      },
    ]);

    const rows = await createCatalogDb(db).listSkuVersions(2);

    expect(db.calls[0]?.text).toContain('FROM catalog_sku_version');
    expect(db.calls[0]?.text).toContain('unit_price_paise');
    expect(db.calls[0]?.values).toEqual([2]);
    expect(rows[0]?.unit_price_paise).toBe(123456n);
    expect(rows[0]?.effective_from).toBe(effective);
  });

  it('FulfilmentResolverDeps reads rung 1 from the latest warranty check; no check, Unknown or an override is unknown, never not-covered', async () => {
    const db = new CapturingQueryable([
      { rows: [{ asset_id: 'asset-1', in_coverage_today: true, fault_covered: true }] },
      { rows: [{ asset_id: 'asset-1', in_coverage_today: false, fault_covered: false }] },
      { rows: [{ asset_id: 'asset-1', in_coverage_today: true, fault_covered: null }] },
      { rows: [] },
    ]);
    const deps = createFulfilmentResolverDeps(db);
    expect(await deps.getCurrentAssetCoverage('person-1')).toEqual({ asset_id: 'asset-1', in_coverage_today: true, fault_covered: true });
    expect(await deps.getCurrentAssetCoverage('person-1')).toEqual({ asset_id: 'asset-1', in_coverage_today: false, fault_covered: false });
    expect(await deps.getCurrentAssetCoverage('person-1')).toEqual({ asset_id: 'asset-1', in_coverage_today: true, fault_covered: 'unknown' });
    expect(await deps.getCurrentAssetCoverage('person-1')).toBeNull();
    expect(db.calls[0]?.text).toContain('WHEN wc.override_actor_id IS NOT NULL THEN NULL WHEN wc.verdict_code = 5910 THEN TRUE');
    expect(db.calls[0]?.text).toContain('ORDER BY wc.checked_at DESC, wc.check_id DESC LIMIT 1');
  });

  it('FulfilmentResolverDeps maps repair bigint reads and keeps params ordered', async () => {
    const db = new CapturingQueryable([
      { rows: [{ asset_id: 'asset-1', repair_cost_paise: '80000' }] },
    ]);
    const deps = createFulfilmentResolverDeps(db);

    const repair = await deps.getRepairHistory('person-1');

    expect(db.calls[0]?.text).toContain('FROM asset_current_state');
    expect(db.calls[0]?.text).toContain('JOIN service_event');
    // Only uncorrected repair events feed rung 3; a fault report (50) or ticket link (60) must never be read as a repair.
    expect(db.calls[0]?.text).toContain('se.event_type_code IN (20,30)');
    // C67: the cost is summed from the gated records of the latest live Repair sent20, never read off the newest mixed event
    // (a later null-cost Repair received30 would mask it; a second cost row would be dropped).
    expect(db.calls[0]?.text).not.toContain('se.cost_paise');
    expect(db.calls[0]?.text).toMatch(/SELECT sum\(k\.cost_paise\) FROM repair_cost_record k WHERE k\.repair_event_id = \(\s+SELECT sent\.event_id FROM service_event sent/);
    expect(db.calls[0]?.text).toContain('sent.event_type_code = 20 AND sent.corrects_event_id IS NULL');
    expect(db.calls[0]?.text).toContain('reversal.corrects_event_id = se.event_id');
    expect(db.calls[0]?.values).toEqual(['person-1']);
    expect(repair?.repair_cost_paise).toBe(80000n);
  });

  it('ApprovalRouterDb reads people tables for hierarchy and substrate watermark', async () => {
    const readAt = new Date('2026-08-25T03:04:05.000Z');
    const db = new CapturingQueryable([
      {
        rows: [
          {
            person_id: 'person-1',
            hrms_employee_id: 'D1',
            name: 'Req One',
            company_email: 'req@example.com',
            manager_person_id: 'manager-1',
            manager_email: 'm@example.com',
            manager_resolved_name: 'Mgr One',
            manager_status: 'active',
            l2_person_id: null,
            l2_email: null,
            l2_manager_name: null,
            l2_status: null,
            hod_person_id: null,
            hod_email: null,
            hod_status: null,
            effective_manager_email: 'm@example.com',
          },
        ],
      },
      { rows: [{ read_at: readAt }] },
    ]);
    const router = createApprovalRouterDb(db);

    const hierarchy = await router.getHierarchyRow('person-1');
    const watermark = await router.getSubstrateWatermark();

    expect(db.calls[0]?.text).toContain('FROM people_employee p');
    expect(db.calls[0]?.text).toContain('LEFT JOIN people_employee m');
    expect(db.calls[0]?.values).toEqual(['person-1']);
    expect(hierarchy?.effective_manager_email).toBe('m@example.com');
    expect(db.calls[1]?.text).toContain('FROM sync_state');
    expect(db.calls[1]?.values).toEqual(['hrms.employee_master']);
    expect(watermark?.read_at).toBe(readAt);
  });

  it('throws named open markers for reads without applied tables', async () => {
    const q = new CapturingQueryable();

    await expect(createApprovalRouterDb(q).getPoolCheckResult('req-1')).resolves.toBeNull();
    await expect(createApprovalRouterDb(q).getRoleGrant('FINANCE_APPROVER')).resolves.toBeNull();
    await expect(createFulfilmentResolverDeps(q).findRefurbishedOption(2)).rejects.toThrow(open_markers.refurbishedOption);
    await expect(createFulfilmentResolverDeps(q).findReadyToDeployStock(2, 'Bengaluru')).rejects.toThrow(open_markers.stockCityScope);
    await expect(createFulfilmentResolverDeps(q).findRentalOption(2, 'Bengaluru')).rejects.toThrow(open_markers.rentalCityScope);
  });

  it('propagates db errors untranslated', async () => {
    const boom = new Error('pg exploded');

    await expect(createCatalogDb(new ThrowingQueryable(boom)).findSku(1)).rejects.toBe(boom);
  });
});


describe('named organisation owner routing', () => {
  const node = (person_id: string, company_email: string, depth: number, extra = {}) => ({
    person_id, company_email, depth, status: 'active', current: true, cycle: false, ...extra });
  const owner = node('owner', 'staff4@ops.example.org', 2);
  const named = [{ person_id: 'owner', company_email: 'staff4@ops.example.org' }, { person_id: 'CoFounder', company_email: 'staff9@ops.example.org' }];
  const route = (chain: unknown[], identities = named) => {
    const q = new CapturingQueryable([{ rows: chain }, { rows: identities }]);
    return createRequestPortalDb({ query: q.query.bind(q), transaction: fn => fn(q), end: async () => {} })
      .transaction(tx => tx.getUpgradeRouting!('requester'));
  };
  it('walks past the immediate manager and returns CoFounder as an alternative', async () => {
    await expect(route([node('requester','employee@example.test',0),node('manager','manager@example.test',1),owner]))
      .resolves.toEqual({ owner_person_id: 'owner', CoFounder_person_id: 'CoFounder' });
  });
  it('skips self even when requester is a named owner', async () => {
    await expect(route([node('requester','operator@ops.example.org',0),owner])).resolves.toMatchObject({ owner_person_id: 'owner' });
  });
  it.each([
    [node('requester','staff9@ops.example.org',0)],
    [node('requester','employee@example.test',0),node('bad','x@example.test',1,{ cycle:true }),owner],
    [node('requester','employee@example.test',0),node('bad','x@example.test',1,{ status:'exited' }),owner],
  ])('refuses unresolved, cyclic or inactive chain %#', async (...chain) => { await expect(route(chain)).rejects.toThrow(); });
  it('refuses ambiguous named identities', async () => {
    await expect(route([owner], [...named, { person_id: 'duplicate', company_email: 'staff4@ops.example.org' }])).rejects.toThrow('ambiguous');
    await expect(route([owner], [named[0]!])).rejects.toThrow('ambiguous');
  });
});
