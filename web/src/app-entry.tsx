// The application entry: the real route, as opposed to the fixture the pixel gate grades.
//
// The difference between the two is the whole discipline of this front end. The FIXTURE
// renders a generated screen with the design's own sample props, and is what proves the
// design was implemented. THIS renders the live subclass, which never shows sample data
// and talks to the running services. One is graded by pixels, the other by whether the
// data is real; neither can stand in for the other.
//
// No router: SessionRoot mounts approved content within S40 after a real session
// check, exposing only destinations permitted by the session's recorded roles.

import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { loadDesignSystem } from './design-system'
import SessionRoot from './session/SessionRoot'

async function main(): Promise<void> {
  // Before the first render, always: the generated screens read DS.Card synchronously
  // while rendering, so a design system that arrives a tick later paints without it.
  await loadDesignSystem()

  const host = document.getElementById('dc-mount')
  if (!host) throw new Error('no #dc-mount in the page')
  createRoot(host).render(React.createElement(SessionRoot))
}

void main()
