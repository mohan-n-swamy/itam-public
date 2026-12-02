import { describe, it, expect, vi } from 'vitest';
import Fastify from 'fastify';
import { authorizeRoute } from '../../services/access-policy.js';
import { registerDigestRoutes } from '../routes/digest-routes.js';
import { DigestRefused } from '../../services/digest.js';

const id = '00000000-0000-4000-8000-000000000001', at = '2026-09-21T04:30:00.123456Z';
const run = { run_id: id, digest_kind_code: 20, digest_kind_alias: 'Monthly money and estate digest', period_key: '2026-09', as_at: at, slice: 'All cities', outcome_code: 6690,
  outcome_alias: 'Build failed', failure_reason: null, audit_event_id: id, recorded_at: at, undeclared_secret: 'x' };
function build(digests: Record<string, ReturnType<typeof vi.fn>>, resolvePerson: () => Promise<string> = async () => 'ORG-1') {
  const app = Fastify(); registerDigestRoutes(app, { resolvePerson, digests: digests as never }); return app;
}
describe('digest history route boundary', () => {
  it('serialises every declared field, keeps null content and reasons null, and drops anything undeclared', async () => {
    const read = vi.fn().mockResolvedValueOnce({ ...run, content: null, content_withheld_reason: 'withheld', delivery_available: false })
      .mockResolvedValueOnce({ ...run, outcome_code: 6610, content: { lines: [{ field: 'x', text: 'y' }], rendered: ['a'] }, content_withheld_reason: null, delivery_available: false });
    const app = build({ read }), first = await app.inject('/api/digests/' + id);
    expect(first.statusCode).toBe(200); expect(first.headers['cache-control']).toBe('no-store'); expect(read).toHaveBeenCalledWith(id, 'ORG-1');
    const { undeclared_secret: _, ...declared } = run;
    expect(first.json()).toEqual({ ...declared, content: null, content_withheld_reason: 'withheld', delivery_available: false });
    const second = (await app.inject('/api/digests/' + id)).json();
    expect(second.content).toEqual({ lines: [{ field: 'x', text: 'y' }], rendered: ['a'] }); expect(second.content_withheld_reason).toBeNull(); expect(second.as_at).toBe(at);
    await app.close();
  });
  it('coerces paging, returns a null cursor as null and refuses malformed paging before the service', async () => {
    const list = vi.fn().mockResolvedValue({ runs: [run], next_before: null, delivery_available: false }), app = build({ list });
    const response = await app.inject('/api/digests?limit=25&before=' + id);
    expect(list).toHaveBeenCalledWith('ORG-1', { limit: 25, before: id });
    expect(response.json().next_before).toBeNull(); expect(response.json().runs[0].failure_reason).toBeNull(); expect(response.json().runs[0].undeclared_secret).toBeUndefined();
    for (const query of ['limit=0', 'limit=101', 'limit=many', 'before=last-week', 'kind=weekly']) expect((await app.inject('/api/digests?' + query)).statusCode).toBe(400);
    expect(list).toHaveBeenCalledTimes(1); await app.close();
  });
  it('maps service refusals to their 4xx status and a bad identifier to 400, never 500; exposes no write', async () => {
    const read = vi.fn().mockRejectedValue(new DigestRefused('DigestRunUnavailable', 404)), list = vi.fn().mockRejectedValue(new DigestRefused('DigestAccessRefused', 403));
    const app = build({ read, list });
    expect((await app.inject('/api/digests/' + id)).statusCode).toBe(404); expect((await app.inject('/api/digests')).json()).toEqual({ error: 'DigestAccessRefused' });
    expect((await app.inject('/api/digests/not-a-run')).statusCode).toBe(400); expect(read).toHaveBeenCalledTimes(1);
    for (const method of ['POST', 'PUT', 'DELETE'] as const) expect((await app.inject({ method, url: '/api/digests/' + id, payload: {} })).statusCode).toBe(404);
    await app.close();
  });
  it('rejects an unauthenticated caller before any read', async () => {
    const digests = { list: vi.fn(), read: vi.fn() }, app = build(digests, async () => { throw Error('no session'); });
    expect((await app.inject('/api/digests')).statusCode).toBe(401); expect((await app.inject('/api/digests/' + id)).statusCode).toBe(401);
    for (const spy of Object.values(digests)) expect(spy).not.toHaveBeenCalled();
    await app.close();
  });
});

it('central policy opens digest history to IT role 10 and Sysadmin 70 only', async () => {
  const db = { query: async () => ({ rows: [] }) };
  const allowed = (roles: readonly number[], url: string) =>
    authorizeRoute(db as never, { personId: 'ORG-TEXT-1', roles, company_email: 'someone@example.invalid' }, { method: 'GET', routeOptions: { url } } as never);
  for (const url of ['/api/digests', '/api/digests/:runId']) {
    expect(await allowed([10], url)).toBe(true); expect(await allowed([70], url)).toBe(true);
    for (const roles of [[], [40], [60], [50]]) expect(await allowed(roles, url)).toBe(false);
  }
});
