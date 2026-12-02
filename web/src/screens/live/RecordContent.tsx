import * as React from 'react'
import S44Generated from '../generated/S44RequestRegister'
import type { ContentAction, ContentSection } from './workflow-content'

export type RecordColumns = readonly [string, string, string, string, string]
export type RecordRow = { id: string; cells: RecordColumns }
export type RecordContentProps = {
  view: 'list' | 'form' | 'detail'; title: string; subtitle?: string;
  status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message?: string;
  emptyMessage: string; columns: RecordColumns; openText: string; rows?: RecordRow[];
  facts?: { label: string; value: string }[];
  events?: { id: string; label: string; detail: string; at: string }[];
  sections?: ContentSection[]; actions?: ContentAction[]; listFilters?: boolean;
  onOpenRecord?: (id: string) => void; onFieldChange?: (id: string, value: string | boolean) => void;
  onAction?: (id: string) => void; onBack?: () => void; onRefresh?: () => void; onSubmit?: () => void;
}

const REQUEST_COLUMNS = ['Reference', 'Requester', 'Reason', 'State', 'Updated'] as const

/** Exact content bindings in WORKORDER-record-content-bindings.md. S44 still
 * owns every element, style, control and handler. Read-list controls move above
 * records (Mohan, 2026-09-09); existing filter forms are opt-in. Detail/write layouts stay unchanged. */
class BoundRecordContent extends S44Generated {
  renderVals() {
    const values = super.renderVals()
    const actions = this.props.listFilters && this.props.view === 'list' ? values.actions.filter(action => !['apply', 'clear'].includes(action.id)) : values.actions
    return { ...values, actions, hasActions: actions.length > 0, columns: this.props.columns,
      rows: values.rows.map(row => ({ ...row, openLabel: `${this.props.openText} ${row.reference || row.id}` })),
      openWhy: values.openWhy ? 'Opening this record is not connected yet.' : '',
    }
  }

  render() {
    let filterForm: React.ReactElement<Record<string, unknown>> | undefined
    let filterActions: React.ReactElement<Record<string, unknown>> | undefined
    if (this.props.listFilters && this.props.view === 'list') {
      // Reuse S44 controls and theme tokens; only reposition the existing read filter form.
      const form = new S44Generated({ ...this.props, view: 'form', status: this.props.status === 'loading' ? 'ready' : this.props.status,
        actions: (this.props.actions ?? []).filter((action: ContentAction) => ['apply', 'clear'].includes(action.id)) })
      const collect = (node: React.ReactNode): void => {
        if (Array.isArray(node)) { node.forEach(collect); return }
        if (!React.isValidElement<Record<string, unknown>>(node)) return
        if (node.props['data-ui-form'] === 'true') filterForm = node
        if (node.props['data-ui-actions'] === 'true') filterActions = node
        collect(node.props.children as React.ReactNode)
      }
      collect(form.render())
    }
    let topActions: React.ReactElement | undefined
    const isPagination = (id: unknown) => typeof id === 'string' && /(^|-)(next|previous)$/.test(id)
    const selectActions = (node: React.ReactNode, pagination: boolean): React.ReactNode => {
      if (Array.isArray(node)) return node.map(child => selectActions(child, pagination))
      if (!React.isValidElement<Record<string, unknown>>(node)) return node
      if (node.props['data-ui-action'] !== undefined && isPagination(node.props['data-ui-action']) !== pagination) return null
      return React.cloneElement(node, {}, selectActions(node.props.children as React.ReactNode, pagination))
    }
    const captureActions = (node: React.ReactNode): void => {
      if (Array.isArray(node)) { node.forEach(captureActions); return }
      if (!React.isValidElement<Record<string, unknown>>(node)) return
      if (node.props['data-ui-actions'] === 'true') topActions = selectActions(node, false) as React.ReactElement
      else captureActions(node.props.children as React.ReactNode)
    }
    const remaining = (this.props.actions ?? []).filter((action: ContentAction) => !this.props.listFilters || !['apply', 'clear'].includes(action.id))
    const hasTopActions = remaining.some((action: ContentAction) => !isPagination(action.id))
    const hasPagination = remaining.some((action: ContentAction) => isPagination(action.id))
    const tree = super.render()
    if (this.props.view === 'list' && hasTopActions) captureActions(tree)
    const captions = Object.fromEntries(REQUEST_COLUMNS.map((name, index) => [name, this.props.columns[index]]))
    const bind = (node: React.ReactNode, inList = false): React.ReactNode => {
      if (Array.isArray(node)) return node.map(child => bind(child, inList))
      if (!React.isValidElement<Record<string, unknown>>(node)) return node
      const p = node.props
      const withinList = inList || (node.type === 'div' && p['data-ui-list'] === 'true')
      const patch: Record<string, unknown> = {}
      if (withinList && node.type === 'td' && typeof p['data-ui-label'] === 'string'
          && Object.hasOwn(captions, p['data-ui-label'])) patch['data-ui-label'] = captions[p['data-ui-label']]
      const rowAction = withinList && node.type === 'button' && typeof p['data-ui-open'] === 'string'
      const children = p.children as React.ReactNode
      patch.children = rowAction && Array.isArray(children)
        ? children.map(child => child === 'Open request' ? this.props.openText : bind(child, withinList))
        : bind(children, withinList)
      const bound = React.cloneElement(node, patch)
      if (this.props.view === 'list' && p['data-ui-actions'] === 'true') return hasPagination ? selectActions(bound, true) : null
      if (p['data-ui-list'] === 'true') return React.createElement(React.Fragment, null,
        filterForm ? React.cloneElement(filterForm, {}, filterForm.props.children as React.ReactNode, filterActions) : null, topActions, bound)
      return bound
    }
    return bind(tree) as React.ReactElement
  }
}

export default function RecordContent({ rows = [], onOpenRecord, ...props }: RecordContentProps): React.ReactElement {
  return React.createElement(BoundRecordContent, { ...props,
    rows: rows.map(({ id, cells }) => ({ id, reference: cells[0], requester: cells[1], reason: cells[2], state: cells[3], updated: cells[4] })),
    onOpenRequest: onOpenRecord,
  })
}
