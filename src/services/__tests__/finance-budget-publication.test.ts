import { randomUUID } from 'node:crypto';
import { describe,it,expect } from 'vitest';
import { parseFinanceBudgetCommand } from '../finance-budget-publication.js';
const load=()=>({operation:'load_budget_line',idempotency_key:randomUUID(),reason:'Approved Finance artifact',source_id:randomUUID(),document_id:randomUUID(),publication_id:randomUUID(),expected_budget_line_id:null,
  fy:2026,quarter:2,category_code:7,location:'Finance supplied location',budget_paise:'9007199254740993',currency:'INR'});
describe('Finance publication boundary',()=>{
 it('retains exact paise beyond JavaScript integer precision',()=>expect(parseFinanceBudgetCommand(load())).toMatchObject({budget_paise:'9007199254740993'}));
 it('accepts an explicit zero budget without inventing burn percentage',()=>expect(parseFinanceBudgetCommand({...load(),budget_paise:'0'})).toMatchObject({budget_paise:'0'}));
 it.each([{budget_paise:'1.1'},{budget_paise:'9223372036854775808'},{quarter:0},{category_code:32768},{currency:'inr'},{actor:'forged'},{expected_budget_line_id:undefined},{reason:''}])('rejects malformed load %j',extra=>expect(()=>parseFinanceBudgetCommand({...load(),...extra})).toThrow());
 it('requires explicit supplied categories with unique identity mappings',()=>{
   const input={operation:'publish_categories',idempotency_key:randomUUID(),reason:'Finance chart approval',source_id:randomUUID(),document_id:randomUUID(),expected_publication_id:null,locations:[{location:'Finance group',location_ids:[randomUUID()]}],
    categories:[{category_code:9,source_account_code:'ACTUAL-9',label:'Finance label'},{category_code:7,source_account_code:'ACTUAL-7',label:'Another Finance label'}]};
   expect(parseFinanceBudgetCommand(input)).toMatchObject({categories:[{category_code:7},{category_code:9}]});
   expect(()=>parseFinanceBudgetCommand({...input,locations:[input.locations[0],{...input.locations[0],location:'Another key'}]})).toThrow(/overlapping/);
   for(const categories of [[],[input.categories[0],input.categories[0]],[input.categories[0],{...input.categories[1],source_account_code:'ACTUAL-9'}]])expect(()=>parseFinanceBudgetCommand({...input,categories})).toThrow();
 });
});
