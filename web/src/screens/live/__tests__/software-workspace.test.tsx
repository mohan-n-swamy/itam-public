import * as React from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import SoftwareWorkspace from '../SoftwareWorkspace'
import { parseSoftwareRecord, softwareOperations } from '../software-content'
import { WorkflowError, workflowJson } from '../workflow-api'

vi.mock('react', async importOriginal => ({ ...await importOriginal<typeof React>(), useState: vi.fn(), useRef: vi.fn(), useEffect: vi.fn() }))
vi.mock('../workflow-api', async importOriginal => ({ ...await importOriginal<typeof import('../workflow-api')>(), workflowJson: vi.fn() }))

// Exercise the workspace callbacks with retained hook state, without a DOM dependency.
function mount() {
  let state: unknown
  const refs: { current: unknown }[] = []
  let index = 0
  vi.mocked(React.useEffect).mockImplementationOnce(effect => { effect() })
  vi.mocked(React.useState).mockImplementation((initial?: unknown) => {
    state ??= initial
    return [state, (next: unknown) => { state = next }] as ReturnType<typeof React.useState>
  })
  vi.mocked(React.useRef).mockImplementation((initial: unknown) => refs[index++] ?? (refs[index - 1] = { current: initial }))
  const element = SoftwareWorkspace({ destination: 'products-onboarding', roleCodes: [10], csrfToken: 'csrf' })
  return () => {
    index = 0
    return (element.type as (props: unknown) => React.ReactElement)(element.props).props as {
      onAction: (id: string) => void; onFieldChange: (id: string, value: string) => void; onSubmit?: () => void;
      onOpenRecord: (id: string) => void; actions: { id: string }[]; facts: { label: string; value: string }[];
      sections: { fields: { readOnly?: boolean }[] }[];
    }
  }
}
const settle = async () => { await new Promise(resolve => setTimeout(resolve, 0)) }
const page = { items: [], next_cursor: null, computed_at: '2026-01-01T00:00:00Z', notes: [] }
beforeEach(() => { vi.resetAllMocks(); vi.mocked(workflowJson).mockResolvedValue(page) })

it('discloses reservations separately from recorded allocations', () => {
  const row={product_id:'editor',seats_owned:3,seats_assigned:1,seats_reserved:2,seats_free:0,computed_at:'2026-09-19T12:00:00Z'}
  const record=parseSoftwareRecord(row,'pools')
  expect(record.facts).toContainEqual({label:'Seats reserved',value:'2'})
  expect(record.cells[3]).toBe('0')
  expect(()=>parseSoftwareRecord({...row,seats_reserved:-1},'pools')).toThrow('Invalid reserved seats')
})

it('retries an ambiguous proposal with the identical immutable body and key', async () => {
  const render = mount()
  render().onAction('retry-read'); await settle()
  render().onAction('product_propose'); await settle()
  render().onFieldChange('product_name', 'Original product')
  vi.mocked(workflowJson).mockRejectedValueOnce(new WorkflowError(503, 'unavailable', 'Ambiguous response'))
  render().onSubmit!(); await settle()
  const body = vi.mocked(workflowJson).mock.calls.at(-1)![3]!.body
  expect(render().actions.map(action => action.id)).toEqual(['retry-write'])
  expect(render().sections.flatMap(section => section.fields).every(field => field.readOnly)).toBe(true)
  render().onFieldChange('product_name', 'Changed product')
  vi.mocked(workflowJson).mockResolvedValueOnce({ product_id: 'product' })
  render().onAction('retry-write'); await settle()
  expect(vi.mocked(workflowJson).mock.calls.at(-1)![3]!.body).toBe(body)
  expect(JSON.parse(body).product_name).toBe('Original product')
})

it('allows correcting a definitively refused proposal', async () => {
  const render = mount(); render().onAction('retry-read'); await settle()
  render().onAction('product_propose'); await settle()
  vi.mocked(workflowJson).mockRejectedValueOnce(new WorkflowError(422, 'SoftwareInputRefusedError', 'Check fields'))
  render().onSubmit!(); await settle()
  expect(render().actions.map(action => action.id)).toContain('submit')
  render().onFieldChange('product_name', 'Corrected')
  render().onSubmit!(); await settle()
  expect(JSON.parse(vi.mocked(workflowJson).mock.calls.at(-1)![3]!.body).product_name).toBe('Corrected')
})

it('submits filters as reads and opens a seat with its recorded facts', async () => {
  const render = mount(); render().onAction('retry-read'); await settle()
  render().onAction('filters'); render().onFieldChange('q', 'Editor'); render().onSubmit!(); await settle()
  expect(vi.mocked(workflowJson).mock.calls.at(-1)![0]).toContain('q=Editor')
  const seat = { product_id: 'editor', person_id: 'holder', vendor_seat_external_id: 'vendor-seat',
    assigned_at: '2026-01-01T00:00:00Z', assignment_source_code: 20, seat_state_code: 1320 }
  vi.mocked(workflowJson).mockResolvedValueOnce({ ...page, items: [seat] })
  render().onAction('seats'); await settle()
  render().onOpenRecord('editor|holder|vendor-seat')
  expect(render().facts).toContainEqual({ label: 'Seat identity', value: 'vendor-seat' })
  expect(render().actions.map(action => action.id)).toEqual(['seat-product'])
})

it('shows seat mutations only to IT while preserving SKU owner lifecycle actions', () => {
  const product = parseSoftwareRecord({ product_id: 'p', product_name: 'P', vendor_id: 'v', state_code: 1240 }, 'products')
  expect(softwareOperations(product, [100])).toEqual(['product_deprecate'])
  expect(softwareOperations(product, [70])).toEqual([])
  expect(softwareOperations(product, [50])).toEqual(['product_security_review'])
  expect(softwareOperations(product, [10])).not.toContain('assign_seat')
  expect(softwareOperations(product, [10])).not.toContain('manual_seat_entry')
  product.raw.admin_api_capability = 'none'
  expect(softwareOperations(product, [10])).toContain('manual_seat_entry')
})
