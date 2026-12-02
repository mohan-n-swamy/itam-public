import {createDbHandle} from '../db/pool.js';
import {createVendorReconcileStore} from '../services/vendor-reconcile.js';
import {resolveProviderRuntime} from './provider-assignment-runtime.js';
import {reconcileFailed,runVendorReconcile} from './provider-reconcile-runtime.js';
// C75: read-only towards vendors, behind the same disabled-by-default gate and credentials as the assignment worker.
// No schedule is installed for this entrypoint; an operator runs it.
async function main(){
 if(process.argv.length>2)throw Error('Use provider-reconcile-run with no arguments');
 // Gate, then credentials, then the database: a disabled or unconfigured pass opens nothing.
 const tokens=await resolveProviderRuntime(process.env);
 if(!tokens){console.log('Provider reconcile pass disabled');return;}
 const db=createDbHandle(process.env.DATABASE_URL);
 try{const summary=await runVendorReconcile(createVendorReconcileStore(db),tokens,fetch);
  console.log(JSON.stringify(summary));if(reconcileFailed(summary))process.exitCode=1;}
 finally{await db.end();}
}
main().catch((error:unknown)=>{
 // Message only: provider and PostgreSQL errors may carry tenant identifiers or row values.
 console.error(`Provider reconcile pass refused or failed (${error instanceof Error?error.message:'unknown cause'}); inspect the configuration and the drift history.`);process.exitCode=1;});
