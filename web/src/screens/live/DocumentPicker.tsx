import * as React from 'react'
import RecordContent from './RecordContent'
import { action, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { estateWhen } from './estate-read'
import { DOCUMENT_TYPES, documentFailure, documentForm, documentUploadBody, documentUsable, parseDocumentPage, parseUploadedDocument, readDocumentFile,
  type DocumentMetadata, type DocumentScope, type SelectedDocumentFile } from './document-content'

type Props = { scope: DocumentScope; types: readonly number[]; csrfToken: string; onChoose(document: DocumentMetadata): void; onBack(): void; onSessionExpired?: () => void; readOnly?: boolean }
type State = { mode: 'list' | 'detail' | 'upload'; status: 'loading' | 'saving' | 'ready' | 'error' | 'success'; message: string;
  rows: DocumentMetadata[]; cursors: (string | null)[]; pageIndex: number; nextCursor: string | null;
  document: DocumentMetadata | null; file: SelectedDocumentFile | null; values: FormValues }
type Attempt = { body: string; file: SelectedDocumentFile }

export default function DocumentPicker({ scope, types, csrfToken, onChoose, onBack, onSessionExpired, readOnly = false }: Props): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', rows: [], cursors: [null], pageIndex: 0, nextCursor: null, document: null, file: null, values: {} })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null); const input = React.useRef<HTMLInputElement | null>(null)
  const pending = React.useRef<Attempt | null>(null); const busy = React.useRef(false); const selectionEpoch = React.useRef(0)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status']) => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const failure = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: documentFailure(error) }) }
  const read = async (index = 0, cursors: (string | null)[] = [null]) => {
    if (busy.current || pending.current) return
    const c = begin('loading'); update({ mode: 'list', document: null, rows: [], nextCursor: null, pageIndex: index, cursors })
    const q = new URLSearchParams({ entity_type_code: String(scope.entityType), entity_id: scope.entityId, limit: '25' })
    const cursor = cursors[index]; if (cursor) q.set('after', cursor)
    try { const p = parseDocumentPage(await workflowJson(`/api/documents?${q}`, c.signal, onSessionExpired), scope, cursor ?? undefined)
      c.signal.throwIfAborted(); update({ rows: p.rows, nextCursor: p.nextCursor, status: 'ready' }) }
    catch (error) { failure(error, c) }
  }
  React.useEffect(() => { void read(); return () => { active.current?.abort(); selectionEpoch.current++; input.current?.remove() } }, [])

  const chooseFile = () => {
    if (readOnly || busy.current || pending.current) return
    input.current?.remove(); const native = document.createElement('input'); input.current = native
    native.type = 'file'; native.accept = '.pdf,.png,.jpg,.jpeg'; native.hidden = true
    // This transient native picker adds no visible layout. The approved action button remains its trigger.
    document.body.appendChild(native)
    native.addEventListener('cancel', () => native.remove(), { once: true })
    native.addEventListener('change', () => {
      const file = native.files?.[0]; native.remove(); if (!file) return
      const epoch = ++selectionEpoch.current; update({ file: null, status: 'loading', message: '' })
      void readDocumentFile(file).then(selected => { if (epoch === selectionEpoch.current) update({ file: selected, status: 'ready' }) })
        .catch(error => { if (epoch === selectionEpoch.current) update({ status: 'error', message: documentFailure(error) }) })
    }, { once: true })
    native.click()
  }
  const upload = async (attempt: Attempt) => {
    if (busy.current) return
    busy.current = true; pending.current = attempt; const c = begin('saving')
    try {
      const uploaded = parseUploadedDocument(await workflowJson('/api/documents/upload', c.signal, onSessionExpired, { csrfToken, body: attempt.body }), scope, attempt.body, attempt.file)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'detail', document: uploaded, status: 'success', message: 'The selected file is stored and linked to this record. Choose Use document to attach it to the operation.', file: null, values: {} })
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) pending.current = null
      failure(error, c)
    } finally { busy.current = false }
  }
  const submit = () => {
    if (readOnly || busy.current || current.current.status === 'loading') return
    if (pending.current) { void upload(pending.current); return }
    const s = current.current
    try {
      if (!s.file) throw Error('Choose the actual PDF, PNG or JPEG before uploading.')
      void upload({ file: s.file, body: documentUploadBody(scope, types, s.file, s.values, crypto.randomUUID()) })
    } catch (error) { update({ status: 'error', message: documentFailure(error) }) }
  }
  const download = async (d: DocumentMetadata) => {
    if (!d.blob || busy.current || pending.current) return
    const c = begin('loading')
    try {
      const response = await fetch(`/api/documents/${encodeURIComponent(d.document_id)}/download`, { signal: c.signal, cache: 'no-store' })
      c.signal.throwIfAborted()
      if (response.status === 401) { onSessionExpired?.(); throw Error('Your session expired. Sign in before downloading.') }
      if (!response.ok) throw Error('The stored file did not download. Refresh its record and try again.')
      const bytes = await response.arrayBuffer(); c.signal.throwIfAborted()
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)); c.signal.throwIfAborted()
      if (bytes.byteLength !== d.blob.byte_length || Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== d.blob.sha256) throw Error('The downloaded file did not match its stored integrity record.')
      const url = URL.createObjectURL(new Blob([bytes], { type: d.blob.content_type })); const link = document.createElement('a')
      link.href = url; link.download = d.blob.file_name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
      update({ status: 'ready', message: 'The verified file was handed to your browser for download.' })
    } catch (error) { failure(error, c) }
  }
  const s = state; const doc = s.document
  const actions = pending.current ? [action('retry', 'Retry the same upload', true)] : s.mode === 'upload'
    ? [action('choose-file', s.file ? 'Choose another file' : 'Choose file'), action('upload', 'Upload document', true)]
    : s.mode === 'detail' && doc ? [
      ...(!readOnly && documentUsable(doc, types) ? [action('use', 'Use document', true)] : []), ...(doc.blob ? [action('download', 'Download file')] : []),
    ] : [...(!readOnly ? [action('new', 'Upload a new document', true)] : []), ...(s.pageIndex > 0 ? [action('previous', 'Previous page')] : []), ...(s.nextCursor ? [action('next', 'Next page')] : [])]
  if (s.status === 'error' && s.mode === 'list') actions.push(action('retry-read', 'Retry read'))
  const facts = [{ label: 'Linked record', value: scope.label }, { label: 'Record ID', value: scope.entityId },
    { label: 'Accepted evidence types', value: types.map(t => DOCUMENT_TYPES[t]).join(', ') },
    ...(s.file ? [{ label: 'Selected file', value: s.file.name }, { label: 'Selected file size', value: `${s.file.bytes} bytes` }, { label: 'Selected file SHA-256', value: s.file.sha256 }] : []),
    ...(doc ? [{ label: 'Document ID', value: doc.document_id }, { label: 'Document type', value: `${doc.document_type_code} · ${doc.document_type_alias}` },
      { label: 'Issuer or vendor', value: doc.vendor_name }, { label: 'Document number', value: doc.invoice_number ?? 'Not recorded' }, { label: 'Document date', value: doc.invoice_date ?? 'Not recorded' },
      { label: 'Vendor GSTIN', value: doc.vendor_gstin ?? 'Not recorded' }, { label: 'Recorded at', value: estateWhen(doc.recorded_at) },
      { label: 'Recorded human uploader', value: doc.uploaded_by_person_id ?? 'No person key recorded on this legacy document' },
      { label: 'Stored file', value: doc.blob?.file_name ?? 'No stored file is linked to this metadata' },
      ...(doc.blob ? [{ label: 'Stored file size', value: `${doc.blob.byte_length} bytes` }, { label: 'Stored file SHA-256', value: doc.blob.sha256 }] : []),
      ...(doc.financial ? Object.entries(doc.financial).map(([key, value]) => ({ label: key.replaceAll('_', ' '), value: value ?? 'Not recorded' })) : []),
      ...(!documentUsable(doc, types) ? [{ label: 'Evidence eligibility', value: 'This operation requires an accepted document type with an actual stored file.' }] : []),
    ] : []),
  ]
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : s.mode === 'upload' ? 'form' : 'detail', title: s.mode === 'upload' ? 'Upload document' : s.mode === 'detail' ? 'Document evidence' : 'Choose document evidence',
    subtitle: scope.label, status: s.status, message: s.message, columns: ['Document', 'Type', 'Issuer or vendor', 'Stored file', 'Recorded at'], openText: 'Open document',
    emptyMessage: readOnly ? 'No documents were returned for this record.' : 'No documents were returned for this record. Upload the actual evidence file to continue.',
    rows: s.rows.map(d => ({ id: d.document_id, cells: [d.invoice_number || d.blob?.file_name || d.document_id, d.document_type_alias, d.vendor_name, d.blob ? `${d.blob.byte_length} bytes` : 'Metadata only', estateWhen(d.recorded_at)] as const })),
    facts, actions, sections: s.mode === 'upload' ? documentForm(s.values, types) : [],
    onOpenRecord: id => { const d = current.current.rows.find(r => r.document_id === id); if (d) update({ mode: 'detail', document: d, status: 'ready', message: '' }) },
    onAction: id => {
      if (busy.current || current.current.status === 'loading' || (readOnly && ['retry', 'upload', 'choose-file', 'new', 'use'].includes(id))) return
      if (id === 'retry' || id === 'upload') { submit(); return } if (pending.current) return
      if (id === 'choose-file') chooseFile()
      else if (id === 'new') update({ mode: 'upload', values: {}, document: null, file: null, status: 'ready', message: '' })
      else if (id === 'use' && doc && documentUsable(doc, types)) onChoose(doc)
      else if (id === 'download' && doc) void download(doc)
      else if (id === 'previous') void read(s.pageIndex - 1, s.cursors)
      else if (id === 'next' && s.nextCursor) void read(s.pageIndex + 1, [...s.cursors.slice(0, s.pageIndex + 1), s.nextCursor])
      else if (id === 'retry-read') void read(s.pageIndex, s.cursors)
    },
    onFieldChange: pending.current || s.status === 'loading' ? undefined : (id, value) => { if (!busy.current && !pending.current) update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: s.mode === 'upload' ? submit : undefined,
    onBack: pending.current || busy.current ? undefined : () => { if (s.mode === 'list') onBack(); else { selectionEpoch.current++; void read(s.pageIndex, s.cursors) } },
    onRefresh: s.mode === 'list' ? () => { void read(s.pageIndex, s.cursors) } : undefined,
  })
}
