import {randomUUID} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {EXECUTION,expectedIdentity} from '../../services/provider-assignment-execution.js';
import type {ReclaimClaim,ReclaimSteps} from '../../services/provider-reclaim-execution.js';
import {passFailed} from '../provider-assignment-runtime.js';
import {runDueReclaims} from '../provider-reclaim-runtime.js';

const target={provider:'microsoft_365' as const,tenant_id:randomUUID(),user_id:randomUUID(),sku_id:randomUUID(),disabled_plans:[]};
function fixture() {
  const operation={operation_id:randomUUID(),product_id:'local-product',person_id:'HR-1',mapping_id:randomUUID(),seat_event_id:randomUUID(),
    vendor_seat_external_id:expectedIdentity(target),state_code:EXECUTION.running,attempt_count:1};
  const claim:ReclaimClaim={operation,mapping:{mapping_id:operation.mapping_id,product_id:operation.product_id,person_id:operation.person_id,target,
    expected_identity:expectedIdentity(target),source_document_id:randomUUID(),source_sha256:'a'.repeat(64)},lease_token:randomUUID(),started_at:new Date().toISOString(),revocation:null};
  const settle=vi.fn(async(_claim:ReclaimClaim,steps:ReclaimSteps)=>({...operation,state_code:steps.licence_removal?.status==='verified'?EXECUTION.verified:EXECUTION.retry}));
  return {claim,settle,store:{due:vi.fn(async()=>[{operation_id:operation.operation_id,provider:'microsoft_365'}]),claim:vi.fn(async()=>claim),settle}};
}
describe('runDueReclaims',()=>{
  it('reads nothing as due without a credentialed provider',async()=>{
    const {store}=fixture();
    expect(await runDueReclaims(store,{},async()=>new Response(null,{status:500}))).toMatchObject({due:0});
    expect(store.due).not.toHaveBeenCalled();
  });
  it('a 401 settles as a pending CREDENTIAL_REJECTED step, never a failed one, and fails the pass',async()=>{
    const {store,settle}=fixture();
    const summary=await runDueReclaims(store,{microsoft_365:'synthetic-token'},async()=>new Response(null,{status:401}));
    expect(settle.mock.calls[0]?.[1]).toEqual({licence_removal:expect.objectContaining({status:'pending',last_error:'CREDENTIAL_REJECTED'})});
    expect(summary).toMatchObject({due:1,credential_rejected:['microsoft_365'],states:{[EXECUTION.retry]:1}});
    expect(passFailed(summary)).toBe(true);
  });
  it('a verified removal reaches settle unchanged',async()=>{
    const {store,settle}=fixture();
    const transport=async(address:string)=>new Response(JSON.stringify(address.includes('/organization')?{value:[{id:target.tenant_id}]}:
      {id:target.user_id,assignedLicenses:[],licenseAssignmentStates:[]}),{status:200});
    const summary=await runDueReclaims(store,{microsoft_365:'synthetic-token'},transport);
    expect(settle.mock.calls[0]?.[1].licence_removal).toMatchObject({status:'verified',verified_identity:expectedIdentity(target),verified_tenant_id:target.tenant_id});
    expect(summary.states).toEqual({[EXECUTION.verified]:1});expect(passFailed(summary)).toBe(false);
  });
});
