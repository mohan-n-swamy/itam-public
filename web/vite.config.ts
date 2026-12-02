// The front-end build. R30 chose React on TypeScript; R35 put Fastify under the API;
// this is the Vite half that produces the static bundle Fastify serves.
//
// It carries one thing beyond a stock React setup: the FIXTURE server. A fixture page
// renders one generated screen with the design's own sample props, and it exists
// because of a rule in lld-ui.md — "Sample rows are for mock files, not built screens."
// The 84 masters were rasterised from screens full of sample data (Ananya Rao, a Dell
// Latitude, five illustrative rows), so a built screen wired to real services can never
// pixel-match one, and should not. The gate therefore grades the FIXTURE render, which
// is the component plus the design's own data; the live route is graded by its tests
// and its contracts. Conflating the two would either freeze sample data into production
// or retire the only measurement that says the design was implemented.

import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const DESIGN = join(ROOT, 'specs/001-itam-phase1/design')
const GENERATED = join(import.meta.dirname, 'src/screens/generated')

const MIME: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}

/** Serve `/__fixture/<Component>` as a page whose <head> is that screen's own vendored
 *  helmet. The helmets are not uniform across the 42 screens — they were measured, and
 *  they differ — so a single shared index.html would render most screens against the
 *  wrong stylesheet set. */
function fixtureServer(): Plugin {
  return {
    name: 'itam-fixture',
    configureServer(server) {
      // The vendored design assets, served from the one copy on disk. A <link> in the
      // helmet is a plain HTTP request, not a module import, so this is a real static
      // mount rather than a resolver alias.
      //
      // TWO prefixes, because the screens reach for two things. `_ds/` is the design
      // system the helmets link. `assets/` is the brand marks — and those are requested
      // by the design system's own Logo component, which builds its path at RUNTIME, so
      // no static scan of the markup would ever have revealed them. The masters were
      // rasterised with the design directory as the server root, and these mounts
      // reproduce exactly that resolution for the two subtrees the screens use, without
      // exposing the rest of the pack over HTTP.
      const MOUNTS = ['/_ds/', '/assets/']
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (!MOUNTS.some(m => url.pathname.startsWith(m))) return next()
        const path = join(DESIGN, decodeURIComponent(url.pathname).slice(1))
        if (!path.startsWith(DESIGN) || !existsSync(path)) return next()
        const ext = path.slice(path.lastIndexOf('.')).toLowerCase()
        res.setHeader('content-type', MIME[ext] ?? 'application/octet-stream')
        res.end(await readFile(path))
      })

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (!url.pathname.startsWith('/__fixture/')) return next()

        const name = decodeURIComponent(url.pathname.slice('/__fixture/'.length)).replace(/\/$/, '')
        const helmetPath = join(GENERATED, `${name}.helmet.html`)
        if (!name || !existsSync(join(GENERATED, `${name}.tsx`))) {
          res.statusCode = 404
          res.end(`no generated screen "${name}" — run: node ops/dc-to-tsx.mjs`)
          return
        }

        // The helmet is used byte-for-byte. Its stylesheet set and their ORDER are what
        // the master was rasterised under, and a cascade is order-sensitive, so nothing
        // in it is rewritten or reordered. The relative "_ds/…" references it contains
        // are handled by the <base> below rather than by editing the helmet.
        const helmet = existsSync(helmetPath) ? await readFile(helmetPath, 'utf8') : ''

        const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- The vendored screens reference their assets relatively ("_ds/…"), because the
     .dc.html file sat beside the _ds directory. A <base> of "/" reproduces exactly
     that resolution against the /_ds/ mount, which keeps the generated components
     carrying the SAME paths the design wrote — no rewriting of asset URLs at compile
     time, and nothing to re-derive when these screens are served for real. -->
<base href="/">
${helmet}
</head>
<body>
<div id="dc-mount"></div>
<script type="module">
  import { mount } from '/src/fixture-entry.tsx'
  mount(${JSON.stringify(name)})
</script>
</body>
</html>`
        res.setHeader('content-type', 'text/html; charset=utf-8')
        res.end(await server.transformIndexHtml(req.url ?? '/', html))
      })
    },
  }
}

/** The application mounts these compiled designs, so it needs their exact styles
 * just as the fixture does. Read the generated helmets; never maintain a second CSS
 * copy. Post-transform keeps runtime /_ds URLs under Fastify's existing asset mount.
 * Only stylesheet links and styles are admitted, never canvas scripts. */
function applicationStyles(): Plugin {
  return {
    name: 'approved-application-styles',
    transformIndexHtml: {
      order: 'post',
      async handler(html, context) {
        if (context.path !== '/' && context.path !== '/index.html') return html
        const parts = await Promise.all(['S40ApplicationShell', 'S8ExceptionQueues', 'S9AssetRegister', 'S10AssetDetail', 'S11IntakeAndScanCapture', 'S44RequestRegister'].map(async name => {
          const helmet = await readFile(join(GENERATED, `${name}.helmet.html`), 'utf8')
          return helmet.match(/<style\b[^>]*>[\s\S]*?<\/style>|<link\b[^>]*\brel="stylesheet"[^>]*>/gi) ?? []
        }))
        const styles = [...new Set(parts.flat())].join('\n')
        return html.replace('</head>', `${styles}\n</head>`)
      },
    },
  }
}

export default defineConfig({
  // Stated here rather than left to the working directory, so `vite build --config
  // web/vite.config.ts` from the repo root resolves web/index.html the same way the
  // programmatic server in ops/render-candidate.mjs does. Without it the CLI looked for
  // an index.html beside the repo root and failed to resolve any entry.
  root: import.meta.dirname,
  build: {
    // NOT the default "assets". `/assets/` belongs to the brand marks, because the
    // design system's Logo component builds that path at runtime and the vendored
    // screens hardcode it. Vite's default would put hashed bundle files at the same
    // prefix, where the design-assets mount answers first and returns 404 for the
    // application's own JavaScript — a blank page whose cause is two directories
    // quietly sharing a URL.
    assetsDir: 'bundle',
  },
  plugins: [react(), fixtureServer(), applicationStyles()],
  server: {
    // The design tree is outside `web/`, and the vendored `_ds` inside it is the one
    // the masters were rendered against. Serving that exact directory — rather than a
    // copy under web/public — means there is only ever one design system on disk.
    fs: { allow: [ROOT] },
  },
})
