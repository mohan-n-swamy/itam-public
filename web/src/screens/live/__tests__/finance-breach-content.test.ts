import {describe,it,expect} from 'vitest'
import {parseBreachEvaluation,parseBreachView,breachFacts} from '../FinanceBreachWorkspace'
import {parseBreachCommand} from '../../../../../src/services/finance-breach'
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const gap={evaluation_id:id(2),request_id:id(1),leg_event_id:'42',outcome_code:5130,missing_inputs:['Finance-published SKU-to-category mapping'],publication_id:null,fy:2026,quarter:2,category_code:null,location:null,budget_line_id:null,sku_code:3,
 unit_price_paise:'6000000',budget_paise:null,actual_paise:null,committed_paise:null,remaining_before_paise:null,remaining_after_paise:null,currency:'INR',actor_person_id:'ORG-FIN',audit_event_id:id(3),evaluated_at:'2026-09-20T00:00:00.000Z'}
const breach={...gap,evaluation_id:id(4),outcome_code:5120,missing_inputs:[],category_code:7,location:'Bengaluru',budget_paise:'10000000',actual_paise:'3000000',committed_paise:'1000001',remaining_before_paise:'5999999',remaining_after_paise:'-1'}
describe('finance breach presentation contract',()=>{
 it('renders absent figures as the named gap, never zero, and states that Finance still decides',()=>{
  const facts=breachFacts(parseBreachView({request_id:id(1),request_state_code:240,leg_event_id:'42',can_evaluate:true,evaluations:[gap]},id(1)))
  expect(facts).toContainEqual({label:'Outcome',value:'5130 · Budget unavailable'});expect(facts).toContainEqual({label:'Missing input 1',value:'Finance-published SKU-to-category mapping'})
  expect(facts).toContainEqual({label:'Budget',value:'Not available'});expect(facts.some(f=>/₹0\.00/.test(f.value))).toBe(false);expect(facts.at(-1)!.value).toMatch(/does not approve, reject or block/)
 })
 it('renders a negative remainder with its sign and flags an evaluation from an earlier Finance leg',()=>{
  const facts=breachFacts(parseBreachView({request_id:id(1),request_state_code:240,leg_event_id:'43',can_evaluate:true,evaluations:[breach]},id(1)))
  expect(facts).toContainEqual({label:'Remaining after this request',value:'-₹0.01'});expect(facts).toContainEqual({label:'Evaluated for this Finance leg',value:'No. Recorded for an earlier Finance leg'})
 })
 it('shows the designed gap when nothing is recorded',()=>{expect(breachFacts({request_id:id(1),request_state_code:240,leg_event_id:'42',can_evaluate:true,evaluations:[]})).toEqual([{label:'Budget evaluation',value:'No evaluation is recorded for this request.'}])})
 it.each([{request_id:id(9)},{outcome_code:5110},{missing_inputs:[]},{evaluated_at:'2026-09-20 00:00'},{currency:'USD'},{unit_price_paise:6000000},{leg_event_id:42}])('refuses an unconfirmed receipt %j',patch=>{expect(()=>parseBreachEvaluation({...gap,...patch},id(1))).toThrow()})
 it.each([{remaining_after_paise:'0'},{outcome_code:5110},{budget_paise:null},{missing_inputs:['x']}])('refuses breach figures that do not reconcile %j',patch=>{expect(()=>parseBreachEvaluation({...breach,...patch},id(1))).toThrow()})
 it('refuses a view that offers evaluation without a Finance leg',()=>{expect(()=>parseBreachView({request_id:id(1),request_state_code:250,leg_event_id:null,can_evaluate:true,evaluations:[]},id(1))).toThrow()})
 it('the body the workspace sends is exactly what the service accepts',()=>{const body={idempotency_key:id(5),expected_leg_event_id:'42'};expect(parseBreachCommand(body)).toEqual(body)})
})
