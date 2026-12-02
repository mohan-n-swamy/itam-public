// Mount check for the global-search entry path: initialRequestId must open the
// request tracker directly, without depending on the request already being
// present in a loaded list (see readDetail, which fetches by id independently).
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import S44RequestWorkspace from '../S44RequestWorkspace'

describe('S44 initialRequestId: opens a searched-in request directly', () => {
  it('mounts straight into the detail view for an id not present in any loaded list', () => {
    const html = renderToStaticMarkup(React.createElement(S44RequestWorkspace, {
      csrfToken: 'token', initialRequestId: '00000000-0000-0000-0000-000000000009',
    }))
    expect(html).toContain('Request tracker')
    expect(html).not.toContain('New request')
    expect(html).not.toContain('No requests have been read yet.')
  })
})
