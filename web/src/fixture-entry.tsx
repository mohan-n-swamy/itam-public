// Mount one generated screen with the design's own sample props.
//
// This is the surface ops/pixel-gate.mjs grades, and it is deliberately NOT the live
// route. The masters were rasterised from screens carrying illustrative data, and
// lld-ui.md forbids that data in a built screen ("Sample rows are for mock files, not
// built screens"). So the two can never be the same render, and pretending otherwise
// would force one of two bad outcomes: sample data frozen into production, or the only
// measurement that proves the design was implemented quietly retired the first time a
// real service was wired.
//
// What the fixture must reproduce is not "a nice preview" but the exact conditions the
// master was taken under: the screen's own declared prop defaults, its own initial
// state, and the two wrapper divs the canvas runtime puts around every screen.

import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { loadDesignSystem } from './design-system'

const modules = import.meta.glob('./screens/generated/*.tsx')

export async function mount(name: string): Promise<void> {
  const key = `./screens/generated/${name}.tsx`
  const load = modules[key]
  if (!load) throw new Error(`no generated screen "${name}" — run: node ops/dc-to-tsx.mjs`)

  // BEFORE the first render, always — not only for screens that use it. The generated
  // components read DS.Card synchronously while rendering, so a design system that
  // arrives one tick later produces a first paint without it. That is a race a capture
  // harness would photograph the losing side of, intermittently.
  await loadDesignSystem()

  const mod = (await load()) as { default: React.ComponentType<any>; FIXTURE_PROPS?: object }
  const Screen = mod.default
  const props = mod.FIXTURE_PROPS ?? {}

  const host = document.getElementById('dc-mount')
  if (!host) throw new Error('no #dc-mount in the fixture page')

  createRoot(host).render(React.createElement(Screen, props))
}
