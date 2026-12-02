// rigor: small — Astra corrective pass, same bounded loan-extension slice.
import { field, type ContentSection, type FormValues } from './workflow-content'
import { REQUEST_TRIGGERS, requestContext, type RequestRecord, type SkuOption, type LoanExtensionRecord } from './request-read'
import { calendarDate, uuid } from './workflow-api'

const choose = { value: '', label: 'Choose…' }
export const requestForm = (values: FormValues, managers: { value: string; label: string }[] = [], assets: { value: string; label: string }[] = [], products: { value: string; label: string }[] = []): ContentSection[] => {
  const software = values.request_kind === 'software'
  const existing = [10, 20, 40, 50].includes(Number(values.trigger_code))
  const onBehalf = values.on_behalf === true && (software || values.trigger_code === '30')
  const reuseExisting = values.beneficiary_mode === 'existing'
  return [{ id: 'request', title: software ? 'Request software access' : 'Why do you need a device?',
    description: software ? 'Choose an approved product and explain the work requiring access. Your reporting manager reviews the need; IT checks available licences after approval.' : 'Choose your current device and explain the need, including Windows and Mac upgrades. Your organisation budget owner reviews upgrades first, then ItOpsLead assesses implementation. Your employee record and reporting hierarchy come from HR.', fields: [
      field({ ...values, request_kind: values.request_kind ?? 'hardware' }, 'request_kind', 'Request type', 'select', { required: true, options: [{ value: 'hardware', label: 'Device or upgrade' }, { value: 'software', label: 'Software access' }] }),
      ...(software ? [field(values, 'software_product_id', 'Software product', 'select', { required: true, options: [choose, ...products] }), field(values, 'request_reason', 'Why do you need this software?', 'textarea', { required: true, help: 'Describe the work requiring access, up to 2000 characters. Approval does not create an available licence.' })] : [field(values, 'trigger_code', 'Reason', 'select', { required: true, options: [choose, ...Object.entries(REQUEST_TRIGGERS).map(([value, label]) => ({ value, label }))] }),
      ...(existing ? [field(values, 'existing_asset_id', 'Current device', 'select', { required: true, options: [choose, ...assets], help: 'Only assets linked to your employee record are available. The submitted ticket retains the asset details shown below.' }),
        field(values, 'request_reason', 'Why is this change needed?', 'textarea', { required: true, help: 'Describe the work affected and the change needed. Up to 2000 characters; shared with your approver and ItOpsLead.' })] : []),
      field(values, 'platform_choice', 'I choose Mac if my verified role is eligible', 'checkbox', { help: 'A preference does not establish eligibility or approve a purchase.' }),
      ]),
      ...(software || values.trigger_code === '30' ? [field(values, 'on_behalf', 'This request is on behalf of a joiner who is not yet in the HR feed', 'checkbox')] : []),
    ] },
    ...(onBehalf ? [{ id: 'beneficiary', title: 'Beneficiary (provisional joiner)',
      description: 'You remain the raiser. No personal email is captured; the company email is issued on day one.', fields: [
        field(values, 'beneficiary_mode', 'Beneficiary source', 'select', { required: true,
          options: [choose, { value: 'new', label: 'Add a new provisional joiner' }, { value: 'existing', label: 'Reuse an existing provisional joiner' }] }),
        ...(reuseExisting ? [
          field(values, 'beneficiary_provisional_id', 'Existing provisional joiner ID', 'text', { required: true,
            help: 'The provisional ID already raised for this joiner, e.g. from an earlier request or the S28 queue.' }),
        ] : [
          field(values, 'beneficiary_full_name', 'Full name', 'text', { required: true }),
          field(values, 'beneficiary_start_date', 'Start date', 'date', { required: true }),
          field(values, 'beneficiary_role_text', 'Role', 'text'),
          field(values, 'beneficiary_level_text', 'Level', 'text'),
          field(values, 'beneficiary_location_text', 'Location', 'text'),
          field(values, 'hiring_manager_search', 'Search hiring manager'),
          field(values, 'hiring_manager_person_id', 'Hiring manager (active employee)', 'select', { required: true, options: [choose, ...managers],
            help: 'The named accountable hiring manager. Their live employment is re-checked when submitting.' }),
        ]),
      ] }] : []),
  ]
}

export function evidenceForm(record: RequestRecord, values: FormValues, skus: SkuOption[]): ContentSection[] {
  const f = (id: string, label: string, kind: Parameters<typeof field>[3] = 'text', required = false) => field(values, id, label, kind, { required })
  const facts = record.request.trigger_code === 10 ? [f('os', 'Observed operating system'), f('is_intel_mac', 'Confirmed Intel Mac', 'checkbox'), f('purchase_date', 'Verified purchase date', 'date')]
    : record.request.trigger_code === 20 ? [f('repairs_last_12_months', 'Repairs in the last 12 months', 'number'), f('repair_cost_paise', 'Repair cost in paise'), f('replacement_price_paise', 'Current replacement price in paise')]
    : record.request.trigger_code === 30 ? [f('new_joiner_confirmed', 'HR joining record verified', 'checkbox'), f('no_healthy_loaner_in_city', 'Confirmed no healthy loaner in the employee’s city', 'checkbox')]
    : record.request.trigger_code === 40 ? [f('became_developer', 'Confirmed move into a developer role', 'checkbox'), f('promotion_confirmed', 'Promotion confirmed', 'checkbox'),
      field(values, 'grade', 'Verified grade', 'select', { options: [choose, ...['3A', '3B', '3C', '4A', '4B', '5A', '5B'].map(value => ({ value, label: value }))] })]
    : [f('workload_constraint_verified', 'IT verified that the device no longer meets the workload', 'checkbox'),
      f('constraint_details', 'Measured constraint and upgrade needed', 'textarea', true),
      f('measurement_from', 'Measurement start', 'date', true), f('measurement_to', 'Measurement end', 'date', true), f('workload_ref', 'Workload evidence reference', 'text', true)]
  return [{ id: 'evidence', title: 'Verify the request evidence', description: record.request.trigger_code === 50
    ? 'Record the measured memory, storage, processing or other workload constraint over at least seven days. Describe whether a component upgrade could meet the need. Record only facts you checked.'
    : 'Record only facts you checked. Unchecked boxes make no positive attestation.', fields: [
    f('evidence_ref', 'Evidence reference', 'text', true),
    field(values, 'sku_code', 'Confirmed catalogue item', 'select', { required: true, options: [choose, ...skus.map(s => ({ value: String(s.sku_code), label: s.sku_alias }))] }),
    ...([10, 20, 50].includes(Number(record.request.trigger_code)) && !requestContext(record) ? [f('device_serial', 'Device serial to find', 'text', true)] : []), ...facts,
  ] }]
}

// These reason codes and outcomes are the existing fulfilment-resolver vocabulary.
// The operator chooses each finding; no rung is pre-marked tried or failed.
const RUNG_REASONS: [string, string, 'passed' | 'refused' | 'unevaluable'][][] = [
  [['hardware_constraint_shown', 'Genuine hardware constraint confirmed', 'refused'], ['no_diagnosis', 'Diagnosis not recorded', 'unevaluable'], ['nothing_needs_buying', 'No hardware purchase needed', 'passed']],
  [['out_of_coverage', 'Out of coverage', 'refused'], ['fault_not_covered', 'Fault not covered', 'refused'], ['no_current_asset', 'No current asset to check', 'unevaluable'], ['coverage_verdict_unknown', 'Coverage verdict unknown', 'unevaluable'], ['warranty_repair', 'Covered repair available', 'passed']],
  [['soldered_sealed', 'Soldered memory and sealed chassis', 'refused'], ['no_upgradeability_attribute', 'Upgradeability not recorded', 'unevaluable'], ['upgradeability_unset', 'Upgradeability unresolved', 'unevaluable'], ['component_upgrade', 'Component upgrade available', 'passed']],
  [['repair_at_or_above_replacement_threshold', 'Repair costs at least half the current replacement price', 'refused'], ['no_repair_history', 'Repair history unavailable', 'unevaluable'], ['no_repair_cost_recorded', 'Repair cost unavailable', 'unevaluable'], ['paid_repair', 'Paid repair is suitable', 'passed']],
  [['no_stock_in_city', 'No suitable stock in the employee’s city', 'refused'], ['ready_to_deploy_stock', 'Suitable ready stock confirmed in the employee’s city', 'passed']],
  [['no_reallocation_candidate', 'No suitable reallocation candidate', 'refused']],
  [['need_is_permanent', 'The need is permanent', 'refused']],
  [['no_rental_option', 'No rental option on these terms', 'refused']],
  [['refurbished_unavailable', 'No suitable refurbished unit', 'refused'], ['refurbished_warranty_unacceptable', 'Refurbished warranty terms unacceptable', 'refused'], ['refurbished_purchase', 'Suitable refurbished unit available', 'passed']],
  [['new_purchase', 'New purchase after every earlier option failed', 'passed']],
]
const RUNG_LABELS = ['No purchase', 'Warranty or AppleCare repair', 'Component upgrade', 'Paid repair', 'Ready stock', 'Reallocation', 'Loaner', 'Rental', 'Refurbished or ex-lease', 'New purchase']
export function fulfilmentForm(values: FormValues, stock: { value: string; label: string }[]): ContentSection[] {
  const selected = ['2', '4', '9'].includes(String(values.selected_rung)) ? Number(values.selected_rung) : null
  return [{ id: 'fulfilment', title: 'Record fulfilment checks', description: 'Check the cheapest options first. A missing input cannot be recorded as a failed option.', fields: [
    field(values, 'evidence_ref', 'Evidence reference', 'text', { required: true }),
    field(values, 'selected_rung', 'Selected fulfilment', 'select', { required: true, options: [choose, { value: '2', label: 'RAM upgrade on the current device' }, { value: '4', label: 'Ready stock in the employee’s city' }, { value: '9', label: 'New purchase' }] }),
    ...(selected === 2 ? [
      field(values, 'target_ram_gb', 'Approved target memory (GB)', 'number', { required: true }),
      field(values, 'quoted_cost_paise', 'Quoted upgrade cost (paise)', 'number', { required: true }),
      field(values, 'remaining_life_until', 'Verified useful-life end date', 'date', { required: true, help: 'RAM work requires more than one year of remaining device life.' }),
      field(values, 'eligibility_ref', 'Remaining-life evidence reference', 'text', { required: true }),
      field(values, 'memory_upgradeable', 'I verified that this exact device supports a RAM upgrade', 'checkbox', { required: true }),
      field(values, 'max_memory_gb', 'Verified maximum memory (GB)', 'number', { required: true }),
      field(values, 'compatibility_ref', 'Hardware compatibility evidence reference', 'text', { required: true }),
    ] : []),
    ...(selected === 4 ? [field(values, 'asset_id', 'Verified available asset', 'select', { required: true, options: [choose, ...stock], help: 'The server checks the asset’s current location and availability again before issuing.' }),
      field(values, 'city_confirmed', 'I checked this asset is suitable and available in the employee’s city', 'checkbox')] : []),
  ] }, ...(selected === null ? [] : RUNG_LABELS.slice(0, selected + 1).map((title, rung) => ({ id: `rung-${rung}`, title: `${rung}. ${title}`, description: '', fields: [
    field(values, `reason-${rung}`, 'Finding', 'select', { required: true, options: [choose, ...RUNG_REASONS[rung]!.map(([value, label]) => ({ value, label }))] }),
    field(values, `detail-${rung}`, 'Supporting observation', 'textarea', { required: true }),
  ] })))]
}

function required(values: FormValues, key: string): string {
  const value = values[key]
  if (typeof value !== 'string' || !value.trim()) throw new Error('Complete the required fields before submitting.')
  return value.trim()
}
function beneficiaryBody(values: FormValues, managers: { value: string; label: string }[]): Record<string, unknown> {
  const body: Record<string, unknown> = {}
    if (values.beneficiary_mode === 'existing') {
      const provisionalId = required(values, 'beneficiary_provisional_id')
      if (!uuid(provisionalId)) throw new Error('Enter a valid existing provisional joiner ID.')
      body.beneficiary_provisional_id = provisionalId
    } else {
      const startDate = required(values, 'beneficiary_start_date')
      if (!calendarDate(startDate)) throw new Error('Enter a valid beneficiary start date.')
      const managerId = required(values, 'hiring_manager_person_id')
      if (!managers.some(manager => manager.value === managerId)) throw new Error('Choose a hiring manager returned by the current people read.')
      const optional = (id: string) => { const value = values[id]; return typeof value === 'string' && value.trim() ? value.trim() : null }
      body.beneficiary = { full_name: required(values, 'beneficiary_full_name'), start_date: startDate,
        role_text: optional('beneficiary_role_text'), level_text: optional('beneficiary_level_text'),
        location_text: optional('beneficiary_location_text'), hiring_manager_person_id: managerId }
    }
  return body
}
export function createSoftwareRequestBody(values: FormValues, key: string, products: { value: string; label: string }[], managers: { value: string; label: string }[] = []): string {
  const product = required(values, 'software_product_id'), reason = required(values, 'request_reason')
  if (!uuid(key) || !products.some(item => item.value === product)) throw Error('Choose a product returned by the current software catalogue.')
  if (reason.length > 2000) throw Error('Keep the request reason within 2000 characters.')
  return JSON.stringify({ idempotency_key: key, software_product_id: product, request_reason: reason,
    ...(values.on_behalf === true ? beneficiaryBody(values, managers) : {}) })
}
export function createRequestBody(values: FormValues, key: string, managers: { value: string; label: string }[] = [], assetIds: readonly string[] = []): string {
  const trigger = Number(required(values, 'trigger_code'))
  if (!REQUEST_TRIGGERS[trigger] || !uuid(key)) throw new Error('Choose a valid request reason.')
  const body: Record<string, unknown> = { idempotency_key: key, trigger_code: trigger, platform_choice: values.platform_choice === true }
  if (trigger !== 30) {
    const assetId = required(values, 'existing_asset_id'), reason = required(values, 'request_reason')
    if (!uuid(assetId) || !assetIds.includes(assetId)) throw new Error('Choose a device returned by your current holdings read.')
    if (reason.length > 2000) throw new Error('Keep the request reason within 2000 characters.')
    body.existing_asset_id = assetId; body.request_reason = reason
  }
  if (values.on_behalf === true) {
    if (trigger !== 30) throw new Error('On-behalf requests are available only for new joiners.')
    Object.assign(body, beneficiaryBody(values, managers))
  }
  return JSON.stringify(body)
}
export function evidenceBody(record: RequestRecord, values: FormValues, assetId: string | null): string {
  const context = requestContext(record)
  if (context && assetId !== context.asset_id) throw new Error('Use the device saved with this request.')
  const sku = Number(required(values, 'sku_code'))
  if (![1, 2, 3, 4].includes(sku)) throw new Error('Choose a confirmed catalogue item.')
  if ([10, 20, 50].includes(Number(record.request.trigger_code)) && !uuid(assetId)) throw new Error('Find and check the device serial before verifying.')
  const keys = record.request.trigger_code === 10 ? ['os', 'is_intel_mac', 'purchase_date']
    : record.request.trigger_code === 20 ? ['repairs_last_12_months', 'repair_cost_paise', 'replacement_price_paise']
    : record.request.trigger_code === 30 ? ['new_joiner_confirmed', 'no_healthy_loaner_in_city']
    : record.request.trigger_code === 40 ? ['became_developer', 'promotion_confirmed', 'grade']
    : ['workload_constraint_verified', 'constraint_details', 'measurement_from', 'measurement_to', 'workload_ref']
  const facts: Record<string, unknown> = {}
  for (const key of keys) {
    const value = values[key]
    if (value === '' || value === undefined) continue
    if (key === 'repairs_last_12_months') {
      if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) throw new Error('Repair count must be a whole number.')
      facts[key] = Number(value)
    } else {
      if (key.endsWith('_paise') && (typeof value !== 'string' || !/^\d+$/.test(value))) throw new Error('Enter money as whole paise, without separators.')
      if (['purchase_date', 'measurement_from', 'measurement_to'].includes(key) && !calendarDate(value)) throw new Error('Check the evidence dates.')
      facts[key] = value
    }
  }
  return JSON.stringify({ expected_state_code: record.stamp.request_state_code, evidence: { evidence_ref: required(values, 'evidence_ref'), sku_code: sku,
    ...(assetId ? { asset_id: assetId } : {}), facts } })
}
export function fulfilmentBody(record: RequestRecord, values: FormValues): string {
  const selected = Number(required(values, 'selected_rung'))
  if (![2, 4, 9].includes(selected)) throw new Error('Choose a fulfilment option.')
  if (selected === 4 && (!uuid(values.asset_id) || values.city_confirmed !== true)) throw new Error('Select an available asset and confirm its city.')
  const rungs = Array.from({ length: selected + 1 }, (_, rung) => {
    const code = required(values, `reason-${rung}`)
    const finding = RUNG_REASONS[rung]!.find(([reason]) => reason === code)
    if (!finding) throw new Error('Choose each fulfilment finding.')
    if ((rung === selected && finding[2] !== 'passed') || (rung < selected && finding[2] === 'passed') || (selected === 9 && rung < 9 && finding[2] !== 'refused')) throw new Error('The selected option must pass. Earlier options must not pass; a purchase requires every earlier option to have failed.')
    return { rung, outcome: finding[2], reason_code: code, reason_detail: required(values, `detail-${rung}`) }
  })
  let component: Record<string, unknown> | undefined
  if (selected === 2) {
    if (!requestContext(record)) throw new Error('A RAM upgrade needs the existing device saved with this request.')
    const target = wholeNumber(values, 'target_ram_gb', 16, 1024)
    const maximum = wholeNumber(values, 'max_memory_gb', 16, 1024)
    const end = required(values, 'remaining_life_until')
    if (!calendarDate(end) || target > maximum || values.memory_upgradeable !== true) throw new Error('Check the hardware compatibility and useful-life evidence.')
    component = { target_ram_gb: target, quoted_cost_paise: wholeNumber(values, 'quoted_cost_paise', 0, 2147483647),
      remaining_life_until: end, eligibility_ref: required(values, 'eligibility_ref'), memory_upgradeable: true,
      max_memory_gb: maximum, compatibility_ref: required(values, 'compatibility_ref') }
  }
  return JSON.stringify({ expected_state_code: record.stamp.request_state_code, fulfilment: { evidence_ref: required(values, 'evidence_ref'),
    ...(selected === 4 ? { asset_id: values.asset_id, city_confirmed: true } : {}),
    ...(component ? { asset_id: requestContext(record)!.asset_id, component_upgrade: component } : {}), verdict: { selected_rung: selected, rungs } } })
}

function wholeNumber(values: FormValues, key: string, minimum: number, maximum = Number.MAX_SAFE_INTEGER): number {
  const raw = required(values, key), value = Number(raw)
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < minimum || value > maximum) throw new Error('Enter a valid whole number for ' + key.replaceAll('_', ' ') + '.')
  return value
}
export function componentCompletionForm(values: FormValues): ContentSection[] {
  return [{ id: 'component-completion', title: 'Confirm RAM installation', description: 'Record the actual work on the approved device. Its holder and custody stay unchanged.', fields: [
    field(values, 'serial_number', 'Observed device serial', 'text', { required: true }),
    field(values, 'observed_at', 'Installation checked at (local time)', 'datetime-local', { required: true }),
    field(values, 'installed_ram_gb', 'Installed memory (GB)', 'number', { required: true }),
    field(values, 'actual_cost_paise', 'Actual cost (paise)', 'number', { required: true }),
    field(values, 'evidence_ref', 'Installation evidence reference', 'text', { required: true }),
    field(values, 'functional_check_passed', 'I checked that the installed memory is recognised and the device works', 'checkbox', { required: true }),
  ] }]
}
export function componentCompletionBody(record: RequestRecord, values: FormValues, key: string): string {
  const observed = new Date(required(values, 'observed_at'))
  if (!uuid(key) || record.stamp.request_state_code !== 250 || !Number.isFinite(observed.getTime()) || values.functional_check_passed !== true) throw new Error('Complete the installation checks for the approved request.')
  return JSON.stringify({ expected_state_code: 250, idempotency_key: key, serial_number: required(values, 'serial_number'),
    observed_at: observed.toISOString(), installed_ram_gb: wholeNumber(values, 'installed_ram_gb', 16, 1024),
    actual_cost_paise: wholeNumber(values, 'actual_cost_paise', 0, 2147483647), evidence_ref: required(values, 'evidence_ref'), functional_check_passed: true })
}

// rigor: small — Astra corrective pass. docs/LOAN-EXTENSION-DECISION-2026-09-08.md:
// the holder raises against their own active loan by asset id, found the same
// way S1's verify step finds a device — by scanned/typed serial, reusing the
// existing findDevice flow in S44RequestWorkspace.tsx rather than a new
// holdings-fetch dropdown.
export const extensionForm = (values: FormValues, minimumDays: number): ContentSection[] => [{ id: 'extension',
  title: 'Extend a loaner return date', description: `The new return date must be at least ${minimumDays} calendar day(s) after the current approved return date. ItOpsLead or Mohan must approve before IT executes it.`, fields: [
    field(values, 'device_serial', 'Loaned device serial', 'text', { required: true }),
    field(values, 'requested_return_by', 'Requested new return date', 'date', { required: true }),
    field(values, 'reason', 'Reason for the extension', 'textarea', { required: true }),
  ] }]
export function extensionBody(values: FormValues, key: string, assetId: string | null): string {
  if (!uuid(assetId)) throw new Error('Find the loaned device by serial before submitting.')
  const requestedReturnBy = required(values, 'requested_return_by')
  if (!calendarDate(requestedReturnBy)) throw new Error('Enter a valid requested return date.')
  return JSON.stringify({ idempotency_key: key, asset_id: assetId, requested_return_by: requestedReturnBy, reason: required(values, 'reason') })
}
export function extensionDecisionBody(record: LoanExtensionRecord, key: string, action: 'approve' | 'reject', values: FormValues): string {
  if (action === 'reject' && (typeof values.reason !== 'string' || !values.reason.trim() || values.reason.length > 1000)) {
    throw new Error('Enter a rejection reason of at most 1000 characters.')
  }
  return JSON.stringify({ idempotency_key: key, expected_state_code: record.extension_state_code, action,
    ...(action === 'reject' ? { reason: values.reason } : {}) })
}
export function extensionExecuteBody(record: LoanExtensionRecord, key: string): string {
  return JSON.stringify({ idempotency_key: key, expected_state_code: record.extension_state_code })
}
