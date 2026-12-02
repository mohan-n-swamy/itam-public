import {it,expect} from 'vitest'
import {reportImageLines,wrapReportLines} from '../report-image'
it('preserves full scope, time, evidence and omissions in PNG text',()=>{
 const lines=reportImageLines({report_code:'R21',as_of:'2026-09-19',computed_at:'2026-09-19T10:00:00Z',scope_label:'department=Lab; software_product=Editor',figures:[],omissions:[{marker:'provider_usage',reason:'Not observed'}]})
 expect(lines.join('\n')).toContain('department=Lab; software_product=Editor');expect(lines.join('\n')).toContain('Computed at: 2026-09-19T10:00:00Z');expect(lines.join('\n')).toContain('CSV contains the detailed evidence');expect(lines.join('\n')).toContain('OMITTED provider_usage: Not observed')
})
it('wraps long unbroken references without dropping characters',()=>{const text='e'.repeat(300);expect(wrapReportLines([text],value=>value.length*20).join('')).toBe(text)})
it('refuses oversized output or missing provenance instead of clipping',()=>{expect(()=>wrapReportLines(['x'.repeat(260000)],value=>value.length*10)).toThrow('too large');expect(()=>reportImageLines({report_code:'R21',as_of:'2026-09-19',figures:[],omissions:[]})).toThrow('complete scope')})
