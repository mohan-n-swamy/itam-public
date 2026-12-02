// Serving the built front end.
//
// R30 chose "Vite building a static bundle that Fastify serves"; this is the Fastify
// half. It is a separate module from app.ts because it is a different kind of surface:
// every /api route resolves the caller through the SSO OAuth guard, and none of these
// do. A stylesheet has no actor, and putting static files behind an auth guard that is
// NEEDS_LIVE_WIRE would make the application unable to serve its own login page.
//
// THREE MOUNTS, because the screens reach for three things
//
//   /            the Vite build output — index.html, hashed js and css
//   /_ds/        the vendored design system the screens link from their <head>
//   /assets/     the brand marks, which the design system's Logo component builds a
//                path to at RUNTIME — no static scan of the markup reveals them, and
//                that is how they were missed until a render produced a 404
//
// The last two are served from the design directory rather than copied into the bundle,
// so there is exactly one copy of the design system on disk and it is the same one the
// pixel gate measures against. A copy would be a second thing to keep in step.

import type { FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const DESIGN = join(ROOT, 'specs/001-itam-phase1/design');

export type StaticSiteOptions = Readonly<{
  /** The Vite build output. Absent until `npm run build:web` has run. */
  distDir?: string;
  /** The vendored design directory, holding `_ds/` and `assets/`. */
  designDir?: string;
}>;

export class SiteNotBuiltError extends Error {}

/**
 * Mount the built site. Returns false and mounts nothing when there is no build —
 * a deliberate choice: the API must still come up so /healthz and /readyz answer, and a
 * missing front-end build is a deployment step that has not run, not a dead service.
 * The caller decides whether that is acceptable; it is reported, never silent.
 */
export function registerStaticSite(app: FastifyInstance, opts: StaticSiteOptions = {}): boolean {
  const distDir = opts.distDir ?? join(ROOT, 'web/dist');
  const designDir = opts.designDir ?? DESIGN;

  if (!existsSync(join(distDir, 'index.html'))) {
    app.log?.warn?.(`no front-end build at ${distDir} — run: npm run build:web`);
    return false;
  }

  // The design system and the brand marks. Registered BEFORE the catch-all root mount,
  // because @fastify/static resolves in registration order and the root mount's SPA
  // fallback would otherwise answer /_ds/*.css with index.html — which fails as a
  // stylesheet without failing as a request, the quiet kind of broken.
  app.register(fastifyStatic, {
    root: join(designDir, '_ds'),
    prefix: '/_ds/',
    decorateReply: false,
  });
  app.register(fastifyStatic, {
    root: join(designDir, 'assets'),
    prefix: '/assets/',
    decorateReply: false,
  });
  app.register(fastifyStatic, {
    root: distDir,
    prefix: '/',
    decorateReply: false,
  });

  return true;
}
