import {describe,it,expect} from 'vitest';
import {parseSoftwareRequest} from '../software-request-binding.js';
const input={idempotency_key:'client-attempt',software_product_id:'product-source-id',request_reason:'Need an approved application for my work'};
describe('explicit software request subtype',()=>{
 it('preserves source product identity without manufacturing a hardware trigger',()=>{expect(parseSoftwareRequest(input)).toEqual(input)});
 it.each([{trigger_code:30},{sku_code:1},{beneficiary_person_id:'someone-else'},{actor_person_id:'forged'},{software_product_id:''},{request_reason:''},{policy_exception_requested:true}])('refuses forged subtype or missing source policy %j',patch=>{expect(()=>parseSoftwareRequest({...input,...patch})).toThrow()});
 it('allows paragraphs and tabs only in justification while keeping identity fields strict',()=>{
  const request_reason='First paragraph.\n\nSecond paragraph.\r\n\tIndented detail';
  expect(parseSoftwareRequest({...input,request_reason}).request_reason).toBe(request_reason);
  for(const control of ['\u0000','\u0008','\u000b','\u001b','\u007f'])expect(()=>parseSoftwareRequest({...input,request_reason:'Reason'+control+'detail'})).toThrow();
  for(const key of ['idempotency_key','software_product_id'])expect(()=>parseSoftwareRequest({...input,[key]:'identity\nsecond-line'})).toThrow();
 });
 it('refuses ambiguous beneficiary identities',()=>{expect(()=>parseSoftwareRequest({...input,beneficiary:{},beneficiary_provisional_id:'00000000-0000-4000-8000-000000000001'})).toThrow()});
});
