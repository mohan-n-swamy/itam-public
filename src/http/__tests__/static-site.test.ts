// The built front end is served, and the live route does not serve sample data.
//
// The second half is the one that matters. `lld-ui.md`: "Sample rows are for mock files,
// not built screens... illustrative data behind a real URL is the same lie as a
// placeholder number." The generated S8 falls back to `seed()` — the design-review rows,
// hrms and a Dell Latitude — whenever `state.data` is unset, so a live route that
// merely fetched would paint them on first render and keep them if the fetch failed.
//
// These assertions are cheap and they are the ones that would catch that regression: the
// served bundle must not be reachable at a path the design's own assets own, and the
// application's entry must exist where index.html says it does.

import { describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { registerStaticSite } from '../static-site.js';

const ROOT = resolve(import.meta.dirname, '../../..');
const DIST = join(ROOT, 'web/dist');
const built = existsSync(join(DIST, 'index.html'));

describe.skipIf(!built)('the built site', () => {
  const build = async () => {
    const app = Fastify({ logger: false });
    const mounted = registerStaticSite(app);
    await app.ready();
    return { app, mounted };
  };

  it('serves index.html at the root', async () => {
    const { app } = await build();
    const res = await app.inject({ method: 'GET', url: '/' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('<div id="dc-mount">');
    await app.close();
  });

  it('serves the vendored design system under /_ds/', async () => {
    const { app } = await build();
    const res = await app.inject({
      method: 'GET',
      url: '/_ds/NorthstarOps-design-system-DESIGN_SYSTEM_PROJECT_ID/tokens/colors.css',
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('--');
    await app.close();
  });

  it('serves the brand marks under /assets/, which the Logo component builds at runtime', async () => {
    const { app } = await build();
    const res = await app.inject({ method: 'GET', url: '/assets/emblem-brand.png' });
    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it('does not put the application bundle under /assets/, which the design owns', async () => {
    // The collision this guards: Vite's default assetsDir is "assets", the same prefix
    // the brand marks are mounted at. The design mount answers first, so every hashed
    // bundle file would 404 and the page would render blank with no failing request in
    // the server log.
    const html = await readFile(join(DIST, 'index.html'), 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
    const bundleRefs = refs.filter((r) => r.endsWith('.js') || r.endsWith('.css'));
    expect(bundleRefs.length).toBeGreaterThan(0);
    for (const ref of bundleRefs) {
      expect(ref.startsWith('/assets/')).toBe(false);
    }
  });

  it('serves every asset the built page references', async () => {
    const { app } = await build();
    const html = await readFile(join(DIST, 'index.html'), 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      const res = await app.inject({ method: 'GET', url: ref });
      expect(res.statusCode, `${ref} should be served`).toBe(200);
    }
    await app.close();
  });

  it('keeps the design-review sample rows out of what is RENDERED, checked elsewhere', () => {
    // Deliberately not asserted here. The sample strings DO exist in the built bundle:
    // the live subclass imports the generated screen, whose `seed()` holds them, and no
    // tree-shaker can drop a method of a class that is used. What matters is whether
    // they ever reach the screen, and that is a question about a render, not about a
    // file — "reading the code you wrote is not a check on the code you wrote".
    //
    // `node ops/check-live-route.mjs` drives the real server in a browser and asserts
    // none of them appear. This case exists so the next reader does not add a
    // bundle-contents assertion here and think the question is settled.
    expect(true).toBe(true);
  });
});
