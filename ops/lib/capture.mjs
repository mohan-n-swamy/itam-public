// The capture machinery, shared by the two things that photograph a screen:
// ops/render-screens.mjs (the vendored .dc.html -> masters) and
// ops/render-candidate.mjs (the built React fixture -> candidates).
//
// It is shared rather than duplicated for one reason: a pixel gate compares two
// photographs, so ANY difference between the two cameras is reported as a difference
// between the two subjects. A second screenshotter that waits 200ms instead of 250,
// or omits --font-render-hinting=none, produces diffs that look exactly like a botched
// port and cost a day each to attribute. One camera, two subjects.
//
// Every pin here was extracted verbatim from render-screens.mjs, where each was
// arrived at by watching a master come out wrong.

import { createServer } from 'node:http'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'

export const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

export const MOBILE = { width: 440, height: 956, tag: 'mobile' }
export const DESKTOP = { width: 1440, height: 1000, tag: 'desktop' }

export const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
}

/** The flags the masters were rasterised under. sRGB pins colour management, hidden
 *  scrollbars keep a scrollbar out of the pixels, and no font hinting removes the
 *  platform's own hinting decisions from the glyph raster. */
export const LAUNCH_ARGS = ['--force-color-profile=srgb', '--hide-scrollbars', '--font-render-hinting=none']

/** The remote responses the masters were rasterised against — Montserrat and Material
 *  Symbols from Google Fonts, Phosphor from unpkg — fetched once and replayed from
 *  disk forever after.
 *
 *  This is what makes tolerance-0 achievable. Google Fonts serves different binaries
 *  over time and by user agent; a candidate that re-fetched them would rasterise its
 *  text against a different font file than the master did, and every glyph edge would
 *  differ by a channel step or two. Replaying the SAME bytes is the difference between
 *  a gate that measures the port and a gate that measures the CDN.
 */
export function remoteCache(root) {
  const dir = join(root, 'node_modules/.cache/itam-remote')
  return async function cacheRemote(route) {
    const url = route.request().url()
    const key = join(dir, Buffer.from(url).toString('base64url').slice(0, 120))
    const meta = `${key}.json`
    try {
      const { contentType } = JSON.parse(await readFile(meta, 'utf8'))
      return route.fulfill({ body: await readFile(key), contentType })
    } catch { /* not cached yet */ }
    try {
      const res = await fetch(url)
      const body = Buffer.from(await res.arrayBuffer())
      const contentType = res.headers.get('content-type') ?? 'application/octet-stream'
      await mkdir(dir, { recursive: true })
      await writeFile(key, body)
      await writeFile(meta, JSON.stringify({ url, contentType }))
      return route.fulfill({ body, contentType })
    } catch {
      return route.abort()
    }
  }
}

/** A screen that sets height:100dvh and scrolls internally does not grow under
 *  fullPage — the capture silently shows only the first pane. So measure what the
 *  content actually needs on BOTH axes and grow the viewport to it, until the
 *  measurement stops moving. Nothing is filtered by computed overflow: filtering
 *  missed real scrollers, and every element's far edge is considered instead. */
export async function fitViewport(page, minWidth, minHeight) {
  let width = minWidth
  let height = minHeight
  for (let pass = 0; pass < 8; pass++) {
    const need = await page.evaluate(() => {
      let w = document.documentElement.scrollWidth
      let h = document.documentElement.scrollHeight
      for (const el of document.querySelectorAll('*')) {
        const box = el.getBoundingClientRect()
        if (box.width === 0 && box.height === 0) continue
        if (getComputedStyle(el).position === 'fixed') continue
        w = Math.max(w, Math.round(box.right + window.scrollX))
        h = Math.max(h, Math.round(box.bottom + window.scrollY))
        // The overflow that matters is usually not an element sticking out past the
        // edge — it is content hidden INSIDE a scroller, which no element's own
        // rectangle reveals. S8's action column lost a whole button this way.
        if (el.scrollWidth > el.clientWidth) w = Math.max(w, window.innerWidth + (el.scrollWidth - el.clientWidth))
        if (el.scrollHeight > el.clientHeight) h = Math.max(h, window.innerHeight + (el.scrollHeight - el.clientHeight))
      }
      return { w, h }
    })
    const nextWidth = Math.min(Math.max(need.w, minWidth), 4000)
    const nextHeight = Math.min(Math.max(need.h + 40, minHeight), 30_000)
    if (nextWidth === width && nextHeight === height) break
    width = nextWidth
    height = nextHeight
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(120)
  }
  return { width, height }
}

/** A local static server over one directory. Local files over a local server, never a
 *  remote preview endpoint: a design-tool preview injects its own editor runtime and
 *  would bake that into the master. */
export function serve(dir) {
  const server = createServer(async (req, res) => {
    try {
      const path = join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname))
      if (!path.startsWith(dir)) return res.writeHead(403).end()
      const body = await readFile(path)
      res.writeHead(200, { 'content-type': MIME[extname(path).toLowerCase()] ?? 'application/octet-stream' })
      res.end(body)
    } catch {
      res.writeHead(404).end('not found')
    }
  })
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ server, port: server.address().port })))
}

/**
 * Photograph one URL, in one theme, to one PNG. Every wait and every forced value here
 * is load-bearing; see the comments on each.
 *
 * Returns the capture's own report row — status, the fitted viewport, and the health
 * signals a caller must treat as failure rather than footnote.
 */
export async function capture(browser, { url, out, size, theme, scale, root, fixedViewport = false, freezeAnimations = false }) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: scale,
    colorScheme: theme,
    // The design system zeroes every duration under prefers-reduced-motion, which is
    // what makes a capture reproducible rather than a race against an animation.
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  if (fixedViewport) {
    // S40 owns its theme state; changing only the DOM paints the wrong logo.
    await page.addInitScript(t => localStorage.setItem('ui-s40c-theme', t), theme)
  }
  const consoleErrors = []
  const failedRequests = []
  // favicon.ico is the browser asking on its own behalf; nothing in the design
  // requests it and its absence means nothing.
  page.on('console', m => m.type() === 'error' && consoleErrors.push(m.text().slice(0, 200)))
  page.on('response', r => {
    if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) {
      failedRequests.push(`${r.url().slice(0, 120)} — HTTP ${r.status()}`)
    }
  })
  page.on('requestfailed', r => failedRequests.push(`${r.url().slice(0, 120)} — ${r.failure()?.errorText}`))
  const cacheRemote = remoteCache(root)
  await page.route(u => !u.hostname.startsWith('127.0.0.1') && !u.hostname.startsWith('localhost'), cacheRemote)

  let status = 'ok'
  let fitted = { width: size.width, height: size.height }
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 })
    // Force the theme rather than depending on whatever the screen's own default is.
    await page.evaluate(t => {
      document.documentElement.setAttribute('data-theme', t)
      document.querySelectorAll('[data-theme]').forEach(el => el.setAttribute('data-theme', t))
    }, theme)
    await page.evaluate(() => document.fonts.ready)
    if (freezeAnimations) {
      // S8's loading skeleton animates even under reduced motion. Photograph the
      // same initial pose in both representations before measuring geometry.
      await page.evaluate(() => {
        for (const animation of document.getAnimations()) {
          animation.pause()
          animation.currentTime = 0
        }
      })
    }
    if (!fixedViewport) fitted = await fitViewport(page, size.width, size.height)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(250)
    await page.screenshot({ path: out, fullPage: !fixedViewport })
  } catch (err) {
    status = `FAILED: ${err.message.split('\n')[0].slice(0, 160)}`
  }

  const metrics = await page.evaluate(captureMetrics)
    .catch(() => ({ height: 0, nodes: 0, text: 0, unresolved: 0, s8Loading: false }))

  await context.close()
  return { theme, viewport: size.tag, captured: fitted, status, ...metrics, consoleErrors, failedRequests }
}

/** Runs inside Chromium. The approved S8/S9 loading fixtures are deliberately sparse;
 * accept it only when its title, exact status, and all six/eight painted skeleton rows
 * exist. A blank screen or a loading label without its layout still fails. */
export function captureMetrics() {
  const root = document.getElementById('dc-root') ?? document.body
  const visible = el => !!el && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0
  const loadingFixture = (selector, title, message, count) => {
    const screen = root?.querySelector(selector)
    const busy = screen?.querySelector('[aria-busy="true"]')
    const rows = [...(busy?.querySelectorAll('[data-ui-grid]') ?? [])]
    return visible(screen) && visible(busy)
      && visible(screen.querySelector('h1')) && screen.querySelector('h1').innerText.trim() === title
      && busy.innerText.trim() === message
      && rows.length === count && rows.every(row => visible(row)
        && row.children.length === count && [...row.children].every(cell => visible(cell)
          && !['transparent', 'rgba(0, 0, 0, 0)'].includes(getComputedStyle(cell).backgroundColor)))
  }
  const s8Loading = loadingFixture('[data-ui-s8]', 'Exception queues', 'Loading the six queues.', 6)
  const s9Loading = loadingFixture('[data-ui-s9]', 'Asset register', 'Loading the register.', 8)
  const workflow = root?.querySelector('[data-ui-s44]')
  const workflowIdle = visible(workflow) && workflow.querySelector('h1')?.innerText.trim() === 'Requests'
    && workflow.innerText.replace(/\s+/g, ' ').trim() === 'Requests No requests have been read yet.'
    && workflow.getAttribute('aria-busy') === 'false' && workflow.querySelectorAll('input,button,table').length === 0
  return {
    height: document.documentElement.scrollHeight,
    nodes: document.querySelectorAll('*').length,
    text: document.body?.innerText.trim().length ?? 0,
    // Provider script notation outside the mounted design is not an unresolved binding.
    unresolved: (root?.innerHTML.match(/\{\{/g) ?? []).length,
    s8Loading, s9Loading, workflowIdle,
  }
}

/** The health rule both harnesses apply. A failed remote request is a FAILED capture,
 *  not a footnote: the image it produced is measured in fallback font metrics or is
 *  missing its runtime entirely, and it looks exactly like a good one on disk. */
export function suspect(row) {
  return row.status !== 'ok' || (row.text < 200 && !row.s8Loading && !row.s9Loading && !row.workflowIdle) || row.unresolved > 0 || row.failedRequests.length > 0
}

export { resolve }
