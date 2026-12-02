import type { FastifyInstance } from 'fastify';
import type { Queryable } from '../../db/pool.js';
import { SignatureVerificationError, verifyInteractivePayload } from '../../services/notification.js';
import { createSlackInteractionStore } from '../../db/adapters/slack-interaction-adapter.js';

// Slack documents five minutes as the replay bound for signed requests (C64 provider contract).
export const SLACK_MAX_AGE_SECONDS = 300;

/** C64: the Slack signature is the authentication, so this sits outside /api/ and its
 * employee-session guard. Mounted only under the notification gate. A verified
 * interaction is recorded and acknowledged; it drives no request transition. */
export function registerSlackInteractionRoutes(app: FastifyInstance, deps: { db: Queryable; signingSecret: string; now?: () => Date }): void {
  if (!deps.signingSecret.trim()) throw new Error('Slack signing secret is required');
  void app.register(async scope => {
    scope.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string', bodyLimit: 64_000 }, (_request, body, done) => done(null, body));
    scope.post('/slack/interactions', { schema: { response: {
      200: { type: 'object', additionalProperties: false, required: ['received', 'duplicate'], properties: { received: { type: 'boolean' }, duplicate: { type: 'boolean' } } },
      500: { type: 'object', additionalProperties: false, required: ['error'], properties: { error: { type: 'string' } } },
      '4xx': { type: 'object', additionalProperties: false, required: ['error'], properties: { error: { type: 'string' } } },
    } } }, async (request, reply) => {
      reply.header('Cache-Control', 'no-store');
      const header = (name: string) => { const value = request.headers[name]; return typeof value === 'string' ? value : ''; };
      if (typeof request.body !== 'string') return reply.code(400).send({ error: 'invalid_body' });
      const store = createSlackInteractionStore(deps.db, request.body);
      try {
        await verifyInteractivePayload({ signingSecret: { signingSecret: () => deps.signingSecret }, stalenessWindow: { maxAgeSeconds: () => SLACK_MAX_AGE_SECONDS },
          payloadStore: store, now: deps.now?.() ?? new Date() },
        { 'x-slack-signature': header('x-slack-signature'), 'x-slack-request-timestamp': header('x-slack-request-timestamp') }, request.body);
        return { received: true, duplicate: false };
      } catch (error) {
        if (!(error instanceof SignatureVerificationError)) {
          request.log.error({ err: error }, 'slack interaction receipt failed');
          return reply.code(500).send({ error: 'internal_server_error' });
        }
        // A repeated, correctly signed event is acknowledged so Slack stops retrying; it is never forwarded twice.
        if (store.repeated()) return { received: true, duplicate: true };
        // Signed but unusable (no event id, unparseable payload): the receipt is written, so it is acknowledged, never called a signature failure.
        if (store.recorded()) return { received: true, duplicate: false };
        // Unauthenticated traffic writes nothing durable; the log line is its only trace. Neither body nor signature is logged.
        request.log.warn({ reason: error.message }, 'slack interaction refused');
        return reply.code(401).send({ error: 'slack_signature_refused' });
      }
    });
  });
}
