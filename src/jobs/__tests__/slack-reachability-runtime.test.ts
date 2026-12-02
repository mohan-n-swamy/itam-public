import { describe,it,expect,vi } from 'vitest';
import { countSlackReachability,createReachabilityStore,resolveSlackReachabilityRuntime } from '../slack-reachability-runtime.js';

const token='xoxb-EXAMPLE-REDACTED-TOKEN';
const member=(id:string,email:string|undefined,extra:Record<string,unknown>={})=>({id,name:`synthetic-name-${id}`,profile:email===undefined?{}:{email},...extra});
const page=(members:unknown[],next=''):Response=>new Response(JSON.stringify({ok:true,members,response_metadata:{next_cursor:next}}),{status:200});
const store=(emails:readonly (string|null)[]|null)=>({activeEmails:vi.fn().mockResolvedValue(emails)});
const transport=(...responses:Response[])=>{const http=vi.fn();for(const response of responses)http.mockResolvedValueOnce(response);return http;};

describe('reachability gate',()=>{
  it('is disabled unless the existing notification gate is exactly true',()=>{
    for(const value of [undefined,'false','TRUE','1',''])expect(resolveSlackReachabilityRuntime({ITAM_REQUEST_NOTIFICATIONS_ENABLED:value,ITAM_SLACK_BOT_TOKEN:token})).toBeNull();
  });
  it('enabled without a bot token refuses instead of running',()=>{
    for(const value of [undefined,'',' \n'])expect(()=>resolveSlackReachabilityRuntime({ITAM_REQUEST_NOTIFICATIONS_ENABLED:'true',ITAM_SLACK_BOT_TOKEN:value})).toThrow('Notification configuration incomplete');
    expect(resolveSlackReachabilityRuntime({ITAM_REQUEST_NOTIFICATIONS_ENABLED:'true',ITAM_SLACK_BOT_TOKEN:` ${token}\n`})).toBe(token);
  });
});
describe('one reconciliation pass',()=>{
  it('pages the member list by cursor and prints counts only',async()=>{
    const http=transport(
      page([member('U1','A.One@Example.invalid'),member('U2','shared@example.invalid'),member('U3','gone@example.invalid',{deleted:true}),
        member('B1','bot@example.invalid',{is_bot:true}),member('USLACKBOT','slackbot@example.invalid')],'cursor=2'),
      page([member('U4',undefined),member('U5','guest@example.invalid',{is_restricted:true}),member('U6','outsider@example.invalid')]));
    // Two active people share one address: both count as people, matched or not.
    const result=await countSlackReachability(store(['a.one@example.invalid','shared@example.invalid','shared@example.invalid','gone@example.invalid','guest@example.invalid','lab@example.invalid',null]),token,http);
    expect(result).toEqual({outcome:'counted',slack_pages:2,slack_members:5,slack_members_without_email:1,active_employees:7,active_without_email:1,
      matched:4,unmatched_active:3,slack_not_active_employee:1});
    expect(http).toHaveBeenCalledTimes(2);
    expect(http.mock.calls[0]![0]).toBe('https://slack.com/api/users.list?limit=200');
    expect(http.mock.calls[1]![0]).toBe('https://slack.com/api/users.list?limit=200&cursor=cursor%3D2');
    expect(http.mock.calls[0]![1]).toMatchObject({method:'GET',headers:{Authorization:`Bearer ${token}`},redirect:'error'});
    expect(JSON.stringify(result)).not.toMatch(/@|synthetic|xoxb|U\d/);
  });
  it('refuses a stale employee feed before any Slack call',async()=>{
    const http=transport();
    expect(await countSlackReachability(store(null),token,http)).toEqual({outcome:'refused',reason:'employee_feed_stale',slack_pages:0,slack_error:null});
    expect(http).not.toHaveBeenCalled();
  });
  it('refuses a rate limit on any page rather than reporting a partial count',async()=>{
    const http=transport(page([member('U1','a@example.invalid')],'next'),new Response('',{status:429,headers:{'retry-after':'30'}}));
    expect(await countSlackReachability(store(['a@example.invalid']),token,http)).toEqual({outcome:'refused',reason:'slack_rate_limited',slack_pages:1,slack_error:null});
  });
  it('refuses a rejected or malformed list, echoing only a well-formed Slack error code',async()=>{
    const reject=(error:unknown)=>new Response(JSON.stringify({ok:false,error}),{status:200});
    expect(await countSlackReachability(store([]),token,transport(reject('missing_scope')))).toMatchObject({reason:'slack_list_rejected',slack_error:'missing_scope'});
    expect(await countSlackReachability(store([]),token,transport(reject(`bad ${token} a@example.invalid`)))).toEqual({outcome:'refused',reason:'slack_list_rejected',slack_pages:0,slack_error:null});
    expect(await countSlackReachability(store([]),token,transport(new Response('{"ok":true}',{status:200})))).toMatchObject({reason:'slack_list_malformed'});
    expect(await countSlackReachability(store([]),token,transport(new Response('{"ok":true,"members":[],"response_metadata":{"next_cursor":7}}',{status:200})))).toMatchObject({reason:'slack_list_malformed'});
  });
  it('refuses a token without the email scope instead of inventing a total gap',async()=>{
    expect(await countSlackReachability(store(['a@example.invalid']),token,transport(page([member('U1',undefined),member('U2','')]))))
      .toEqual({outcome:'refused',reason:'slack_email_scope_missing',slack_pages:1,slack_error:null});
  });
  it('refuses a list with no countable member instead of reporting every active employee as the gap',async()=>{
    // Positive control: the same active list with one countable member is a count.
    expect(await countSlackReachability(store(['a@example.invalid']),token,transport(page([member('U1','a@example.invalid')])))).toMatchObject({outcome:'counted',matched:1,unmatched_active:0});
    for(const members of [[],[member('U1','a@example.invalid',{deleted:true}),member('B1','bot@example.invalid',{is_bot:true}),member('USLACKBOT','s@example.invalid')]])
      expect(await countSlackReachability(store(['a@example.invalid']),token,transport(page(members))))
        .toEqual({outcome:'refused',reason:'slack_no_countable_members',slack_pages:1,slack_error:null});
  });
  it('stops a cursor that never ends',async()=>{
    const http=vi.fn().mockImplementation(async()=>page([],'again'));
    expect(await countSlackReachability(store([]),token,http)).toMatchObject({reason:'slack_page_limit_exceeded',slack_pages:500});
    expect(http).toHaveBeenCalledTimes(500);
  });
});
describe('store',()=>{
  it('reads inside one read-only transaction and returns null when the feed is not fresh',async()=>{
    const query=vi.fn().mockResolvedValueOnce({rows:[]}).mockResolvedValueOnce({rows:[]});
    expect(await createReachabilityStore({transaction:fn=>fn({query})}).activeEmails()).toBeNull();
    expect(query.mock.calls.map(call=>String(call[0]).split(' WHERE')[0])).toEqual(['SET TRANSACTION READ ONLY','SELECT 1 FROM itam.sync_state']);
  });
});
