// The submit outcome renders at the top of S44 while Submit sits at the foot of the form.
// revealStatus must bring that line into view and focus it, and do nothing when it is absent.
import { describe, expect, it } from 'vitest'
import { revealStatus } from '../S44RequestWorkspace'

describe('S44 revealStatus', () => {
  it('scrolls the status line into view and focuses it', () => {
    const calls: string[] = []
    const line = { tabIndex: 0, scrollIntoView: () => calls.push('scroll'), focus: (o: FocusOptions) => calls.push('focus:' + o.preventScroll) }
    let selector = ''
    const root = { querySelector: (s: string) => { selector = s; return line } } as unknown as ParentNode
    expect(revealStatus(root)).toBe(true)
    expect(selector).toBe('[data-ui-s44] [data-ui-status]')
    expect(calls).toEqual(['scroll', 'focus:true'])
    expect(line.tabIndex).toBe(-1)
  })
  it('returns false when no status line is rendered', () => {
    expect(revealStatus({ querySelector: () => null } as unknown as ParentNode)).toBe(false)
  })
})
