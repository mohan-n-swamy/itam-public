// Weigh a route's production bundle against the budget.
//
//   node ops/bundle-budget.mjs [--only "S1"] [--limit 204800]
//
// R30/R35's front-end budget is "LCP under 2s and 200 KB gzipped per route". This file
// measures the second half, which is deterministic and can be gated. It does NOT
// measure LCP: LCP is a property of a served application on a network, and this
// application is not deployed anywhere (README, "Deployed: No"). Reporting a localhost
// LCP as if it were the budget number would be inventing evidence — the honest state is
// that the byte half is measured and the time half is owed once there is somewhere to
// measure it.
//
// WHAT IT BUILDS
//
// A probe: a production build whose entry mounts exactly one screen. It is not the
// application entry, because there is no application shell yet — U1a's slot is created
// but empty, and inventing a router here to get a number would be building the shell by
// accident. The probe answers precisely one question: what does one route cost.
//
// WHAT THE NUMBER DOES NOT YET INCLUDE
//
// Montserrat and the Phosphor icon faces are no longer a CDN round-trip — item 2.3
// vendored them under web/public/vendor/ and the compiler rewrites the helmets to
// local paths. They are still NOT in this measurement, but the reason has changed from
// "someone else serves them" to "they are shared across every route": a per-route
// figure that charged each screen the full font weight would be wrong in the opposite
// direction to React's double-count below. They belong in the shared-chunk figure,
// alongside React, once there is an application build to take one from.
// This figure remains the route's own JS and CSS.
//
// It also measures each route STANDALONE, so React's ~45 KB is counted once per screen.
// In the real application build those bytes are one shared chunk across every route, and
// the marginal cost of a route is far smaller than the number printed here. That makes
// this a deliberately PESSIMISTIC probe: passing here means passing for real, failing
// here needs the shared-chunk build before it is believed. It is a probe rather than a
// standing gate for exactly that reason — gating on a number that is wrong in a knowable
// direction teaches people to argue with the gate.

import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { gzipSync } from 'node:zlib'
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const GENERATED = join(ROOT, 'web/src/screens/generated')

const args = process.argv.slice(2)
const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const only = flag('--only', null)
// 200 KB gzipped per route, from R30's front-end budget. In bytes, and named here once.
const LIMIT = Number(flag('--limit', String(200 * 1024)))

async function measure(name) {
  const probeDir = join(ROOT, 'node_modules/.cache/itam-budget', name)
  await rm(probeDir, { recursive: true, force: true })
  await mkdir(probeDir, { recursive: true })

  // The probe entry. Written into node_modules/.cache rather than into web/, so it
  // cannot be mistaken for the application's own entry point or be found by someone
  // grepping for where the app starts.
  const entry = join(probeDir, 'probe.tsx')
  await writeFile(entry, `import * as React from 'react'
import { createRoot } from 'react-dom/client'
import Screen, { FIXTURE_PROPS } from ${JSON.stringify(join(GENERATED, name + '.tsx'))}
createRoot(document.getElementById('dc-mount')!).render(React.createElement(Screen, FIXTURE_PROPS))
`)
  const html = join(probeDir, 'index.html')
  await writeFile(html, `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><div id="dc-mount"></div><script type="module" src="./probe.tsx"></script></body></html>`)

  const out = join(probeDir, 'dist')
  const result = await build({
    root: probeDir,
    plugins: [react()],
    logLevel: 'error',
    build: {
      outDir: out,
      emptyOutDir: true,
      rollupOptions: { input: html },
      // Report the shipped shape, not a debugging one.
      minify: 'esbuild',
      sourcemap: false,
      reportCompressedSize: false,
    },
  })

  const bundle = Array.isArray(result) ? result[0] : result
  const assets = bundle.output ?? []
  let js = 0
  let css = 0
  for (const a of assets) {
    const body = a.type === 'chunk' ? Buffer.from(a.code) : Buffer.from(a.source)
    const gz = gzipSync(body).length
    if (a.fileName.endsWith('.js')) js += gz
    else if (a.fileName.endsWith('.css')) css += gz
  }
  return { name, js, css, total: js + css }
}

async function main() {
  const manifestPath = join(GENERATED, 'manifest.json')
  if (!existsSync(manifestPath)) {
    console.error(`no generated screens — run: node ops/dc-to-tsx.mjs --all`)
    process.exit(2)
  }
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  let names = Object.keys(manifest).sort()
  if (only) names = names.filter(n => n.includes(only) || manifest[n].includes(only))
  if (!names.length) {
    console.error(`no generated screen matches ${only}`)
    process.exit(2)
  }

  const kb = n => (n / 1024).toFixed(1) + ' KB'
  let over = 0
  console.log(`budget: ${kb(LIMIT)} gzipped per route (JS + CSS; webfonts NOT included — still CDN-linked)\n`)
  for (const name of names) {
    const r = await measure(name)
    const ok = r.total <= LIMIT
    if (!ok) over++
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(34)} ${kb(r.total).padStart(9)} gz  (js ${kb(r.js)}, css ${kb(r.css)})  ${(r.total / LIMIT * 100).toFixed(0)}% of budget`)
  }
  console.log(`\n${names.length - over}/${names.length} routes within budget`)
  console.log('LCP is NOT measured here: the application is not deployed, and a localhost')
  console.log('number would not be the budget\'s number. Owed once there is an environment.')
  process.exit(over ? 1 : 0)
}

main()
