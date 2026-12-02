import { describe, expect, it } from 'vitest';
import { readDomainReport, requestStageEvidence } from '../report-domain-readers.js';
import { renderReportCsv } from '../report-portal.js';
import type { Queryable } from '../../db/pool.js';
import type { ReportQueryRequest, SavedSliceDimension } from '../report-engine.js';
const now = new Date('2026-09-19T12:00:00Z');
function request(code: `R${number}`, dimensions: { dimension: SavedSliceDimension; value: string }[] = []): ReportQueryRequest {
  return { require_slice_and_as_at: true, require_drillable_evidence: true, prohibit_blended_money: true, prohibit_fleet_total: true, report_code: code, requested_by_person_id: 'reader', as_of: '2026-09-19', slice: {
    slice: { saved_slice_id: 'inline', owner_person_id: 'reader', name: 'Inline', created_at: now },
    dimensions: dimensions.map(d => ({ ...d, saved_slice_id: 'inline' })) } };
}
function txFor(rows: Record<string, unknown>[], allowed = true) {
  const calls: { sql: string; args: readonly unknown[] }[] = [];
  const tx = { query: async (sql: string, args: readonly unknown[] = []) => {
    calls.push({ sql, args });
    const data = sql.includes('pg_advisory') ? [] : sql.includes('auth_role_member') ? allowed ? [{}] : []
      : sql.includes('FROM itam.policy_publication') ? [{ version_id: 'policy', effective_at: now, published_at: now, values: { 'reconciliation.minimum_coverage_percent': 95 } }] : rows;
    return { rows: data, rowCount: data.length };
  } } as Queryable;
  return { tx, calls };
}
const transition = (id: number, from: number, to: number, seconds: number) => ({ event_id: String(id), from_state_code: from, to_state_code: to, event_at: new Date(Date.parse('2026-09-19T00:00:00Z') + seconds * 1000), corrects_event_id: null });
const row = (transitions: ReturnType<typeof transition>[]) => ({ request_id: 'r', request_ref: 'REQ-2026-00001', created_at: '2026-09-19T00:00:00Z', department: 'Lab', transitions });

describe('as-of bound against microsecond rows', () => {
  // `col < now+1ms` is `date_trunc('milliseconds', col) <= now`: a row written earlier in the read millisecond is not in the future.
  it('ends "up to now" with the read millisecond and keeps a past as-of at its exact India midnight', async () => {
    for (const code of ['R17', 'R19', 'R26'] as const) {
      const today = txFor([]), past = txFor([]);
      await readDomainReport(today.tx, request(code), now);
      await readDomainReport(past.tx, { ...request(code), as_of: '2026-09-18' }, now);
      const bound = (calls: typeof today.calls) => calls.find(call => /< \$1/.test(call.sql))?.args[0];
      expect(bound(today.calls)).toEqual(new Date(now.getTime() + 1));
      expect(bound(past.calls)).toEqual(new Date('2026-09-18T18:30:00Z'));
    }
  });
  it('reads the coverage policy at the last millisecond inside that same bound', async () => {
    const { tx, calls } = txFor([]);
    await readDomainReport(tx, request('R17'), now);
    expect(calls.find(call => call.sql.includes('FROM itam.policy_publication'))?.args[0]).toEqual(now);
  });
});

describe('request timing evidence', () => {
  it('aggregates revisited stages and separates open age from completed visits', () => {
    const result = requestStageEvidence(row([transition(1,205,210,10), transition(2,210,220,30), transition(3,220,210,40), transition(4,210,220,60)]), new Date('2026-09-19T00:01:40Z'));
    expect(result.invalid).toBe(false);
    expect(result.records.find(r => r.id === 'r:stage:210')?.fields).toMatchObject({ seconds: 40, transition_ids: '2,4' });
    expect(result.records.find(r => r.id === 'r:open:220')?.fields.seconds).toBe(40);
  });
  it('counts component completion as fulfilment and cancellation separately', () => {
    for (const [state, outcome] of [[265,'fulfilled cycle'],[280,'closed without fulfilment']] as const) {
      const result = requestStageEvidence(row([transition(1,205,210,10),transition(2,210,state,40)]), now);
      expect(result.records.at(-1)?.fields).toMatchObject({ observation: outcome, seconds: 30 });
      expect(result.records.some(r => r.id.includes(':open:'))).toBe(false);
    }
  });
  it('refuses broken chains, corrections and backwards timestamps', () => {
    for (const input of [row([transition(1,210,220,10)]), { ...row([]), has_corrections: true }, row([transition(1,205,210,30),transition(2,210,220,10)])]) {
      expect(requestStageEvidence(input, now)).toEqual({ invalid: true, records: [] });
    }
  });
});

describe('source-backed report scopes', () => {
  it('refuses unsupported dimensions without reading unfiltered data', async () => {
    const {tx,calls} = txFor([]);
    const result = await readDomainReport(tx,request('R19',[{dimension:'city',value:'BLR'}]),now);
    expect(result.result.figures).toEqual([]); expect(result.result.omissions[0]?.marker).toBe('slice:city'); expect(calls).toEqual([]);
  });
  it('uses exclusive India midnight for a historical as-of and filters request-creation day', async () => {
    const {tx,calls} = txFor([row([transition(1,205,210,10)])]);
    await readDomainReport(tx,{...request('R19',[{dimension:'time',value:'2026-09-18'}]),as_of:'2026-09-18'},now);
    expect(calls[0]?.args[0]).toEqual(new Date('2026-09-18T18:30:00Z'));
    expect(calls[0]?.args[2]).toEqual(['2026-09-18']); expect(calls[0]?.sql).toContain('r.created_at < $1');
  });
  it('refuses audit data to Finance even when other report access is allowed', async () => {
    const {tx,calls} = txFor([],false);
    await expect(readDomainReport(tx,request('R26'),now)).rejects.toThrow('ReportAuditAccessRefusedError'); expect(calls).toHaveLength(1);
  });
  it('never emits partial aggregates at the source bound', async () => {
    const {tx} = txFor(Array.from({length:5001},()=>({})));
    const out = await readDomainReport(tx,request('R19'),now);
    expect(out.result.figures).toEqual([]); expect(out.result.omissions[0]?.marker).toBe('source_limit');
  });
  it('retains immutable audit actor fields but no raw delta values; CSV includes identical evidence', async () => {
    const {tx} = txFor([{event_id:'audit',actor_kind_code:20,actor_person_id:null,service_identity_code:10,action_code:10,entity_type_code:10,entity_id:'asset',event_at:now,recorded_at:now,changed_fields:['ram_gb']}]);
    const out = await readDomainReport(tx,request('R26'),now);
    expect(out.result.evidence_rows?.[0]?.fields).toMatchObject({actor_person_id:null,service_identity_code:10,changed_fields:'["ram_gb"]'});
    expect(out.members.get(out.result.figures[0]!.key)).toEqual(out.result.evidence_rows);
    expect(renderReportCsv(out.result)).toContain('evidence_id,evidence_kind,fields_json');
  });
  it('explicitly omits partially overlapping cycle scopes rather than reporting an empty fleet', async () => {
    const {tx}=txFor([{cycle_id:'mixed',scope:{sites:['a','b'],asset_filter:{site_cities:{a:'BLR',b:'DEL'}}}}]);
    const out=await readDomainReport(tx,request('R17',[{dimension:'city',value:'BLR'}]),now);
    expect(out.result.figures).toEqual([]);
    expect(out.result.omissions).toEqual([{marker:'scope:mixed',reason:expect.stringContaining('cannot be split')}]);
  });
  it('compares complete scopes only and does not infer drift across policy versions', async () => {
    const base = {eligible_asset_ids:Array.from({length:10},(_,i)=>String(i)),scope:{sites:['site'],asset_filter:{site_cities:{site:'BLR'},site_names:{site:'Office'}}},in_scope_count:10,latest_operation_at:'2026-09-18T10:00:00Z',computed_at:'2026-09-18T10:00:00Z',closed_at:'2026-09-18T10:00:00Z',policy_version_id:'policy'};
    const {tx}=txFor([{...base,cycle_id:'one',report_id:'report1',matched_count:8},{...base,cycle_id:'two',report_id:'report2',matched_count:9},{...base,cycle_id:'three',report_id:'report3',matched_count:10,policy_version_id:'other'},{...base,cycle_id:'four',report_id:'report4',matched_count:10,eligible_asset_ids:Array.from({length:10},(_,i)=>String(i+10))}]);
    const out=await readDomainReport(tx,request('R17'),now);
    expect(out.result.figures.filter(f=>f.metric?.unit==='percentage_points').map(f=>f.metric?.value)).toEqual([10]);
    expect(out.result.figures.filter(f=>f.metric?.unit==='percent').map(f=>f.metric?.value)).toEqual([80,90,100,100]);
    expect(out.result.omissions.some(o=>o.marker==='drift:three')).toBe(true);
    expect(out.result.omissions.some(o=>o.marker==='drift:four')).toBe(true);
  });
});
