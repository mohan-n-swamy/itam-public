import { describe,it,expect } from 'vitest';
import { parseBreachCommand,breachOutcome,BREACH_OUTCOME,FinanceBreachRefusedError,createFinanceBreach } from '../finance-breach.js';
import { spendForKey,spendForLocations } from '../finance-spend-reader.js';
import { fakeSpendQueryable,currentManifest,type FakeSpend } from './finance-spend-fake.js';
import { loadFinanceBudgetLine,evaluateAndRecordBreach,FinancePortalRefusedError } from '../finance-portal.js';
const id='00000000-0000-4000-8000-000000000001';
describe('finance breach exact command',()=>{
 it('accepts only the attempt key and the Finance leg it was read against',()=>{
   expect(parseBreachCommand({idempotency_key:id.toUpperCase(),expected_leg_event_id:'42'})).toEqual({idempotency_key:id,expected_leg_event_id:'42'});
 });
 it.each([null,[],{idempotency_key:id},{idempotency_key:'x',expected_leg_event_id:'42'},{idempotency_key:id,expected_leg_event_id:42},{idempotency_key:id,expected_leg_event_id:'0'},
  {idempotency_key:id,expected_leg_event_id:'4 2'},{idempotency_key:id,expected_leg_event_id:'42',category_code:7},{idempotency_key:id,expected_leg_event_id:'42',location:'Bengaluru'},
  {idempotency_key:id,expected_leg_event_id:'42',sku_unit_price_paise:'1'},{idempotency_key:id,expected_leg_event_id:'42',actor_person_id:'forged'}])('refuses caller-supplied scope, price, actor or malformed input %j',input=>{
   expect(()=>parseBreachCommand(input)).toThrow(FinanceBreachRefusedError);
   try{parseBreachCommand(input)}catch(error){expect((error as FinanceBreachRefusedError).statusCode).toBe(400)}
 });
});
describe('breach arithmetic in integer paise',()=>{
 const figures={budget_paise:100_000_00n,actual_paise:30_000_00n,committed_paise:20_000_00n,unit_price_paise:50_000_00n};
 it('exactly exhausting the line is within budget',()=>{
   expect(breachOutcome(figures,[])).toEqual({outcome_code:BREACH_OUTCOME.within,remaining_before_paise:50_000_00n,remaining_after_paise:0n});
 });
 it('one paisa over is a breach carrying the negative remainder',()=>{
   expect(breachOutcome({...figures,unit_price_paise:50_000_01n},[])).toEqual({outcome_code:BREACH_OUTCOME.breach,remaining_before_paise:50_000_00n,remaining_after_paise:-1n});
 });
 it('a zero budget is evaluated, not treated as absent',()=>{
   expect(breachOutcome({budget_paise:0n,actual_paise:0n,committed_paise:0n,unit_price_paise:1n},[]).outcome_code).toBe(BREACH_OUTCOME.breach);
 });
 it.each(['budget_paise','actual_paise','committed_paise','unit_price_paise'] as const)('absent %s is unavailable with no remainder, never zero',key=>{
   expect(breachOutcome({...figures,[key]:null},['named input'])).toEqual({outcome_code:BREACH_OUTCOME.unavailable,remaining_before_paise:null,remaining_after_paise:null});
 });
 it('a named missing input wins over complete figures',()=>{
   expect(breachOutcome(figures,['Finance-published SKU-to-category mapping']).outcome_code).toBe(BREACH_OUTCOME.unavailable);
 });
 it('refuses an unavailable outcome that names nothing',()=>{
   expect(()=>breachOutcome({...figures,budget_paise:null},[])).toThrow(/must name its missing input/);
 });
});
describe('legacy finance-portal writes are designed refusals, not 501',()=>{
 it('budget-line load names the publication operation',async()=>{
   const error=await loadFinanceBudgetLine({} as never,{fy:2026,quarter:2,category_code:7,location:'x',budget_paise:1n,loaded_by_actor_id:'a',idempotency_key:'k'}).catch(e=>e);
   expect(error).toBeInstanceOf(FinancePortalRefusedError);expect(error.statusCode).toBe(422);expect(error.message).toMatch(/LegacyBudgetLoadRefused.*\/api\/finance-portal\/operations/);expect(error.message).not.toMatch(/NEEDS_LIVE_WIRE/);
 });
 it('caller-scoped breach check names the request-bound evaluation',async()=>{
   const error=await evaluateAndRecordBreach({} as never,{} as never,{request_id:id,sku_code:3,fy:2026,quarter:2,category_code:7,location:'x'}).catch(e=>e);
   expect(error).toBeInstanceOf(FinancePortalRefusedError);expect(error.statusCode).toBe(422);expect(error.message).toMatch(/CallerScopedBreachCheckRefused.*\/finance-breach/);expect(error.message).not.toMatch(/NEEDS_LIVE_WIRE/);
 });
});
describe('idempotent replay is answered before request scope is re-read',()=>{
 // Any query beyond the two locks and the prior-row lookup throws, so reaching the scope read fails the test.
 const service=(prior:Record<string,unknown>)=>{const seen:string[]=[];const q={query:async(sql:string)=>{seen.push(sql);
   if(/pg_advisory_xact_lock/.test(sql))return{rows:[]};if(/FROM itam\.finance_breach_evaluation WHERE idempotency_key/.test(sql))return{rows:[prior]};throw Error(`unexpected query: ${sql}`)}};
  return{seen,breaches:createFinanceBreach({transaction:(work:(tx:typeof q)=>unknown)=>work(q)} as never)}};
 const command={idempotency_key:id,expected_leg_event_id:'42'},receipt={evaluation_id:id,outcome_code:5130};
 it('returns the recorded receipt to its author without a scope read',async()=>{
   const {breaches,seen}=service({actor_person_id:'author',same:true,receipt});
   expect(await breaches.evaluate(id,command,'author')).toEqual(receipt);expect(seen).toHaveLength(3);
 });
 it.each([{actor_person_id:'someone-else',same:true,receipt},{actor_person_id:'author',same:false,receipt}])('refuses another actor or payload with 409 %#',async prior=>{
   const error=await service(prior).breaches.evaluate(id,command,'author').catch(e=>e);
   expect(error).toBeInstanceOf(FinanceBreachRefusedError);expect(error.statusCode).toBe(409);
 });
});
// rigor: small — governed by the root .rigor.md 2026-09-19 Phase1 continuation (slice finance-spend-budget-wire).
describe('published spend reader behind the breach default',()=>{
 const key={fy:2026,quarter:3,category_code:7,location:'Synthetic Finance location'},invoice={document_id:'d1',total_paise:'1'};
 it('a current manifest yields exact bigint paise for exactly the asked key',async()=>{
   const state:FakeSpend={invoices:[invoice],sums:{actual_paise:'9007199254740993',committed_paise:'10000000'}};state.manifest=await currentManifest(state);
   const q=fakeSpendQueryable(state);
   expect(await spendForKey(q,key)).toEqual({refusal:null,manifest_id:'manifest-1',publication_id:'pub-1',actual_paise:9007199254740993n,committed_paise:10000000n});
   expect(q.sumCalls).toEqual([['manifest-1',2026,3,7,['Synthetic Finance location']]]);
 });
 it('a current manifest with nothing attributed to the key is the sourced zero',async()=>{
   const state:FakeSpend={};state.manifest=await currentManifest(state);
   expect(await spendForKey(fakeSpendQueryable(state),key)).toMatchObject({refusal:null,actual_paise:0n,committed_paise:0n});
 });
 it('many locations are one head check and one sum over one named manifest; an unattributed location is the sourced zero',async()=>{
   const state:FakeSpend={sums_by_location:{A:{actual_paise:'7',committed_paise:'3'}}};state.manifest=await currentManifest(state);
   const q=fakeSpendQueryable(state),spend=await spendForLocations(q,key,['A','B']);
   expect(spend).toMatchObject({refusal:null,manifest_id:'manifest-1',publication_id:'pub-1'});
   expect(spend.refusal===null&&[...spend.by_location]).toEqual([['A',{actual_paise:7n,committed_paise:3n}],['B',{actual_paise:0n,committed_paise:0n}]]);
   expect([q.headReads(),q.sumCalls.length]).toEqual([1,1]);
 });
 it('no manifest refuses as NEEDS_LIVE_WIRE and never sums',async()=>{
   const q=fakeSpendQueryable({manifest:null,sums:{actual_paise:'5',committed_paise:'5'}});
   expect(await spendForKey(q,key)).toEqual({refusal:expect.stringMatching(/^NEEDS_LIVE_WIRE: no Finance spend manifest/)});expect(q.sumCalls).toEqual([]);
 });
 it('a source recorded after the manifest refuses; so does a republished mapping',async()=>{
   const state:FakeSpend={invoices:[invoice],sums:{actual_paise:'5',committed_paise:'5'}},manifest=await currentManifest(state);
   expect((await spendForKey(fakeSpendQueryable({...state,manifest}),key)).refusal).toBeNull(); // positive control
   const added=fakeSpendQueryable({...state,manifest,invoices:[invoice,{document_id:'d2',total_paise:'2'}]});
   expect(await spendForKey(added,key)).toEqual({refusal:expect.stringMatching(/Recorded invoices or approved orders changed/)});expect(added.sumCalls).toEqual([]);
   const remapped=fakeSpendQueryable({...state,manifest,publication_id:'pub-2'});
   expect(await spendForKey(remapped,key)).toEqual({refusal:expect.stringMatching(/category and location publication changed/)});expect(remapped.sumCalls).toEqual([]);
   expect((await spendForKey(fakeSpendQueryable({...state,manifest,publication_id:null}),key)).refusal).toMatch(/publication changed/);
 });
});
