import {randomUUID} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {expectedIdentity} from '../../services/provider-assignment-execution.js';
import type {ReconcileSeat} from '../../services/vendor-reconcile.js';
import {reconcileFailed,runVendorReconcile} from '../provider-reconcile-runtime.js';

const TENANT=randomUUID(),SKU=randomUUID();
const target=()=>({provider:'microsoft_365' as const,tenant_id:TENANT,user_id:randomUUID(),sku_id:SKU,disabled_plans:[]});
function seat(product='local-product',t=target()):ReconcileSeat {
  return {product_id:product,person_id:`HR-${randomUUID()}`,vendor_seat_external_id:expectedIdentity(t),last_event_id:randomUUID(),provider:'microsoft_365',
    mapping:{mapping_id:randomUUID(),product_id:product,person_id:'HR',target:t,expected_identity:expectedIdentity(t),source_document_id:randomUUID(),source_sha256:'a'.repeat(64)}};
}
type Pool={product_id:string;open_pool:boolean;targets:{tenant_id:string|null;sku_id:string|null}[]};
function fixture(seats:ReconcileSeat[],pools:Pool[],mapping_inconsistent=0) {
  return {seats:vi.fn(async()=>({seats,in_reclaim:0,mapping_inconsistent})),pools:vi.fn(async()=>pools),
    seatObserved:vi.fn(async(_seat:ReconcileSeat,observed:'present'|'absent')=>observed==='absent'?'filed' as const:'agrees' as const),
    poolObserved:vi.fn(async()=>'filed' as const)};
}
/** In-memory Graph. `tenant` is the tenant the credential really belongs to; `held` are the user ids that still hold the SKU. */
function graph({tenant=TENANT,held=[] as string[],paginated=false,free=3}={}) {
  const calls:string[]=[];
  const transport=async(address:string,init:RequestInit)=>{const path=new URL(address).pathname;calls.push(`${init.method} ${path}`);
    const json=(value:unknown)=>new Response(JSON.stringify(value),{status:200});
    if(path.endsWith('/organization'))return json({value:[{id:tenant}]});
    if(path.endsWith('/subscribedSkus'))return json({value:[{skuId:SKU,capabilityStatus:'Enabled',appliesTo:'User',prepaidUnits:{enabled:free+2},consumedUnits:2}],
      ...(paginated?{'@odata.nextLink':'https://graph.microsoft.com/next'}:{})});
    const user=path.split('/')[3]!,has=held.includes(user);
    return json({id:user,assignedLicenses:has?[{skuId:SKU,disabledPlans:[]}]:[],
      licenseAssignmentStates:has?[{skuId:SKU,assignedByGroup:null,state:'Active',error:'None',disabledPlans:[]}]:[]});};
  return {transport,calls};
}
const tokens={microsoft_365:'synthetic-token'};
const one=(product:string,open_pool=false):Pool=>({product_id:product,open_pool,targets:[{tenant_id:TENANT,sku_id:SKU}]});

describe('runVendorReconcile',()=>{
  it('reads nothing without a credentialed provider',async()=>{
    const store=fixture([seat()],[one('local-product')]);
    expect(await runVendorReconcile(store,{},graph().transport)).toMatchObject({seats:0,pools_read:0});
    expect(store.seats).not.toHaveBeenCalled();expect(store.pools).not.toHaveBeenCalled();
  });
  it('observes each seat and each mapped pool with GET only',async()=>{
    const held=seat(),freed=seat(),store=fixture([held,freed],[one('local-product')]);
    const vendor=graph({held:[held.mapping!.target.user_id]});
    const summary=await runVendorReconcile(store,tokens,vendor.transport);
    expect(store.seatObserved.mock.calls.map(call=>call[1])).toEqual(['present','absent']);
    expect(store.poolObserved).toHaveBeenCalledWith('local-product','microsoft_365',3);
    expect(summary).toMatchObject({seats:2,pools_read:1,failed:0,seat_filings:{agrees:1,filed:1},pool_filings:{filed:1}});
    expect(vendor.calls.every(call=>call.startsWith('GET '))).toBe(true);expect(reconcileFailed(summary)).toBe(false);
  });
  it('a credential of another tenant files no seat row and no pool row, and fails the pass',async()=>{
    const store=fixture([seat()],[one('local-product')]),vendor=graph({tenant:randomUUID()});
    const summary=await runVendorReconcile(store,tokens,vendor.transport);
    expect(store.seatObserved).not.toHaveBeenCalled();expect(store.poolObserved).not.toHaveBeenCalled();
    expect(summary).toMatchObject({failed:2,pools_read:0});expect(reconcileFailed(summary)).toBe(true);
    // The wrong tenant's catalogue is never even read.
    expect(vendor.calls.some(call=>call.endsWith('/subscribedSkus'))).toBe(false);
  });
  it('heads naming two tenants or two SKUs are not read; an open pool row that cannot be read fails the pass',async()=>{
    const two:Pool={product_id:'two-tenants',open_pool:false,targets:[{tenant_id:TENANT,sku_id:SKU},{tenant_id:randomUUID(),sku_id:SKU}]};
    const quiet=await runVendorReconcile(fixture([],[two]),tokens,graph().transport);
    expect(quiet).toMatchObject({sku_ambiguous:1,pool_open_unreadable:0,pools_read:0});expect(reconcileFailed(quiet)).toBe(false);
    const store=fixture([],[{...two,open_pool:true},{product_id:'no-head',open_pool:true,targets:[]}]);
    const summary=await runVendorReconcile(store,tokens,graph().transport);
    expect(summary).toMatchObject({sku_ambiguous:1,pool_open_unreadable:2,pools_read:0});
    expect(store.poolObserved).not.toHaveBeenCalled();expect(reconcileFailed(summary)).toBe(true);
  });
  it('reads the pool of a mapped product that holds no seat today',async()=>{
    const store=fixture([],[one('seatless',true)]);
    const summary=await runVendorReconcile(store,tokens,graph({free:1}).transport);
    expect(store.poolObserved).toHaveBeenCalledWith('seatless','microsoft_365',1);expect(summary.pools_read).toBe(1);
  });
  it('a paginated capacity read files nothing and fails the pass; the seats are still read',async()=>{
    const store=fixture([seat()],[one('local-product')]);
    const summary=await runVendorReconcile(store,tokens,graph({paginated:true}).transport);
    expect(store.seatObserved).toHaveBeenCalledTimes(1);expect(store.poolObserved).not.toHaveBeenCalled();
    expect(summary).toMatchObject({failed:1,pools_read:0});expect(reconcileFailed(summary)).toBe(true);
  });
  it('a refused mapping head is counted, fails the pass and stops no other seat',async()=>{
    const good=seat(),bad={...seat(),mapping:null},store=fixture([bad,good],[],1);
    const summary=await runVendorReconcile(store,tokens,graph().transport);
    expect(store.seatObserved).toHaveBeenCalledTimes(1);expect(store.seatObserved.mock.calls[0]?.[0]).toBe(good);
    expect(summary).toMatchObject({unmapped:1,mapping_inconsistent:1,failed:0});expect(reconcileFailed(summary)).toBe(true);
  });
  it('a rejected credential is named and fails the pass',async()=>{
    const summary=await runVendorReconcile(fixture([seat()],[one('local-product')]),tokens,async()=>new Response(null,{status:401}));
    expect(summary.credential_rejected).toEqual(['microsoft_365']);expect(reconcileFailed(summary)).toBe(true);
  });
});
