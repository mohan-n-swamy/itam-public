import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerFinanceSkuCategoryRoutes } from '../routes/finance-sku-category-routes.js';
import { FinanceSkuCategoryRefusedError, parseFinanceSkuCategoryCommand } from '../../services/finance-sku-category.js';
import { authorizeRoute } from '../../services/access-policy.js';

const GET = '/api/finance-portal/sku-categories', POST = '/api/finance-portal/sku-category-mappings';
const id = (n: number) => `${n}${n}${n}${n}${n}${n}${n}${n}-${n}${n}${n}${n}-4${n}${n}${n}-8${n}${n}${n}-${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}`;
const command = { idempotency_key: id(1), reason: 'Source publication', source_id: id(2), document_id: id(3), publication_id: id(4), expected_mapping_id: null, mappings: [{ sku_code: 3, category_code: 7 }] };
const empty = { mapping: null, refusal: 'NEEDS_LIVE_WIRE: none', publication: null, skus: [], unmapped_sku_codes: [], actor_person_id: 'real-session-person', allowed_operations: [], max_rows: 1000 };
const receipt = { operation: 'publish_sku_category_mapping', mapping_id: id(5), previous_mapping_id: null, publication_id: id(4), source_id: id(2), document_id: id(3), source_sha256: 'a'.repeat(64),
  mapping_count: 1, mappings: [{ sku_code: 3, category_code: 7 }], recorded_at: '2026-09-21T00:00:00.000Z', audit_event_id: id(6) };
const full = { ...empty, refusal: null, mapping: { ...(({ operation, mapping_count, ...rest }) => rest)(receipt), mapping_number: '1', actor_person_id: 'FinanceLead' },
  publication: { publication_id: id(4), categories: [{ category_code: 7, source_account_code: 'SYN', label: 'Synthetic' }] }, skus: [{ sku_code: 3, active: true, spec_text: 'Synthetic' }, { sku_code: 0, active: false, spec_text: 'Zero' }],
  unmapped_sku_codes: [0], allowed_operations: ['publish_sku_category_mapping'] };

describe('Finance SKU-to-category HTTP boundary', () => {
  async function setup(authenticated = true) {
    const app = Fastify();
    const publish = vi.fn(async (body: unknown, actor: string): Promise<Record<string, unknown>> => { parseFinanceSkuCategoryCommand(body); return { ...receipt, actor }; });
    const read = vi.fn(async (): Promise<unknown> => empty);
    registerFinanceSkuCategoryRoutes(app, {
      resolvePerson: async () => { if (!authenticated) throw Error('No session'); return 'real-session-person'; },
      mapping: { publish, read } as unknown as Parameters<typeof registerFinanceSkuCategoryRoutes>[1]['mapping'],
    });
    await app.ready();
    return { app, publish, read };
  }
  it('never invokes the mapping service without an authenticated identity', async () => {
    const { app, publish, read } = await setup(false);
    try {
      expect((await app.inject(GET)).statusCode).toBe(401);
      expect((await app.inject({ method: 'POST', url: POST, payload: command })).statusCode).toBe(401);
      expect(publish).not.toHaveBeenCalled(); expect(read).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });
  it('serialises every declared field: nulls stay null, zero stays zero, and nothing undeclared leaks', async () => {
    const { app, read } = await setup();
    try {
      const unpublished = await app.inject(GET);
      expect(unpublished.statusCode).toBe(200); expect(unpublished.headers['cache-control']).toBe('no-store'); expect(unpublished.json()).toEqual(empty);
      read.mockResolvedValueOnce({ ...full, secret: 'undeclared' });
      expect((await app.inject(GET)).json()).toEqual(full);
      const result = await app.inject({ method: 'POST', url: POST, payload: command });
      expect(result.statusCode).toBe(200); expect(result.headers['cache-control']).toBe('no-store'); expect(result.json()).toEqual(receipt); // previous_mapping_id stays null; the echoed actor is undeclared and dropped
    } finally { await app.close(); }
  });
  it('binds the command to the session identity and refuses injection as 400', async () => {
    const { app, publish } = await setup();
    try {
      expect((await app.inject({ method: 'POST', url: POST, payload: command })).statusCode).toBe(200); // positive control
      expect(publish).toHaveBeenLastCalledWith(command, 'real-session-person');
      expect((await app.inject({ method: 'POST', url: POST, payload: { ...command, actor_person_id: 'other' } })).statusCode).toBe(400);
      expect((await app.inject({ method: 'POST', url: POST, payload: { ...command, mappings: [{ sku_code: 3, category_code: 7, label: 'guess' }] } })).statusCode).toBe(400);
      expect((await app.inject({ method: 'POST', url: POST, payload: 'not json', headers: { 'content-type': 'application/json' } })).statusCode).toBe(400);
      expect((await app.inject({ method: 'POST', url: POST, payload: [command] })).statusCode).toBe(400);
    } finally { await app.close(); }
  });
  it('maps domain refusals, write races and hides database errors', async () => {
    const { app, publish } = await setup();
    try {
      publish.mockRejectedValueOnce(new FinanceSkuCategoryRefusedError('Only publisher', 403));
      expect((await app.inject({ method: 'POST', url: POST, payload: command })).statusCode).toBe(403);
      publish.mockRejectedValueOnce(Object.assign(Error('duplicate key'), { code: '23505' }));
      expect((await app.inject({ method: 'POST', url: POST, payload: command })).statusCode).toBe(409);
      publish.mockRejectedValueOnce(Error('secret database detail'));
      const result = await app.inject({ method: 'POST', url: POST, payload: command });
      expect(result.statusCode).toBe(500); expect(result.body).not.toContain('secret');
    } finally { await app.close(); }
  });
  it('requires Finance for publication and allows established aggregate reader roles only', async () => {
    const db = { query: vi.fn() };
    for (const role of [10, 40, 50, 60, 70]) {
      for (const [method, url, allowed] of [['GET', GET, [40, 60, 70]], ['POST', POST, [40]]] as const) {
        const request = { method, routeOptions: { url } };
        expect(await authorizeRoute(db as never, { personId: 'person', roles: [role] }, request as never)).toBe((allowed as readonly number[]).includes(role));
      }
    }
    expect(db.query).not.toHaveBeenCalled();
  });
});
