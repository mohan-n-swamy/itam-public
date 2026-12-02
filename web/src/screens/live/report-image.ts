import { figureLabel, figureValue, type ReportResultView } from './report-content'

const WIDTH = 1200, PADDING = 48, LINE_HEIGHT = 28, MAX_HEIGHT = 12000
export function reportImageLines(result: ReportResultView): string[] {
  if (!result.computed_at || result.scope_label === undefined) throw Error('The report lacks its complete scope or computation time. Run it again before exporting PNG.')
  return [`Northstar Operations — ${result.report_code}`, `Scope: ${result.scope_label}`, `As of: ${result.as_of} (India calendar day)`,
    `Computed at: ${result.computed_at}`, 'Evidence: figure references below resolve through report drilldown. CSV contains the detailed evidence; this PNG is a figure summary.',
    ...result.figures.flatMap(figure => [`${figureLabel(figure.key)}: ${figureValue(figure)}`, `Evidence references: ${figure.evidence_refs.join(' ') || 'Not recorded'}`]),
    ...result.omissions.map(o => `OMITTED ${o.marker}: ${o.reason}`),
    ...(result.figures.length ? [] : ['No figures were returned. See omissions above.'])]
}
/** Wraps even unbroken evidence IDs. Refuses excessive output rather than clipping. */
export function wrapReportLines(lines: string[], measure: (text: string) => number): string[] {
  if (lines.reduce((n,line)=>n+line.length,0)>250000) throw Error('PNG is too large. Narrow the report scope or export CSV.')
  const out: string[]=[]
  for(const line of lines){
    let current=''
    for(const character of line){
      if(measure(current+character)>WIDTH-2*PADDING){out.push(current);current=character}else current+=character
      if((out.length+1)*LINE_HEIGHT+2*PADDING>MAX_HEIGHT)throw Error('PNG is too large. Narrow the report scope or export CSV.')
    }
    out.push(current)
  }
  if(out.length*LINE_HEIGHT+2*PADDING>MAX_HEIGHT)throw Error('PNG is too large. Narrow the report scope or export CSV.')
  return out
}
export async function downloadReportPng(result: ReportResultView): Promise<void> {
  const canvas=document.createElement('canvas'), context=canvas.getContext('2d')
  if(!context)throw Error('PNG rendering is unavailable in this browser. Export CSV instead.')
  context.font='18px Arial, sans-serif'
  const lines=wrapReportLines(reportImageLines(result),text=>context.measureText(text).width)
  canvas.width=WIDTH;canvas.height=lines.length*LINE_HEIGHT+2*PADDING
  context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height)
  context.fillStyle='#17212b';context.font='18px Arial, sans-serif';context.textBaseline='top'
  lines.forEach((line,index)=>context.fillText(line,PADDING,PADDING+index*LINE_HEIGHT))
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error('PNG encoding failed. Export CSV instead.')),'image/png'))
  const url=URL.createObjectURL(blob),anchor=document.createElement('a')
  try{anchor.href=url;anchor.download=`${result.report_code}-${result.as_of}.png`;anchor.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}
}
