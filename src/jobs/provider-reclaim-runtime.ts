// C71: due reclaims run in the same gated pass as assignments, under the same credentials and the same 401 rule.
import type { ProviderResult, ProviderTransport } from '../services/providers/provider-http.js';
import { executeMappedReclaim, runProviderReclaim, RECLAIM_STEPS, type ReclaimClaim, type ReclaimSteps, type ReclaimStore } from '../services/provider-reclaim-execution.js';
import { credentialFault, runDuePass, type ProviderTokens } from './provider-assignment-runtime.js';

type Store=ReclaimStore&{due(limit:number,providers:string[]):Promise<{operation_id:string;provider:string}[]>};
const faulty=(steps:ReclaimSteps)=>RECLAIM_STEPS.map(step=>credentialFault(steps[step])).find(Boolean)??null;
/** A rejected credential becomes a pending step, so the store retries; it never ends a reclaim.
 * ponytail: each pass mints its own token, so a worker run mints twice per mint-configured provider. */
export const runDueReclaims=(store:Store,tokens:ProviderTokens,transport:ProviderTransport,limit=25,now:()=>Date=()=>new Date())=>
  runDuePass<ReclaimClaim,ReclaimSteps>(store,{run:(id,provider)=>runProviderReclaim(store,id,provider),execute:executeMappedReclaim,
    provider:claim=>claim.mapping.target.provider,fault:faulty,
    rejected:steps=>Object.fromEntries(Object.entries(steps).map(([step,result])=>[step,credentialFault(result)
      ?{idempotency_key:result.idempotency_key,status:'pending',attempts:result.attempts,last_error:'CREDENTIAL_REJECTED'} satisfies ProviderResult:result]))},tokens,transport,limit,now);
