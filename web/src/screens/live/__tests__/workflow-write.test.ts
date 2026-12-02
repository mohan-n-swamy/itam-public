import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildCaptureBody, buildStockBody, captureForm, parseIntakeContext, parseIntakeReceipt, type IntakeContext } from '../intake-write'
import { createSoftwareRequestBody, requestForm, createRequestBody, evidenceBody, evidenceForm, fulfilmentBody, componentCompletionBody } from '../request-forms'
import { softwareRequestContext, parseSoftwareProducts, parseRequest, parseRequestList, type RequestRecord } from '../request-read'
import { workflowJson } from '../workflow-api'

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const context: IntakeContext = { asset_id: id(1), serial_number: 'SN1', expected_serial: 'SN1', expected_capture_id: id(2), expected_movement_id: null,
  captured_on: null, observed_at: null, baseline_custody_eligible: true, confirmed_fields: { cpu: null, ram: '16 GB', disk: null, os: null, model: null, os_name: null, os_version: null, cpu_family: null, is_intel_mac: null } }
const record: RequestRecord = { request: { request_id: id(1), request_ref: 'REQ-TEST-1', requester_employee_id: 'person-one', trigger_code: 30, sku_code: null, platform_choice: false, created_at: '2026-09-01T00:00:00Z' },
  stamp: { request_id: id(1), request_state_code: 210, submitted_at: null, last_transition_at: '2026-09-01T00:00:00Z', terminal_outcome: null },
  requester: { person_id: 'person-one', name: 'Synthetic person', company_email: 'synthetic@example.test', office_city: 'Synthetic city', date_of_joining: null }, approvers: [], allowed_actions: ['verify'], events: [], pending_reason: null, beneficiary: null }
afterEach(() => vi.unstubAllGlobals())

describe('live workflow request and capture contracts', () => {
  it('creates a software variant without hardware or actor fields and requires a currently offered product', () => {
    const products = parseSoftwareProducts({ items: [{ product_id: 'product-one', product_name: 'Editor' }], truncated: false })
    const values = { request_kind: 'software', software_product_id: 'product-one', request_reason: 'Edit research', trigger_code: '50', actor_person_id: 'spoof' }
    expect(JSON.parse(createSoftwareRequestBody(values, id(2), products))).toEqual({ idempotency_key: id(2), software_product_id: 'product-one', request_reason: 'Edit research' })
    expect(() => createSoftwareRequestBody(values, id(2), [])).toThrow('current software catalogue')
    expect(() => createSoftwareRequestBody({ ...values, request_reason: ' ' }, id(2), products)).toThrow()
    expect(() => createSoftwareRequestBody({ ...values, request_reason: 'x'.repeat(2001) }, id(2), products)).toThrow()
    expect(requestForm(values, [], [], products).flatMap(section => section.fields).map(field => field.id)).not.toContain('trigger_code')
  })
  it('reads immutable software context and rejects null-trigger hardware and conflicting product identity', () => {
    const ticket = { ...record, request: { ...record.request, trigger_code: null, platform_choice: null, software_product_id: 'product-one' }, allowed_actions: ['software_pool_check'], events: [{ event_id: '1', request_id: id(1), event_kind: 'submission', event_at: '2026-09-01T00:00:00Z', actor_employee_id: 'person-one', delta: { request_context: { request_kind: 'software', product_id: 'product-one', reason: 'Edit research', product_snapshot: { product_id: 'product-one', product_name: 'Original editor' } } } }] }
    expect(softwareRequestContext(parseRequest(ticket))?.product_snapshot.product_name).toBe('Original editor')
    expect(() => parseRequest({ ...ticket, request: { ...ticket.request, software_product_id: null } })).toThrow()
    expect(() => parseRequest({ ...ticket, request: { ...ticket.request, software_product_id: 'other' } })).toThrow()
    expect(() => parseRequest({ ...ticket, events: [] })).toThrow()
  })
  it('creates only employee-supplied choices and an explicit idempotency key', () => {
    expect(JSON.parse(createRequestBody({ trigger_code: '30', platform_choice: false, actor_person_id: 'spoof', sku_code: '2' }, id(2))))
      .toEqual({ idempotency_key: id(2), trigger_code: 30, platform_choice: false })
  })
  it.each(['', '0', '60', 'NaN'])('refuses unsupported request trigger %s', trigger_code => {
    expect(() => createRequestBody({ trigger_code }, id(2))).toThrow()
  })
  it.each(['10', '20', '40', '50'])('requires a scoped asset and written reason for trigger %s', trigger_code => {
    const values = { trigger_code, existing_asset_id: id(3), request_reason: '  Workload exhausts memory.  ' }
    expect(JSON.parse(createRequestBody(values, id(2), [], [id(3)]))).toMatchObject({ existing_asset_id: id(3), request_reason: 'Workload exhausts memory.' })
    expect(() => createRequestBody(values, id(2), [], [id(4)])).toThrow('current holdings')
    expect(() => createRequestBody({ ...values, request_reason: ' ' }, id(2), [], [id(3)])).toThrow()
    expect(() => createRequestBody({ ...values, request_reason: 'x'.repeat(2001) }, id(2), [], [id(3)])).toThrow()
    expect(() => createRequestBody({ ...values, on_behalf: true }, id(2), [], [id(3)])).toThrow('only for new joiners')
  })
  it('builds a new-beneficiary body only from a manager returned by the current people read', () => {
    const managers = [{ value: 'manager-one', label: 'Manager One' }]
    const values = { trigger_code: '30', on_behalf: true, beneficiary_mode: 'new', beneficiary_full_name: 'New Joiner',
      beneficiary_start_date: '2026-09-15', beneficiary_role_text: 'Engineer', hiring_manager_person_id: 'manager-one' }
    expect(JSON.parse(createRequestBody(values, id(2), managers))).toEqual({ idempotency_key: id(2), trigger_code: 30, platform_choice: false,
      beneficiary: { full_name: 'New Joiner', start_date: '2026-09-15', role_text: 'Engineer', level_text: null, location_text: null, hiring_manager_person_id: 'manager-one' } })
    expect(() => createRequestBody({ ...values, hiring_manager_person_id: 'not-in-the-read' }, id(2), managers)).toThrow()
  })
  it('builds a reuse body from an existing provisional id and never mixes it with a new beneficiary', () => {
    const values = { trigger_code: '30', on_behalf: true, beneficiary_mode: 'existing', beneficiary_provisional_id: id(9) }
    expect(JSON.parse(createRequestBody(values, id(2)))).toEqual({ idempotency_key: id(2), trigger_code: 30, platform_choice: false, beneficiary_provisional_id: id(9) })
    expect(() => createRequestBody({ ...values, beneficiary_provisional_id: 'not-a-uuid' }, id(2))).toThrow()
  })
  it('parses a beneficiary read and enforces the exact R26 placeholder while unreconciled', () => {
    const beneficiary = { provisional_id: id(9), full_name: 'New Joiner', start_date: '2026-09-15', role_text: null, level_text: null,
      location_text: null, hiring_manager_person_id: 'manager-one', reconciled_person_id: null, company_email: 'Company email: issued on day one' }
    expect(parseRequest({ ...record, beneficiary }, id(1)).beneficiary).toEqual(beneficiary)
    expect(() => parseRequest({ ...record, beneficiary: { ...beneficiary, company_email: 'joiner@example.test' } }, id(1))).toThrow()
    expect(parseRequest({ ...record, beneficiary: { ...beneficiary, reconciled_person_id: 'employee-one', company_email: null } }, id(1)).beneficiary?.company_email).toBeNull()
  })
  it('binds detail, requester, stamp and event identities before displaying actions', () => {
    expect(parseRequest(record, id(1))).toEqual(record)
    expect(() => parseRequest(record, id(2))).toThrow()
    expect(() => parseRequest({ ...record, stamp: { ...record.stamp, request_id: id(2) } })).toThrow()
    expect(() => parseRequest({ ...record, requester: { ...record.requester, person_id: 'other-person' } })).toThrow()
    expect(() => parseRequest({ ...record, allowed_actions: ['admin-override'] })).toThrow()
    expect(() => parseRequestList({ requests: [record, record] })).toThrow()
  })
  it('preserves unknown capture fields and exact expected pointers without accepting an actor', () => {
    const body = JSON.parse(buildCaptureBody(context, { ...captureForm(context), captured_on: '2026-09-06', observed_at: '2026-09-06T10:30:00+05:30', actor_person_id: 'spoof' }, id(3)))
    expect(body).toMatchObject({ asset_id: id(1), expected_capture_id: id(2), expected_serial: 'SN1', expected_movement_id: null,
      source_code: 10, config_source_code: 10, observed_at: '2026-09-06T05:00:00.000Z', confirmed_fields: context.confirmed_fields })
    expect(body).not.toHaveProperty('actor_person_id')
    expect(body).not.toHaveProperty('corrects_capture_id')
  })
  it.each(['', '2026-02-30', '06/09/2026'])('refuses a missing/impossible capture date %s', captured_on => {
    expect(() => buildCaptureBody(context, { ...captureForm(context), captured_on }, id(3))).toThrow()
  })
  it('requires an explicit reason and targets the loaded current capture for a correction', () => {
    const values = { ...captureForm(context), captured_on: '2026-09-06', operation: 'correct_capture', correction_reason: 'Correct observed memory' }
    expect(JSON.parse(buildCaptureBody(context, values, id(3)))).toMatchObject({ corrects_capture_id: id(2), correction_reason: 'Correct observed memory' })
    expect(() => buildCaptureBody({ ...context, expected_capture_id: null }, values, id(3))).toThrow()
    expect(() => buildCaptureBody(context, { ...values, correction_reason: '   ' }, id(3))).toThrow()
  })
  it('refuses malformed, foreign and inconsistent eligibility contexts', () => {
    expect(parseIntakeContext(context, id(1))).toEqual(context)
    expect(() => parseIntakeContext(context, id(2))).toThrow()
    expect(() => parseIntakeContext({ ...context, expected_movement_id: id(7) }, id(1))).toThrow()
    expect(() => parseIntakeContext({ ...context, confirmed_fields: {} }, id(1))).toThrow()
  })
  it('matches immutable capture receipts to both operation and asset', () => {
    const receipt = { idempotency_key: id(3), asset_id: id(1), capture_id: id(4), reversal_capture_id: null, movement_ids: [], coverage_ids: [], document_links: [], audit_event_ids: [id(5)] }
    expect(parseIntakeReceipt(receipt, id(1), id(3))).toEqual(receipt)
    expect(() => parseIntakeReceipt(receipt, id(1), id(6))).toThrow()
    expect(() => parseIntakeReceipt(receipt, id(6), id(3))).toThrow()
  })
  it('never turns imported data into stock without location, observation and affirmative attestation', () => {
    const values = { location_id: id(7), stock_observed_at: '2026-09-06T10:00:00Z', available_for_issue: true }
    expect(JSON.parse(buildStockBody(context, values, id(8)))).toMatchObject({ expected_movement_id: null, available_for_issue: true, location_id: id(7) })
    expect(() => buildStockBody(context, { ...values, available_for_issue: false }, id(8))).toThrow()
    expect(() => buildStockBody({ ...context, baseline_custody_eligible: false }, values, id(8))).toThrow()
    expect(() => buildStockBody(context, { ...values, stock_observed_at: '' }, id(8))).toThrow()
  })
  it('requires a confirmed SKU and excludes unrelated trigger evidence', () => {
    const values = { sku_code: '3', evidence_ref: 'Synthetic evidence', new_joiner_confirmed: true, no_healthy_loaner_in_city: true, os: 'unrelated', actor_role: 'spoof' }
    expect(JSON.parse(evidenceBody(record, values, null))).toEqual({ expected_state_code: 210, evidence: { sku_code: 3, evidence_ref: 'Synthetic evidence', facts: { new_joiner_confirmed: true, no_healthy_loaner_in_city: true } } })
    expect(() => evidenceBody(record, { ...values, sku_code: '' }, null)).toThrow()
  })
  it('captures workload constraints for any device without an M1 attestation', () => {
    const outgrown = { ...record, request: { ...record.request, trigger_code: 50 } }
    const values = { sku_code: '3', evidence_ref: 'IT assessment', workload_constraint_verified: true,
      constraint_details: 'Windows laptop exhausts memory during the measured workload; assess RAM expansion.',
      measurement_from: '2026-09-01', measurement_to: '2026-09-08', workload_ref: 'Workload trace',
      is_memory_bound_m1: true, actor_role: 'spoof' }
    expect(JSON.parse(evidenceBody(outgrown, values, id(2))).evidence.facts).toEqual({
      workload_constraint_verified: true, constraint_details: values.constraint_details,
      measurement_from: values.measurement_from, measurement_to: values.measurement_to, workload_ref: values.workload_ref,
    })
    const fields = evidenceForm(outgrown, values, []).flatMap(section => section.fields ?? [])
    expect(fields.map(field => field.id)).toContain('constraint_details')
    expect(fields.map(field => field.id)).not.toContain('is_memory_bound_m1')
    expect(() => evidenceBody(outgrown, values, null)).toThrow('Find and check the device serial')
  })
  it('refuses replacing the device saved in the request with another evidence asset', () => {
    const asset = { asset_id: id(3), asset_class_code: 10, serial_number: 'SN3', asset_tag: 'TAG3', vendor_or_seller: null,
      invoice_number: null, po_reference: null, cpu: null, ram: '8 GB', disk: null, os: 'Windows', model: null, state_alias: null,
      purchase_date: null, warranty_until: null, applecare_until: null, insurance_until: null,
      person_issuable: true, location_bound: false, data_bearing: true, config_source_code: 20, config_captured_at: null,
      merged_into_id: null, active: true, created_at: '2026-09-01T00:00:00Z', state_code: null, as_of_movement_id: null }
    const ticket = { ...record, request: { ...record.request, trigger_code: 50 }, events: [{ event_id: '1', request_id: id(1),
      event_kind: 'submission', event_at: '2026-09-01T00:00:00Z', actor_employee_id: 'person-one',
      delta: { request_context: { asset_id: id(3), reason: 'Memory constrained.', asset_snapshot: asset } } }] }
    expect(parseRequest(ticket).events[0]!.delta).toEqual(ticket.events[0]!.delta)
    expect(() => evidenceBody(ticket, { sku_code: '3', evidence_ref: 'Observed' }, id(4))).toThrow('device saved with this request')
    expect(JSON.parse(evidenceBody(ticket, { sku_code: '3', evidence_ref: 'Observed' }, id(3))).evidence.asset_id).toBe(id(3))
    expect(evidenceForm(ticket, {}, []).flatMap(section => section.fields).some(field => field.id === 'device_serial')).toBe(false)
  })
  it('requires every actual finding, keeping unknown/unevaluable options from enabling purchase', () => {
    expect(() => fulfilmentBody(record, { selected_rung: '9', evidence_ref: 'Synthetic' })).toThrow()
    const values = { selected_rung: '4', evidence_ref: 'Synthetic', asset_id: id(9), city_confirmed: true,
      'reason-0': 'hardware_constraint_shown', 'detail-0': 'Checked', 'reason-1': 'out_of_coverage', 'detail-1': 'Checked',
      'reason-2': 'soldered_sealed', 'detail-2': 'Checked', 'reason-3': 'repair_at_or_above_replacement_threshold', 'detail-3': 'Checked',
      'reason-4': 'ready_to_deploy_stock', 'detail-4': 'Checked' }
    expect(JSON.parse(fulfilmentBody(record, values)).fulfilment.verdict.rungs).toHaveLength(5)
    expect(() => fulfilmentBody(record, { ...values, 'reason-0': 'nothing_needs_buying' })).toThrow()
  })
  it('sends the exact body and CSRF without caching', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response('{}')); vi.stubGlobal('fetch', fetcher)
    const controller = new AbortController(); const body = '{"idempotency_key":"unchanged"}'
    await workflowJson('/api/intake/confirm', controller.signal, undefined, { body, csrfToken: 'csrf' })
    expect(fetcher).toHaveBeenCalledWith('/api/intake/confirm', expect.objectContaining({ method: 'POST', body, cache: 'no-store', headers: expect.objectContaining({ 'x-csrf-token': 'csrf' }) }))
  })
  it('ignores a late 401 from an aborted read', async () => {
    let release!: (value: Response) => void
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => new Promise<Response>(resolve => { release = resolve })))
    const controller = new AbortController(); const expired = vi.fn()
    const pending = workflowJson('/api/requests', controller.signal, expired)
    controller.abort(); release(new Response('{"error":"unauthenticated"}', { status: 401 }))
    await expect(pending).rejects.toThrow(); expect(expired).not.toHaveBeenCalled()
  })
  it('rejects writes without CSRF before a network request', async () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher)
    await expect(workflowJson('/api/requests', new AbortController().signal, undefined, { csrfToken: '', body: '{}' })).rejects.toThrow()
    expect(fetcher).not.toHaveBeenCalled()
  })
})


describe('RAM completion form', () => {
  it('requires physical checks and preserves the explicit retry key and integer paise', () => {
    const ready = { ...record, stamp: { ...record.stamp, request_state_code: 250 } }
    const values = { serial_number: 'SN-RAM', observed_at: '2026-09-18T06:00:00Z', installed_ram_gb: '16',
      actual_cost_paise: '125000', evidence_ref: 'Installation receipt', functional_check_passed: true }
    expect(JSON.parse(componentCompletionBody(ready, values, id(2)))).toEqual({ expected_state_code: 250,
      idempotency_key: id(2), serial_number: 'SN-RAM', observed_at: '2026-09-18T06:00:00.000Z', installed_ram_gb: 16,
      actual_cost_paise: 125000, evidence_ref: 'Installation receipt', functional_check_passed: true })
    expect(() => componentCompletionBody(ready, { ...values, functional_check_passed: false }, id(2))).toThrow()
    expect(() => componentCompletionBody(ready, { ...values, actual_cost_paise: '1.5' }, id(2))).toThrow()
    expect(() => componentCompletionBody(record, values, id(2))).toThrow()
  })
})
