// The vendored NorthstarOps design system, as the application consumes it.
//
// `_ds/…/_ds_bundle.js` is the design system the 42 screens were drawn against, and
// lld-ui.md forbids substituting anything for it: "Where the pack designed a component
// — a card, a queue, a ladder verdict, a badge treatment — the build uses that
// component. Substituting a stock component library's widget for one the pack designed
// is the same invention as a new layout, one level down." So this file does not wrap,
// re-implement or improve those 27 components. It loads them.
//
// WHAT THE BUNDLE IS
//
// An IIFE that assigns `window.NorthstarOpsDesignSystem_7cbced` and closes over a bare
// `React` global. It is not an ES module and cannot be imported as one. It also uses
// hooks (useState, useEffect, useId, useRef), which means it must see THE SAME React
// instance as the application — two copies of React in one tree is the classic
// "invalid hook call", and it would appear here as a design-system component crashing
// for reasons that look nothing like their cause.
//
// So `window.React` is set to the application's own React before the script runs. That
// is also the exact order the masters were rasterised under: support.js loaded React
// first, then the helmet mounted this bundle.

import * as React from 'react'

const NAMESPACE = 'NorthstarOpsDesignSystem_7cbced'
const BUNDLE_URL = '/_ds/NorthstarOps-design-system-DESIGN_SYSTEM_PROJECT_ID/_ds_bundle.js'

type Namespace = Record<string, React.ComponentType<any>> & { __errors?: unknown[] }

declare global {
  interface Window {
    React?: typeof React
    NorthstarOpsDesignSystem_7cbced?: Namespace
  }
}

let loading: Promise<Namespace> | null = null

/** Load the design system once. Must be awaited before rendering any screen that uses
 *  it — the generated components read `DS.Card` synchronously during render. */
export function loadDesignSystem(): Promise<Namespace> {
  if (loading) return loading
  loading = new Promise<Namespace>((ok, fail) => {
    // Same instance, before the script runs. Not a convenience — see the header.
    window.React = React

    const existing = window[NAMESPACE]
    if (existing && Object.keys(existing).length) return ok(existing)

    const script = document.createElement('script')
    script.src = BUNDLE_URL
    script.onload = () => {
      const ns = window[NAMESPACE]
      if (!ns) return fail(new Error(`${BUNDLE_URL} loaded but did not define window.${NAMESPACE}`))

      // Every component in the bundle is wrapped in its own try/catch that pushes to
      // __errors and moves on. That is a SILENT failure: a component that threw while
      // being defined is simply absent, and a screen using it renders a hole rather
      // than an error. Refusing to load on a non-empty __errors turns a hole nobody
      // notices into a failure nobody can miss.
      const errors = ns.__errors ?? []
      if (errors.length) {
        return fail(new Error(
          `${errors.length} design-system component(s) failed to define — the screens using them ` +
          `would render nothing rather than fail:\n` +
          errors.map(e => '  ' + String(e)).join('\n'),
        ))
      }
      ok(ns)
    }
    script.onerror = () => fail(new Error(`failed to load ${BUNDLE_URL} — is the _ds mount serving?`))
    document.head.appendChild(script)
  })
  return loading
}

/** The components, by the name the vendored screens import them under.
 *
 *  A Proxy rather than 27 re-exports, because the bundle's contents are decided by the
 *  bundle and a hand-kept export list would be a second copy of that truth, wrong the
 *  first time the design system gains a component. Reading a name the bundle does not
 *  define throws HERE, naming the component — instead of React rendering `undefined`
 *  and reporting a type error several frames away from the cause. */
export const DS: Namespace = new Proxy({} as Namespace, {
  get(_target, prop: string) {
    const ns = window[NAMESPACE]
    if (!ns) {
      throw new Error(
        `design system not loaded — await loadDesignSystem() before rendering a screen ` +
        `that uses DS.${prop}`,
      )
    }
    const component = ns[prop]
    if (!component) {
      throw new Error(
        `the design system defines no component "${prop}" — the vendored bundle exports: ` +
        Object.keys(ns).filter(k => !k.startsWith('__')).sort().join(', '),
      )
    }
    return component
  },
})
