import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ProviderHttp, type ProviderResult, type ProviderTransport } from '../services/providers/provider-http.js';
import { MINT_FILES, parseMintCredential, tokenSource, type MintCredential } from '../services/providers/provider-token-mint.js';
import { executeMappedAssignment, runProviderAssignment, type AssignmentClaim, type AssignmentStore } from '../services/provider-assignment-execution.js';

/** Providers this worker may dispatch to. Adobe is absent on purpose: automatic-assignment-off
 * verification is unavailable, so the store refuses it at reserve and this worker never claims it. */
export const PROVIDERS={
  google_workspace:{file:'google_workspace_access_token',origins:['https://licensing.googleapis.com','https://admin.googleapis.com']},
  microsoft_365:{file:'microsoft_365_access_token',origins:['https://graph.microsoft.com']},
} as const;
type Provider=keyof typeof PROVIDERS;
/** A string is a pre-minted access token (the override); a MintCredential is minted per pass, in memory only. */
export type ProviderTokens=Partial<Record<Provider,string|MintCredential>>;
type Env=Record<string,string|undefined>;
/** Only a missing file means "not mounted". A mounted file the worker cannot read (EACCES, wrong owner or
 * mode) would otherwise drop its provider silently with exit 0. The message never carries the path. */
const absent=(error:unknown):string=>{if((error as NodeJS.ErrnoException|null)?.code==='ENOENT')return '';throw new Error('Provider credential file is unreadable');};

/** Disabled unless the explicit gate is set, exactly like the notification worker. Enabled without a
 * mounted credential it refuses: null means "do nothing", a throw means "misconfigured, do nothing".
 * Per provider: a pre-minted token file, else a complete mint secret set; nothing is read while disabled. */
export async function resolveProviderRuntime(env:Env,read:(path:string)=>Promise<string>=path=>readFile(path,'utf8')):Promise<ProviderTokens|null> {
  if(env.ITAM_PROVIDER_ASSIGNMENT_ENABLED!=='true')return null;
  const dir=env.ITAM_PROVIDER_SECRET_DIR;
  if(!dir)throw new Error('Provider credential directory is not configured');
  const tokens:ProviderTokens={};
  for(const [provider,{file}] of Object.entries(PROVIDERS) as [Provider,{file:string}][]) {
    const value=(await read(join(dir,file)).catch(absent)).trim();
    if(/\s/.test(value))throw new Error('Provider credential file is malformed');
    if(value){tokens[provider]=value;continue;} // the pre-minted file wins: no mint secret is read for this provider
    const credential=parseMintCredential(provider,await Promise.all(MINT_FILES[provider].map(name=>read(join(dir,name)).catch(absent))));
    if(credential)tokens[provider]=credential;
  }
  if(!Object.keys(tokens).length)throw new Error('Provider credentials are not configured');
  return tokens;
}

type Due={due(limit:number,providers:string[]):Promise<{operation_id:string;provider:string}[]>};
type Store=AssignmentStore&Due;
/** A rejected or missing credential says nothing about the operation: it must never end one. */
const CREDENTIAL_FAULTS=['HTTP_401','CREDENTIAL_UNAVAILABLE'];
/** What one kind of durable operation supplies to the shared pass. `fault` is the refusing error of a result
 * the credential caused; `rejected` rewrites those steps as pending so the store retries instead of ending. */
export type DuePass<C,O>=Readonly<{run(operationId:string,provider:(claim:C)=>Promise<O>):Promise<{state_code:number}|null>;
  execute(http:ProviderHttp,claim:C):Promise<O>;provider(claim:C):string;fault(observed:O):string|null;rejected(observed:O):O}>;
export const credentialFault=(result:ProviderResult|undefined):string|null=>
  result?.status==='failed'&&CREDENTIAL_FAULTS.includes(String(result.last_error))?String(result.last_error):null;
/** One pass, no sleep or retry: the durable store owns attempts, leases and backoff. Only operations of a
 * credentialed provider are read as due, so an uncredentialed provider can never fill the window; such an
 * operation is never claimed, spends no attempt and keeps its reservation. One faulty operation never ends
 * the pass: it is counted in `failed` (no error text kept) and the caller exits non-zero. `reminted` names
 * each provider whose minted token the API refused once, even when the re-mint then succeeded: the pass
 * stays healthy (exit 0) but the early sign of a degrading credential is in the printed summary. */
export async function runDuePass<C,O>(store:Due,job:DuePass<C,O>,tokens:ProviderTokens,transport:ProviderTransport,limit=25,now:()=>Date=()=>new Date()) {
  const live:Partial<Record<Provider,{token():Promise<string>;invalidate?():void}>>={},reminted=new Set<Provider>();
  const summary={due:0,skipped_no_credential:0,not_claimed:0,failed:0,credential_rejected:[] as string[],reminted:[] as string[],states:{} as Record<string,number>};
  // Mint before the due read: a credential that cannot mint drops its provider from the window, so it
  // claims nothing, spends no attempt and cannot hold the window against a working provider.
  // ponytail: one token request per mint-configured provider per pass even when nothing is due.
  for(const [provider,credential] of Object.entries(tokens) as [Provider,string|MintCredential][]) {
    if(!Object.hasOwn(PROVIDERS,provider))continue;
    if(typeof credential==='string'){live[provider]={token:async()=>credential};continue;}
    const source=tokenSource(credential,transport,now);
    try {await source.token();live[provider]=source;} catch {summary.credential_rejected.push(provider);}
  }
  if(!Object.keys(live).length)return summary;
  for(const item of await store.due(limit,Object.keys(live))) {
    summary.due+=1;
    const provider=Object.hasOwn(PROVIDERS,item.provider)?item.provider as Provider:undefined,source=provider&&live[provider];
    if(!provider||!source){summary.skipped_no_credential+=1;continue;}
    try {
      const http=new ProviderHttp(transport,()=>source.token(),PROVIDERS[provider].origins);
      const result=await job.run(item.operation_id,async claim=>{
        if(job.provider(claim)!==provider)throw new Error('claimed provider differs from the due read');
        let observed=await job.execute(http,claim);
        // A 401 refused the call before any write and every adapter reads before it writes, so one run
        // under a newly minted token is safe. Once per provider per pass; a pre-minted token cannot re-mint.
        if(job.fault(observed)==='HTTP_401'&&source.invalidate&&!reminted.has(provider)){
          reminted.add(provider);summary.reminted.push(provider);source.invalidate();observed=await job.execute(http,claim);
        }
        if(!job.fault(observed))return observed;
        // ponytail: the claim is already spent, so this one operation takes a retry (1530) per pass; the
        // token is dropped so no further operation of the provider is claimed. A credential left stale
        // for 8 passes still exhausts this one operation; alert on the non-zero exit before that.
        delete live[provider];summary.credential_rejected.push(provider);
        return job.rejected(observed);
      });
      if(!result)summary.not_claimed+=1;else summary.states[result.state_code]=(summary.states[result.state_code]??0)+1;
    } catch {summary.failed+=1;}
  }
  return summary;
}
export const runDueAssignments=(store:Store,tokens:ProviderTokens,transport:ProviderTransport,limit=25,now:()=>Date=()=>new Date())=>
  runDuePass<AssignmentClaim,ProviderResult>(store,{run:(id,provider)=>runProviderAssignment(store,id,provider),execute:(http,claim)=>executeMappedAssignment(http,claim),
    provider:claim=>claim.mapping.target.provider,fault:credentialFault,
    rejected:observed=>({idempotency_key:observed.idempotency_key,status:'pending' as const,attempts:observed.attempts,last_error:'CREDENTIAL_REJECTED'})},tokens,transport,limit,now);
/** A pass that lost an operation or a credential must not look healthy to the scheduler. */
export const passFailed=(summary:{failed:number;credential_rejected:string[]}):boolean=>summary.failed>0||summary.credential_rejected.length>0;
