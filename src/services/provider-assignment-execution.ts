import type { ProviderHttp, ProviderResult } from './providers/provider-http.js';
import { GoogleWorkspaceProvider } from './providers/google-workspace.js';
import { MicrosoftGraphProvider } from './providers/microsoft-graph.js';
import { AdobeProvider } from './providers/adobe.js';

export const EXECUTION = { reserved:1510, running:1520, retry:1530, reconciliation:1540, verified:1550, reconciledAssigned:1560 } as const;
export type ProviderTarget =
  | { provider:'google_workspace'; tenant_id:string; user_id:string; product_id:string; sku_id:string }
  | { provider:'microsoft_365'; tenant_id:string; user_id:string; sku_id:string; disabled_plans:string[] }
  | { provider:'adobe'; tenant_id:string; user_id:string; email:string; domain:string;
      identity_type:'adobeID'|'enterpriseID'|'federatedID'; profile_id:number; product_name:string };
export type ApprovedSoftwareBinding = Readonly<{ request_id:string; requester_employee_id:string;
  recipient_person_id:string; product_id:string; request_state_code:250; approval_event_ids:string[] }>;
export type AssignmentMapping = Readonly<{ mapping_id:string; product_id:string; person_id:string;
  target:ProviderTarget; expected_identity:string; source_document_id:string; source_sha256:string }>;
export type AssignmentOperation = Readonly<{ operation_id:string; request_id:string; product_id:string;
  person_id:string; mapping_id:string; state_code:number; attempt_count:number }>;
export type AssignmentClaim = Readonly<{ operation:AssignmentOperation; mapping:AssignmentMapping;
  lease_token:string; started_at:string }>;
export type AssignmentStore = Readonly<{
  claim(operationId:string):Promise<AssignmentClaim|null>;
  settle(claim:AssignmentClaim,result:ProviderResult):Promise<AssignmentOperation>;
}>;
export class ProviderAssignmentRefused extends Error {
  constructor(readonly code:string, readonly statusCode=422) { super(code); this.name='ProviderAssignmentRefused'; }
}
export const refuse = (code:string,status=422):never => {throw new ProviderAssignmentRefused(code,status);};
export function strictObject(value:unknown,keys:readonly string[]):Record<string,unknown> {
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!keys.includes(key)))return refuse('INVALID_COMMAND',400);
  return value as Record<string,unknown>;
}
export function text(value:unknown,max=500):string {
  if(typeof value!=='string'||!value.trim()||value!==value.trim()||value.length>max||/[\x00-\x1f]/.test(value))return refuse('INVALID_TEXT',400);
  return value;
}
export function uuid(value:unknown):string {
  const result=text(value,36);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(result))return refuse('INVALID_UUID',400);
  return result.toLowerCase();
}
export function parseProviderTarget(value:unknown):ProviderTarget {
  const provider=(value as {provider?:unknown})?.provider;
  const common=['provider','tenant_id','user_id'];
  const row=strictObject(value,[...common,...(provider==='google_workspace'?['product_id','sku_id']:
    provider==='microsoft_365'?['sku_id','disabled_plans']:provider==='adobe'?['email','domain','identity_type','profile_id','product_name']:[])]);
  const tenant_id=text(row.tenant_id),user_id=text(row.user_id);
  if(tenant_id.includes('/')||user_id.includes('/'))return refuse('INVALID_EXTERNAL_ID',400);
  if(provider==='google_workspace') {
    const product_id=text(row.product_id),sku_id=text(row.sku_id);
    if(product_id.includes('/')||sku_id.includes('/'))return refuse('INVALID_EXTERNAL_ID',400);
    return {provider,tenant_id,user_id,product_id,sku_id};
  }
  if(provider==='microsoft_365') {
    if(!Array.isArray(row.disabled_plans)||row.disabled_plans.length>100)return refuse('INVALID_PLANS',400);
    const disabled_plans=row.disabled_plans.map(uuid).sort();
    if(new Set(disabled_plans).size!==disabled_plans.length)return refuse('DUPLICATE_PLANS',400);
    return {provider,tenant_id:uuid(tenant_id),user_id:uuid(user_id),sku_id:uuid(row.sku_id),disabled_plans};
  }
  if(provider!=='adobe'||!['adobeID','enterpriseID','federatedID'].includes(String(row.identity_type))||
    !Number.isSafeInteger(row.profile_id)||Number(row.profile_id)<=0)return refuse('INVALID_PROVIDER_TARGET',400);
  return {provider,tenant_id,user_id,email:text(row.email),domain:text(row.domain),
    identity_type:row.identity_type as 'adobeID'|'enterpriseID'|'federatedID',profile_id:Number(row.profile_id),product_name:text(row.product_name)};
}
export function expectedIdentity(target:ProviderTarget):string {
  return target.provider==='google_workspace'?`${target.user_id}/${target.product_id}/${target.sku_id}`:
    target.provider==='microsoft_365'?`${target.user_id}/${target.sku_id}`:`${target.tenant_id}/${target.user_id}/${target.profile_id}`;
}

/** Transport/credential objects are supplied by a future reviewed runtime. No environment
 * lookup, credentials, network defaults, scheduling or retry loop lives in this module. */
export async function executeMappedAssignment(http:ProviderHttp,claim:AssignmentClaim,adobeApiKey?:string):Promise<ProviderResult> {
  const {mapping,operation}=claim,target=mapping.target;
  const users=new Map([[mapping.person_id,target.user_id]]);
  if(target.provider==='google_workspace')return new GoogleWorkspaceProvider(http,users,
    new Map([[mapping.product_id,{productId:target.product_id,skuId:target.sku_id}]]),()=>new Date(),target.tenant_id)
    .assignSeat(operation.operation_id,mapping.product_id,mapping.person_id);
  if(target.provider==='microsoft_365')return new MicrosoftGraphProvider(http,users,
    new Map([[mapping.product_id,{skuId:target.sku_id,disabledPlans:target.disabled_plans}]]),()=>new Date(),target.tenant_id)
    .assignSeat(operation.operation_id,mapping.product_id,mapping.person_id);
  if(!adobeApiKey)return {idempotency_key:operation.operation_id,status:'failed',attempts:0,last_error:'CREDENTIAL_UNAVAILABLE'};
  return new AdobeProvider(http,target.tenant_id,adobeApiKey,
    new Map([[mapping.person_id,{id:target.user_id,email:target.email,domain:target.domain,type:target.identity_type}]]),
    new Map([[mapping.product_id,{profileId:target.profile_id,productName:target.product_name}]]))
    .assignSeat(operation.operation_id,mapping.product_id,mapping.person_id);
}

/** Claim commits before provider work. A crashed caller leaves an expiring lease and
 * an outstanding reservation. Every concrete adapter reads before considering a write. */
export async function runProviderAssignment(store:AssignmentStore,operationId:string,
  provider:(claim:AssignmentClaim)=>Promise<ProviderResult>):Promise<AssignmentOperation|null> {
  const claim=await store.claim(uuid(operationId));
  if(!claim)return null;
  let result:ProviderResult;
  try {result=await provider(claim);}
  catch {result={idempotency_key:claim.operation.operation_id,status:'pending',attempts:1,last_error:'PROVIDER_EXECUTION_AMBIGUOUS'};}
  return store.settle(claim,result);
}
