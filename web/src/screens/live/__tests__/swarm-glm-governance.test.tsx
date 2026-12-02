// rigor: small — swarm lane glm-governance; governed by root's .rigor.md full-product section
// Rendered-text tests demanded by root-feedback 2026-09-08 ("test actual rendered
// text, not only helper DTO"). The markup below comes from the real shared
// RecordContent (generated S44) rendering the exact props the workspaces build.
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { POLICY_DIALS } from '../../../../../src/services/policy-publication.js'
import RecordContent, { type RecordContentProps } from '../RecordContent'
import PolicyWorkspace from '../PolicyWorkspace'
import RbacWorkspace from '../RbacWorkspace'
import { indiaBusinessToday, parsePolicyRead, policyDialsFacts, policyDialsSubtitle, policyPublishBody, type PolicyDial } from '../policy-content'
import { parseRbacPage, rbacListSubtitle, rbacRowId } from '../rbac-content'

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const AT = '2026-09-07T04:00:00.000Z'

function versionFixture(over: Record<string, unknown> = {}): Record<string, unknown> {
  return { version_id: uid(1), publication_number: 1, previous_version_id: null, effective_on: '2026-09-07',
    effective_at: AT, published_at: AT, published_by: 'synthetic-sysadmin', reason: 'synthetic fixture',
    values: { 'queue.width_threshold': 10 }, audit_event_id: uid(2), idempotency_key: uid(3), ...over }
}
function policyRead(current: Record<string, unknown> | null, head: Record<string, unknown> | null, canEdit = true) {
  return parsePolicyRead({ current, head, dials: POLICY_DIALS.map(dial => ({ ...dial, can_edit: canEdit })) })
}
function render(props: Partial<RecordContentProps> & Pick<RecordContentProps, 'view' | 'title'>): string {
  return renderToStaticMarkup(React.createElement(RecordContent, {
    status: 'ready', emptyMessage: 'empty', columns: ['A', 'B', 'C', 'D', 'E'], openText: 'Open', ...props }))
}

describe('glm-governance: policy dials render as detail+facts with real text', () => {
  it('renders the enforced version and every one of the 16 dials with its value or an explicit Unset', () => {
    const read = policyRead(versionFixture(), versionFixture())
    expect(read.dials.length).toBe(POLICY_DIALS.length)
    const facts = policyDialsFacts(read)
    const html = render({ view: 'detail', title: 'IT policy administration',
      subtitle: policyDialsSubtitle(read, true, true), facts })
    expect(html).toContain(`1 · ${uid(1)}`)
    expect(html).toContain('(current and head)')
    expect(html).toContain(`${POLICY_DIALS.length} dials.`)
    for (const dial of POLICY_DIALS) expect(html).toContain(dial.label)
    expect(html).toContain('<span class="sc-interp">10</span>')
    expect(html).toContain('Unset')
    expect(html).toContain('Finance methodology N38 must be stated and encoded')
    expect(html).toContain('Finance GST methodology N38 must be approved')
  })
  it('distinguishes a future-dated head from the enforced current version', () => {
    const future = versionFixture({ version_id: uid(4), publication_number: 2, previous_version_id: uid(1), effective_on: '2026-09-09' })
    const read = policyRead(versionFixture(), future)
    const html = render({ view: 'detail', title: 'IT policy administration', facts: policyDialsFacts(read) })
    expect(html).toContain(`2 · ${uid(4)} · effective 2026-09-09 (future-dated, not yet enforced)`)
    expect(html).toContain(`1 · ${uid(1)}`)
  })
  it('states current=null explicitly instead of rendering an empty page', () => {
    const read = policyRead(null, null)
    expect(read.current).toBeNull()
    const facts = policyDialsFacts(read)
    expect(facts.length).toBe(POLICY_DIALS.length + 3)
    const html = render({ view: 'detail', title: 'IT policy administration',
      subtitle: policyDialsSubtitle(read, false, true), facts })
    expect(html).toContain('None — no enforced policy version exists yet')
    expect(html).toContain('None — the initial policy import creates the first publication')
    expect(html).toContain('No enforced policy version exists yet; every dial below is explicitly unset.')
    expect(html).not.toContain('You do not hold a role')
  })
  it('marks every dial read only when the actor cannot edit', () => {
    const read = policyRead(versionFixture(), versionFixture(), false)
    const html = render({ view: 'detail', title: 'IT policy administration',
      subtitle: policyDialsSubtitle(read, false, true), facts: policyDialsFacts(read) })
    expect(html).toContain('You do not hold a role that may change these dials.')
    expect(html).toContain('(read only for you)')
  })
})

describe('glm-governance: policy form floor is the India business day, booleans publish false', () => {
  const head = () => policyRead(versionFixture(), versionFixture()).head!
  const boolDial: PolicyDial = { key: 'asset.tag_required', label: 'Tag required', owner_role: 70, kind: 'boolean', gates: 'g', can_edit: true }
  it('dates the floor in Asia/Kolkata, not UTC', () => {
    expect(indiaBusinessToday(new Date('2026-09-07T18:29:59.000Z'))).toBe('2026-09-07')
    expect(indiaBusinessToday(new Date('2026-09-07T18:30:00.000Z'))).toBe('2026-09-08')
    expect(indiaBusinessToday(new Date('2026-09-07T20:00:00.000Z'))).toBe('2026-09-08')
  })
  it('accepts the India-today date late in the UTC day and refuses the UTC day', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2026-09-07T20:00:00.000Z')) // 2026-09-08 01:30 in India
      const values = { effective_on: '2026-09-08', reason: 'synthetic fixture', [boolDial.key]: true }
      expect(JSON.parse(policyPublishBody(values, [boolDial], {}, head(), uid(9)))).toMatchObject({ effective_on: '2026-09-08' })
      expect(() => policyPublishBody({ ...values, effective_on: '2026-09-07' }, [boolDial], {}, head(), uid(9)))
        .toThrow('The effective date cannot be before today.')
    } finally { vi.useRealTimers() }
  })
  it('publishes an explicit false for a touched boolean dial and omits an untouched one', () => {
    const otherBool: PolicyDial = { ...boolDial, key: 'asset.audit_required', label: 'Audit required' }
    const touchedFalse = JSON.parse(policyPublishBody(
      { effective_on: '2999-01-01', reason: 'synthetic fixture', [boolDial.key]: false }, [boolDial, otherBool], { [boolDial.key]: true }, head(), uid(9)))
    expect(touchedFalse.changes).toEqual({ [boolDial.key]: false }) // true -> false edit is a real change
    const touchedTrue = JSON.parse(policyPublishBody(
      { effective_on: '2999-01-01', reason: 'synthetic fixture', [boolDial.key]: true }, [boolDial, otherBool], {}, head(), uid(9)))
    expect(touchedTrue.changes).toEqual({ [boolDial.key]: true }) // untouched otherBool stays out
  })
  it('says this view is read-only on a read-only admin mount instead of denying the held role', () => {
    const read = policyRead(versionFixture(), versionFixture())
    const subtitle = policyDialsSubtitle(read, true, true, true)
    expect(subtitle).toContain('This view is read-only here.')
    expect(subtitle).not.toContain('You do not hold a role')
    const html = render({ view: 'detail', title: 'IT policy administration', subtitle, facts: policyDialsFacts(read) })
    expect(html).toContain('This view is read-only here.')
    expect(html).not.toContain('You do not hold a role')
    expect(policyDialsSubtitle(read, false, true, true)).toContain('You do not hold a role that may change these dials.')
  })
})

const rbacPage = () => parseRbacPage({
  actor: { person_id: 'admin-1', roles: [{ role_code: 70, role: 'Sysadmin' }] },
  can_administer: true, writes_available: false,
  writes_requirement: 'S22 scoped grant authority is unstated in every source; grant and revoke stay refused.',
  grants: [
    { person_id: 'p-1', name: 'Synthetic One', email: 'one@example.test', role_code: 10, role: 'IT',
      granted_at: AT, revoked_at: null, state: 'active', authority: 'approved-access-policy-2026-09-06' },
    { person_id: 'p-1', name: 'Synthetic One', email: 'one@example.test', role_code: 10, role: 'IT',
      granted_at: '2026-09-08T04:00:00.000Z', revoked_at: null, state: 'active', authority: 'unknown' }],
  approved: [
    { email: 'one@example.test', role_code: 10, role: 'IT', person_id: 'p-1', name: 'Synthetic One', state: 'active', note: null },
    { email: 'two@example.test', role_code: 100, role: 'SKU authorization owner', person_id: null, name: null,
      state: 'unresolved', note: 'Owner not resolvable as a unique active employee' },
    { email: 'three@example.test', role_code: 40, role: 'Finance approver', person_id: 'p-3', name: 'Synthetic Three',
      state: 'absent', note: 'No grant row exists for this approved pair' },
    { email: 'operator@ops.example.org', role_code: 110, role: 'Loaner extension owner', person_id: 'p-4', name: 'Synthetic Mohan',
      state: 'absent', note: 'No grant row exists for this approved pair Approved by the dated loan-extension-decision-2026-09-08, not the original sheet.' }],
})

describe('glm-governance: rbac list keeps authority explanations visible (S44 hides list facts)', () => {
  it('puts the missing write authority and every non-active approved entry in the rendered subtitle', () => {
    const page = rbacPage()
    const subtitle = rbacListSubtitle(page, true)
    const hiddenFact = 'zzz-hidden-fact-marker'
    const html = render({ view: 'list', title: 'Access administration', subtitle,
      facts: [{ label: 'Hidden', value: hiddenFact }],
      rows: page.grants.map(row => ({ id: rbacRowId(row),
        cells: [row.name, `${row.role_code} · ${row.role}`, row.state, row.granted_at, row.revoked_at ?? '—'] as const })) })
    expect(html).toContain('Read-only access. S22 scoped grant authority is unstated')
    expect(html).toContain('two@example.test · SKU authorization owner: Owner not resolvable as a unique active employee')
    expect(html).toContain('three@example.test · Finance approver: No grant row exists for this approved pair')
    expect(html).toContain('operator@ops.example.org · Loaner extension owner: No grant row exists for this approved pair Approved by the dated loan-extension-decision-2026-09-08, not the original sheet.')
    expect(html).toContain('2 active grants of 2 records.')
    expect(html).not.toContain(hiddenFact) // generated S44 renders facts only outside list view
  })
  it('distinguishes a regrant from the earlier grant by granted_at in the row identity', () => {
    const page = rbacPage()
    const ids = page.grants.map(rbacRowId)
    expect(new Set(ids).size).toBe(2)
    expect(ids[0]).toBe(`p-1:10:${AT}`)
    expect(ids[1]).toBe('p-1:10:2026-09-08T04:00:00.000Z')
  })
  it('renders grant evidence, including the explicit unknown, in the detail view', () => {
    const page = rbacPage()
    const grant = page.grants[1]!
    const html = render({ view: 'detail', title: grant.name, facts: [
      { label: 'Role', value: `${grant.role_code} · ${grant.role}` },
      { label: 'Granted at', value: grant.granted_at },
      { label: 'Grant evidence', value: grant.authority }] })
    expect(html).toContain('Grant evidence')
    expect(html).toContain('unknown')
  })
})

describe('glm-governance: workspace mounts render a bounded loading surface', () => {
  it('policy workspace loads without inventing a version, and accepts the S41 readOnly prop', () => {
    const html = renderToStaticMarkup(React.createElement(PolicyWorkspace, { csrfToken: 'token', readOnly: true }))
    expect(html).toContain('IT policy administration')
    expect(html).toContain('Loading.')
    expect(html).not.toContain('None — no enforced policy version')
  })
  it('rbac workspace loads without inventing grants', () => {
    const html = renderToStaticMarkup(React.createElement(RbacWorkspace, { csrfToken: 'token' }))
    expect(html).toContain('Access administration')
    expect(html).toContain('Loading.')
  })
})
