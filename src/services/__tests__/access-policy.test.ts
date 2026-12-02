import { describe, expect, it } from 'vitest';
import type { FastifyRequest } from 'fastify';
import { authorizeRoute } from '../access-policy.js';

describe('security console route authorization', () => {
  it.each([
    ['GET', '/api/security/assets'],
    ['GET', '/api/security/bar-reasons'],
    ['GET', '/api/assets/:assetId/security-context'],
    ['POST', '/api/assets/:assetId/security'],
  ])('%s %s requires explicit Security membership', async (method, url) => {
    const request = { method, routeOptions: { url } } as FastifyRequest;
    const db = { query: async () => { throw new Error('Unexpected database read'); } };
    for (const roles of [[], [10], [40]]) {
      expect(await authorizeRoute(db, { personId: 'person', roles }, request)).toBe(false);
    }
    expect(await authorizeRoute(db, { personId: 'person', roles: [50] }, request)).toBe(true);
    for (const roles of [[70], [10, 70]])
      expect(await authorizeRoute(db, { personId: 'person', roles }, request)).toBe(method === 'GET');
  });
});

describe('provisional joiner route authorization', () => {
  const confirmRequest = {
    method: 'POST',
    routeOptions: { url: '/api/provisional-people/:provisionalId/confirm' },
    params: { provisionalId: '11111111-1111-4111-8111-111111111111' },
  } as unknown as FastifyRequest;

  it('admits IT without a manager lookup', async () => {
    const db = { query: async () => { throw new Error('Unexpected database read'); } };
    await expect(authorizeRoute(db, { personId: 'it-person', roles: [10] }, confirmRequest)).resolves.toBe(true);
  });

  it('admits only the provisional row\'s exact named hiring manager', async () => {
    const db = { query: async () => ({ rows: [{ hiring_manager_person_id: 'named-manager' }], rowCount: 1 }) };
    await expect(authorizeRoute(db, { personId: 'named-manager', roles: [] }, confirmRequest)).resolves.toBe(true);
    await expect(authorizeRoute(db, { personId: 'other-manager', roles: [30] }, confirmRequest)).resolves.toBe(false);
    await expect(authorizeRoute(db, { personId: 'security-person', roles: [50] }, confirmRequest)).resolves.toBe(false);
  });

  it('admits authenticated queue reads so the service can apply row scope', async () => {
    const request = { method: 'GET', routeOptions: { url: '/api/provisional-people/queue' } } as FastifyRequest;
    const db = { query: async () => { throw new Error('Unexpected database read'); } };
    await expect(authorizeRoute(db, { personId: 'named-manager', roles: [] }, request)).resolves.toBe(true);
    await expect(authorizeRoute(db, { personId: 'it-person', roles: [10] }, request)).resolves.toBe(true);
  });
});


describe('Admin read scope preserves operational writes', () => {
  const db = { query: async () => ({ rows: [], rowCount: 0 }) };
  const admin = { personId: 'admin-person', roles: [70] };
  it.each([
    '/api/bulk/jobs', '/api/bulk/jobs/:jobId/parse', '/api/bulk/jobs/:jobId/validate',
    '/api/bulk/jobs/:jobId/dry-run', '/api/bulk/jobs/:jobId/confirm', '/api/bulk/jobs/:jobId/execute',
  ])('limits bulk write %s to IT, retaining Admin reads', async url => {
    const request = { method: 'POST', routeOptions: { url } } as FastifyRequest;
    for (const roles of [[], [40], [70], [80]])
      expect(await authorizeRoute(db, { personId: 'person', roles }, request)).toBe(false);
    expect(await authorizeRoute(db, { personId: 'person', roles: [10] }, request)).toBe(true);
  });
  it.each([
    ['GET', '/api/assets'], ['HEAD', '/api/assets'],
    ['GET', '/api/estate/summary'], ['GET', '/api/people/:personId/holdings'],
    ['GET', '/api/security/assets'], ['GET', '/api/documents/:documentId/download'],
    ['GET', '/api/finance-portal/budget-lines'],
    ['POST', '/api/reports/run'], ['POST', '/api/reports/drilldown'], ['POST', '/api/reports/export.csv'],
  ])('permits read %s %s', async (method, url) => {
    expect(await authorizeRoute(db, admin, { method, routeOptions: { url } } as FastifyRequest)).toBe(true);
  });
  it.each([
    '/api/assets', '/api/assets/merge', '/api/intake/confirm', '/api/assets/:assetId/custody',
    '/api/assets/:assetId/security', '/api/procurement/vendors', '/api/procurement/contracts',
    '/api/procurement/orders/:orderId/approve', '/api/documents/upload', '/api/reports/slices',
    '/api/finance-portal/budget-lines', '/api/finance-portal/breach-check',
    '/api/queues/:rowId/snooze', '/api/reconciliation/operations', '/api/sponsored/commands',
    '/api/locations/commands', '/api/requests/:requestId/execute', '/api/requests/:requestId/complete-component', '/api/rbac/grants',
  ])('does not inherit write %s', async url => {
    expect(await authorizeRoute(db, admin, { method: 'POST', routeOptions: { url } } as FastifyRequest)).toBe(false);
  });
  it('retains policy publication authority and refuses unknown reads/kinds', async () => {
    expect(await authorizeRoute(db, admin, { method: 'POST', routeOptions: { url: '/api/policy/publications' } } as FastifyRequest)).toBe(true);
    expect(await authorizeRoute(db, admin, { method: 'GET', routeOptions: { url: '/api/unknown' } } as FastifyRequest)).toBe(false);
    for (const kind of ['vendors','owners','skus','contracts','orders','unknown'])
      expect(await authorizeRoute(db, admin, { method: 'GET', routeOptions: { url: '/api/procurement/:kind' }, params: { kind } } as unknown as FastifyRequest)).toBe(kind !== 'unknown');
  });
  it('grants named Sysadmins ItOpsLead and Mohan operational asset permissions', async () => {
    const routes = ['/api/assets', '/api/intake/confirm', '/api/assets/:assetId/custody',
      '/api/procurement/orders', '/api/locations/commands'];
    for (const email of ['staff2@ops.example.org', 'operator@ops.example.org']) {
      for (const url of routes) {
        const method = url === '/api/assets/:assetId/custody' ? 'POST' : 'POST';
        expect(await authorizeRoute(db, { personId: 'person', roles: [70], company_email: email },
          { method, routeOptions: { url }, body: { operation: 'inspection_record' } } as unknown as FastifyRequest)).toBe(true);
      }
    }
    expect(await authorizeRoute(db, { personId: 'person', roles: [70], company_email: 'other@example.com' },
      { method: 'POST', routeOptions: { url: '/api/assets' } } as unknown as FastifyRequest)).toBe(false);
  });
});

describe('asset movement history scope equals asset detail', () => {
  it('uses the exact detail policy for organization readers and current holders', async () => {
    for (const roles of [[], [10], [40], [50], [60], [70], [80]]) {
      for (const isHolder of [false, true]) {
        const db = { query: async (_sql: string, values?: readonly unknown[]) => {
          expect(values).toEqual(['asset-id', 'person']);
          return { rows: isHolder ? [{ asset_id: 'asset-id' }] : [], rowCount: isHolder ? 1 : 0 };
        } };
        const request = (url: string) => ({ method: 'GET', routeOptions: { url }, params: { assetId: 'asset-id' } } as unknown as FastifyRequest);
        const identity = { personId: 'person', roles };
        expect(await authorizeRoute(db, identity, request('/api/assets/:assetId/movements')))
          .toBe(await authorizeRoute(db, identity, request('/api/assets/:assetId')));
        if (roles.length === 0) expect(await authorizeRoute(db, identity, request('/api/assets/:assetId/movements'))).toBe(isHolder);
      }
    }
  });
});

describe('named action authority approved2026-09-10', () => {
  const db = { query: async () => { throw new Error('Route uses authenticated identity; service owns fresh recheck'); } };
  it('admits role writes only for authenticated Mohan or ItOpsLead with Sysadmin membership', async () => {
    for (const url of ['/api/rbac/grants', '/api/rbac/revocations']) {
      for (const email of ['operator@ops.example.org','staff2@ops.example.org','staff1@ops.example.org','other@ops.example.org',undefined]) {
        for (const roles of [[70], [10], [40], []]) {
          const request = { method: 'POST', routeOptions: { url }, body: { company_email: 'operator@ops.example.org' } } as unknown as FastifyRequest;
          expect(await authorizeRoute(db, { personId: 'actor', roles, company_email: email }, request))
            .toBe(roles.includes(70) && ['operator@ops.example.org','staff2@ops.example.org'].includes(email ?? ''));
        }
      }
    }
  });
  it('admits FinanceLead to bulk reads/approval without granting IT execution to Finance', async () => {
    for (const email of ['staff1@ops.example.org','staff3@ops.example.org',undefined]) {
      for (const roles of [[40], [70], [10], []]) {
        const identity = { personId: 'actor', roles, company_email: email };
        const request = (method: string, url: string) => ({ method, routeOptions: { url } }) as FastifyRequest;
        const named = email === 'staff1@ops.example.org' && roles.includes(40);
        expect(await authorizeRoute(db, identity, request('POST','/api/bulk/jobs/:jobId/override'))).toBe(named);
        expect(await authorizeRoute(db, identity, request('GET','/api/bulk/jobs/:jobId'))).toBe(named || roles.includes(10) || roles.includes(70));
        expect(await authorizeRoute(db, identity, request('POST','/api/bulk/jobs/:jobId/execute'))).toBe(roles.includes(10));
      }
    }
  });
});


describe('software and notification route boundaries', () => {
  const db = { query: async () => { throw new Error('Unexpected database read'); } };
  const allowed = (roles: number[], method: string, url: string, body = {}, params = {}) =>
    authorizeRoute(db, { personId: 'self', roles }, { method, routeOptions: { url }, body, params } as unknown as FastifyRequest);
  it('keeps software reads, own seats and operator history separate from general employee access', async () => {
    for (const roles of [[], [10], [40], [50], [70], [100]]) {
      const software = roles.some(role => [10, 50, 70, 100].includes(role));
      expect(await allowed(roles, 'GET', '/api/software/:kind', {}, { kind: 'products' })).toBe(software);
      expect(await allowed(roles, 'GET', '/api/software/:kind', {}, { kind: 'unknown' })).toBe(false);
      expect(await allowed(roles, 'GET', '/api/software/people/:personId/seats', {}, { personId: 'self' })).toBe(true);
      expect(await allowed(roles, 'GET', '/api/software/people/:personId/seats', {}, { personId: 'other' })).toBe(software);
      expect(await allowed(roles, 'GET', '/api/notifications/:notificationId/deliveries')).toBe(roles.some(role => [10, 50, 70].includes(role)));
    }
  });
  it('requires the exact operational role and denies unknown software mutations even to IT', async () => {
    const operations: Record<string, number[]> = { assign_seat: [10], manual_seat_entry: [10], reclaim_seat: [10], reverse_event: [10],
      product_security_review: [50], product_approve: [100], product_activate: [100], product_retire: [100],
      product_deprecate: [10, 100], unknown: [] };
    for (const [operation, roles] of Object.entries(operations))
      for (const role of [10, 40, 50, 70, 100])
        expect(await allowed([role], 'POST', '/api/software/operations', { operation })).toBe(roles.includes(role));
  });
});
