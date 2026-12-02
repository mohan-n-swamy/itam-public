// Synthetic identities and real session/CSRF/API/database verification; disposable local URL only.
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute, resolve, join } from 'node:path';
import { chromium } from 'playwright-core';
import { registerStaticSite } from '../../dist/http/static-site.js';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createApp } from '../../dist/http/app.js';
import { createGoogleAuth, digest } from '../../dist/http/google-auth.js';
import { createRbacPortal } from '../../dist/services/rbac-portal.js';
const {values}=parseArgs({options:{'database-url':{type:'string'},browser:{type:'boolean',default:false}}});
const url=new URL(values['database-url']);
assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.match(url.pathname,/^\/itam_rehearsal_[a-z0-9_]+$/);assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(k=>k==='host'));if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));
const owner=new pg.Client({connectionString:url.href,options:'-c search_path=itam'}),pool=createDbHandle(url.href);
const tx=work=>pool.transaction(async db=>{await db.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'");return work(db);});
const db={transaction:tx,query:(sql,args)=>tx(q=>q.query(sql,args)),end:()=>pool.end()};
const suffix=randomUUID(), people=Object.fromEntries(['mohan','ItOpsLead','admin','target','inactive'].map(n=>[n,{id:`rbac-${n}-${suffix}`,email:n==='mohan'?'operator@ops.example.org':n==='ItOpsLead'?'staff2@ops.example.org':`${n}-${suffix}@example.invalid`,token:randomBytes(32).toString('base64url'),csrf:randomBytes(32).toString('base64url')}]));
let origin='https://app.example.org';const results=[];let app,browser,stage='setup';
const portal=createRbacPortal(db);
async function check(name,work){stage=name;await work();results.push({name,result:'PASS'});console.error(`PASS ${name}`);}
async function request(actor,path,method='GET',payload){const p=people[actor];const r=await app.inject({method,url:path,payload,headers:{cookie:`__Host-itam-session=${p.token}`,origin,'x-csrf-token':p.csrf}});return {status:r.statusCode,body:r.json()};}
async function change(actor,operation,person,role,key=randomUUID(),reason='Synthetic access review'){
 return request(actor,operation==='grant'?'/api/rbac/grants':'/api/rbac/revocations','POST',{idempotency_key:key,person_id:people[person].id,role_code:role,reason});
}
async function counts(){return(await owner.query(`SELECT (SELECT count(*)::int FROM auth_role_member) AS memberships,(SELECT count(*)::int FROM auth_role_member WHERE revoked_at IS NOT NULL) AS revoked,(SELECT count(*)::int FROM audit_event) AS audits,(SELECT count(*)::int FROM rbac_operation) AS receipts`)).rows[0];}
try{
 await owner.connect();assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=37')).rows[0].n,1);
 for(const [name,p] of Object.entries(people)){
  await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status) VALUES($1,$1,$2,$3,$4)",[p.id,name,p.email,name==='inactive'?'exited':'active']);
  await owner.query('INSERT INTO auth_google_identity(google_sub,person_id) VALUES($1,$2)',[p.id,p.id]);
  await owner.query("INSERT INTO auth_session(token_hash,person_id,google_sub,email,csrf_token,expires_at) VALUES($1,$2,$2,$3,$4,clock_timestamp()+interval '1 hour')",[digest(p.token),p.id,p.email,p.csrf]);
 }
 for(const name of ['mohan','ItOpsLead','admin'])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70)',[people[name].id]);
 await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,80)',[people.admin.id]);
 await owner.query("INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')");
 const config={clientId:'fixture',clientSecret:'fixture',origin};
 app=createApp(db,createGoogleAuth(db,config,{exchange:async()=>{throw Error('No external OIDC');},verify:async()=>{throw Error('No external OIDC');}}));
 if(values.browser){
  const root=resolve('.');assert.equal(registerStaticSite(app,{distDir:join(root,'web/dist'),designDir:join(root,'specs/001-itam-phase1/design')}),true);
  await app.listen({host:'127.0.0.1',port:0});origin=`http://127.0.0.1:${app.server.address().port}`;config.origin=origin;
  browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--force-color-profile=srgb']});
 }
 await check('only named owners receive write capability; generic Admin and Asset approver stay read-only',async()=>{
  for(const name of ['mohan','ItOpsLead','admin']){const r=await request(name,'/api/rbac/grants');assert.equal(r.status,200);assert.equal(r.body.can_administer,name!=='admin');assert.equal(r.body.writes_available,true);}
  const before=await counts();assert.equal((await change('admin','grant','target',10)).status,403);
  await assert.rejects(portal.execute({operation:'grant',idempotency_key:randomUUID(),person_id:people.target.id,role_code:10,reason:'Direct service unauthorized'},people.admin.id),e=>e.name==='RbacAccessRefused');assert.deepEqual(await counts(),before);
 });
 const grantKey=randomUUID();let original;
 await check('concurrent exact grant is atomic and same existing session immediately gains access',async()=>{
  assert.equal((await request('target','/api/assets')).status,403);const before=await counts();
  const [a,b]=await Promise.all([change('mohan','grant','target',10,grantKey),change('mohan','grant','target',10,grantKey)]);
  assert.equal(a.status,201,JSON.stringify(a));assert.equal(b.status,201);assert.deepEqual(a.body,b.body);original=a.body;
  assert.deepEqual(await counts(),{memberships:before.memberships+1,revoked:before.revoked,audits:before.audits+1,receipts:before.receipts+1});
  assert.equal((await request('target','/api/assets')).status,200);assert.ok((await request('target','/auth/whoami')).body.roles.includes(10));
  const row=(await owner.query('SELECT * FROM audit_event WHERE event_id=$1',[original.audit_event_id])).rows[0];assert.equal(row.actor_person_id,people.mohan.id);assert.equal(row.actor_kind_code,10);assert.equal(row.action_code,110);assert.equal(row.recorded_at.toISOString(),new Date(original.granted_at).toISOString());
 });
 await check('duplicate state, changed payload and other named actor replay refuse without writes',async()=>{
  const before=await counts();assert.equal((await change('mohan','grant','target',10)).status,409);assert.equal((await change('mohan','grant','target',10,grantKey,'Changed')).status,409);assert.equal((await change('ItOpsLead','grant','target',10,grantKey)).status,409);assert.deepEqual(await counts(),before);
 });
 await check('invalid role and inactive target grant refuse; explicit revoke immediately removes access',async()=>{
  assert.equal((await change('mohan','grant','target',999)).status,400);assert.equal((await change('mohan','grant','inactive',10)).status,422);
  const r=await change('ItOpsLead','revoke','target',10);assert.equal(r.status,201,JSON.stringify(r));assert.equal((await request('target','/api/assets')).status,403);
  assert.deepEqual((await request('target','/auth/whoami')).body.roles,[]);assert.equal((await owner.query('SELECT action_code FROM audit_event WHERE event_id=$1',[r.body.audit_event_id])).rows[0].action_code,510);
  assert.equal((await change('ItOpsLead','revoke','target',10)).status,409);
 });
 await check('regrant preserves old grant history; inactive employee access can be cleaned up',async()=>{
  assert.equal((await change('mohan','grant','target',10)).status,201);
  const rows=(await owner.query('SELECT * FROM auth_role_member WHERE person_id=$1 AND role_code=10 ORDER BY granted_at',[people.target.id])).rows;
  assert.equal(rows.length,2);assert.ok(rows[0].revoked_at);assert.equal(rows[1].revoked_at,null);
  await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1",[people.target.id]);assert.equal((await change('ItOpsLead','revoke','target',10)).status,201);
  await owner.query("UPDATE people_employee SET status='active' WHERE person_id=$1",[people.target.id]);
 });
 await check('audit failure rolls back membership and receipt; app cannot directly alter membership',async()=>{
  await owner.query("CREATE FUNCTION itam.rehearsal_rbac_audit_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action_code IN(110,510) THEN RAISE EXCEPTION 'synthetic audit failure'; END IF; RETURN NEW; END $$");
  await owner.query('CREATE TRIGGER rehearsal_rbac_audit_fail BEFORE INSERT ON itam.audit_event FOR EACH ROW EXECUTE FUNCTION itam.rehearsal_rbac_audit_fail()');
  const before=await counts();try{assert.equal((await change('mohan','grant','target',40)).status,500);assert.deepEqual(await counts(),before);}finally{await owner.query('DROP TRIGGER rehearsal_rbac_audit_fail ON itam.audit_event');}
  await assert.rejects(db.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,40)',[people.target.id]),e=>e.code==='42501');
  await assert.rejects(db.query('UPDATE auth_role_member SET revoked_at=NULL WHERE person_id=$1',[people.target.id]),e=>e.code==='42501');
  await assert.rejects(owner.query("UPDATE rbac_operation SET request_payload='{}'"),/append-only/);
 });
 await check('stale HR and ambiguous named email never authorize a command',async()=>{
  const before=await counts();await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
  await assert.rejects(portal.execute({operation:'grant',idempotency_key:randomUUID(),person_id:people.target.id,role_code:40,reason:'Stale'},people.mohan.id),e=>e.name==='RbacAccessRefused');
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
  await owner.query('UPDATE people_employee SET company_email=$1 WHERE person_id=$2',[people.mohan.email,people.inactive.id]);
  await assert.rejects(portal.execute({operation:'grant',idempotency_key:randomUUID(),person_id:people.target.id,role_code:40,reason:'Ambiguous'},people.mohan.id),e=>e.name==='RbacAccessRefused');
  await owner.query('UPDATE people_employee SET company_email=$1 WHERE person_id=$2',[people.inactive.email,people.inactive.id]);assert.deepEqual(await counts(),before);
 });
 if(browser)await check('built browser searches a person, grants Leadership, records receipt and revokes; generic Admin has no write actions',async()=>{
  const context=await browser.newContext({extraHTTPHeaders:{cookie:`__Host-itam-session=${people.mohan.token}`}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.locator('[data-ui-nav-item="rbac-and-roles"]').click();
  await page.getByRole('button',{name:'Grant a role',exact:true}).click();
  await page.getByLabel('Search employee',{exact:true}).fill(people.target.email);
  await page.getByRole('button',{name:'Find employee',exact:true}).click();
  await page.locator('#app-s44-f-person_id').selectOption(people.target.id);
  await page.locator('#app-s44-f-role_code').selectOption('60');
  await page.locator('#app-s44-f-reason').fill('Synthetic browser grant verification');
  await page.getByRole('button',{name:'Grant role',exact:true}).click();
  await page.getByRole('button',{name:'Reload grants',exact:true}).waitFor();
  assert.ok((await request('target','/auth/whoami')).body.roles.includes(60));
  await page.getByRole('button',{name:'Reload grants',exact:true}).click();
  await page.locator('tr').filter({hasText:people.target.id}).filter({hasText:'60 · Leadership'}).getByRole('button',{name:/Open grant/}).click();
  await page.getByRole('button',{name:'Revoke this role',exact:true}).click();
  await page.locator('#app-s44-f-reason').fill('Synthetic browser revoke verification');
  await page.getByRole('button',{name:'Revoke role',exact:true}).click();
  await page.getByRole('button',{name:'Reload grants',exact:true}).waitFor();
  assert.ok(!(await request('target','/auth/whoami')).body.roles.includes(60));assert.deepEqual(errors,[]);await context.close();
  const readContext=await browser.newContext({extraHTTPHeaders:{cookie:`__Host-itam-session=${people.admin.token}`}}),readPage=await readContext.newPage();
  await readPage.goto(origin);await readPage.locator('[data-ui-nav-item="rbac-and-roles"]').click();
  await readPage.getByText('Read-only access.',{exact:false}).waitFor();assert.equal(await readPage.getByRole('button',{name:'Grant a role',exact:true}).count(),0);await readContext.close();
 });
 await check('revoking named actor Admin access blocks even an exact earlier replay',async()=>{
  assert.equal((await change('ItOpsLead','revoke','mohan',70)).status,201);const before=await counts();assert.equal((await change('mohan','grant','target',10,grantKey)).status,403);
  await assert.rejects(portal.execute({operation:'grant',idempotency_key:grantKey,person_id:people.target.id,role_code:10,reason:'Synthetic access review'},people.mohan.id),e=>e.name==='RbacAccessRefused');assert.deepEqual(await counts(),before);
 });
 console.log(JSON.stringify({result:'PASS',checks:results.length,results,external_google_login:'UNRUN — synthetic session issuance only'}));
}catch(error){console.error(JSON.stringify({result:'FAIL',stage,error:error.message,code:error.code,results}));process.exitCode=1;}
finally{if(browser)await browser.close();if(app)await app.close();await owner.end();await pool.end();}
