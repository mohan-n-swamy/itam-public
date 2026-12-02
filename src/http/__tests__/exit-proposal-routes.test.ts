import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerExitProposalRoutes } from '../routes/exit-proposal-routes.js';
import { authorizeRoute } from '../../services/access-policy.js';

describe('Exit proposals are a scoped read, not an execution API', () => {
  it('requires identity, validates cursor pair and never accepts a supplied actor', async () => {
    const app = Fastify(), listProposals = vi.fn(async () => ({ proposals: [], next_cursor: null, deadline_status: 'unavailable', deadline_days: null, deadline_unavailable_reason: 'Policy value exit_recovery.deadline_days is not published; nothing is assumed',
      seat_proposal_status: 'unavailable', seat_proposal_unavailable_reason: 'Policy value seat_reclaim.proposal_expiry_days is not published; nothing is assumed' }));
    registerExitProposalRoutes(app, { resolvePerson: async r => { if (!r.headers.authorization) throw Error('No session'); return 'ORG-4008'; }, recovery: { listProposals } as never });
    try {
      expect((await app.inject('/api/people/exit-proposals')).statusCode).toBe(401); expect(listProposals).not.toHaveBeenCalled();
      const headers = { authorization: 'synthetic' };
      expect((await app.inject({ url: '/api/people/exit-proposals?after_detected_at=2026-09-19', headers })).statusCode).toBe(400);
      const result = await app.inject({ url: '/api/people/exit-proposals?limit=25', headers });
      expect(result.statusCode).toBe(200); expect(result.headers['cache-control']).toBe('no-store');
      // No response schema strips or coerces: a null deadline stays null and the refusal reason reaches the screen.
      expect(result.json()).toMatchObject({ deadline_days: null, deadline_unavailable_reason: expect.stringContaining('exit_recovery.deadline_days'), seat_proposal_unavailable_reason: expect.stringContaining('seat_reclaim.proposal_expiry_days') });
      expect(listProposals).toHaveBeenLastCalledWith({ requested_by_person_id: 'ORG-4008', limit: 25 });
      expect((await app.inject({ method: 'POST', url: '/api/people/exit-proposals', headers, payload: {} })).statusCode).toBe(404);
    } finally { await app.close(); }
  });
  it('permits IT and sysadmin only at the central route boundary', async () => {
    for (const roles of [[],[10],[40],[50],[60],[70]]) expect(await authorizeRoute({ query: vi.fn() } as never,
      { personId: 'employee', roles }, { method: 'GET', routeOptions: { url: '/api/people/exit-proposals' } } as never)).toBe(roles.includes(10) || roles.includes(70));
  });
});
