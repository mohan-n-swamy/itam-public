import {createDbHandle} from '../db/pool.js';
import {createProviderAssignmentStore} from '../db/adapters/provider-assignment-sql.js';
import {readApprovedSoftwareBinding} from '../services/software-request-binding.js';
import {passFailed,resolveProviderRuntime,runDueAssignments} from './provider-assignment-runtime.js';
import {createProviderReclaimStore} from '../db/adapters/provider-reclaim-sql.js';
import {runDueReclaims} from './provider-reclaim-runtime.js';
async function main(){
 if(process.argv.length>2)throw Error('Use provider-assignment-run with no arguments');
 // Gate, then credentials, then the database: a disabled or unconfigured worker opens nothing.
 const tokens=await resolveProviderRuntime(process.env);
 if(!tokens){console.log('Provider assignment worker disabled');return;}
 const db=createDbHandle(process.env.DATABASE_URL);
 try{const summary=await runDueAssignments(createProviderAssignmentStore(db,readApprovedSoftwareBinding),tokens,fetch);
  console.log(JSON.stringify(summary));if(passFailed(summary))process.exitCode=1;
  // C71: reclaims after assignments, under the same gate and credentials.
  const reclaims=await runDueReclaims(createProviderReclaimStore(db),tokens,fetch);
  console.log(JSON.stringify({reclaims}));if(passFailed(reclaims))process.exitCode=1;}
 finally{await db.end();}
}
main().catch((error:unknown)=>{
 // Message only: provider and PostgreSQL errors may carry tenant identifiers or row values.
 console.error(`Provider assignment worker refused or failed (${error instanceof Error?error.message:'unknown cause'}); inspect durable attempt history and configuration.`);process.exitCode=1;});
