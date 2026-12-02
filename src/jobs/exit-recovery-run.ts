import {createDbHandle} from '../db/pool.js';
import {createExitRecovery} from '../services/exit-recovery.js';
async function main(){
 const args=process.argv.slice(2);if(args.some(arg=>arg!=='--apply')||args.length>1)throw Error('Use exit-recovery-run [--apply]; default is dry-run');
 const db=createDbHandle(process.env.DATABASE_URL);
 try{
  const result=await createExitRecovery(db).run({apply:args.includes('--apply')});
  const outcomes:Record<string,number>={},assets:Record<string,number>={},seats:Record<string,number>={};
  for(const event of result.events){outcomes[event.outcome]=(outcomes[event.outcome]??0)+1;for(const asset of event.assets)assets[asset.disposition]=(assets[asset.disposition]??0)+1;for(const seat of event.seats)seats[seat.disposition]=(seats[seat.disposition]??0)+1;}
  console.log(JSON.stringify({mode:result.mode,event_count:result.events.length,remaining_unconsumed:result.remaining_unconsumed,outcomes,assets,seats,deadline_status:result.deadline_status,seat_proposal_status:result.seat_proposal_status,missing_policy:result.missing_policy}));
 }finally{await db.end();}
}
main().catch((error:unknown)=>{
 // Message only: pg puts row values in error.detail, which stays out of the log.
 console.error(`Exit recovery refused or rolled back (${error instanceof Error?error.message:'unknown cause'}); inspect source freshness and durable history.`);process.exitCode=1;});
