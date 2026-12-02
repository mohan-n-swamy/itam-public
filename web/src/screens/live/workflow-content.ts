/** Presentation contract generated through WORKORDER-live-workflows.md. Business
 * fields and actions are supplied by the live host, never the design preview. */
export type ContentField = {
  id: string; label: string; kind: 'text' | 'textarea' | 'select' | 'checkbox' | 'date' | 'datetime-local' | 'number';
  value: string; checked: boolean; options: { value: string; label: string }[];
  help: string; required: boolean; readOnly: boolean;
}
export type ContentSection = { id: string; title: string; description: string; fields: ContentField[] }
export type ContentAction = { id: string; label: string; kind: 'primary' | 'secondary'; disabled: boolean }
export type FormValues = Record<string, string | boolean>
export function field(values: FormValues, id: string, label: string,
  kind: ContentField['kind'] = 'text', extra: Partial<ContentField> = {}): ContentField {
  return { id, label, kind, value: typeof values[id] === 'string' ? values[id] as string : '', checked: values[id] === true,
    options: [], help: '', required: false, readOnly: false, ...extra }
}
export const action = (id: string, label: string, primary = false, disabled = false): ContentAction => ({ id, label, kind: primary ? 'primary' : 'secondary', disabled })
