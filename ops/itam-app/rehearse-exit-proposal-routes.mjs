import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {isAbsolute} from 'node:path';
import pg from 'pg';
import {createDbHandle} from '../../dist/db/pool.js';
import {createApp} from '../../dist/http/app.js';
const connection=process.argv[2],url=new URL(connection);assert.equal(url.hostname,'localhost');assert.ok([...url.searchParams.keys()].every(key=>key==='host'));if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));assert.match(url.pathname,/^\/itam_rehearsal_exit_recovery\w*$/);
const owner=new pg.Client({connectionString:connection,options:'-c search_path=itam'}),pool=createDbHandle(connection),suffix=randomUUID();
const handle={...pool,transaction:work=>pool.transaction(async tx=>{await tx.query('SET LOCAL ROLE itam_app');return work(tx);})};
const actors=[10,70,60].map(role=>({id:`ORG-TEXT-${role}-${suffix}`,role}));let app;const results=[];
try{
 await owner.connect();await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp(),status='ok' WHERE source='hrms.employee_master'");
 for(const a of actors){await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,company_email,first_name,status) VALUES($1,$1,$2,'Synthetic','active')",[a.id,`${a.id}@ops.example.org`]);await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[a.id,a.role]);}
 const events=[randomUUID(),randomUUID()];for(let i=0;i<2;i++){await owner.query("INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) VALUES($1,$2,'leaver','{\"source\":\"absence\"}', $3::timestamptz)",[events[i],actors[0].id,`2000-01-01 00:00:00.12345${6+i}+00`]);await owner.query("INSERT INTO people_event_consumed(event_id,person_id,event_type,detected_at,consumed_at) SELECT event_id,person_id,event_type,detected_at,clock_timestamp() FROM people_movement_event WHERE event_id=$1",[events[i]]);await owner.query('INSERT INTO people_event_outcome(event_id,outcome_code,recorded_at) VALUES($1,10,clock_timestamp())',[events[i]]);}
 app=createApp(handle,{resolvePerson:async h=>{if(!actors.some(a=>a.id===h))throw Error('no identity');return h;}});
 assert.equal((await app.inject('/api/people/exit-proposals')).statusCode,401);
 for(const a of actors){const r=await app.inject({url:'/api/people/exit-proposals?limit=1',headers:{authorization:a.id}});assert.equal(r.statusCode,a.role===60?403:200);if(a.role===10){const first=r.json();assert.equal(first.proposals[0].event_id,events[0]);assert.equal(first.proposals[0].executable,false);assert.equal(first.proposals[0].deadline,null);assert.equal(first.proposals[0].human_confirmation_required,true);assert.match(first.next_cursor.detected_at,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.123456Z$/);assert.equal((await app.inject({url:`/api/people/exit-proposals?after_detected_at=1&after_event_id=${events[0]}`,headers:{authorization:a.id}})).statusCode,400);const query=new URLSearchParams({limit:'1',after_detected_at:first.next_cursor.detected_at,after_event_id:first.next_cursor.event_id});const next=await app.inject({url:`/api/people/exit-proposals?${query}`,headers:{authorization:a.id}});assert.equal(next.statusCode,200);assert.equal(next.json().proposals[0].event_id,events[1]);}}
 results.push('composed route authenticates, authorizes10/70, denies60 and preserves microsecond pagination');
 assert.equal((await app.inject({method:'POST',url:'/api/people/exit-proposals',headers:{authorization:actors[0].id},payload:{}})).statusCode,404);
 await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");const stale=await app.inject({url:'/api/people/exit-proposals',headers:{authorization:actors[0].id}});assert.equal(stale.statusCode,403);assert.equal(stale.json().proposals,undefined);results.push('no execution endpoint; stale source refuses rather than returning empty success');
 console.log(JSON.stringify({result:'PASS',checks:results.length,results},null,2));
}finally{await app?.close();await owner.end();await pool.end();}
