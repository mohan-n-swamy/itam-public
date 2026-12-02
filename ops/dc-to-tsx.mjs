// Compile a vendored `.dc.html` screen into a plain React component.
//
//   node ops/dc-to-tsx.mjs "S1 Request Something" [--out <dir>]
//   node ops/dc-to-tsx.mjs --all
//
// WHY A COMPILER, AND NOT 42 HAND-PORTS
//
// The screens are already React: `design/support.js` is a runtime that parses the
// `.dc.html` template into React elements and renders them. So "port to React" is a
// translation between two representations of the same tree, and a translation done by
// hand 42 times is 42 chances to mistype one of 2.7 MB of inline styles. The dialect
// it has to cover is closed and small — measured across all 42 screens, it is four
// tags (`x-dc`, `sc-if`, `sc-for`, `x-import`) and seven attributes (`hint-size`,
// `component-from-global-scope`, `hint-placeholder-count`, `hint-placeholder-val`,
// `style-hover`, `style-active`, `style-focus`). A compiler for that is smaller than
// one hand-ported screen, and it is the artifact the pixel gate actually grades.
//
// WHAT IS NOT SHIPPED
//
// The canvas runtime itself. It carries a registry, an editor bridge, streaming
// placeholders and a module loader — none of which a built application needs, and
// keeping a template interpreter in production is the opposite of what R30 chose
// React for (handover to a team that reads plain React/TS). The output is a component
// an ORG engineer can read, diff and edit without knowing this dialect exists.
//
// PARSING
//
// The template is parsed by Chromium, through the same `<template>.innerHTML` path
// and the same `encodeCase` pre-pass the runtime uses. Parsing HTML "equivalently" in
// a second parser is a defect generator: `<tr>` outside a table, an implied `<tbody>`,
// a camelCase attribute flattened by the tokeniser. Using the same engine makes that
// class of divergence impossible rather than unlikely. The `innerHTML` assignment
// inside `walker` is this build tool reading the repo's own vendored design files in
// a throwaway page — there is no request, no user input and no persisted document.
//
// Semantics transcribed from support.js: walkText, walkIf, walkFor, walkElement,
// walkXImport, collectProps, compileAttr, cssToObj, encodeCase, createPseudoSheet.

import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = resolve(import.meta.dirname, '..')
const DESIGN = join(ROOT, 'specs/001-itam-phase1/design')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const SUPPORT = join(DESIGN, 'support.js')

/** The atomic utility classes, READ OUT of the vendored runtime rather than copied into
 *  this file.
 *
 *  `src/atomics.ts` defines one string — `.fx{display:flex}.col{…}.gap8{…}` — and the
 *  runtime appends it as `<style id="__dc-atomics">` whenever a screen's helmet carries
 *  `data-dc-atomics`. Transcribing those 47 rules by hand would create a second copy of
 *  a truth that already exists on disk, wrong the first time the design tooling adds a
 *  utility. Deriving it means the compiler cannot disagree with the runtime about what
 *  `.col` means. */
async function atomicCss() {
  const src = await readFile(SUPPORT, 'utf8')
  const m = /var ATOMIC_CSS = \(\s*(?:\/\/[^\n]*\n\s*)*"((?:[^"\\]|\\.)*)"\s*\)/.exec(src)
  if (!m) throw new Error(`could not read ATOMIC_CSS out of ${SUPPORT} — the runtime's shape changed`)
  return JSON.parse('"' + m[1] + '"')
}

const args = process.argv.slice(2)
const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const OUT = resolve(flag('--out', join(ROOT, 'web/src/screens/generated')))

const EVENT_MAP = {
  onclick: 'onClick', onchange: 'onChange', oninput: 'onInput', onsubmit: 'onSubmit',
  onkeydown: 'onKeyDown', onkeyup: 'onKeyUp', onkeypress: 'onKeyPress',
  onmousedown: 'onMouseDown', onmouseup: 'onMouseUp', onmouseenter: 'onMouseEnter',
  onmouseleave: 'onMouseLeave', onfocus: 'onFocus', onblur: 'onBlur',
  ondoubleclick: 'onDoubleClick', oncontextmenu: 'onContextMenu', onmousemove: 'onMouseMove',
  onmouseover: 'onMouseOver', onmouseout: 'onMouseOut', onpointerdown: 'onPointerDown',
  onpointerup: 'onPointerUp', onpointermove: 'onPointerMove', onpointerenter: 'onPointerEnter',
  onpointerleave: 'onPointerLeave', onpointercancel: 'onPointerCancel',
  onpointerover: 'onPointerOver', onpointerout: 'onPointerOut',
  ongotpointercapture: 'onGotPointerCapture', onlostpointercapture: 'onLostPointerCapture',
  ontouchstart: 'onTouchStart', onanimationstart: 'onAnimationStart',
  onanimationend: 'onAnimationEnd', onanimationiteration: 'onAnimationIteration',
  ontransitionend: 'onTransitionEnd',
}

/** `S1 Request Something` -> `S1RequestSomething`. The component and file name; the
 *  master keeps the spaces, because a master is named for the screen, not the module. */
function componentName(screen) {
  return screen.replace(/\.dc\.html$/, '').replace(/[^A-Za-z0-9]/g, '')
}

// ---------------------------------------------------------------------------
// The walker runs INSIDE the page — Playwright serialises this function and calls it
// there, so it may not close over anything in this module. Everything it needs comes
// through its single argument. It returns TSX source text plus the pseudo-class CSS
// it minted on the way.
// ---------------------------------------------------------------------------
function walker({ template, EVENT_MAP }) {
  const CAMEL_ATTR = 'sc-camel-'
  const RAW_WRAP = {
    select: 'sc-raw-select', table: 'sc-raw-table', tbody: 'sc-raw-tbody',
    thead: 'sc-raw-thead', tfoot: 'sc-raw-tfoot', tr: 'sc-raw-tr',
    td: 'sc-raw-td', th: 'sc-raw-th', caption: 'sc-raw-caption',
  }
  const RAW_UNWRAP = Object.fromEntries(Object.entries(RAW_WRAP).map(([k, v]) => [v, k]))
  const ATTRS = `(?:[^>"']|"[^"]*"|'[^']*')*`
  const IMPORT_SELF_CLOSE_RE = new RegExp('<(x-import|dc-import)(' + ATTRS + ')/>', 'gi')
  const CAMEL_ATTR_RE = /(\s)([a-z]+[A-Z][A-Za-z0-9]*)(\s*=)/g
  const HOST_STYLE_PROPS = new Set(['position', 'left', 'right', 'top', 'bottom', 'inset', 'width', 'height', 'z-index', 'transform'])
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])

  const kebabToCamel = s => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
  const toKebab = s => s.replace(/[A-Z]/g, c => '-' + c.toLowerCase())
  const q = s => JSON.stringify(s)

  // encodeCase: self-closing imports expanded, <helmet> renamed, camelCase attributes
  // protected from the tokeniser, and table tags aliased so the parser does not
  // restructure a fragment that has no <table> around it.
  function encodeCase(html) {
    html = html.replace(IMPORT_SELF_CLOSE_RE, (_, t, a) => '<' + t + a + '></' + t + '>')
    html = html.replace(/<helmet(\s|>)/gi, '<sc-helmet$1')
    html = html.replace(/<\/helmet\s*>/gi, '</sc-helmet>')
    html = html.replace(CAMEL_ATTR_RE, (_, sp, name, eq) => sp + CAMEL_ATTR + toKebab(name) + eq)
    for (const [real, alias] of Object.entries(RAW_WRAP)) {
      html = html.replace(new RegExp('(</?)' + real + '(?=[\\s>])', 'gi'), '$1' + alias)
    }
    return html
  }

  function cssToObj(css) {
    const o = {}
    for (const decl of css.split(';')) {
      const i = decl.indexOf(':')
      if (i < 0) continue
      const prop = decl.slice(0, i).trim()
      o[prop.startsWith('--') ? prop : kebabToCamel(prop)] = decl.slice(i + 1).trim()
    }
    return o
  }

  // importantify + createPseudoSheet, from src/pseudo.ts. Every declaration in a
  // style-hover/active/focus block is marked !important by the runtime so the hover
  // rule beats the element's own inline style. Without it the generated CSS loses to
  // the inline style and the interaction silently dies — invisible to a pixel gate,
  // which photographs the at-rest state.
  function stripComments(css) {
    let out = ''
    let quote = ''
    for (let i = 0; i < css.length; i++) {
      const c = css[i]
      if (quote) {
        if (c === '\\') { out += c + (css[i + 1] ?? ''); i++; continue }
        if (c === quote) quote = ''
        out += c
      } else if (c === "'" || c === '"') {
        quote = c
        out += c
      } else if (c === '/' && css[i + 1] === '*') {
        const end = css.indexOf('*/', i + 2)
        i = end === -1 ? css.length : end + 1
        out += ' '
      } else out += c
    }
    return out
  }

  function importantify(css) {
    css = stripComments(css)
    const decls = []
    let start = 0
    let depth = 0
    let quote = ''
    for (let i = 0; i < css.length; i++) {
      const c = css[i]
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = '' }
      else if (c === "'" || c === '"') quote = c
      else if (c === '(') depth++
      else if (c === ')') depth = Math.max(0, depth - 1)
      else if (c === ';' && depth === 0) { decls.push(css.slice(start, i)); start = i + 1 }
    }
    decls.push(css.slice(start))
    return decls.map(d => d.trim()).filter(Boolean)
      .map(d => (/!\s*important$/i.test(d) ? d : d + ' !important')).join(';')
  }

  // Which design-system components this screen actually references. The import is
  // emitted only when there is one, so a screen that uses none (S1) does not carry a
  // dependency on the design-system loader it never needs.
  const usedDS = new Set()
  const pseudoRules = []
  const pseudoCache = new Map()
  let pseudoN = 0
  function pseudoClass(pseudo, css) {
    const k = pseudo + '|' + css
    if (pseudoCache.has(k)) return pseudoCache.get(k)
    const cls = 'scp' + (pseudoN++).toString(36)
    const isElement = pseudo === 'before' || pseudo === 'after'
    const sel = isElement ? '.' + cls + '::' + pseudo : '.' + cls + ':' + pseudo
    pseudoRules.push(sel + '{' + (isElement ? css : importantify(css)) + '}')
    pseudoCache.set(k, cls)
    return cls
  }

  // compileAttr's three branches, decided at COMPILE time because the SHAPE of an
  // attribute is static even when its value is not.
  //   whole hole   -> R(v,'expr')   the resolved value itself, so a handler stays a function
  //   interleaved  -> Rs(v,[...])   joined string; an unresolved hole becomes ''
  //   literal      -> the string
  function attrExpr(raw, scope) {
    const whole = raw.match(/^\s*\{\{([\s\S]+?)\}\}\s*$/)
    if (whole) return { code: 'R(' + scope + ',' + q(whole[1]) + ')', dynamic: true }
    if (raw.includes('{{')) {
      const parts = raw.split(/\{\{([\s\S]+?)\}\}/g)
      return { code: 'Rs(' + scope + ',' + q(parts) + ')', dynamic: true }
    }
    return { code: q(raw), dynamic: false }
  }

  function collectProps(el, kind, scope) {
    const props = []
    const pseudo = []
    let styleAttr = null
    for (const { name, value } of [...el.attributes]) {
      if (name === 'sc-name' || name === 'data-dc-tpl') continue
      let key = name
      if (key.startsWith(CAMEL_ATTR)) key = kebabToCamel(key.slice(CAMEL_ATTR.length))
      if (key === 'hint-size') continue
      if (key.startsWith('style-')) { pseudo.push(pseudoClass(key.slice(6), value)); continue }
      if (kind !== 'dom') {
        if (key.includes('-') && !(kind === 'x-import' && (key.startsWith('aria-') || key.startsWith('data-')))) {
          key = kebabToCamel(key)
        }
      } else {
        if (key === 'class') key = 'className'
        else if (key === 'for') key = 'htmlFor'
        else if (key === 'tabindex') key = 'tabIndex'
        else if (key.startsWith('on')) key = EVENT_MAP[key] || 'on' + key[2].toUpperCase() + key.slice(3)
      }
      // walkXImport skips exactly these three, and it does so on the CAMELISED key —
      // which is why this sits after the block above and not before it. They SELECT the
      // component; they are not props for it. Passing them through makes the design
      // system spread componentFromGlobalScope onto a DOM node, which React drops with
      // a warning. Harmless to pixels, but it is not what the runtime does, and "not
      // what the runtime does" is the entire class of defect this compiler exists to
      // rule out.
      if (kind === 'x-import' && (key === 'component' || key === 'componentFromGlobalScope' || key === 'from')) continue
      if (key === 'style') { styleAttr = value; continue }
      props.push([key, attrExpr(value, scope)])
    }
    return { props, pseudo, styleAttr }
  }

  function renderProps(props, pseudo, styleAttr, scope, kind) {
    const out = []
    for (const [k, e] of props) {
      // dcProps is an OBJECT of props, spread into the component — walkXImport does
      // Object.assign(props, v) at exactly this position, so the spread has to sit here
      // in attribute order too: a later attribute overrides what dcProps carried, and
      // an earlier one does not.
      if (kind === 'x-import' && k === 'dcProps') {
        out.push([k, '{...DcProps(' + e.code + ')}'])
        continue
      }
      // value/checked default the way walkElement defaults them, so React does not
      // flip a controlled input to uncontrolled when the binding is absent.
      let code = e.code
      if (kind === 'dom' && (k === 'value' || k === 'checked') && e.dynamic) {
        code = '(' + code + ') ?? ' + (k === 'checked' ? 'false' : "''")
      }
      out.push([k, k + '={' + code + '}'])
    }
    if (styleAttr != null) {
      const e = attrExpr(styleAttr, scope)
      // A static style becomes an object literal at compile time — the same object
      // cssToObj would have built, minus the per-render work.
      out.push(['style', 'style={' + (e.dynamic ? 'S(' + e.code + ')' : JSON.stringify(cssToObj(styleAttr))) + '}'])
    }
    if (pseudo.length) {
      const existing = props.find(([k]) => k === 'className')
      const joined = existing
        ? '[' + existing[1].code + ',' + pseudo.map(q).join(',') + '].filter(Boolean).join(" ")'
        : q(pseudo.join(' '))
      const attr = ['className', 'className={' + joined + '}']
      const i = out.findIndex(([k]) => k === 'className')
      if (i >= 0) out[i] = attr
      else out.push(attr)
    }
    return out.length ? ' ' + out.map(([, s]) => s).join(' ') : ''
  }

  function walk(node, scope, indent) {
    const pad = '  '.repeat(indent)

    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.nodeValue ?? ''
      if (!txt.includes('{{')) {
        // walkText's own rule: a whitespace-only node survives only if it contains a
        // space. "\n" between two block elements is dropped; "\n  " between two inline
        // ones is a real space in the rendered line and must be kept — this is the
        // difference between two words touching and not.
        if (!txt.trim() && !txt.includes(' ')) return null
        return pad + '{' + q(txt) + '}'
      }
      const parts = txt.split(/\{\{([\s\S]+?)\}\}/g)
      return parts.map((p, i) => {
        if (!(i & 1)) return p === '' ? null : pad + '{' + q(p) + '}'
        // T, not R: a hole in TEXT position is wrapped in <span class="sc-interp"> by
        // walkText when it resolves to a scalar. See T's own comment — the span is a
        // layout box inside a flex container, so dropping it moves pixels.
        return pad + '{T(' + scope + ',' + q(p) + ')}'
      }).filter(Boolean).join('\n')
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return null
    const el = node
    const tag = el.tagName.toLowerCase()

    // The helmet is head content, lifted out by the caller. A stray <script> or
    // <template> in a screen is canvas plumbing and renders nothing.
    if (tag === 'sc-helmet' || tag === 'helmet' || tag === 'script' || tag === 'template') return null

    if (tag === 'sc-if') {
      // hint-placeholder-val is deliberately ignored: walkIf consults it only while
      // the editor streams a half-written template (__streamingNow). A built screen
      // never streams, and honouring it would render branches the master does not show.
      const cond = attrExpr(el.getAttribute('value') || '', scope)
      const kids = walkChildren(el, scope, indent + 1)
      return pad + '{' + cond.code + ' ? (<>\n' + kids + '\n' + pad + '</>) : null}'
    }

    if (tag === 'sc-for') {
      const list = attrExpr(el.getAttribute('list') || '', scope)
      const as = el.getAttribute('as') || 'item'
      const inner = 'v' + (indent + 1)
      const kids = walkChildren(el, inner, indent + 2)
      return pad + '{Arr(' + list.code + ').map((__it, __i) => { const ' + inner +
        ' = { ...' + scope + ', ' + q(as) + ': __it, $index: __i }; return (\n' +
        '  '.repeat(indent + 1) + '<React.Fragment key={__i}>\n' + kids + '\n' +
        '  '.repeat(indent + 1) + '</React.Fragment>\n' + pad + ') })}'
    }

    if (tag === 'x-import' || tag === 'dc-import') {
      const global = el.getAttribute('component-from-global-scope') || ''
      const named = el.getAttribute('component') || el.getAttribute('name') || ''
      const ref = global || named
      if (!ref || ref.includes('{{')) {
        throw new Error('x-import with a bound or absent component name: ' + JSON.stringify(ref))
      }
      // "NorthstarOpsDesignSystem_7cbced.Card" -> DS.Card. The design system is the
      // vendored bundle imported as a module; substituting a stock component for one
      // the pack designed is forbidden by lld-ui.md ("No substituted components").
      const member = ref.split('.').pop()
      usedDS.add(member)
      const styleRaw = el.getAttribute('style')
      el.removeAttribute('style')
      const { props, pseudo } = collectProps(el, 'x-import', scope)
      const hasContent = el.children.length > 0 || !!(el.textContent || '').trim()
      const kids = hasContent ? walkChildren(el, scope, indent + 2) : ''
      const open = '<__DS.' + member + renderProps(props, pseudo, null, scope, 'x-import')
      const inner = hasContent
        ? pad + '  ' + open + '>\n' + kids + '\n' + pad + '  </__DS.' + member + '>'
        : pad + '  ' + open + ' />'
      // walkXImport always wraps, because compileTemplate stamps every element with
      // data-dc-tpl and the wrapper appears whenever that or a style is present. The
      // wrapper is display:contents unless the style carries POSITION properties, and
      // only those survive — a margin on an x-import is DROPPED by the runtime, so it
      // is dropped here too rather than quietly honoured into a one-pixel shift.
      let wrapStyle = '{ display: "contents" }'
      if (styleRaw != null && !styleRaw.includes('{{')) {
        const kept = {}
        for (const [k, val] of Object.entries(cssToObj(styleRaw))) {
          if (HOST_STYLE_PROPS.has(toKebab(k))) kept[k] = val
        }
        if (Object.keys(kept).length) wrapStyle = JSON.stringify(kept)
      } else if (styleRaw != null) {
        wrapStyle = 'HostStyle(' + attrExpr(styleRaw, scope).code + ')'
      }
      return pad + '<div className="sc-host-x" style={' + wrapStyle + '}>\n' + inner + '\n' + pad + '</div>'
    }

    const real = RAW_UNWRAP[tag] || tag
    const { props, pseudo, styleAttr } = collectProps(el, 'dom', scope)
    const attrs = renderProps(props, pseudo, styleAttr, scope, 'dom')
    if (VOID.has(real)) return pad + '<' + real + attrs + ' />'
    const kids = walkChildren(el, scope, indent + 1)
    if (!kids) return pad + '<' + real + attrs + ' />'
    return pad + '<' + real + attrs + '>\n' + kids + '\n' + pad + '</' + real + '>'
  }

  function walkChildren(el, scope, indent) {
    return [...el.childNodes].map(c => walk(c, scope, indent)).filter(s => s != null).join('\n')
  }

  const tpl = document.createElement('template')
  tpl.innerHTML = encodeCase(template)
  const body = walkChildren(tpl.content, 'v', 5)
  return { body, pseudoCss: pseudoRules.join('\n'), usedDS: [...usedDS].sort() }
}

/** Split the source the way parseDcText does: the template is everything between the
 *  first `<x-dc…>` and the LAST `</x-dc>`; the logic is the `data-dc-script` block
 *  with its `data-props` metadata. */
export function split(src) {
  const open = /<x-dc(?:\s[^>]*)?>/.exec(src)
  if (!open) throw new Error('no <x-dc> in this file')
  const close = src.lastIndexOf('</x-dc>')
  if (close === -1 || close < open.index) throw new Error('unbalanced <x-dc>')
  const template = src.slice(open.index + open[0].length, close)

  // A quoted attribute may contain literal > (e.g. tsType: Array<{id:string}>).
  // Consume quoted values atomically; only an unquoted > closes the opening tag.
  const scriptOpen = /<script\b(?:[^"'<>]|"[^"]*"|'[^']*')*?\sdata-dc-script(?=\s|=|>)(?:[^"'<>]|"[^"]*"|'[^']*')*>/i.exec(src)
  let js = ''
  const props = {}
  let preview = null
  if (scriptOpen) {
    const start = scriptOpen.index + scriptOpen[0].length
    js = src.slice(start, src.indexOf('</script>', start))
    // Either quote style. Most screens carry `data-props="…"` with the JSON entity-
    // escaped; S7 carries `data-props='…'` with the JSON raw and pretty-printed. A
    // pattern that knew only the first shape read no props at all from the second, and
    // a screen with no props is not obviously broken — it just renders its defaults.
    const raw = /data-props="([^"]*)"/.exec(scriptOpen[0]) ?? /data-props='([^']*)'/.exec(scriptOpen[0])
    if (raw) {
      const decoded = raw[1]
        .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
      for (const [k, v] of Object.entries(JSON.parse(decoded))) {
        if (k === '$preview') preview = v
        else props[k] = v
      }
    }
  }

  // The helmet is head content, not component markup: stylesheet links, font
  // preconnects and the reset <style>. Lifted out and written beside the component so
  // the page owns it once, rather than 42 components each mutating <head> at mount.
  // `<helmet …>` may carry attributes — S7 Estate At A Glance uses `<helmet
  // data-dc-atomics>`, and it is the only screen of the 42 that does. A regex demanding
  // a bare `<helmet>` matched nothing there, so the screen compiled with an EMPTY head:
  // no design tokens, no component CSS, no icon font. It still rendered, and it still
  // looked like a screen — 1,177px shorter than its master, with every Material Symbols
  // ligature showing as the literal word "dark_mode". A silent styling failure that only
  // the pixel gate caught.
  const helmet = /<helmet(?:\s[^>]*)?>([\s\S]*?)<\/helmet>/i.exec(template)
  const helmetTag = /<helmet(?:\s[^>]*)?>/i.exec(template)
  const atomics = !!helmetTag && /\bdata-dc-atomics\b/i.test(helmetTag[0])
  return { template, js, props, preview, helmet: helmet ? helmet[1] : '', atomics }
}

// PATH-TO-PRODUCTION.md item 2.3. The vendored designs link Montserrat from
// fonts.googleapis.com and the Phosphor icon faces from unpkg. That is a CDN
// round-trip before first paint (an LCP cost against R30's under-2s budget) and an
// availability dependency on someone else's uptime — an internal tool that stops
// looking like itself when unpkg is down.
//
// The rewrite happens HERE, in the compiler, and not in the .dc.html files: those are
// the vendored design surface, they are the masters' own source, and only Mohan locks
// a design (U3/P8). The compiler owns its output, so the fix costs the design surface
// nothing and the screens keep rendering byte-identically — the same font files, served
// from our host instead of theirs.
const CDN_LOCAL = [
  // The preconnects are dead once nothing is fetched cross-origin; they would resolve
  // DNS for a host the page never calls.
  [/\s*<link\s+rel="preconnect"\s+href="https:\/\/fonts\.googleapis\.com"\s*\/?>/gi, ''],
  [/\s*<link\s+rel="preconnect"\s+href="https:\/\/fonts\.gstatic\.com"[^>]*>/gi, ''],
  [/https:\/\/fonts\.googleapis\.com\/css2\?family=Montserrat:wght@400;600;700(?:&|&amp;)display=swap/gi,
    '/vendor/montserrat/montserrat.css'],
  [/https:\/\/unpkg\.com\/@phosphor-icons\/web@2\.1\.1\/src\/regular\/style\.css/gi,
    '/vendor/phosphor/regular.css'],
  [/https:\/\/unpkg\.com\/@phosphor-icons\/web@2\.1\.1\/src\/fill\/style\.css/gi,
    '/vendor/phosphor/fill.css'],
]

function localiseHelmet(helmet, screen) {
  let out = helmet
  for (const [pattern, replacement] of CDN_LOCAL) out = out.replace(pattern, replacement)
  // Ban the shape rather than trust the list. A design added tomorrow may link a CDN
  // this map has never seen, and a silent pass-through would put the dependency back
  // without anyone deciding to. Vendor the asset, add it above, or state why it is
  // remote -- but do it deliberately, with the build red until you have.
  const remote = out.match(/https?:\/\/[^"')\s>]+/gi)
  if (remote) {
    throw new Error(
      `${screen}: helmet still points at a remote host after localisation: ` +
        `${[...new Set(remote)].join(', ')}. PATH-TO-PRODUCTION.md item 2.3 vendors these; ` +
        `add it to CDN_LOCAL in ops/dc-to-tsx.mjs and vendor the file under web/public/vendor/.`,
    )
  }
  return out
}

async function compile(page, screen) {
  const src = await readFile(join(DESIGN, screen), 'utf8')
  const { template, js, props, preview, helmet, atomics } = split(src)
  const name = componentName(screen)

  const { body, pseudoCss, usedDS } = await page.evaluate(walker, { template, EVENT_MAP })

  // The default value of every declared prop. This is the fixture the pixel gate
  // grades: the same values the canvas passed the component when the master was
  // rasterised, read out of the screen's own data-props rather than guessed.
  const defaults = {}
  for (const [k, meta] of Object.entries(props)) {
    if (meta && typeof meta === 'object' && 'default' in meta) defaults[k] = meta.default
  }

  // The class is not always the first thing in the logic script: 20 of the 42 screens
  // declare their sample data as module-level `const`s above it (S2's ITEMS, S9's BAND
  // and ROWS, S12's four RAIL tables). So the class is located by pattern anywhere in
  // the source, and the check below confirms the substitution HAPPENED rather than
  // asserting anything about what the file starts with.
  // `^[ \t]*` because the screens are not uniformly formatted: S7 is pretty-printed with
  // every line of its script indented six spaces, while S2 and S9 put module-level data
  // above the class at column zero. Anchoring to a bare line start handled one shape and
  // silently refused the other.
  const CLASS_RE = /^[ \t]*class\s+Component\s+extends\s+(?:DCLogic|StreamableLogic)\s*\{/m
  const source = js.trim()
  if (!CLASS_RE.test(source)) {
    throw new Error('no `class Component extends DCLogic` in the logic script')
  }
  // The design-system import is named `__DS`, not `DS`, because NINE of the screens
  // declare their own `const DS = () => window.NorthstarOpsDesignSystem_7cbced` in their
  // logic. Importing as `DS` was a duplicate declaration that failed at transform time —
  // loudly, but only for the four screens that also used an x-import. If a screen ever
  // takes the escaped name too, this refuses to compile rather than shadowing it.
  if (/\b__DS\b/.test(source)) {
    throw new Error('the logic script already declares `__DS`, which the generated design-system import needs')
  }
  const logic = source.replace(
    CLASS_RE,
    `class ${name} extends DCLogic {\n` +
    `  render() {\n` +
    `    const v = this.vals()\n` +
    `    // #dc-root > .sc-host reproduces the two wrapper divs the canvas runtime\n` +
    `    // creates around every screen: boot() replaces <x-dc> with div#dc-root, and\n` +
    `    // the host component renders div.sc-host inside it. Both are unstyled, but\n` +
    `    // reproducing them keeps the DOM the gate photographs identical to the one\n` +
    `    // the master was photographed from.\n` +
    `    return (\n` +
    `      <div id="dc-root">\n` +
    `        <div className="sc-host">\n` +
    body + '\n' +
    `        </div>\n` +
    `      </div>\n` +
    `    )\n` +
    `  }\n`,
  )
  if (!logic.includes(`class ${name} extends DCLogic {`)) {
    throw new Error('the logic class was found but not rewritten — check CLASS_RE against this file')
  }

  const tsx = `// GENERATED from "${screen}" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs ${JSON.stringify(screen.replace(/\.dc\.html$/, ''))}
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
${usedDS.length ? `import { DS as __DS } from '../../design-system' // ${usedDS.join(', ')}\n` : ''}import './${name}.pseudo.css'

/** The prop defaults declared by the screen itself (its \`data-props\`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = ${JSON.stringify(defaults, null, 2)}
${preview ? `\n/** The canvas preview box. Its presence is why the runtime does NOT inject\n *  FULL_PAGE_CSS for this screen (boot(): \`if (!parsed.preview)\`). */\nexport const PREVIEW = ${JSON.stringify(preview)}\n` : ''}
${logic}

export default ${name}
`

  await mkdir(OUT, { recursive: true })
  await writeFile(join(OUT, `${name}.tsx`), tsx)
  await writeFile(
    join(OUT, `${name}.pseudo.css`),
    pseudoCss
      ? `/* GENERATED from "${screen}" — style-hover / style-active / style-focus. */\n${pseudoCss}\n`
      : '/* no pseudo-state styles in this screen */\n',
  )
  // The atomics style goes FIRST, ahead of the helmet's own links. That is where the
  // runtime puts it — appended while the helmet is compiled, before its children are
  // mounted — and the position is load-bearing: S7's own `.wrap { max-width:430px }`
  // has to win over the atomic `.wrap { flex-wrap:wrap }`, which it only does by coming
  // later in the cascade.
  const atomicsTag = atomics ? `<style id="__dc-atomics">${await atomicCss()}</style>\n` : ''
  await writeFile(join(OUT, `${name}.helmet.html`), atomicsTag + localiseHelmet(helmet, screen).trim() + '\n')
  return { name, screen, bytes: tsx.length, pseudoRules: pseudoCss ? pseudoCss.split('\n').length : 0 }
}

/** Component name -> the vendored screen it was compiled from. The candidate harness
 *  needs it to name its PNG after the MASTER (which keeps the screen's spaces), and to
 *  re-derive desktop-or-mobile from the same markup the master's size came from. Merged
 *  rather than replaced, so compiling one screen does not forget the other 41. */
async function writeManifest(rows) {
  const path = join(OUT, 'manifest.json')
  let existing = {}
  try {
    existing = JSON.parse(await readFile(path, 'utf8'))
  } catch { /* first run */ }
  for (const r of rows) existing[r.name] = r.screen
  const sorted = Object.fromEntries(Object.entries(existing).sort(([a], [b]) => a.localeCompare(b)))
  await writeFile(path, JSON.stringify(sorted, null, 2) + '\n')
}

async function main() {
  if (!existsSync(CHROME)) {
    console.error(`no browser at ${CHROME} — the template is parsed by the same engine the canvas runtime parses it with, on purpose`)
    process.exit(2)
  }
  let screens = (await readdir(DESIGN)).filter(f => f.endsWith('.dc.html')).sort()
  if (!args.includes('--all')) {
    const only = args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--out')
    if (!only) {
      console.error('usage: node ops/dc-to-tsx.mjs "S1 Request Something" [--out <dir>]')
      console.error('       node ops/dc-to-tsx.mjs --all')
      process.exit(2)
    }
    screens = screens.filter(f => f.includes(only))
    if (!screens.length) {
      console.error(`no screen matches ${only}`)
      process.exit(2)
    }
  }

  const browser = await chromium.launch({ executablePath: CHROME })
  const page = await browser.newPage()
  let failed = 0
  const done = []
  for (const screen of screens) {
    try {
      const r = await compile(page, screen)
      done.push(r)
      console.log(`${r.name.padEnd(42)} ${String(r.bytes).padStart(7)} B  ${r.pseudoRules} pseudo-rule(s)`)
    } catch (err) {
      failed++
      console.log(`${screen.padEnd(42)} FAILED: ${err.message}`)
    }
  }
  await browser.close()
  if (done.length) await writeManifest(done)
  console.log(`\n${screens.length - failed}/${screens.length} compiled -> ${OUT}`)
  process.exit(failed ? 1 : 0)
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) main()
