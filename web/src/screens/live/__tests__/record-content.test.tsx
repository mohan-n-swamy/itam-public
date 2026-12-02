import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import S44Generated from '../../generated/S44RequestRegister'
import RecordContent, { type RecordContentProps } from '../RecordContent'
import { action, field } from '../workflow-content'

const props: RecordContentProps = { view: 'list', title: 'People', status: 'ready', emptyMessage: 'No matching people.',
  columns: ['Name', 'Email', 'Department', 'Status', 'Office city'], openText: 'Open person',
  rows: [{ id: 'employee-1', cells: ['Test employee', 'employee@example.test', 'Lab', 'Active', 'Test city'] }],
  onOpenRecord: () => {},
}
const markup = (p: RecordContentProps) => renderToStaticMarkup(React.createElement(RecordContent, p))
const generatedProps = (p: RecordContentProps) => ({ ...p,
  rows: p.rows?.map(({ id, cells }) => ({ id, reference: cells[0], requester: cells[1], reason: cells[2], state: cells[3], updated: cells[4] })),
  onOpenRequest: p.onOpenRecord,
})

function rendered(p: RecordContentProps): React.ReactNode {
  const element = RecordContent(p)
  const Component = element.type as typeof S44Generated
  return new Component(element.props).render()
}
function nodes(root: React.ReactNode, predicate: (node: React.ReactElement<Record<string, unknown>>) => boolean): React.ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(root)) return root.flatMap(child => nodes(child, predicate))
  if (!React.isValidElement<Record<string, unknown>>(root)) return []
  return [...(predicate(root) ? [root] : []), ...nodes(root.props.children as React.ReactNode, predicate)]
}

describe('record content uses the generated S44 layout', () => {
  it('changes only the five headings, mobile captions and scoped row action copy', () => {
    const original = renderToStaticMarkup(React.createElement(S44Generated, generatedProps(props)))
    const adapted = markup(props)
    const expected = original
      .replaceAll('Reference', 'Name').replaceAll('Requester', 'Email').replaceAll('Reason', 'Department')
      .replaceAll('State', 'Status').replaceAll('Updated', 'Office city').replaceAll('Open request', 'Open person')
    expect(adapted).toBe(expected)
    expect((adapted.match(/<th scope="col"/g) ?? [])).toHaveLength(6)
    expect(adapted).toContain('data-ui-label="Department"')
    expect(adapted).toContain('aria-label="Open person Test employee"')
  })

  it('does not replace record text that happens to contain request vocabulary', () => {
    const html = markup({ ...props, rows: [{ id: 'employee-2', cells: ['Open request', 'Reference', 'Reason', 'State', 'Updated'] }] })
    expect(html).toContain('<span class="sc-interp">Open request</span>')
    expect(html).toContain('<span class="sc-interp">Reference</span>')
    expect(html).toContain('aria-label="Open person Open request"')
  })

  it('preserves original request rendering when given original labels', () => {
    const p: RecordContentProps = { ...props, title: 'Requests', columns: ['Reference', 'Requester', 'Reason', 'State', 'Updated'], openText: 'Open request' }
    expect(markup(p)).toBe(renderToStaticMarkup(React.createElement(S44Generated, generatedProps(p))))
  })

  it('preserves form/detail markup and controlled callbacks exactly once', () => {
    const onFieldChange = vi.fn(); const onSubmit = vi.fn(); const onAction = vi.fn(); const onOpenRecord = vi.fn()
    const p: RecordContentProps = { ...props, view: 'form', onFieldChange, onSubmit, onAction, onOpenRecord,
      sections: [{ id: 'filter', title: 'Filter people', description: '', fields: [field({}, 'q', 'Search people'), field({}, 'include', 'Include inactive', 'checkbox')] }],
      facts: [{ label: 'Recorded', value: '2026-09-07' }],
      events: [{ id: 'one', label: 'Observed', detail: 'Actual response text', at: '2026-09-07T00:00:00Z' }], actions: [action('search', 'Search')],
    }
    expect(markup(p)).toBe(renderToStaticMarkup(React.createElement(S44Generated, generatedProps(p))))
    const form = rendered(p)
    const text = nodes(form, node => node.type === 'input' && node.props.id === 'ui-s44-f-q')[0]!
    const check = nodes(form, node => node.type === 'input' && node.props.id === 'ui-s44-f-include')[0]!
    ;(text.props.onChange as Function)({ target: { value: 'Test city' } })
    ;(check.props.onChange as Function)({ target: { checked: true } })
    expect(onFieldChange.mock.calls).toEqual([['q', 'Test city'], ['include', true]])
    const formNode = nodes(form, node => node.type === 'form')[0]!
    ;(formNode.props.onSubmit as Function)({ preventDefault: vi.fn() })
    expect(onSubmit).toHaveBeenCalledOnce()
    const button = nodes(form, node => node.type === 'button' && node.props['data-ui-action'] === 'search')[0]!
    ;(button.props.onClick as Function)()
    expect(onAction).toHaveBeenCalledExactlyOnceWith('search')
    const open = nodes(rendered({ ...props, onOpenRecord }), node => node.type === 'button' && node.props['data-ui-open'] === 'employee-1')[0]!
    ;(open.props.onClick as Function)()
    expect(onOpenRecord).toHaveBeenCalledExactlyOnceWith('employee-1')
  })

  it('keeps loading, failed reads and successful empty results distinct', () => {
    expect(markup({ ...props, rows: [], status: 'loading' })).toContain('Loading.')
    const error = markup({ ...props, rows: [], status: 'error', message: 'The people read failed.' })
    expect(error).toContain('role="alert"'); expect(error).not.toContain('No matching people.')
    expect(markup({ ...props, rows: [], status: 'ready' })).toContain('No matching people.')
    expect(markup({ ...props, onOpenRecord: undefined })).toContain('Opening this record is not connected yet.')
  })

  it('retains generated busy guards for both row and field callbacks', () => {
    const onOpenRecord = vi.fn(); const onFieldChange = vi.fn()
    const row = nodes(rendered({ ...props, status: 'loading', onOpenRecord }), node => node.type === 'button' && node.props['data-ui-open'] === 'employee-1')[0]!
    expect(row.props.disabled).toBe(true); (row.props.onClick as Function)(); expect(onOpenRecord).not.toHaveBeenCalled()
    const input = nodes(rendered({ ...props, view: 'form', status: 'saving', onFieldChange,
      sections: [{ id: 'filter', title: '', description: '', fields: [field({}, 'q', 'Search')] }] }), node => node.type === 'input')[0]!
    expect(input.props.disabled).toBe(true); (input.props.onChange as Function)({ target: { value: 'later' } }); expect(onFieldChange).not.toHaveBeenCalled()
  })
})
