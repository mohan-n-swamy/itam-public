import { createPrivateKey, sign, type KeyObject } from 'node:crypto';
import { ProviderFailure, type ProviderTransport } from './provider-http.js';

/** Token endpoints only. Deliberately separate from the API origins a ProviderHttp may reach: a token
 * request carries the long-lived secret, an API request carries only the short-lived token. */
export const TOKEN_ORIGINS=['https://login.microsoftonline.com','https://oauth2.googleapis.com'] as const;
const GOOGLE_TOKEN_URL='https://oauth2.googleapis.com/token';
/** Exactly what the worker's assignSeat path calls (google-workspace.ts): Directory users.get and the
 * Licensing licenseAssignments read and insert. The domain-wide delegation grant must list both.
 * https://developers.google.com/workspace/admin/directory/reference/rest/v1/users/get
 * https://developers.google.com/workspace/admin/licensing/reference/rest/v1/licenseAssignments/insert */
export const GOOGLE_SCOPES='https://www.googleapis.com/auth/admin.directory.user.readonly https://www.googleapis.com/auth/apps.licensing';
/** Secret-directory file names per provider, in the order parseMintCredential takes their contents. */
export const MINT_FILES={
  google_workspace:['google_workspace_service_account_key','google_workspace_admin_subject'],
  microsoft_365:['microsoft_365_tenant_id','microsoft_365_client_id','microsoft_365_client_secret'],
} as const;
export type MintCredential=
  | Readonly<{kind:'google_workspace';clientEmail:string;keyId:string;key:KeyObject;subject:string}>
  | Readonly<{kind:'microsoft_365';tenantId:string;clientId:string;clientSecret:string}>;
export type TokenSource=Readonly<{token():Promise<string>;invalidate():void}>;

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL=/^[^\s@\x00-\x1f]{1,64}@[A-Za-z0-9.-]{1,255}$/;
const malformed=():never=>{throw new Error('Provider credential file is malformed');}; // never the file's content

/** null: nothing mounted for this provider. A partial or invalid set is a misconfiguration and refuses,
 * so the worker stops before it opens the database. Every check runs here, before any network. */
export function parseMintCredential(provider:keyof typeof MINT_FILES,contents:readonly string[]):MintCredential|null {
  const values=contents.map(value=>value.trim());
  if(values.every(value=>!value))return null;
  if(values.length!==MINT_FILES[provider].length||values.some(value=>!value))return malformed();
  if(provider==='microsoft_365') {
    const [tenantId,clientId,clientSecret]=values as [string,string,string];
    // The tenant becomes a path segment of an allow-listed origin: only a UUID may go there.
    if(!UUID.test(tenantId)||!UUID.test(clientId)||clientSecret.length>1000||/[\s\x00-\x1f]/.test(clientSecret))return malformed();
    return {kind:provider,tenantId:tenantId.toLowerCase(),clientId:clientId.toLowerCase(),clientSecret};
  }
  const [file,subject]=values as [string,string];
  try {
    const parsed=JSON.parse(file) as Record<string,unknown>;
    if(!parsed||typeof parsed!=='object'||parsed.type!=='service_account'||typeof parsed.client_email!=='string'||!EMAIL.test(parsed.client_email)||
      !parsed.client_email.endsWith('gserviceaccount.com')||typeof parsed.private_key_id!=='string'||!/^[A-Za-z0-9_-]{1,200}$/.test(parsed.private_key_id)||
      typeof parsed.private_key!=='string'||!EMAIL.test(subject))return malformed();
    // A key file never chooses where its assertion is sent.
    if(parsed.token_uri!==undefined&&parsed.token_uri!==GOOGLE_TOKEN_URL)return malformed();
    const key=createPrivateKey(parsed.private_key);
    if(key.asymmetricKeyType!=='rsa')return malformed();
    return {kind:provider,clientEmail:parsed.client_email,keyId:parsed.private_key_id,key,subject};
  } catch {return malformed();}
}

const b64=(value:unknown)=>Buffer.from(JSON.stringify(value)).toString('base64url');
function request(credential:MintCredential,now:Date):{url:string;form:Record<string,string>} {
  if(credential.kind==='microsoft_365')return {url:`https://login.microsoftonline.com/${credential.tenantId}/oauth2/v2.0/token`,
    form:{grant_type:'client_credentials',client_id:credential.clientId,client_secret:credential.clientSecret,scope:'https://graph.microsoft.com/.default'}};
  const iat=Math.floor(now.getTime()/1000);
  const unsigned=`${b64({alg:'RS256',typ:'JWT',kid:credential.keyId})}.${b64({iss:credential.clientEmail,sub:credential.subject,scope:GOOGLE_SCOPES,aud:GOOGLE_TOKEN_URL,iat,exp:iat+3600})}`;
  return {url:GOOGLE_TOKEN_URL,form:{grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion:`${unsigned}.${sign('sha256',Buffer.from(unsigned),credential.key).toString('base64url')}`}};
}

/** Mints on demand, keeps the token in this closure only, re-mints 60 s before the stated expiry.
 * Every failure is the one non-retryable CREDENTIAL_UNAVAILABLE: the worker reads that as a pass fault,
 * not as the assignment's outcome. No response body, URL, secret or token is kept in any error. */
export function tokenSource(credential:MintCredential,transport:ProviderTransport,now:()=>Date=()=>new Date(),timeoutMs=10_000):TokenSource {
  let held:{token:string;until:number}|undefined;
  return {
    invalidate() {held=undefined;},
    async token() {
      if(held&&now().getTime()<held.until)return held.token;
      held=undefined;
      try {
        const {url,form}=request(credential,now());
        if(!(TOKEN_ORIGINS as readonly string[]).includes(new URL(url).origin))throw new Error();
        const response=await transport(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(timeoutMs),
          headers:{accept:'application/json','content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(form).toString()});
        if(!response.ok||response.redirected){void response.body?.cancel().catch(()=>undefined);throw new Error();}
        // ponytail: the body is read whole before the size check; stream with a cap if a token endpoint is ever untrusted.
        const text=await response.text();
        if(text.length>65_536)throw new Error();
        const body=JSON.parse(text) as Record<string,unknown>;
        const token=body.access_token,seconds=body.expires_in;
        if(String(body.token_type).toLowerCase()!=='bearer'||typeof token!=='string'||token.length>8192||!/^[A-Za-z0-9._~+\/-]+=*$/.test(token)||
          !Number.isSafeInteger(seconds)||(seconds as number)<=60)throw new Error(); // a missing lifetime is refused, never assumed; one the 60 s margin
        // consumes could never be held, so every API request would mint again: refused too
        held={token,until:now().getTime()+((seconds as number)-60)*1000};
        return token;
      } catch {throw new ProviderFailure('CREDENTIAL_UNAVAILABLE');}
    },
  };
}
