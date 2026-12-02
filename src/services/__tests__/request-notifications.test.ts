import { describe, it, expect, vi } from 'vitest';
import { notificationText, runRequestNotificationBatch, type NotificationItem } from '../request-notifications.js';
import { createRequestSlackTransport } from '../request-slack-transport.js';
import { createRequestNotificationStore } from '../../db/adapters/request-notification-adapter.js';
import type { DbHandle } from '../../db/pool.js';

const item: NotificationItem = { id:'00000000-0000-0000-0000-000000000001', request_id:'00000000-0000-0000-0000-000000000002',request_ref:'REQ-2026-00001',recipient_person_id:'synthetic',purpose:10,attempt:1,email:'synthetic@ops.example.org' };
const reply = (data: unknown,status=200,headers={}) => new Response(JSON.stringify(data),{status,headers});
const httpSequence = (...responses: (Response | Error)[]) => vi.fn(async () => { const next=responses.shift(); if(next instanceof Error) throw next; if(!next) throw new Error('Unexpected external call'); return next; });
const identity = () => reply({ok:true,user:{id:'U_SYNTHETIC'}});
const dm = () => reply({ok:true,channel:{id:'D_SYNTHETIC'}});

describe('durable private request notification contract',()=>{
  it('links to the authenticated request without inventing cost or technical approval',()=>{
    const text=notificationText(item,'https://itam.example.test');
    expect(text).toContain(`https://itam.example.test/?request_id=${item.request_id}`);
    expect(text).toContain('may still be pending');
    expect(()=>notificationText(item,'http://itam.example.test')).toThrow();
    expect(()=>notificationText(item,'https://user:password@itam.example.test')).toThrow();
  });
  it('retains provider receipt and posts only to a private DM',async()=>{
    const http=httpSequence(identity(),dm(),reply({ok:true,channel:'D_SYNTHETIC',ts:'123.456'}));
    const result=await createRequestSlackTransport('test-token',http as typeof fetch).send(item.email,'Synthetic request',item.id);
    expect(result).toEqual({outcome:'sent',channel:'D_SYNTHETIC',ts:'123.456'});
    const options=(http.mock.calls[2] as unknown as [string,RequestInit])[1];
    expect(JSON.parse(options.body as string)).toMatchObject({channel:'D_SYNTHETIC',client_msg_id:item.id,unfurl_links:false});
  });
  it('never falls back to a public channel or posts for an unresolved identity',async()=>{
    const missing=httpSequence(reply({ok:false,error:'users_not_found'}));
    expect((await createRequestSlackTransport('test',missing as typeof fetch).send(item.email,'x',item.id)).outcome).toBe('failed');
    expect(missing).toHaveBeenCalledTimes(1);
    const channel=httpSequence(identity(),reply({ok:true,channel:{id:'C_PUBLIC'}}));
    expect((await createRequestSlackTransport('test',channel as typeof fetch).send(item.email,'x',item.id)).outcome).toBe('failed');
    expect(channel).toHaveBeenCalledTimes(2);
  });
  it('records uncertain outcome after post timeout without retrying',async()=>{
    const http=httpSequence(identity(),dm(),new Error('potential secret-bearing provider error'));
    expect(await createRequestSlackTransport('test',http as typeof fetch).send(item.email,'x',item.id)).toEqual({outcome:'uncertain',error:'slack_send_outcome_unknown'});
    expect(http).toHaveBeenCalledTimes(3);
  });
  it('permits retry only after explicit rate limiting',async()=>{
    const http=httpSequence(identity(),dm(),reply({ok:false},429,{'retry-after':'120'}));
    expect(await createRequestSlackTransport('test',http as typeof fetch).send(item.email,'x',item.id)).toEqual({outcome:'retry',error:'slack_rate_limited',retryAfter:120});
  });
  it('does not mistake server error or malformed success for a known rejection',async()=>{
    for(const response of [reply({ok:false},503),reply({ok:true}),reply(null),reply({ok:false,error:'internal_error'})]) {
      const http=httpSequence(identity(),dm(),response);
      expect((await createRequestSlackTransport('test',http as typeof fetch).send(item.email,'x',item.id)).outcome).toBe('uncertain');
    }
  });
  it('rejects a mismatched Slack email and does not follow redirects',async()=>{
    const http=httpSequence(reply({ok:true,user:{id:'U_OTHER',profile:{email:'other@ops.example.org'}}}));
    expect((await createRequestSlackTransport('test',http as typeof fetch).send(item.email,'x',item.id)).outcome).toBe('failed');
    expect(http).toHaveBeenCalledTimes(1);
    const args=http.mock.calls[0] as unknown as [string,RequestInit];
    expect(args[0]).toContain('users.lookupByEmail?email=');expect(args[1].method).toBe('GET');expect(args[1].redirect).toBe('error');
  });
  it('persists unexpected transport uncertainty and respects bounded batch size',async()=>{
    const claim=vi.fn().mockResolvedValue(item),finish=vi.fn();
    const transport={send:vi.fn().mockRejectedValue(new Error('unknown'))};
    expect(await runRequestNotificationBatch({claim,finish},transport,'https://itam.example.test',1)).toEqual({processed:1});
    expect(finish).toHaveBeenCalledWith(item,{outcome:'uncertain',error:'transport_outcome_unknown'});
    expect(claim).toHaveBeenCalledTimes(1);
  });
  it('validates origin before claiming any work',async()=>{
    const claim=vi.fn(),finish=vi.fn(),send=vi.fn();
    await expect(runRequestNotificationBatch({claim,finish},{send},'https://itam.example.test/?evil=1')).rejects.toThrow();
    expect(claim).not.toHaveBeenCalled();expect(send).not.toHaveBeenCalled();
  });
  it('does not duplicate a claim when the locked selection carried a stale statement snapshot',async()=>{
    let selections=0;
    const query=vi.fn(async(sql:string):Promise<{rows:Record<string,unknown>[];rowCount:number}>=>{
      if(sql.includes('SELECT o.notification_id')) return {rows:[],rowCount:0};
      if(sql.includes('SELECT 1 FROM sync_state')) return {rows:[{fresh:true}],rowCount:1};
      if(sql.includes('SELECT o.*,r.request_ref')) return {rows:selections++===0?[{notification_id:item.id,
        request_id:item.request_id,request_ref:item.request_ref,recipient_person_id:item.recipient_person_id,
        purpose_code:10,prior_attempt:0,active:true,email_unique:true,email:item.email,request_state_code:220}]:[],rowCount:1};
      if(sql.includes('retry_at<=clock_timestamp() AS retry_due')) return {rows:[{state_code:70,attempt_number:1,retry_due:false}],rowCount:1};
      throw new Error('Unexpected mutation after stale selection');
    });
    const db:DbHandle={query,transaction:async fn=>fn({query}),end:async()=>{}};
    expect(await createRequestNotificationStore(db).claim()).toBe(null);
    expect(selections).toBe(2);
    expect(query.mock.calls.some(([sql])=>sql.includes('INSERT INTO request_notification_attempt'))).toBe(false);
  });
});
