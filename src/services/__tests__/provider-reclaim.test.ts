import {randomUUID} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {ProviderHttp} from '../providers/provider-http.js';
import {EXECUTION,expectedIdentity,type ProviderTarget} from '../provider-assignment-execution.js';
import {executeMappedReclaim,runProviderReclaim,type ReclaimClaim,type ReclaimSteps} from '../provider-reclaim-execution.js';
import {parsePolicyCommand,policyDiff,GOOGLE_REVOCATION_CLIENT_IDS} from '../policy-publication.js';

const google={provider:'google_workspace' as const,tenant_id:'customer',user_id:'user-1',product_id:'vendor-product',sku_id:'sku'};
const microsoft={provider:'microsoft_365' as const,tenant_id:randomUUID(),user_id:randomUUID(),sku_id:randomUUID(),disabled_plans:[]};
function claimFor(target:ProviderTarget,clients:readonly string[]|null):ReclaimClaim {
  const operation={operation_id:randomUUID(),product_id:'local-product',person_id:'HR-1',mapping_id:randomUUID(),seat_event_id:randomUUID(),
    vendor_seat_external_id:expectedIdentity(target),state_code:EXECUTION.running,attempt_count:1};
  return {operation,mapping:{mapping_id:operation.mapping_id,product_id:operation.product_id,person_id:operation.person_id,target,
    expected_identity:expectedIdentity(target),source_document_id:randomUUID(),source_sha256:'a'.repeat(64)},lease_token:randomUUID(),
    started_at:new Date().toISOString(),revocation:clients?{client_ids:clients,policy_version_id:randomUUID()}:null};
}
/** In-memory Google Directory and Licensing. `sticky` clients survive their DELETE. */
function syntheticGoogle(tokens:string[],sticky:string[]=[]) {
  const state={suspended:false,licensed:true,tokens:new Set(tokens)},calls:string[]=[];
  const json=(status:number,value:unknown)=>new Response(value===null?null:JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
  const transport=async(address:string,init:RequestInit)=>{
    const path=new URL(address).pathname,method=String(init.method);calls.push(`${method} ${path}`);
    if(path.endsWith('/signOut'))return json(204,null);
    if(path.endsWith('/tokens'))return json(200,{kind:'admin#directory#tokenList',items:[...state.tokens].map(clientId=>({clientId}))});
    if(path.includes('/tokens/')){const id=decodeURIComponent(path.split('/').at(-1)!);if(!sticky.includes(id))state.tokens.delete(id);return json(204,null);}
    if(path.startsWith('/admin/directory/v1/users/')){if(method==='PUT')state.suspended=true;
      return json(200,{id:google.user_id,suspended:state.suspended,customerId:google.tenant_id,primaryEmail:'holder@example.test'});}
    if(method==='DELETE'){state.licensed=false;return json(204,null);}
    return state.licensed?json(200,{userId:'holder@example.test',productId:google.product_id,skuId:google.sku_id}):json(404,null);
  };
  return {state,calls,http:new ProviderHttp(transport,async()=>'synthetic-token',['https://admin.googleapis.com','https://licensing.googleapis.com'])};
}

describe('executeMappedReclaim',()=>{
  it('Google: suspends, revokes exactly the published clients, signs out unverified, then removes the licence',async()=>{
    const fake=syntheticGoogle(['approved-client','unlisted-client']),claim=claimFor(google,['approved-client']);
    const steps=await executeMappedReclaim(fake.http,claim);
    expect(steps.suspend).toMatchObject({status:'verified',verified_identity:'user-1',idempotency_key:claim.operation.operation_id});
    expect(steps.token_revocation).toMatchObject({status:'verified',verified_identity:'user-1'});
    expect(steps.sign_out).toMatchObject({status:'pending',last_error:'GOOGLE_SIGNOUT_ACKNOWLEDGED_READBACK_UNAVAILABLE'});
    expect(steps.licence_removal).toMatchObject({status:'verified',verified_identity:'user-1/vendor-product/sku',verified_tenant_id:'customer'});
    // The unlisted grant is untouched: the list is the whole authority.
    expect([...fake.state.tokens]).toEqual(['unlisted-client']);
    const order=['PUT','/tokens/approved-client','/signOut','DELETE /apps/licensing'].map(mark=>fake.calls.findIndex(call=>call.includes(mark)));
    expect(order.every((at,i)=>at>=0&&(i===0||at>order[i-1]!))).toBe(true);
  });
  it('Google: a grant still present after its DELETE stays pending and the licence is never touched',async()=>{
    const fake=syntheticGoogle(['approved-client'],['approved-client']);
    const steps=await executeMappedReclaim(fake.http,claimFor(google,['approved-client']));
    expect(steps.token_revocation).toMatchObject({status:'pending',last_error:'TOKENS_NOT_REVOKED'});
    expect(steps.licence_removal).toBeUndefined();expect(steps.sign_out).toBeUndefined();
    expect(fake.state.licensed).toBe(true);
    expect(fake.calls.some(call=>call.includes('/apps/licensing'))).toBe(false);
  });
  it('Google: with no published list it makes no call and reports the step pending by name',async()=>{
    for(const clients of [null,[]]) {
      const fake=syntheticGoogle(['approved-client']);
      expect(await executeMappedReclaim(fake.http,claimFor(google,clients))).toEqual({token_revocation:
        expect.objectContaining({status:'pending',last_error:'REVOCATION_CLIENT_LIST_UNPUBLISHED'})});
      expect(fake.calls).toEqual([]);
    }
  });
  it('Microsoft: an inherited assignment fails by name; Adobe is never dispatched',async()=>{
    const transport=async(address:string)=>new Response(JSON.stringify(address.includes('/organization')?{value:[{id:microsoft.tenant_id}]}:
      {id:microsoft.user_id,assignedLicenses:[{skuId:microsoft.sku_id,disabledPlans:[]}],
        licenseAssignmentStates:[{skuId:microsoft.sku_id,assignedByGroup:'group-1',state:'Active',error:'None',disabledPlans:[]}]}),{status:200});
    const http=new ProviderHttp(transport,async()=>'synthetic-token',['https://graph.microsoft.com']);
    expect((await executeMappedReclaim(http,claimFor(microsoft,null))).licence_removal).toMatchObject({status:'failed',last_error:'INHERITED_ASSIGNMENT_REQUIRES_OWNER'});
    const adobe={provider:'adobe' as const,tenant_id:'org',user_id:'u',email:'a@example.test',domain:'example.test',identity_type:'federatedID' as const,profile_id:1,product_name:'P'};
    expect((await executeMappedReclaim(http,claimFor(adobe,null))).licence_removal).toMatchObject({status:'failed',attempts:0,last_error:'ADOBE_RECLAIM_VERIFICATION_UNAVAILABLE'});
  });
});

describe('runProviderReclaim',()=>{
  it('commits the claim before provider work, keeps a thrown provider ambiguous and leaks nothing',async()=>{
    const claim=claimFor(google,['approved-client']);let committed=false,seen:boolean|null=null;
    const store={claim:vi.fn(async()=>{committed=true;return claim;}),settle:vi.fn(async(_c:ReclaimClaim,_s:ReclaimSteps)=>({...claim.operation,state_code:EXECUTION.retry}))};
    expect((await runProviderReclaim(store,claim.operation.operation_id,async()=>{seen=committed;throw Error('private-token-or-provider-body');}))?.state_code).toBe(EXECUTION.retry);
    expect(seen).toBe(true);
    expect(store.settle.mock.calls[0]?.[1]).toMatchObject({licence_removal:{status:'pending',last_error:'PROVIDER_EXECUTION_AMBIGUOUS'}});
    expect(JSON.stringify(store.settle.mock.calls)).not.toContain('private-token');
  });
  it('does not invoke the provider when nothing is claimed',async()=>{
    const provider=vi.fn(),settle=vi.fn();
    expect(await runProviderReclaim({claim:async()=>null,settle},randomUUID(),provider)).toBeNull();
    expect(provider).not.toHaveBeenCalled();expect(settle).not.toHaveBeenCalled();
  });
});

describe('the revocation client list dial',()=>{
  const command={operation:'publish',idempotency_key:randomUUID(),expected_version_id:null,effective_on:'2026-09-21',reason:'Approved client list'};
  it('accepts a distinct trimmed list or null and compares lists by content',()=>{
    expect(parsePolicyCommand({...command,changes:{[GOOGLE_REVOCATION_CLIENT_IDS]:['a.apps.example','b']}})).toMatchObject({changes:{[GOOGLE_REVOCATION_CLIENT_IDS]:['a.apps.example','b']}});
    expect(parsePolicyCommand({...command,changes:{[GOOGLE_REVOCATION_CLIENT_IDS]:null}}).operation).toBe('publish');
    expect(policyDiff({[GOOGLE_REVOCATION_CLIENT_IDS]:['a']},{[GOOGLE_REVOCATION_CLIENT_IDS]:['a']})).toEqual({});
    expect(Object.keys(policyDiff({[GOOGLE_REVOCATION_CLIENT_IDS]:['a']},{[GOOGLE_REVOCATION_CLIENT_IDS]:['a','b']}))).toEqual([GOOGLE_REVOCATION_CLIENT_IDS]);
  });
  it('refuses an empty, duplicate, untrimmed, non-string, oversized or scalar value',()=>{
    for(const bad of [[],['a','a'],[' a'],[1],['x'.repeat(501)],Array.from({length:101},(_,i)=>`c${i}`),'a',7,['a\u0000']])
      expect(()=>parsePolicyCommand({...command,changes:{[GOOGLE_REVOCATION_CLIENT_IDS]:bad}})).toThrow('PolicyDialValueRefused');
    expect(()=>parsePolicyCommand({...command,changes:{'queue.width_threshold':['a']}})).toThrow('PolicyDialValueRefused');
  });
});
