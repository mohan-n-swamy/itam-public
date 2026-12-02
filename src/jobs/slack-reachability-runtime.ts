// PRD "reachability gap": reconcile the Slack member list against active employees and report the size of the gap.
// Read-only and counts only: no name, email, Slack id or token ever reaches the result or an error message.
import type {Queryable} from '../db/pool.js';

export type ReachabilityEnv=Readonly<Record<string,string|undefined>>;
export type ReachabilityStore=Readonly<{
 /** Lower-cased company_email (null when absent) of every active person; null when the hrms feed is not fresh. */
 activeEmails():Promise<readonly (string|null)[]|null>;
}>;
export type ReachabilityCounts=Readonly<{outcome:'counted';slack_pages:number;slack_members:number;slack_members_without_email:number;
 active_employees:number;active_without_email:number;matched:number;unmatched_active:number;slack_not_active_employee:number}>;
export type ReachabilityRefusal=Readonly<{outcome:'refused';reason:'employee_feed_stale'|'slack_rate_limited'|'slack_list_rejected'|'slack_list_malformed'
 |'slack_no_countable_members'|'slack_email_scope_missing'|'slack_page_limit_exceeded';slack_pages:number;slack_error:string|null}>;

const PAGE_LIMIT=200,MAX_PAGES=500;
const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};

/** The existing notification gate, exactly 'true'; a disabled job reads no token. Enabled without a token refuses. */
export function resolveSlackReachabilityRuntime(env:ReachabilityEnv):string|null{
 if(env.ITAM_REQUEST_NOTIFICATIONS_ENABLED!=='true')return null;
 const token=env.ITAM_SLACK_BOT_TOKEN?.trim();
 if(!token)throw new Error('Notification configuration incomplete');
 return token;
}

export function createReachabilityStore(db:Readonly<{transaction<T>(fn:(tx:Queryable)=>Promise<T>):Promise<T>}>):ReachabilityStore{
 return {activeEmails:()=>db.transaction(async q=>{
  await q.query('SET TRANSACTION READ ONLY');
  // Same freshness rule as the other HR-dependent readers: a stale active list would be a wrong gap.
  if((await q.query(`SELECT 1 FROM itam.sync_state WHERE source='hrms.employee_master' AND status='ok'
    AND last_synced_at BETWEEN clock_timestamp()-interval '24 hours' AND clock_timestamp()`)).rows.length!==1)return null;
  return (await q.query(`SELECT NULLIF(lower(btrim(company_email)),'') AS email FROM itam.people_employee WHERE status='active'
    AND (date_of_exit IS NULL OR date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)`))
   .rows.map(row=>row.email===null?null:String(row.email));
 })};
}

export async function countSlackReachability(store:ReachabilityStore,token:string,http:typeof fetch):Promise<ReachabilityCounts|ReachabilityRefusal>{
 let pages=0;
 const refuse=(reason:ReachabilityRefusal['reason'],slackError:unknown=null):ReachabilityRefusal=>({outcome:'refused',reason,slack_pages:pages,
  // Slack error codes are a closed snake_case vocabulary; anything else is dropped rather than echoed.
  slack_error:typeof slackError==='string'&&/^[a-z_]{1,64}$/.test(slackError)?slackError:null});
 // Database before network: a stale feed refuses without any Slack call.
 const active=await store.activeEmails();
 if(active===null)return refuse('employee_feed_stale');
 const slack=new Set<string>();
 let members=0,withoutEmail=0,cursor='';
 do{
  if(pages>=MAX_PAGES)return refuse('slack_page_limit_exceeded');
  const response=await http(`https://slack.com/api/users.list?limit=${PAGE_LIMIT}${cursor?`&cursor=${encodeURIComponent(cursor)}`:''}`,
   {method:'GET',headers:{Authorization:`Bearer ${token}`},redirect:'error',signal:AbortSignal.timeout(15_000)});
  // ponytail: a rate limit refuses the whole run; a half-read member list is a wrong number. Rerun later; add Retry-After waiting only if reruns keep failing.
  if(response.status===429)return refuse('slack_rate_limited');
  const body=object(await response.json());
  if(!response.ok||body.ok!==true)return refuse('slack_list_rejected',body.error);
  if(!Array.isArray(body.members))return refuse('slack_list_malformed');
  pages+=1;
  for(const raw of body.members){
   const member=object(raw);
   // Deactivated accounts, bots and Slackbot cannot receive the private notification. Guests can, so they count.
   if(member.deleted===true||member.is_bot===true||member.id==='USLACKBOT')continue;
   members+=1;
   const email=object(member.profile).email;
   if(typeof email==='string'&&email.trim())slack.add(email.trim().toLowerCase());else withoutEmail+=1;
  }
  const next=object(body.response_metadata).next_cursor;
  if(next!==undefined&&typeof next!=='string')return refuse('slack_list_malformed');
  cursor=next??'';
 }while(cursor);
 // An empty list (wrong or empty workspace, or only deactivated accounts and bots) and a token without users:read.email
 // both leave nothing to match against; matched:0 would then be an invented total gap, so neither is a count.
 if(members===0)return refuse('slack_no_countable_members');
 if(withoutEmail===members)return refuse('slack_email_scope_missing');
 const withEmail=active.filter((email):email is string=>email!==null);
 const matched=withEmail.filter(email=>slack.has(email)).length,employeeEmails=new Set(withEmail);
 return {outcome:'counted',slack_pages:pages,slack_members:members,slack_members_without_email:withoutEmail,
  active_employees:active.length,active_without_email:active.length-withEmail.length,matched,unmatched_active:active.length-matched,
  slack_not_active_employee:[...slack].filter(email=>!employeeEmails.has(email)).length};
}
