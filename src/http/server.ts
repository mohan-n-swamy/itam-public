// The HTTP layer's spine (R35: Fastify). This module BUILDS a server from injected
// capabilities and never listens itself — main.ts owns the socket, tests own inject().
//
// Sources: R34 (prd.md) fixes the public URLs; G-12a: every environment value arrives
// as runtime config through src/config.ts, never build-inlined. Auth is SSO OAuth
// (R2) whose concrete provider is NEEDS_LIVE_WIRE until the console registration
// exists (R34's own note) — so the auth plugin is injected, and the default refuses.
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';

export type HealthProbe = Readonly<{
  // A readiness probe answers "can I serve?" — for this product that is exactly
  // "does the itam database answer and does its register hold the applied waves".
  ping(): Promise<Readonly<{ ok: boolean; detail: string }>>;
}>;

export type AuthGuard = Readonly<{
  // Resolves the caller's person_id from the request's session/token, or throws.
  // The concrete SSO OAuth flow is NEEDS_LIVE_WIRE (R34): provider, tenant
  // restriction and scopes are undecided until the console registration lands.
  resolvePerson(authorizationHeader: string | undefined): Promise<string>;
  resolveRequest?(request: FastifyRequest): Promise<string>;
  install?(app: FastifyInstance): void;
}>;

export class AuthNotWiredError extends Error {}

export function needsLiveWireAuthGuard(): AuthGuard {
  return {
    resolvePerson: async (): Promise<string> => {
      throw new AuthNotWiredError(
        'NEEDS_LIVE_WIRE: SSO OAuth is not wired — provider, tenant restriction and ' +
          'scopes are undecided until the console registration exists (R34).',
      );
    },
  };
}

export type ServerDeps = Readonly<{
  db: HealthProbe;
  auth: AuthGuard;
}>;

export function buildServer(deps: ServerDeps): FastifyInstance {
  const app = Fastify({ logger: false });
  deps.auth.install?.(app);

  // Liveness: the process is up. No dependencies consulted, by definition.
  //
  // It also reports the commit it was BUILT from, because "deployed" is otherwise a
  // claim about a laptop's git checkout rather than about the thing answering requests.
  // ops/deploy-app.sh bakes GIT_SHA into the image and then reads this endpoint back
  // from inside the running container, so the served artifact has to name itself.
  // Unset is reported as null and never as a plausible-looking value: a process started
  // by hand has no commit to claim, and saying so is the honest answer.
  app.get('/healthz', async () => ({ ok: true, commit: process.env.GIT_SHA ?? null }));

  // Readiness: the database answers. A failing probe is a 503 with the detail —
  // never a 200 with a sad body, because orchestrators read the status code.
  app.get('/readyz', async (_req, reply) => {
    const probe = await deps.db.ping();
    if (!probe.ok) {
      return reply.status(503).send({ ok: false, detail: probe.detail });
    }
    return { ok: true, detail: probe.detail };
  });

  // The authenticated surface mounts under /api. Until SSO OAuth is wired the
  // guard refuses, and the route surface says so honestly: 501, the marker in the
  // body, never a fake session.
  app.get('/api/whoami', async (req, reply) => {
    try {
      const person_id = deps.auth.resolveRequest ? await deps.auth.resolveRequest(req) : await deps.auth.resolvePerson(req.headers.authorization);
      return { person_id };
    } catch (err) {
      if (err instanceof AuthNotWiredError) {
        return reply.status(501).send({ error: err.message });
      }
      return reply.status(401).send({ error: 'unauthenticated' });
    }
  });

  return app;
}
