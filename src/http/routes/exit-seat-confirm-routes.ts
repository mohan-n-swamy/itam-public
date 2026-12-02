import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ExitSeatConfirmRefused, type createExitSeatConfirm } from '../../services/exit-seat-confirm.js';

// Every field is declared: fast-json-stringify drops undeclared keys, and a bare integer would serialise null as 0.
const id = { type: 'string', format: 'uuid' } as const, str = { type: 'string' } as const, flag = { type: 'boolean' } as const;
const optional = { type: ['string', 'null'] } as const, optionalInt = { type: ['integer', 'null'] } as const;
const proposal = { proposal_event_id: id, leaver_signal_id: str, product_id: str, product_name: optional, admin_api_capability: optional, person_id: str,
  vendor_seat_external_id: str, proposed_at: str, proposal_expires_at: str, lapsed: flag, signal_open: flag, reversed: flag, seat_assigned: flag,
  confirmation_event_id: optional, confirmed_at: optional, confirmation_reversed: flag, confirmable: flag } as const;
const page = { type: 'object', properties: { event_id: id, seat_proposals: { type: 'array', items: { type: 'object', properties: proposal } } } } as const;
const receipt = { type: 'object', properties: { ...proposal, idempotency_key: id, audit_event_id: id, reclaim_audit_event_id: id, reclaim_state_code: optionalInt,
  outstanding_steps: { type: 'array', items: str }, seat_remaining: flag, provider_operation_id: optional, provider_state_code: optionalInt } } as const;
const body = { type: 'object', additionalProperties: true } as const;

export function registerExitSeatConfirmRoutes(app: FastifyInstance, deps: { resolvePerson(request: FastifyRequest): Promise<string>; seats: ReturnType<typeof createExitSeatConfirm> }): void {
  const run = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store'); let actor: string;
    try { actor = await deps.resolvePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); } catch (error) {
      if (error instanceof ExitSeatConfirmRefused) return reply.code(error.status).send({ error: error.message, ...(error.detail ? { message: error.detail } : {}) });
      // Two first attempts racing on one key or one proposal: the unique index decides, and the loser is told so.
      if ((error as { code?: string })?.code === '23505') return reply.code(409).send({ error: 'ExitSeatConfirmIdempotencyConflict' });
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  // Identifiers are judged by the service, so a malformed one is the same named 400 as a malformed body.
  app.get<{ Params: { eventId: string } }>('/api/people/exit-proposals/:eventId/seat-proposals', { schema: { response: { 200: page } } },
    (r, p) => run(r, p, a => deps.seats.list(r.params.eventId, a)));
  app.post<{ Params: { proposalId: string } }>('/api/people/exit-seat-proposals/:proposalId/confirm', { schema: { body, response: { 200: receipt } } },
    (r, p) => run(r, p, a => deps.seats.confirm(r.params.proposalId, r.body, a)));
}
