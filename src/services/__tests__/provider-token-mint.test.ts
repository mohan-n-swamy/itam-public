import { describe,it,expect,vi } from 'vitest';
import { generateKeyPairSync,verify } from 'node:crypto';
import { GOOGLE_SCOPES,MINT_FILES,TOKEN_ORIGINS,parseMintCredential,tokenSource } from '../providers/provider-token-mint.js';
import { ProviderFailure } from '../providers/provider-http.js';

// Synthetic key generated per run: no real credential exists in this repository or this test.
const rsa=generateKeyPairSync('rsa',{modulusLength:2048}),pem=rsa.privateKey.export({type:'pkcs8',format:'pem'}) as string;
const keyFile=(over:Record<string,unknown>={})=>JSON.stringify({type:'service_account',client_email:'service-reader@example-project.iam.gserviceaccount.com',
  private_key_id:'k1',private_key:pem,token_uri:'https://oauth2.googleapis.com/token',...over});
const TENANT='11111111-1111-4111-8111-111111111111',CLIENT='22222222-2222-4222-8222-222222222222',SECRET='synthetic-client-secret';
const granted=(token='minted-token',expires_in:unknown=3600)=>new Response(JSON.stringify({token_type:'Bearer',access_token:token,expires_in}),{status:200});
const microsoft=()=>parseMintCredential('microsoft_365',[TENANT,CLIENT,SECRET])!;

describe('mint credential files',()=>{
  it('nothing mounted is null; a complete set parses and never serialises its secret key',()=>{
    expect(parseMintCredential('microsoft_365',['','',' \n'])).toBeNull();expect(parseMintCredential('google_workspace',['',''])).toBeNull();
    expect(microsoft()).toEqual({kind:'microsoft_365',tenantId:TENANT,clientId:CLIENT,clientSecret:SECRET});
    const google=parseMintCredential('google_workspace',[keyFile()+'\n','admin@example.test\n'])!;
    expect(google).toMatchObject({kind:'google_workspace',clientEmail:'service-reader@example-project.iam.gserviceaccount.com',subject:'admin@example.test'});
    expect(JSON.stringify(google)).not.toContain('PRIVATE KEY');
    expect(MINT_FILES.microsoft_365).toHaveLength(3);expect(MINT_FILES.google_workspace).toHaveLength(2);
  });
  it('a partial or invalid set refuses without echoing the file',()=>{
    const ec=generateKeyPairSync('ec',{namedCurve:'P-256'}).privateKey.export({type:'pkcs8',format:'pem'}) as string;
    const bad:[keyof typeof MINT_FILES,string[]][]=[
      ['microsoft_365',[TENANT,CLIENT,'']],['microsoft_365',['contoso.example/../x',CLIENT,SECRET]],['microsoft_365',[TENANT,'not-a-uuid',SECRET]],
      ['microsoft_365',[TENANT,CLIENT,'two words']],['microsoft_365',[TENANT,CLIENT]],
      ['google_workspace',[keyFile(),'']],['google_workspace',['{not json','admin@example.test']],['google_workspace',[keyFile({type:'authorized_user'}),'admin@example.test']],
      ['google_workspace',[keyFile({private_key:pem.slice(0,100)}),'admin@example.test']],
      ['google_workspace',[keyFile({private_key:ec}),'admin@example.test']],['google_workspace',[keyFile({token_uri:'https://attacker.example/token'}),'admin@example.test']],
      ['google_workspace',[keyFile({client_email:'someone@example.test'}),'admin@example.test']],['google_workspace',[keyFile(),'not an email']],
    ];
    for(const [provider,contents] of bad) {
      let message='';try {parseMintCredential(provider,contents);} catch(error){message=(error as Error).message;}
      expect(message,JSON.stringify(contents).slice(0,60)).toBe('Provider credential file is malformed');
    }
  });
});

describe('token source',()=>{
  it('Microsoft: one client_credentials form post to the tenant token endpoint, no bearer, no redirect',async()=>{
    const transport=vi.fn().mockImplementation(async()=>granted());
    expect(await tokenSource(microsoft(),transport).token()).toBe('minted-token');
    const [url,init]=transport.mock.calls[0]! as [string,RequestInit];
    expect(url).toBe(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`);expect(TOKEN_ORIGINS).toContain(new URL(url).origin);
    expect(init).toMatchObject({method:'POST',redirect:'error',headers:{'content-type':'application/x-www-form-urlencoded'}});
    expect(Object.keys(init.headers as object).map(k=>k.toLowerCase())).not.toContain('authorization');
    expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toEqual({grant_type:'client_credentials',client_id:CLIENT,client_secret:SECRET,scope:'https://graph.microsoft.com/.default'});
  });
  it('Google: a delegated RS256 assertion the public key verifies, sent only to the fixed token endpoint',async()=>{
    const transport=vi.fn().mockImplementation(async()=>granted('ya29.synthetic-token_1')),at=new Date('2026-09-21T00:00:00.000Z');
    const credential=parseMintCredential('google_workspace',[keyFile(),'admin@example.test'])!;
    expect(await tokenSource(credential,transport,()=>at).token()).toBe('ya29.synthetic-token_1');
    const [url,init]=transport.mock.calls[0]! as [string,RequestInit],form=new URLSearchParams(String(init.body));
    expect(url).toBe('https://oauth2.googleapis.com/token');expect(form.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer');
    const [header,claims,signature]=form.get('assertion')!.split('.') as [string,string,string];
    expect(verify('sha256',Buffer.from(`${header}.${claims}`),rsa.publicKey,Buffer.from(signature,'base64url'))).toBe(true);
    expect(JSON.parse(Buffer.from(header,'base64url').toString())).toEqual({alg:'RS256',typ:'JWT',kid:'k1'});
    const iat=at.getTime()/1000;
    expect(JSON.parse(Buffer.from(claims,'base64url').toString())).toEqual({iss:'service-reader@example-project.iam.gserviceaccount.com',sub:'admin@example.test',
      scope:GOOGLE_SCOPES,aud:'https://oauth2.googleapis.com/token',iat,exp:iat+3600});
  });
  it('holds the token until 60 s before expiry, then mints again; invalidate forces a mint',async()=>{
    let clock=Date.parse('2026-09-21T00:00:00.000Z'),n=0;
    const transport=vi.fn().mockImplementation(async()=>granted(`token-${++n}`,600)),source=tokenSource(microsoft(),transport,()=>new Date(clock));
    expect(await source.token()).toBe('token-1');clock+=539_000;expect(await source.token()).toBe('token-1');expect(transport).toHaveBeenCalledTimes(1);
    clock+=1_000;expect(await source.token()).toBe('token-2');
    source.invalidate();expect(await source.token()).toBe('token-3');expect(transport).toHaveBeenCalledTimes(3);
    // The shortest accepted lifetime leaves a real window: 61 s is held for one second, not minted per request.
    const brief=vi.fn().mockImplementation(async()=>granted('brief',61)),short=tokenSource(microsoft(),brief,()=>new Date(clock));
    await short.token();clock+=999;await short.token();expect(brief).toHaveBeenCalledTimes(1);
  });
  it('every mint failure is the one non-retryable credential fault and carries nothing from the exchange',async()=>{
    const responses:(()=>Promise<Response>)[]=[
      async()=>new Response('{"error":"invalid_client","error_description":"leaky-body"}',{status:401}),async()=>new Response('leaky-body',{status:503}),
      async()=>{throw Error('leaky-body socket');},async()=>new Response('leaky-body not json',{status:200}),
      async()=>new Response(JSON.stringify({token_type:'Bearer',access_token:'minted-token'}),{status:200}),async()=>granted('minted-token',0),async()=>granted('minted-token',30),async()=>granted('minted-token',60),async()=>granted('minted-token','3600'),async()=>granted('two words'),async()=>granted('line\nbreak'),
      async()=>new Response(JSON.stringify({token_type:'mac',access_token:'minted-token',expires_in:3600}),{status:200}),
      async()=>new Response(JSON.stringify({token_type:'Bearer',access_token:'x'.repeat(70_000),expires_in:3600}),{status:200}),
    ];
    for(const [index,respond] of responses.entries()) {
      const failure=await tokenSource(microsoft(),respond).token().then(()=>null,(error:unknown)=>error);
      expect(failure,`case ${index}`).toBeInstanceOf(ProviderFailure);expect(failure).toMatchObject({code:'CREDENTIAL_UNAVAILABLE',retryable:false,message:'CREDENTIAL_UNAVAILABLE'});
      expect(JSON.stringify(failure)+String((failure as Error).stack)).not.toMatch(new RegExp(`leaky-body|${SECRET}|minted-token`));
    }
    // Positive control: the same source shape mints when the endpoint grants.
    expect(await tokenSource(microsoft(),async()=>granted()).token()).toBe('minted-token');
  });
});
