// The four primitives the generated screens render against.
//
// `resolve` and `cssToObj` are TRANSCRIBED, not reimplemented, from the vendored
// canvas runtime (`specs/001-itam-phase1/design/support.js`, `src/expr.ts` and
// `src/compile.ts`). That runtime is what rasterised the 84 masters the pixel gate
// compares against, so its binding semantics ARE the reference. A second, plausible
// implementation of "resolve a path expression" is exactly the kind of near-miss the
// gate would report as a pixel diff and a human would spend a day misattributing to
// layout. Copy it; do not improve it.
//
// What is deliberately NOT here: the streaming placeholders, the editor bridge, the
// registry, the helmet manager, the external-module loader. Those serve the design
// canvas, not a built application. Shipping them would put a template interpreter in
// production, which is the opposite of what R30 chose React for.

import * as React from 'react'

const IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*/
const NUMBER_RE = /^-?\d+(\.\d+)?$/

export type Vals = Record<string, unknown>

function parensWrapWhole(expr: string): boolean {
  let depth = 0
  for (let i = 0; i < expr.length - 1; i++) {
    if (expr[i] === '(') depth++
    else if (expr[i] === ')') {
      depth--
      if (depth === 0) return false
    }
  }
  return true
}

function findTopLevelEquality(expr: string): { index: number; op: string } | null {
  let depth = 0
  for (let i = 0; i < expr.length; i++) {
    const c = expr[i]
    if (c === '[' || c === '(') depth++
    else if (c === ']' || c === ')') depth--
    else if (depth === 0 && (c === '=' || c === '!') && expr[i + 1] === '=') {
      if (i > 0 && (expr[i - 1] === '=' || expr[i - 1] === '!')) continue
      if (!expr.slice(0, i).trim()) continue
      const op = expr[i + 2] === '=' ? c + '==' : c + '='
      return { index: i, op }
    }
  }
  return null
}

function resolvePath(vals: Vals, expr: string): unknown {
  const head = expr.match(IDENT_RE)
  if (!head) return undefined
  let cur: any = vals == null ? undefined : (vals as any)[head[0]]
  let i = head[0].length
  while (i < expr.length) {
    if (expr[i] === '.') {
      const m = expr.slice(i + 1).match(IDENT_RE) || expr.slice(i + 1).match(/^\d+/)
      if (!m) return undefined
      cur = cur == null ? undefined : cur[m[0]]
      i += 1 + m[0].length
    } else if (expr[i] === '[') {
      let depth = 1
      let j = i + 1
      while (j < expr.length && depth > 0) {
        if (expr[j] === '[') depth++
        else if (expr[j] === ']') {
          depth--
          if (depth === 0) break
        }
        j++
      }
      if (depth !== 0) return undefined
      const key = R(vals, expr.slice(i + 1, j))
      cur = cur == null ? undefined : cur[key as any]
      i = j + 1
    } else {
      return undefined
    }
  }
  return cur
}

/** Resolve one `{{ … }}` expression against the flat vals object. */
export function R(vals: Vals, src: string): any {
  const expr = String(src).trim()
  if (!expr) return undefined
  if (expr[0] === '(' && expr[expr.length - 1] === ')' && parensWrapWhole(expr)) {
    return R(vals, expr.slice(1, -1))
  }
  const eq = findTopLevelEquality(expr)
  if (eq) {
    const lv = R(vals, expr.slice(0, eq.index))
    const rv = R(vals, expr.slice(eq.index + eq.op.length))
    switch (eq.op) {
      case '===':
        return lv === rv
      case '!==':
        return lv !== rv
      case '==':
        return lv == rv
      default:
        return lv != rv
    }
  }
  if (expr[0] === '!') return !R(vals, expr.slice(1))
  if (expr === 'true') return true
  if (expr === 'false') return false
  if (expr === 'null') return null
  if (expr === 'undefined') return undefined
  if (NUMBER_RE.test(expr)) return Number(expr)
  if (expr.length >= 2 && (expr[0] === '"' || expr[0] === "'") && expr[expr.length - 1] === expr[0]) {
    return expr.slice(1, -1)
  }
  return resolvePath(vals, expr)
}

/** An attribute that interleaves literal text with `{{ … }}` holes. Mirrors
 *  `compileAttr`'s interpolating branch, including its `?? ''` for a hole that
 *  never resolves — the empty string, never the word "undefined". */
export function Rs(vals: Vals, parts: readonly string[]): string {
  return parts.map((s, i) => (i & 1 ? R(vals, s) ?? '' : s)).join('')
}

const kebabToCamel = (s: string): string => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())

/** A `style` attribute that carried a binding, so its value is only known at runtime.
 *
 *  It is not always a string. walkElement converts ONLY when it is —
 *  `if (k === 'style' && typeof v === 'string') v = cssToObj(v)` — and hands anything
 *  else to React untouched, because the screens routinely bind a style OBJECT:
 *  `cityHeadStyle: { display: 'grid', … }`. Returning an empty object for those dropped
 *  the style entirely, which turned grid containers into block ones and made eight
 *  desktop screens up to 1,175px too tall.
 *
 *  Custom properties keep their `--name`; everything else is camelised, which is what
 *  React's style prop expects. */
export function S(css: unknown): React.CSSProperties {
  if (css && typeof css === 'object') return css as React.CSSProperties
  const o: Record<string, string> = {}
  if (typeof css !== 'string') return o as React.CSSProperties
  for (const decl of css.split(';')) {
    const i = decl.indexOf(':')
    if (i < 0) continue
    const prop = decl.slice(0, i).trim()
    o[prop.startsWith('--') ? prop : kebabToCamel(prop)] = decl.slice(i + 1).trim()
  }
  return o as React.CSSProperties
}

/** `sc-for` over a list that is not an array renders nothing rather than throwing —
 *  the runtime coerces to `[]` and warns. Same coercion, same silence in the DOM. */
export function Arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}

/** The properties that survive on an `x-import`'s wrapper. From walkXImport /
 *  hostPositionStyle: a style on an imported component is applied to the WRAPPER, and
 *  only its positional properties are kept. */
const HOST_STYLE_PROPS = new Set(['position', 'left', 'right', 'top', 'bottom', 'inset', 'width', 'height', 'z-index', 'transform'])

/** A bound style on an `x-import` — `style="{{ railStyle }}"`, which 17 of the screens
 *  use. It resolves to a string at runtime, so the filtering the compiler does for a
 *  static style has to happen here instead.
 *
 *  The dropping is deliberate and is the runtime's own behaviour: a `margin` or a
 *  `flex` on an imported component goes nowhere, because only the properties above are
 *  copied to the wrapper and the component itself never receives the style at all.
 *  Honouring them "sensibly" here would shift pixels the design does not shift. */
export function HostStyle(css: unknown): React.CSSProperties {
  const all = S(css) as Record<string, string>
  const kept: Record<string, string> = {}
  for (const [k, v] of Object.entries(all)) {
    if (HOST_STYLE_PROPS.has(k.replace(/[A-Z]/g, c => '-' + c.toLowerCase()))) kept[k] = v
  }
  // display:contents when nothing positional survives — the wrapper must not become a
  // layout box of its own, or every imported component gains a block container.
  return (Object.keys(kept).length ? kept : { display: 'contents' }) as React.CSSProperties
}

/** The base class the vendored logic scripts extend. In the canvas runtime this is a
 *  standalone class whose `setState` proxies to a host component; here it IS the host
 *  component, because `state` / `setState` / `componentDidMount` / `componentWillUnmount`
 *  are React.Component's own API and always were. That is why the logic half of a screen
 *  ports verbatim while the template half needs a compiler.
 *
 *  `renderVals()` is the view model: the flat object the template renders against,
 *  merged over props exactly as `StreamableComponent.render` merges them. */
export class DCLogic<P = any, S = any> extends React.Component<P, S> {
  renderVals(): Vals {
    return {}
  }

  protected vals(): Vals {
    return { ...(this.props as object), ...this.renderVals() }
  }
}

/** `dc-props` on an `x-import`: an object of props spread into the component.
 *  walkXImport assigns it only when it resolves to an object, and ignores it silently
 *  otherwise — a binding that has not resolved yet must not blow up a render. */
export function DcProps(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
}

/** A `{{ … }}` hole in TEXT position. Attributes use `R`; text uses this, because the
 *  runtime does not simply drop the value in — walkText wraps a resolved scalar in
 *  `<span class="sc-interp">`.
 *
 *  That span is not decorative. In a flex or grid container it is a box of its own, so
 *  omitting it can change how a line wraps and move real pixels. The four cases below
 *  are walkText's, in its order:
 *    undefined        -> nothing (outside the editor, an unresolved hole renders empty)
 *    element or array -> passed through unwrapped
 *    null or boolean  -> nothing
 *    anything else    -> String(v) inside span.sc-interp
 */
export function T(vals: Vals, src: string): React.ReactNode {
  const v = R(vals, src)
  if (v === undefined) return null
  if (React.isValidElement(v) || Array.isArray(v)) return React.createElement(React.Fragment, null, v)
  if (v === null || typeof v === 'boolean') return null
  return React.createElement('span', { className: 'sc-interp' }, String(v))
}
