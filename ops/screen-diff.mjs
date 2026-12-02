// Why does this screen not match its master?
//
//   node ops/screen-diff.mjs "S19 Loaner Pool" [--theme light]
//
// The pixel gate returns a verdict — "553 pixels differ" — and a verdict is not a next
// step. This renders the vendored design and the built screen side by side and reports
// the FIRST place they diverge, at three widening levels:
//
//   1. STRUCTURE   the element tree. A node present on one side only.
//   2. GEOMETRY    every box's width and height. The first node whose size differs by
//                  more than its parent already did — the node that INTRODUCED the
//                  difference, rather than the hundred that inherited it.
//   3. STYLE       the computed style of that node, both sides, property by property.
//
// In that order, because each level explains the next and the cheapest answer comes
// first. Every defect this compiler had was found this way, and level 3 named all of
// them exactly: `display: grid` against `display: block` on one node is a cause;
// "5,351px against 4,422px" is a symptom.
//
// Both sides are rendered through ops/lib/capture.mjs — the same camera, the same font
// bytes — so nothing reported here is an artefact of how the two were photographed.

import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer as createVite } from 'vite'
import { CHROME, LAUNCH_ARGS, MOBILE, DESKTOP, serve } from './lib/capture.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const DESIGN = join(ROOT, 'specs/001-itam-phase1/design')
const GENERATED = join(ROOT, 'web/src/screens/generated')

const args = process.argv.slice(2)
const flag = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const THEME = flag('--theme', 'light')
const LIMIT = Number(flag('--limit', '8'))
const target = args.find((a, i) => !a.startsWith('--') && !['--theme', '--limit'].includes(args[i - 1]))

/** Collected in the page: the tree, each box, and the styles most likely to explain a
 *  layout difference. Kept to a fixed list rather than the whole computed style, because
 *  a full dump is 340 properties per node and the signal drowns. */
function probe() {
  const out = []
  const walk = (el, path) => {
    const p = path + '>' + el.tagName.toLowerCase()
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    out.push({
      p,
      cls: typeof el.className === 'string' ? el.className : '',
      w: Math.round(r.width),
      h: Math.round(r.height),
      text: (el.textContent || '').trim().slice(0, 40).replace(/\s+/g, ' '),
      style: {
        display: cs.display, position: cs.position, flexDirection: cs.flexDirection,
        gridTemplateColumns: cs.gridTemplateColumns, gap: cs.gap, padding: cs.padding,
        margin: cs.margin, fontSize: cs.fontSize, lineHeight: cs.lineHeight,
        fontFamily: cs.fontFamily.split(',')[0], fontWeight: cs.fontWeight,
        whiteSpace: cs.whiteSpace, textWrap: cs.textWrap, overflow: cs.overflow,
        width: cs.width, height: cs.height, minHeight: cs.minHeight, maxWidth: cs.maxWidth,
        color: cs.color, background: cs.backgroundColor, border: cs.border, borderRadius: cs.borderRadius,
      },
    })
    for (const c of el.children) walk(c, p)
  }
  walk(document.getElementById('dc-root') || document.body, '')
  return out
}

async function shoot(page, url, size) {
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 })
  await page.evaluate(t => {
    document.documentElement.setAttribute('data-theme', t)
    document.querySelectorAll('[data-theme]').forEach(el => el.setAttribute('data-theme', t))
  }, THEME)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  return page.evaluate(probe)
}

async function main() {
  if (!target) {
    console.error('usage: node ops/screen-diff.mjs "S19 Loaner Pool" [--theme light] [--limit 8]')
    process.exit(2)
  }
  const manifest = JSON.parse(await readFile(join(GENERATED, 'manifest.json'), 'utf8'))
  const entry = Object.entries(manifest).find(([name, screen]) => name.includes(target) || screen.includes(target))
  if (!entry) {
    console.error(`no generated screen matches ${target}`)
    process.exit(2)
  }
  const [name, screen] = entry
  const markup = await readFile(join(DESIGN, screen), 'utf8')
  const size = markup.includes('NavRail') ? DESKTOP : MOBILE

  const browser = await chromium.launch({ executablePath: CHROME, args: LAUNCH_ARGS })
  const ctx = { viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1, colorScheme: THEME, reducedMotion: 'reduce' }

  const { server, port } = await serve(DESIGN)
  const mp = await (await browser.newContext(ctx)).newPage()
  const master = await shoot(mp, `http://127.0.0.1:${port}/${encodeURIComponent(screen)}`, size)

  const vite = await createVite({
    root: join(ROOT, 'web'), configFile: join(ROOT, 'web/vite.config.ts'),
    server: { host: '127.0.0.1', port: 0 }, logLevel: 'error',
  })
  await vite.listen()
  const cp = await (await browser.newContext(ctx)).newPage()
  const cand = await shoot(cp, vite.resolvedUrls.local[0].replace(/\/$/, '') + '/__fixture/' + encodeURIComponent(name), size)

  console.log(`${screen}  (${THEME}, ${size.tag})`)
  console.log(`nodes: master ${master.length}, candidate ${cand.length}\n`)

  // 1. STRUCTURE
  const key = n => n.p + '|' + n.cls + '|' + n.text
  const candKeys = new Set(cand.map(key))
  const masterKeys = new Set(master.map(key))
  const onlyMaster = master.filter(n => !candKeys.has(key(n)))
  const onlyCand = cand.filter(n => !masterKeys.has(key(n)))
  if (onlyMaster.length || onlyCand.length) {
    console.log(`STRUCTURE — ${onlyMaster.length} node(s) only in the master, ${onlyCand.length} only in the candidate`)
    for (const n of onlyMaster.slice(0, LIMIT)) console.log(`  master only: ${n.p.slice(-70)} "${n.text}"`)
    for (const n of onlyCand.slice(0, LIMIT)) console.log(`  cand   only: ${n.p.slice(-70)} "${n.text}"`)
    console.log('\nFix the tree before reading geometry — a missing node moves everything after it.')
    await browser.close(); server.close(); await vite.close()
    return 1
  }
  console.log('STRUCTURE — identical\n')

  // 2. GEOMETRY, and 3. STYLE for whatever it finds
  let shown = 0
  let firstCause = null
  for (let i = 0; i < Math.min(master.length, cand.length); i++) {
    const a = master[i]
    const b = cand[i]
    if (a.h === b.h && a.w === b.w) continue
    // Only report a node whose delta differs from its parent's — the node that
    // introduced the difference, not the ones carrying it up the tree.
    const dh = a.h - b.h
    const dw = a.w - b.w
    const parent = i > 0 ? master[i - 1] : null
    const pdh = parent ? parent.h - cand[i - 1].h : null
    const pdw = parent ? parent.w - cand[i - 1].w : null
    if (dh === pdh && dw === pdw) continue

    if (shown === 0) console.log('GEOMETRY — nodes that introduce a size difference\n')
    if (shown >= LIMIT) break
    shown++
    firstCause = firstCause ?? i
    console.log(`  #${i} ${a.p.slice(-64)}${a.cls ? ` .${a.cls.split(' ').join('.')}` : ''}`)
    console.log(`      master ${a.w}x${a.h}   candidate ${b.w}x${b.h}   (${dw > 0 ? '-' : '+'}${Math.abs(dw)}w ${dh > 0 ? '-' : '+'}${Math.abs(dh)}h)`)
    console.log(`      "${a.text}"`)
    const diffs = Object.keys(a.style).filter(k => a.style[k] !== b.style[k])
    if (diffs.length) {
      for (const k of diffs) console.log(`      ${k}:  master ${JSON.stringify(a.style[k])}   candidate ${JSON.stringify(b.style[k])}`)
    } else {
      console.log(`      computed styles identical — the difference comes from a descendant or from content`)
    }
    console.log('')
  }

  if (!shown) console.log('GEOMETRY — every box matches. If the gate is still red, the difference is colour or text, not layout.')
  await browser.close(); server.close(); await vite.close()
  return shown ? 1 : 0
}

main().then(c => process.exit(c))
