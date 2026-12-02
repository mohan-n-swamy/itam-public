import {createDbHandle} from '../db/pool.js';
import {countSlackReachability,createReachabilityStore,resolveSlackReachabilityRuntime} from './slack-reachability-runtime.js';
async function main(){
 if(process.argv.length>2)throw Error('Use slack-reachability-run with no arguments');
 // Gate, then token, then the database: a disabled or unconfigured job opens nothing and calls nothing.
 const token=resolveSlackReachabilityRuntime(process.env);
 if(!token){console.log('Slack reachability count disabled');return;}
 const db=createDbHandle(process.env.DATABASE_URL);
 try{const result=await countSlackReachability(createReachabilityStore(db),token,fetch);
  console.log(JSON.stringify(result));if(result.outcome!=='counted')process.exitCode=1;}
 finally{await db.end();}
}
// Fixed text only: Slack and PostgreSQL errors may carry member or employee values.
main().catch(()=>{console.error('Slack reachability count refused or failed; inspect the gate, token scopes (users:read, users:read.email) and database configuration.');process.exitCode=1;});
