// C71: the vendor half of a durable reclaim. No environment lookup, credential, schedule or retry loop lives here.
import type { ProviderHttp, ProviderResult } from './providers/provider-http.js';
import { GoogleWorkspaceProvider } from './providers/google-workspace.js';
import { MicrosoftGraphProvider } from './providers/microsoft-graph.js';
import { uuid, type AssignmentMapping } from './provider-assignment-execution.js';

/** C71 mints one state beside the shared EXECUTION vocabulary: an operation no worker claimed, ended with no vendor call. */
export const RECLAIM_CANCELLED = 1570;
export const RECLAIM_STEPS = ['suspend', 'token_revocation', 'sign_out', 'licence_removal'] as const;
export type ReclaimStep = typeof RECLAIM_STEPS[number];
export type ReclaimSteps = Readonly<Partial<Record<ReclaimStep, ProviderResult>>>;
export type ReclaimOperation = Readonly<{ operation_id:string; product_id:string; person_id:string; mapping_id:string;
  seat_event_id:string; vendor_seat_external_id:string; state_code:number; attempt_count:number }>;
/** `revocation` is the published client list the claim read under its locks; null for every provider but Google. */
export type ReclaimClaim = Readonly<{ operation:ReclaimOperation; mapping:AssignmentMapping; lease_token:string; started_at:string;
  revocation:{ client_ids:readonly string[]; policy_version_id:string }|null }>;
export type ReclaimStore = Readonly<{
  claim(operationId:string):Promise<ReclaimClaim|null>;
  settle(claim:ReclaimClaim,steps:ReclaimSteps):Promise<ReclaimOperation>;
}>;

/** Stops at the first step that did not verify: a licence is never removed from an account that is not
 * verified suspended with its listed OAuth grants verified gone. Sign-out has no read-back, so it is
 * recorded as the adapter reports it (acknowledged, pending) and never blocks the licence step. */
export async function executeMappedReclaim(http:ProviderHttp,claim:ReclaimClaim):Promise<ReclaimSteps> {
  const {mapping,operation,revocation}=claim,target=mapping.target,key=operation.operation_id;
  const users=new Map([[mapping.person_id,target.user_id]]);
  if(target.provider==='microsoft_365')return {licence_removal:await new MicrosoftGraphProvider(http,users,
    new Map([[mapping.product_id,{skuId:target.sku_id,disabledPlans:target.disabled_plans}]]),()=>new Date(),target.tenant_id)
    .reclaimSeat(key,mapping.product_id,mapping.person_id)};
  const refused=(code:string):ProviderResult=>({idempotency_key:key,status:'failed',attempts:0,last_error:code});
  if(target.provider!=='google_workspace')return {licence_removal:refused('ADOBE_RECLAIM_VERIFICATION_UNAVAILABLE')};
  if(!revocation?.client_ids.length)return {token_revocation:{...refused('REVOCATION_CLIENT_LIST_UNPUBLISHED'),status:'pending'}};
  const google=new GoogleWorkspaceProvider(http,users,new Map([[mapping.product_id,{productId:target.product_id,skuId:target.sku_id}]]),()=>new Date(),target.tenant_id);
  const suspend=await google.suspendAccount(key,mapping.person_id);
  if(suspend.status!=='verified')return {suspend};
  const token_revocation=await google.revokeThirdPartyTokens(key,mapping.person_id,revocation.client_ids);
  if(token_revocation.status!=='verified')return {suspend,token_revocation};
  const sign_out=await google.signOutGoogleSessions(key,mapping.person_id);
  return {suspend,token_revocation,sign_out,licence_removal:await google.reclaimSeat(key,mapping.product_id,mapping.person_id)};
}

/** Claim commits before provider work. A crashed caller leaves an expiring lease and the recorded seat. */
export async function runProviderReclaim(store:ReclaimStore,operationId:string,
  provider:(claim:ReclaimClaim)=>Promise<ReclaimSteps>):Promise<ReclaimOperation|null> {
  const claim=await store.claim(uuid(operationId));
  if(!claim)return null;
  let steps:ReclaimSteps;
  try {steps=await provider(claim);}
  catch {steps={licence_removal:{idempotency_key:claim.operation.operation_id,status:'pending',attempts:1,last_error:'PROVIDER_EXECUTION_AMBIGUOUS'}};}
  return store.settle(claim,steps);
}
