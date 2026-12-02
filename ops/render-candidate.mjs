// Photograph the BUILT React screens, so ops/pixel-gate.mjs has something to diff the
// masters against.
//
//   node ops/render-candidate.mjs [--only "S1"] [--out <dir>]
//
// It uses ops/lib/capture.mjs — the same camera that took the masters, with the same
// flags, waits and cached font bytes. That is the point of the file: a candidate shot
// by a second, similar-looking harness produces diffs that are indistinguishable from
// a botched port.
//
// WHAT IT PHOTOGRAPHS, AND WHY THAT IS NOT THE LIVE ROUTE
//
// The fixture render: the generated component with the design's own declared prop
// defaults and its own initial state. The masters were rasterised from screens full of
// illustrative data, and lld-ui.md forbids that data in a built screen ("Sample rows
// are for mock files, not built screens"). So the live route CANNOT pixel-match a
// master and must not be asked to. The gate grades whether the design was implemented;
// the services' own tests grade whether the data is real. Neither can stand in for the
// other, and collapsing them would retire the only measurement that settles "implements
// the design" by measurement rather than by opinion.

import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer as createViteServer } from 'vite'
import { CHROME, LAUNCH_ARGS, MOBILE, DESKTOP, capture, suspect } from './lib/capture.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const DESIGN = join(ROOT, 'specs/001-itam-phase1/design')
const GENERATED = join(ROOT, 'web/src/screens/generated')

const args = process.argv.slice(2)
const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const only = flag('--only', null)
const SCALE = Number(flag('--scale', '1'))
const OUT = resolve(flag('--out', join(DESIGN, '.candidates')))

async function main() {
  if (!existsSync(CHROME)) {
    console.error(`no browser at ${CHROME} — install Chrome or point CHROME at one`)
    process.exit(2)
  }
  const manifestPath = join(GENERATED, 'manifest.json')
  if (!existsSync(manifestPath)) {
    console.error(`no generated screens at ${GENERATED} — run: node ops/dc-to-tsx.mjs --all`)
    process.exit(2)
  }
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  let names = Object.keys(manifest).sort()
  if (only) names = names.filter(n => n.includes(only) || manifest[n].includes(only))
  if (!names.length) {
    console.error(`no generated screen matches ${only}`)
    process.exit(2)
  }

  await mkdir(OUT, { recursive: true })

  // The dev server, not a production build: the pilot is asking whether the PORT is
  // faithful. Whether the production bundle is byte-equivalent to the dev module graph
  // is a separate question, and answering both at once would make a failure ambiguous.
  const vite = await createViteServer({
    root: join(ROOT, 'web'),
    configFile: join(ROOT, 'web/vite.config.ts'),
    // 127.0.0.1 explicitly, not "localhost": localhost resolves to ::1 first on this
    // machine, so the server listened on IPv6 while the browser dialled IPv4 and got a
    // connection refused that read like a build failure. The capture harness routes
    // every non-loopback request through the font cache, so the loopback address it
    // uses has to be the one the server is actually on.
    server: { host: '127.0.0.1', port: 0, strictPort: false },
    logLevel: 'warn',
  })
  await vite.listen()
  const base = vite.resolvedUrls?.local?.[0]?.replace(/\/$/, '')
  if (!base) throw new Error('vite did not report a local URL')

  const browser = await chromium.launch({ executablePath: CHROME, args: LAUNCH_ARGS })
  const report = []
  for (const name of names) {
    const screen = manifest[name]
    // Desktop or mobile from the SAME structural fact the master's size came from —
    // the presence of NavRail in the vendored markup — read from the same file, so the
    // two cannot drift apart.
    const markup = await readFile(join(DESIGN, screen), 'utf8')
    const shell = markup.includes('data-ui-shell')
    const size = markup.includes('NavRail') || shell || markup.includes('data-ui-s8') || markup.includes('data-ui-s9') || markup.includes('data-ui-s10') || markup.includes('data-ui-s11') || markup.includes('data-ui-s44') ? DESKTOP : MOBILE

    for (const theme of ['light', 'dark']) {
      // Named after the MASTER, not the component: the gate pairs files by name.
      const out = `${screen.replace(/\.dc\.html$/, '')}--${theme}`
      const row = await capture(browser, {
        url: `${base}/__fixture/${encodeURIComponent(name)}`,
        out: join(OUT, `${out}.png`),
        size,
        theme,
        scale: SCALE,
        root: ROOT,
        fixedViewport: shell,
        freezeAnimations: markup.includes('data-ui-s8'),
      })
      report.push({ screen, component: name, ...row })
      const flag = row.status !== 'ok' ? '  <-- ' + row.status
        : row.text < 200 && !row.s8Loading && !row.s9Loading && !row.workflowIdle ? '  <-- SUSPECT: almost no text rendered'
        : row.unresolved ? `  <-- SUSPECT: ${row.unresolved} unresolved {{ }} binding(s)`
        : ''
      console.log(`${out.padEnd(52)} ${String(row.height).padStart(6)}px ${String(row.nodes).padStart(5)} nodes ${String(row.text).padStart(6)} chars${flag}`)
      for (const e of row.consoleErrors.slice(0, 3)) console.log(`    console: ${e}`)
    }
  }

  await browser.close()
  await vite.close()
  await writeFile(join(OUT, 'candidate-report.json'), JSON.stringify(report, null, 2))

  const broken = report.filter(suspect)
  console.log(`\n${report.length} captures -> ${OUT}`)
  if (broken.length) {
    console.log(`${broken.length} suspect:`)
    for (const b of broken) {
      console.log(`  ${b.screen} (${b.theme}): ${b.status !== 'ok' ? b.status : b.failedRequests.length ? b.failedRequests.join('; ') : b.text < 200 && !b.s8Loading && !b.s9Loading && !b.workflowIdle ? `${b.text} chars of text` : `${b.unresolved} unresolved bindings`}`)
    }
  }
  process.exit(broken.length ? 1 : 0)
}

main()
