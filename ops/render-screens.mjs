// Render the vendored .dc.html screens to PNG masters.
//
// These 42 files are the visual record the build implements (lld-ui.md, "The UI rule").
// Nothing had ever rendered them, so "pixel-perfect" had no reference to be perfect
// against. This produces that reference, and it is the only thing a pixel gate may
// compare against.
//
// Determinism is the whole job. The pins that make a capture reproducible — the local
// static server, the fixed viewport and scale, reduced motion, document.fonts.ready,
// and the replay of every remote response from disk — now live in ops/lib/capture.mjs,
// because the harness that photographs the BUILT screen has to use the same ones. A
// pixel gate compares two photographs; two cameras would make every diff ambiguous.
//
// Usage:  node ops/render-screens.mjs [--only "S7"] [--out <dir>] [--scale 1]

import { readdir, mkdir, writeFile, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { CHROME, LAUNCH_ARGS, MOBILE, DESKTOP, capture, serve, suspect } from './lib/capture.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const DESIGN = join(ROOT, 'specs/001-itam-phase1/design')

const args = process.argv.slice(2)
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null
// Capture scale. 1 is the default and the right one for the pixel gate: the gate asks
// about colour, position and size, and a second device pixel per axis quadruples both
// the file and the comparison cost without answering any of those better. Raise it to
// 2 when a human wants to read a master closely.
const SCALE = Number(args.includes('--scale') ? args[args.indexOf('--scale') + 1] : '1')
const OUT = args.includes('--out')
  ? resolve(args[args.indexOf('--out') + 1])
  : join(DESIGN, '.masters')

async function main() {
  if (!existsSync(CHROME)) {
    console.error(`no browser at ${CHROME} — install Chrome or point CHROME at one`)
    process.exit(2)
  }
  let screens = (await readdir(DESIGN)).filter(f => f.endsWith('.dc.html')).sort()
  if (only) screens = screens.filter(f => f.includes(only))
  if (!screens.length) {
    console.error(only ? `no screen matches ${only}` : `no .dc.html under ${DESIGN}`)
    process.exit(2)
  }

  await mkdir(OUT, { recursive: true })
  const { server, port } = await serve(DESIGN)
  const browser = await chromium.launch({ executablePath: CHROME, args: LAUNCH_ARGS })

  const report = []
  for (const file of screens) {
    const markup = await readFile(join(DESIGN, file), 'utf8')
    // Desktop or mobile is decided by the rail, not by a width guess. lld-ui.md is
    // explicit: "Mobile has no rail" — so the presence of the NavRail component IS the
    // classification, and it is a structural fact in the file rather than a heuristic.
    // The first version of this script matched `max-width:44Npx` anywhere in the markup
    // and mis-sized 13 desktop screens to phone width, because a card or modal deep
    // inside a desktop screen carries that too.
    const shell = markup.includes('data-ui-shell')
    const size = markup.includes('NavRail') || shell || markup.includes('data-ui-s8') || markup.includes('data-ui-s9') || markup.includes('data-ui-s10') || markup.includes('data-ui-s11') || markup.includes('data-ui-s44') ? DESKTOP : MOBILE

    for (const theme of ['light', 'dark']) {
      const name = `${file.replace(/\.dc\.html$/, '')}--${theme}`
      const row = await capture(browser, {
        url: `http://127.0.0.1:${port}/${encodeURIComponent(file)}`,
        out: join(OUT, `${name}.png`),
        size,
        theme,
        scale: SCALE,
        root: ROOT,
        fixedViewport: shell,
        freezeAnimations: markup.includes('data-ui-s8'),
      })
      report.push({ screen: file, ...row })
      const flag = row.status !== 'ok' ? '  <-- ' + row.status
        : row.text < 200 && !row.s8Loading && !row.s9Loading && !row.workflowIdle ? '  <-- SUSPECT: almost no text rendered'
        : row.unresolved ? `  <-- SUSPECT: ${row.unresolved} unresolved {{ }} binding(s)`
        : ''
      console.log(`${name.padEnd(52)} ${String(row.height).padStart(6)}px ${String(row.nodes).padStart(5)} nodes ${String(row.text).padStart(6)} chars${flag}`)
    }
  }

  await browser.close()
  server.close()
  await writeFile(join(OUT, 'render-report.json'), JSON.stringify(report, null, 2))

  const broken = report.filter(suspect)
  console.log(`\n${report.length} captures -> ${OUT}`)
  if (broken.length) {
    console.log(`${broken.length} suspect:`)
    for (const b of broken) {
      console.log(`  ${b.screen} (${b.theme}): ${b.status !== 'ok' ? b.status : b.failedRequests.length ? `${b.failedRequests.length} request(s) failed` : b.text < 200 && !b.s8Loading && !b.s9Loading && !b.workflowIdle ? `${b.text} chars of text` : `${b.unresolved} unresolved bindings`}`)
    }
  }
  const netFails = [...new Set(report.flatMap(r => r.failedRequests))]
  if (netFails.length) {
    console.log(`\nfailed requests (a master captured with these is not trustworthy):`)
    for (const f of netFails) console.log(`  ${f}`)
  }
  process.exit(broken.length ? 1 : 0)
}

main()
