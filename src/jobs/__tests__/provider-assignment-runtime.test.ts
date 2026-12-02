import { describe,it,expect,vi } from 'vitest';
import { generateKeyPairSync } from 'node:crypto';
import { parseMintCredential } from '../../services/providers/provider-token-mint.js';
import { passFailed,resolveProviderRuntime,runDueAssignments } from '../provider-assignment-runtime.js';
import type { AssignmentClaim } from '../../services/provider-assignment-execution.js';

const op='00000000-0000-4000-8000-000000000001';
const files=(present:Record<string,string>)=>async(path:string)=>{const name=path.split('/').pop()!;if(!(name in present))throw Object.assign(Error('synthetic absent file'),{code:'ENOENT'});return present[name]!;};
describe('provider worker gate',()=>{
  it('is disabled unless the explicit gate is exactly true, and then reads nothing',async()=>{
    const read=vi.fn();
    for(const value of [undefined,'false','TRUE','1',''])expect(await resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:value,ITAM_PROVIDER_SECRET_DIR:'/secrets'},read)).toBeNull();
    expect(read).not.toHaveBeenCalled();
  });
  it('enabled without credentials refuses instead of running',async()=>{
    await expect(resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true'},files({}))).rejects.toThrow('Provider credential directory is not configured');
    await expect(resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/secrets'},files({}))).rejects.toThrow('Provider credentials are not configured');
    await expect(resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/secrets'},files({google_workspace_access_token:' \n'}))).rejects.toThrow('Provider credentials are not configured');
    await expect(resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/secrets'},files({google_workspace_access_token:'a\nb'}))).rejects.toThrow('malformed');
  });
  it('a mounted but unreadable credential file refuses; only a missing file means not mounted',async()=>{
    const ON={ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/secrets'},present=files({google_workspace_access_token:'synthetic-token'});
    const denied=(match:string)=>async(path:string)=>{if(path.includes(match))throw Object.assign(Error(`EACCES: permission denied, open '${path}'`),{code:'EACCES'});return present(path);};
    // Positive control: with the Microsoft files merely absent the same mount resolves Google alone.
    expect(await resolveProviderRuntime(ON,present)).toEqual({google_workspace:'synthetic-token'});
    for(const name of ['microsoft_365_access_token','microsoft_365_client_secret','microsoft_365_']) {
      const refused=resolveProviderRuntime(ON,denied(name));
      await expect(refused).rejects.toThrow('Provider credential file is unreadable');await expect(refused).rejects.not.toThrow(/secrets|EACCES/);
    }
    await expect(resolveProviderRuntime(ON,async()=>{throw Error('no errno code');})).rejects.toThrow('Provider credential file is unreadable');
  });
  it('loads only mounted provider credentials; Adobe has no credential slot',async()=>{
    expect(await resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/secrets'},
      files({microsoft_365_access_token:'synthetic-token\n',adobe_access_token:'ignored'}))).toEqual({microsoft_365:'synthetic-token'});
  });
});
describe('one worker pass',()=>{
  const zero={due:0,skipped_no_credential:0,not_claimed:0,failed:0,credential_rejected:[] as string[],reminted:[] as string[],states:{}};
  const op2='00000000-0000-4000-8000-000000000002';
  const claim=(provider:'google_workspace'|'adobe'):AssignmentClaim=>({lease_token:op,started_at:'2026-09-20T00:00:00.000Z',
    operation:{operation_id:op,request_id:op,product_id:'p',person_id:'ORG-1',mapping_id:op,state_code:1520,attempt_count:1},
    mapping:{mapping_id:op,product_id:'p',person_id:'ORG-1',expected_identity:'u/gp/s',source_document_id:op,source_sha256:'a'.repeat(64),
      target:provider==='adobe'?{provider,tenant_id:'t',user_id:'u',email:'e@example.test',domain:'example.test',identity_type:'enterpriseID',profile_id:1,product_name:'n'}
        :{provider,tenant_id:'t',user_id:'u',product_id:'gp',sku_id:'s'}}});
  it('never claims, and never calls the network for, a provider without a credential or an Adobe operation',async()=>{
    const store={due:vi.fn().mockResolvedValue([{operation_id:op,provider:'microsoft_365'},{operation_id:op,provider:'adobe'},{operation_id:op,provider:'unknown'}]),claim:vi.fn(),settle:vi.fn()};
    const transport=vi.fn();
    expect(await runDueAssignments(store,{google_workspace:'synthetic-token'},transport)).toEqual({...zero,due:3,skipped_no_credential:3});
    expect(store.due).toHaveBeenCalledWith(25,['google_workspace']);expect(store.claim).not.toHaveBeenCalled();expect(transport).not.toHaveBeenCalled();
  });
  it('settles a synthetic transport failure as ambiguous pending, carrying no token or provider body',async()=>{
    const settle=vi.fn().mockImplementation(async(_c,result)=>({...claim('google_workspace').operation,state_code:result.status==='pending'?1530:1540}));
    const store={due:vi.fn().mockResolvedValue([{operation_id:op,provider:'google_workspace'}]),claim:vi.fn().mockResolvedValue(claim('google_workspace')),settle};
    const transport=vi.fn().mockRejectedValue(Error('synthetic socket failure with secret body'));
    expect(await runDueAssignments(store,{google_workspace:'synthetic-token'},transport)).toEqual({...zero,due:1,states:{1530:1}});
    expect(transport).toHaveBeenCalled();expect(String(transport.mock.calls[0]![0])).toMatch(/^https:\/\/(admin|licensing)\.googleapis\.com\//);
    expect(JSON.stringify(settle.mock.calls[0]![1])).not.toMatch(/synthetic-token|secret body/);
  });
  it('counts an unclaimable operation and refuses a claim whose provider differs from the due read',async()=>{
    const idle={due:vi.fn().mockResolvedValue([{operation_id:op,provider:'google_workspace'}]),claim:vi.fn().mockResolvedValue(null),settle:vi.fn()};
    expect((await runDueAssignments(idle,{google_workspace:'t'},vi.fn())).not_claimed).toBe(1);expect(idle.settle).not.toHaveBeenCalled();
    const settle=vi.fn().mockResolvedValue({...claim('adobe').operation,state_code:1530}),transport=vi.fn();
    await runDueAssignments({due:idle.due,claim:vi.fn().mockResolvedValue(claim('adobe')),settle},{google_workspace:'t'},transport);
    expect(transport).not.toHaveBeenCalled();expect(settle.mock.calls[0]![1].last_error).toBe('PROVIDER_EXECUTION_AMBIGUOUS');
  });
  it('a rejected credential is a pass fault: the claimed operation stays pending, no later operation of that provider is claimed, the pass fails',async()=>{
    const settle=vi.fn().mockImplementation(async(_c,result)=>({...claim('google_workspace').operation,state_code:result.status==='pending'?1530:1540}));
    const store={due:vi.fn().mockResolvedValue([{operation_id:op,provider:'google_workspace'},{operation_id:op2,provider:'google_workspace'}]),claim:vi.fn().mockResolvedValue(claim('google_workspace')),settle};
    const tokens={google_workspace:'stale-token'},summary=await runDueAssignments(store,tokens,vi.fn().mockImplementation(async()=>new Response(null,{status:401})));
    expect(summary).toEqual({...zero,due:2,skipped_no_credential:1,credential_rejected:['google_workspace'],states:{1530:1}});
    expect(store.claim).toHaveBeenCalledTimes(1);expect(settle.mock.calls[0]![1]).toMatchObject({status:'pending',last_error:'CREDENTIAL_REJECTED'});
    expect(tokens).toEqual({google_workspace:'stale-token'});expect(passFailed(summary)).toBe(true);expect(passFailed(zero)).toBe(false);
    // Positive control: a non-credential refusal (403) is still the operation's own terminal outcome.
    const other=await runDueAssignments({...store,due:vi.fn().mockResolvedValue([{operation_id:op,provider:'google_workspace'}])},{google_workspace:'t'},vi.fn().mockImplementation(async()=>new Response(null,{status:403})));
    expect(other.states).toEqual({1540:1});expect(settle.mock.calls.at(-1)![1]).toMatchObject({status:'failed',last_error:'HTTP_403'});
  });
  it('one throwing claim or settle does not end the pass: the next operation still settles and the pass fails',async()=>{
    const settle=vi.fn().mockRejectedValueOnce(Error('SERVICE_ROLE_UNAVAILABLE private')).mockResolvedValue({...claim('google_workspace').operation,state_code:1530});
    const store={due:vi.fn().mockResolvedValue([op,op2,op].map(operation_id=>({operation_id,provider:'google_workspace'}))),
      claim:vi.fn().mockRejectedValueOnce(Error('MAPPING_HISTORY_INCONSISTENT private')).mockResolvedValue(claim('google_workspace')),settle};
    const summary=await runDueAssignments(store,{google_workspace:'t'},vi.fn().mockRejectedValue(Error('socket')));
    expect(summary).toEqual({...zero,due:3,failed:2,states:{1530:1}});expect(JSON.stringify(summary)).not.toContain('private');expect(passFailed(summary)).toBe(true);
  });
});

// Synthetic key generated per run; every transport below is in memory. No real credential, no network.
const pem=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'}) as string;
const keyFile=JSON.stringify({type:'service_account',client_email:'service-reader@example-project.iam.gserviceaccount.com',private_key_id:'k1',private_key:pem});
const ON={ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/secrets'};
describe('minted credentials',()=>{
  it('the gate off reads no mint secret; on, a mounted set parses, the pre-minted file wins unread, a partial set refuses',async()=>{
    const read=vi.fn();expect(await resolveProviderRuntime({...ON,ITAM_PROVIDER_ASSIGNMENT_ENABLED:'false'},read)).toBeNull();expect(read).not.toHaveBeenCalled();
    const mounted={google_workspace_service_account_key:keyFile,google_workspace_admin_subject:'admin@example.test\n'};
    expect(await resolveProviderRuntime(ON,files(mounted))).toMatchObject({google_workspace:{kind:'google_workspace',subject:'admin@example.test'}});
    const spy=vi.fn(files({...mounted,google_workspace_access_token:'synthetic-token'}));
    expect(await resolveProviderRuntime(ON,spy)).toEqual({google_workspace:'synthetic-token'});
    expect(spy.mock.calls.map(c=>c[0]).filter(path=>path.includes('service_account')||path.includes('admin_subject'))).toEqual([]);
    const partial=resolveProviderRuntime(ON,files({microsoft_365_tenant_id:'11111111-1111-4111-8111-111111111111',microsoft_365_client_secret:'synthetic-client-secret'}));
    await expect(partial).rejects.toThrow('Provider credential file is malformed');await expect(partial).rejects.not.toThrow(/synthetic-client-secret/);
  });
  const zero={due:0,skipped_no_credential:0,not_claimed:0,failed:0,credential_rejected:[] as string[],reminted:[] as string[],states:{}},op2='00000000-0000-4000-8000-000000000002';
  const target={provider:'google_workspace' as const,tenant_id:'t',user_id:'u',product_id:'gp',sku_id:'s'};
  const claimed:AssignmentClaim={lease_token:op,started_at:'2026-09-20T00:00:00.000Z',operation:{operation_id:op,request_id:op,product_id:'p',person_id:'ORG-1',mapping_id:op,state_code:1520,attempt_count:1},
    mapping:{mapping_id:op,product_id:'p',person_id:'ORG-1',expected_identity:'u/gp/s',source_document_id:op,source_sha256:'a'.repeat(64),target}};
  const credential=()=>({google_workspace:parseMintCredential('google_workspace',[keyFile,'admin@example.test'])!});
  const json=(status:number,value:unknown)=>new Response(value===null?null:JSON.stringify(value),{status});
  /** Token endpoint plus the Google reads and the one licence write; `accepts` decides which bearer the API honours. */
  function synthetic(accepts:(token:string)=>boolean,grant:(n:number)=>Response=n=>json(200,{token_type:'Bearer',access_token:`minted-${n}`,expires_in:3600})) {
    let mints=0,licensed=false;const bearers:string[]=[];
    const transport=vi.fn(async(address:string,init:RequestInit)=>{
      const url=new URL(address);if(url.origin==='https://oauth2.googleapis.com')return grant(++mints);
      expect(['https://admin.googleapis.com','https://licensing.googleapis.com']).toContain(url.origin);
      const bearer=(init.headers as Record<string,string>).authorization!.slice(7);bearers.push(bearer);
      if(!accepts(bearer))return json(401,null);
      if(url.pathname.startsWith('/admin/directory/v1/users/'))return json(200,{id:'u',suspended:false,customerId:'t',primaryEmail:'e@example.test'});
      const licence={userId:'e@example.test',productId:'gp',skuId:'s'};if(init.method==='POST'){licensed=true;return json(200,licence);}
      return licensed?json(200,licence):json(404,null);});
    return {transport,bearers,mints:()=>mints};
  }
  const storeOf=(items:string[])=>{const settle=vi.fn().mockImplementation(async(_c,result)=>({...claimed.operation,state_code:result.status==='verified'?1550:result.status==='pending'?1530:1540}));
    return {due:vi.fn().mockResolvedValue(items.map(operation_id=>({operation_id,provider:'google_workspace'}))),claim:vi.fn().mockResolvedValue(claimed),settle};};
  const clean=(value:unknown)=>expect(JSON.stringify(value)).not.toMatch(/minted-|PRIVATE KEY|assertion/);

  it('mints once per pass and dispatches under the minted bearer',async()=>{
    const store=storeOf([op,op2]),net=synthetic(()=>true),summary=await runDueAssignments(store,credential(),net.transport);
    expect(summary).toEqual({...zero,due:2,states:{1550:2}});expect(net.mints()).toBe(1);expect(new Set(net.bearers)).toEqual(new Set(['minted-1']));
    expect(passFailed(summary)).toBe(false);clean(summary);clean(store.settle.mock.calls);
  });
  it('a 401 re-mints once and the same claim then verifies; no second claim is spent',async()=>{
    const store=storeOf([op]),net=synthetic(token=>token==='minted-2'),summary=await runDueAssignments(store,credential(),net.transport);
    expect(summary).toEqual({...zero,due:1,reminted:['google_workspace'],states:{1550:1}});expect(passFailed(summary)).toBe(false);expect(net.mints()).toBe(2);expect(store.claim).toHaveBeenCalledTimes(1);expect(net.bearers[0]).toBe('minted-1');
    expect(net.bearers.slice(1).every(b=>b==='minted-2')).toBe(true);expect(passFailed(summary)).toBe(false);
  });
  it('a 401 that survives the re-mint is CREDENTIAL_REJECTED: one re-mint per pass, the operation stays pending, the provider stops, the pass fails',async()=>{
    const store=storeOf([op,op2]),net=synthetic(()=>false),summary=await runDueAssignments(store,credential(),net.transport);
    expect(summary).toEqual({...zero,due:2,skipped_no_credential:1,credential_rejected:['google_workspace'],reminted:['google_workspace'],states:{1530:1}});
    expect(net.mints()).toBe(2);expect(store.claim).toHaveBeenCalledTimes(1);expect(store.settle.mock.calls[0]![1]).toMatchObject({status:'pending',last_error:'CREDENTIAL_REJECTED'});
    expect(passFailed(summary)).toBe(true);clean(summary);clean(store.settle.mock.calls);
  });
  it('a credential that cannot mint reads nothing as due, claims nothing, and fails the pass',async()=>{
    // Positive control first: the same store and credential dispatch when the endpoint grants.
    expect((await runDueAssignments(storeOf([op]),credential(),synthetic(()=>true).transport)).states).toEqual({1550:1});
    const store=storeOf([op]),net=synthetic(()=>true,()=>json(401,{error:'invalid_grant',error_description:'leaky-body'}));
    const summary=await runDueAssignments(store,credential(),net.transport);
    expect(summary).toEqual({...zero,credential_rejected:['google_workspace']});expect(store.due).not.toHaveBeenCalled();expect(store.claim).not.toHaveBeenCalled();
    expect(net.transport).toHaveBeenCalledTimes(1);expect(passFailed(summary)).toBe(true);expect(JSON.stringify(summary)).not.toContain('leaky-body');
    // A working pre-minted provider still runs, and only it is read as due.
    const mixed=storeOf([]);await runDueAssignments(mixed,{...credential(),microsoft_365:'synthetic-token'},net.transport);expect(mixed.due).toHaveBeenCalledWith(25,['microsoft_365']);
  });
  it('a token that expires mid-pass and cannot be re-minted is a credential fault, not a retry loop: one claim only',async()=>{
    let clock=Date.parse('2026-09-21T00:00:00.000Z');const store=storeOf([op,op2]);
    store.claim.mockImplementation(async()=>{clock+=3_600_000;return claimed;});
    const net=synthetic(()=>true,n=>n===1?json(200,{token_type:'Bearer',access_token:'minted-1',expires_in:3600}):json(503,null));
    const summary=await runDueAssignments(store,credential(),net.transport,25,()=>new Date(clock));
    expect(summary).toEqual({...zero,due:2,skipped_no_credential:1,credential_rejected:['google_workspace'],states:{1530:1}});
    expect(store.claim).toHaveBeenCalledTimes(1);expect(net.bearers).toEqual([]);expect(store.settle.mock.calls[0]![1]).toMatchObject({status:'pending',last_error:'CREDENTIAL_REJECTED'});
  });
  it('a 403 from the API stays the operation\'s own refusal under a minted credential: no re-mint, provider kept',async()=>{
    const store=storeOf([op,op2]),forbidden=synthetic(()=>true);
    const transport=vi.fn(async(address:string,init:RequestInit)=>new URL(address).origin==='https://oauth2.googleapis.com'?forbidden.transport(address,init):json(403,null));
    const summary=await runDueAssignments(store,credential(),transport);
    expect(summary).toEqual({...zero,due:2,states:{1540:2}});expect(forbidden.mints()).toBe(1);expect(store.settle.mock.calls[0]![1]).toMatchObject({status:'failed',last_error:'HTTP_403'});
  });
});
