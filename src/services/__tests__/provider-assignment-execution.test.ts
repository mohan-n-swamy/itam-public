import {randomUUID} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {EXECUTION,parseProviderTarget,expectedIdentity,runProviderAssignment,type AssignmentClaim} from '../provider-assignment-execution.js';
import type {ProviderResult} from '../providers/provider-http.js';

describe('durable provider execution boundary',()=>{
  const target={provider:'google_workspace' as const,tenant_id:'customer',user_id:'user',product_id:'vendor-product',sku_id:'sku'};
  it('accepts source IDs and rejects credentials, unknown keys and ambiguous identity separators',()=>{
    expect(expectedIdentity(parseProviderTarget(target))).toBe('user/vendor-product/sku');
    for(const bad of [{...target,access_token:'secret'},{...target,user_id:'a/b'},{...target,provider:'invented'},
      {provider:'microsoft_365',tenant_id:randomUUID(),user_id:randomUUID(),sku_id:randomUUID(),disabled_plans:['invalid']}])
      expect(()=>parseProviderTarget(bad)).toThrow();
  });
  it('commits claim before invoking provider and preserves ambiguous obligation',async()=>{
    const operation={operation_id:randomUUID(),request_id:randomUUID(),product_id:'local-product',person_id:'HR-TEXT-001',
      mapping_id:randomUUID(),state_code:EXECUTION.running,attempt_count:1};
    const claim:AssignmentClaim={operation,mapping:{mapping_id:operation.mapping_id,product_id:operation.product_id,
      person_id:operation.person_id,target,expected_identity:expectedIdentity(target),source_document_id:randomUUID(),source_sha256:'a'.repeat(64)},
      lease_token:randomUUID(),started_at:new Date().toISOString()};
    let committed=false,seenCommitted:boolean|null=null;
    const store={claim:vi.fn(async()=>{committed=true;return claim;}),settle:vi.fn(async(_claim:AssignmentClaim,_result:ProviderResult)=>({...operation,state_code:EXECUTION.retry}))};
    // runProviderAssignment swallows provider throws, so the ordering is asserted out here.
    const provider=vi.fn(async()=>{seenCommitted=committed;throw Error('private-token-or-provider-body');});
    expect((await runProviderAssignment(store,operation.operation_id,provider))?.state_code).toBe(EXECUTION.retry);
    expect(seenCommitted).toBe(true);
    expect(store.settle.mock.calls[0]?.[1]).toMatchObject({status:'pending',last_error:'PROVIDER_EXECUTION_AMBIGUOUS'});
    expect(JSON.stringify(store.settle.mock.calls)).not.toContain('private-token');
  });
  it('does not invoke provider when claim is refused or another lease is live',async()=>{
    const provider=vi.fn(),settle=vi.fn();
    expect(await runProviderAssignment({claim:async()=>null,settle},randomUUID(),provider)).toBeNull();
    expect(provider).not.toHaveBeenCalled();expect(settle).not.toHaveBeenCalled();
  });
});
