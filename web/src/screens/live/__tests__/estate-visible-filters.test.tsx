import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import EstateWorkspace from '../EstateWorkspace'
import RecordContent from '../RecordContent'
import ArchiveWorkspace from '../ArchiveWorkspace'
import FinanceWorkspace from '../FinanceWorkspace'
import ProcurementWorkspace from '../ProcurementWorkspace'
import { action, field } from '../workflow-content'

describe('visible estate read filters', () => {
  it.each([
    ['holdings-by-person', 'Search people'], ['locations-and-cities', 'Search locations'], ['audit-log', 'Actor person ID'],
  ] as const)('keeps %s filters usable before the initial read completes', (destination, label) => {
    const html = renderToStaticMarkup(<EstateWorkspace destination={destination} />)
    expect(html).toContain(label)
    expect(html.indexOf('data-ui-form')).toBeLessThan(html.indexOf('data-ui-list'))
    const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'))
    expect(form).toContain('Apply filters')
    expect(form).toContain('Clear filters')
    expect(form).not.toContain('disabled=""')
    expect(html).toContain('Loading.')
  })
  it.each(['ready', 'loading', 'error'] as const)('keeps pagination below results and filter actions beside the form during %s', status => {
    const html = renderToStaticMarkup(<RecordContent view="list" listFilters title="People" status={status}
      message={status === 'error' ? 'Read failed' : ''} emptyMessage="No match" columns={['Name', 'Email', 'Department', 'Status', 'City']}
      openText="Open person" rows={[{ id: 'p1', cells: ['Person One', '', '', '', ''] }]}
      sections={[{ id: 'filters', title: 'Filters', description: '', fields: [field({ q: 'draft' }, 'q', 'Search people')] }]}
      actions={[action('apply', 'Apply filters'), action('clear', 'Clear filters'), action('next', 'Next page')]}
      onFieldChange={() => {}} onSubmit={() => {}} onAction={() => {}} />)
    expect(html.indexOf('Apply filters')).toBeLessThan(html.indexOf('Person One'))
    expect(html.indexOf('Next page')).toBeGreaterThan(html.indexOf('Person One'))
    expect(html.match(/Apply filters/g)).toHaveLength(1)
    expect(html).toContain('value="draft"')
    if (status === 'error') expect(html).toContain('Read failed')
  })
  it.each([
    ['archive', <ArchiveWorkspace csrfToken="token" />, 'Search reference or title'],
    ['finance', <FinanceWorkspace csrfToken="token" roleCodes={[40]} />, 'Financial year'],
    ['vendors', <ProcurementWorkspace destination="vendors" csrfToken="token" roleCodes={[10]} />, 'Search text'],
    ['contracts', <ProcurementWorkspace destination="contracts-and-renewals" csrfToken="token" roleCodes={[40]} />, 'Search text'],
    ['procurement', <ProcurementWorkspace destination="procurement-and-pos" csrfToken="token" roleCodes={[10]} />, 'Search text'],
  ])('shows existing %s filters above the list during the first read', (_name, element, label) => {
    const html = renderToStaticMarkup(element as React.ReactElement)
    expect(html).toContain(label)
    expect(html.indexOf('data-ui-form')).toBeLessThan(html.indexOf('data-ui-list'))
    expect(html).toContain('Loading.')
  })
  it.each(['list', 'detail'] as const)('moves existing actions only for %s layout', view => {
    const html = renderToStaticMarkup(<RecordContent view={view} title="Records" status="ready" emptyMessage="Empty"
      columns={['Name', '', '', '', '']} openText="Open" facts={[{ label: 'Detail marker', value: 'value' }]}
      rows={[{ id: 'one', cells: ['List marker', '', '', '', ''] }]}
      actions={[action('lookup', 'Lookup serial'), action('next', 'Next page')]} onAction={() => {}} />)
    if (view === 'list') {
      expect(html.indexOf('Lookup serial')).toBeLessThan(html.indexOf('List marker'))
      expect(html.indexOf('Next page')).toBeGreaterThan(html.indexOf('List marker'))
    } else expect(html.indexOf('Lookup serial')).toBeGreaterThan(html.indexOf('Detail marker'))
    expect(html.match(/Lookup serial/g)).toHaveLength(1)
  })
  it('does not add directory filters to the employee self-view', () => {
    const html = renderToStaticMarkup(<EstateWorkspace destination="holdings-by-person" ownPersonId="self" />)
    expect(html).not.toContain('Search people')
  })
})
