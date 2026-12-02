import { isRequestOperator } from '../request-workflow.js';
import { describe,it,expect } from 'vitest';
import { parseReservation } from '../joiner-reservation.js';
const id='00000000-0000-4000-8000-000000000001';
const command={idempotency_key:id,asset_id:id,expected_movement_id:id,expected_state_code:250,physically_available:true,
 serial_number:' ab-123 ',sku_code:3,sku_matches_confirmed:true,sku_match_evidence_ref:'Catalogue comparison record',reason:'Upcoming named joiner'};
describe('joiner reservation exact command',()=>{
 it('normalizes observed serial while preserving comparison evidence',()=>{
   expect(parseReservation(command)).toMatchObject({serial_number:'AB123',sku_match_evidence_ref:'Catalogue comparison record'});
 });
 it.each([{physically_available:false},{sku_matches_confirmed:false},{expected_state_code:230},{expected_movement_id:null},{serial_number:''},{serial_number:'---'},{sku_code:5},{sku_match_evidence_ref:''},{reason:'x'.repeat(2001)},{actor_person_id:'forged'},{release_on:'tomorrow'}])('refuses missing observations, forged facts or release policy %j',patch=>{
   expect(()=>parseReservation({...command,...patch})).toThrow();
 });
});

describe('shared named request operator policy',()=>{
 it.each(['staff2@ops.example.org','operator@ops.example.org'])('retains named administrator authority %s',company_email=>{expect(isRequestOperator({roles:[70],company_email})).toBe(true)});
 it('refuses arbitrary administrators and names without their grant',()=>{
  expect(isRequestOperator({roles:[70],company_email:'other@ops.example.org'})).toBe(false);
  expect(isRequestOperator({roles:[],company_email:'staff2@ops.example.org'})).toBe(false);
 });
});
