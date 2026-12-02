import { describe, expect, it, vi } from 'vitest';
import { ProviderHttp, type ProviderTransport } from '../providers/provider-http.js';
import { GoogleWorkspaceProvider } from '../providers/google-workspace.js';
import { MicrosoftGraphProvider } from '../providers/microsoft-graph.js';
import { AdobeProvider } from '../providers/adobe.js';

const now = () => new Date('2026-09-19T12:00:00Z');
const origins = ['https://admin.googleapis.com', 'https://licensing.googleapis.com', 'https://graph.microsoft.com', 'https://usermanagement.adobe.io'];
const json = (body: unknown, status = 200, headers?: HeadersInit) => new Response(JSON.stringify(body), {status, headers});
function fixture(responses: Array<Response | Error | (() => Promise<Response>)>, timeout = 1000, maxBytes = 1048576) {
  const transport = vi.fn<ProviderTransport>(async () => {
    const response = responses.shift();
    if (response instanceof Error) throw response;
    if (typeof response === 'function') return response();
    if (!response) throw new Error('Unexpected outbound call');
    return response;
  });
  return { transport, http: new ProviderHttp(transport, async () => 'fixture-secret', origins, timeout, maxBytes, now) };
}
const googleUser = () => json({id: 'google-user', primaryEmail: 'employee@example.test', customerId: 'google-customer', suspended: false});
const googleLicence = () => json({userId: 'employee@example.test', productId: 'google-product', skuId: 'google-sku'});
const absent = () => new Response(null, {status: 404});
function google(http: ProviderHttp) {
  return new GoogleWorkspaceProvider(http, new Map([['person', 'google-user']]), new Map([['product', {productId: 'google-product', skuId: 'google-sku'}]]), now, 'google-customer');
}
function graph(http: ProviderHttp) {
  return new MicrosoftGraphProvider(http, new Map([['person', 'graph-user']]), new Map([['product', {skuId: 'sku-guid', disabledPlans: []}]]), now, 'graph-tenant');
}
const graphUser = (assigned: boolean, state: Record<string, unknown> = {}) => json({id: 'graph-user', usageLocation: 'IN',
  assignedLicenses: assigned ? [{skuId: 'sku-guid', disabledPlans: []}] : [],
  licenseAssignmentStates: assigned ? [{skuId: 'sku-guid', assignedByGroup: null, disabledPlans: [], state: 'Active', error: null, ...state}] : [],
});
function adobe(http: ProviderHttp) {
  return new AdobeProvider(http, 'test@AdobeOrg', 'fixture-api-key',
    new Map([['person', {id: 'adobe-user', email: 'employee@example.test', domain: 'example.test', type: 'enterpriseID'}]]),
    new Map([['product', {profileId: 42, productName: 'Fixture Product'}]]), now);
}
const profiles = () => json({result: 'success', lastPage: true, groups: [{groupId: 42, type: 'PRODUCT_PROFILE', groupName: 'Current Profile Name', productName: 'Fixture Product'}]});
const adobeUser = (groups: string[]) => json({result: 'success', user: {id: 'adobe-user', email: 'employee@example.test', domain: 'example.test', type: 'enterpriseID', status: 'active', groups}});

describe('provider HTTP boundary', () => {
  it('refuses redirect following and never returns an error body or credential', async () => {
    const {http, transport} = fixture([new Response('fixture-secret provider private data', {status: 302, headers: {location: 'https://evil.test'}})]);
    await expect(http.request('https://graph.microsoft.com/v1.0/users')).rejects.toThrow('REDIRECT_REFUSED');
    expect(transport.mock.calls[0][1].redirect).toBe('error');
    expect(transport).toHaveBeenCalledTimes(1);
    await expect(http.request('https://evil.test')).rejects.toThrow('UNTRUSTED_ENDPOINT');
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it.each([401,403])('sanitizes HTTP %s failures', async status => {
    const {http} = fixture([json({error: 'fixture-secret email@example.test'}, status)]);
    await expect(http.request('https://graph.microsoft.com/v1.0/users')).rejects.toThrow(`HTTP_${status}`);
  });
  it('bounds streamed response size without trusting content-length', async () => {
    const {http} = fixture([json({large: 'x'.repeat(100)})], 1000, 20);
    await expect(http.request('https://graph.microsoft.com/v1.0/users')).rejects.toThrow('RESPONSE_TOO_LARGE');
  });
  it('bounds a stalled body and a transport ignoring abort', async () => {
    const stalled = new Response(new ReadableStream({start() { /* deliberately never closes */ }}));
    const first = fixture([stalled], 10);
    await expect(first.http.request('https://graph.microsoft.com/v1.0/users')).rejects.toThrow('PROVIDER_TIMEOUT');
    const second = fixture([() => new Promise(() => undefined)], 10);
    await expect(second.http.request('https://graph.microsoft.com/v1.0/users')).rejects.toThrow('PROVIDER_TIMEOUT');
  });
  it('does not send a request when credential acquisition outlives the deadline', async () => {
    let release!: (value: string) => void;
    const transport = vi.fn<ProviderTransport>();
    const http = new ProviderHttp(transport, () => new Promise(resolve => { release = resolve; }), origins, 10);
    await expect(http.request('https://graph.microsoft.com/v1.0/users')).rejects.toThrow('PROVIDER_TIMEOUT');
    release('late-secret');
    await Promise.resolve();
    expect(transport).not.toHaveBeenCalled();
  });
  it.each(['38', 'Sat, 19 Sep 2026 12:00:38 GMT'])('returns throttle retry metadata without retrying: %s', async retry => {
    const {http, transport} = fixture([json({private: 'secret'}, 429, {'retry-after': retry})]);
    expect(await graph(http).assignSeat('operation', 'product', 'person')).toMatchObject({status: 'pending', last_error: 'HTTP_429', retry_after_seconds: 38});
    expect(transport).toHaveBeenCalledTimes(1);
  });
});

describe('Google Workspace contract fixtures', () => {
  it('assigns current primary email only after identity and absence reads; verifies read-back', async () => {
    const {http, transport} = fixture([googleUser(), absent(), googleLicence(), googleLicence(), googleUser()]);
    expect(await google(http).assignSeat('operation', 'product', 'person')).toMatchObject({status: 'verified', verified_identity: 'google-user/google-product/google-sku', verified_at: now().toISOString()});
    expect(transport.mock.calls.map(v => v[1].method)).toEqual(['GET','GET','POST','GET','GET']);
    expect(JSON.parse(String(transport.mock.calls[2][1].body))).toEqual({userId: 'employee@example.test'});
  });
  it('reclaims and confirms absence; identity must still exist', async () => {
    const {http, transport} = fixture([googleUser(), googleLicence(), json({}), absent(), googleUser()]);
    expect((await google(http).reclaimSeat('operation', 'product', 'person')).status).toBe('verified');
    expect(transport.mock.calls[2][1].method).toBe('DELETE');
  });
  it('does not assume assignment happened after timeout; next invocation reads before considering a write', async () => {
    const {http, transport} = fixture([googleUser(), absent(), () => new Promise(() => undefined), googleUser(), googleLicence(), googleUser()], 10);
    const provider = google(http);
    expect(await provider.assignSeat('same-operation', 'product', 'person')).toMatchObject({status: 'pending', last_error: 'PROVIDER_TIMEOUT'});
    expect((await provider.assignSeat('same-operation', 'product', 'person')).status).toBe('verified');
    expect(transport.mock.calls.filter(v => v[1].method === 'POST')).toHaveLength(1);
  });
  it('revokes only approved token clients and independently verifies their absence', async () => {
    const tokens = (ids: string[]) => json({kind: 'admin#directory#tokenList', items: ids.map(clientId => ({clientId}))});
    const {http, transport} = fixture([googleUser(), tokens(['approved-client', 'unrelated']), json({}), tokens(['unrelated'])]);
    expect((await google(http).revokeThirdPartyTokens('operation', 'person', ['approved-client'])).status).toBe('verified');
    expect(transport.mock.calls.filter(v => v[1].method === 'DELETE').map(v => v[0])).toEqual(['https://admin.googleapis.com/admin/directory/v1/users/google-user/tokens/approved-client']);
  });
  it('does not certify combined downstream SSO or context-free read-back', async () => {
    const {http, transport} = fixture([]);
    expect((await google(http).revokeThirdPartyGrantsAndSso('operation', 'person')).status).toBe('pending');
    expect((await google(http).verifyReadBack('operation')).status).toBe('pending');
    expect(transport).not.toHaveBeenCalled();
  });
  it('does not equate Google sign-out acknowledgement with verified session absence', async () => {
    const {http} = fixture([googleUser(), json({})]);
    expect(await google(http).signOutGoogleSessions('operation', 'person')).toMatchObject({status: 'pending', last_error: 'GOOGLE_SIGNOUT_ACKNOWLEDGED_READBACK_UNAVAILABLE'});
  });
  it('rejects mismatched assignment read-back', async () => {
    const {http} = fixture([googleUser(), json({userId: 'other', productId: 'google-product', skuId: 'google-sku'})]);
    expect((await google(http).assignSeat('operation', 'product', 'person')).status).toBe('pending');
  });
  it('suspends only after resolving identity and verifies the observed state', async () => {
    const {http, transport} = fixture([googleUser(), json({}), json({id: 'google-user', primaryEmail: 'employee@example.test', customerId: 'google-customer', suspended: true})]);
    expect((await google(http).suspendAccount('operation', 'person')).status).toBe('verified');
    expect(transport.mock.calls[1][1].method).toBe('PUT');
    expect(JSON.parse(String(transport.mock.calls[1][1].body))).toEqual({suspended: true});
  });
  it('never interprets forbidden licence read as absence or performs a mutation', async () => {
    const {http, transport} = fixture([googleUser(), json({error: 'sensitive'}, 403)]);
    expect(await google(http).reclaimSeat('operation', 'product', 'person')).toMatchObject({status: 'failed', last_error: 'HTTP_403'});
    expect(transport.mock.calls.every(v => v[1].method === 'GET')).toBe(true);
  });
  it('does not verify tokens when deletion is acknowledged but the grant remains', async () => {
    const tokens = () => json({kind: 'admin#directory#tokenList', items: [{clientId: 'approved'}]});
    const {http} = fixture([googleUser(), tokens(), json({}), tokens()]);
    expect(await google(http).revokeThirdPartyTokens('operation', 'person', ['approved'])).toMatchObject({status: 'pending', last_error: 'TOKENS_NOT_REVOKED'});
  });
});

describe('Microsoft Graph contract fixtures', () => {
  it('assigns and verifies app-only user properties instead of licenseDetails', async () => {
    const {http, transport} = fixture([json({value:[{id:'graph-tenant'}]}), graphUser(false), json({id: 'graph-user'}), graphUser(true)]);
    expect((await graph(http).assignSeat('operation', 'product', 'person')).status).toBe('verified');
    expect(transport.mock.calls.some(v => v[0].includes('licenseDetails'))).toBe(false);
    expect(JSON.parse(String(transport.mock.calls[2][1].body))).toEqual({addLicenses: [{skuId: 'sku-guid', disabledPlans: []}], removeLicenses: []});
  });
  it('reclaims direct assignment and verifies all assignment sources absent', async () => {
    const {http} = fixture([json({value:[{id:'graph-tenant'}]}), graphUser(true), json({id: 'graph-user'}), graphUser(false)]);
    expect((await graph(http).reclaimSeat('operation', 'product', 'person')).status).toBe('verified');
  });
  it('refuses inherited licences before mutation', async () => {
    const {http, transport} = fixture([json({value:[{id:'graph-tenant'}]}), graphUser(true, {assignedByGroup: 'group-id'})]);
    expect(await graph(http).reclaimSeat('operation', 'product', 'person')).toMatchObject({status: 'failed', last_error: 'INHERITED_ASSIGNMENT_REQUIRES_OWNER'});
    expect(transport).toHaveBeenCalledTimes(2);
    expect(transport.mock.calls.every(call => call[1].method === 'GET')).toBe(true);
  });
  it('does not mark disabled/error or missing assignment state verified', async () => {
    const {http} = fixture([json({value:[{id:'graph-tenant'}]}), graphUser(false), json({}), graphUser(true, {state: 'ActiveWithError', error: 'CountViolation'})]);
    expect((await graph(http).assignSeat('operation', 'product', 'person')).status).toBe('pending');
  });
  it('reads capacity for reconciliation and rejects partial catalogue', async () => {
    const org = () => json({value:[{id:'graph-tenant'}]});
    const {http} = fixture([org(), json({value: [{skuId: 'sku-guid', capabilityStatus: 'Enabled', appliesTo: 'User', prepaidUnits: {enabled: 8}, consumedUnits: 3}]}), org(), json({value: [], '@odata.nextLink': 'https://evil.test'})]);
    expect(await graph(http).getVendorReportedFreeSeatCount('product')).toBe(5);
    await expect(graph(http).getVendorReportedFreeSeatCount('product')).rejects.toThrow('CAPACITY_READ_INCOMPLETE');
  });
  it('refuses the capacity read of another tenant before reading its catalogue: SKU GUIDs are the same in every tenant', async () => {
    const {http, transport} = fixture([json({value:[{id:'another-tenant'}]}), json({value: [{skuId: 'sku-guid', capabilityStatus: 'Enabled', appliesTo: 'User', prepaidUnits: {enabled: 8}, consumedUnits: 3}]})]);
    await expect(graph(http).getVendorReportedFreeSeatCount('product')).rejects.toThrow('TENANT_NOT_VERIFIED');
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it('observes a seat read-only: present, absent, inherited; an incomplete read throws', async () => {
    const org = () => json({value:[{id:'graph-tenant'}]});
    const {http, transport} = fixture([org(), graphUser(true), org(), graphUser(false), org(), graphUser(true, {assignedByGroup: 'group-id'}), org(), json({id: 'graph-user'})]);
    expect(await graph(http).observeSeat('product', 'person')).toBe('present');
    expect(await graph(http).observeSeat('product', 'person')).toBe('absent');
    expect(await graph(http).observeSeat('product', 'person')).toBe('inherited');
    await expect(graph(http).observeSeat('product', 'person')).rejects.toThrow('LICENCE_READBACK_INCOMPLETE');
    expect(transport.mock.calls.every(call => call[1].method === 'GET')).toBe(true);
  });
  it('does not overwrite an existing disabled-plan selection', async () => {
    const {http, transport} = fixture([json({value:[{id:'graph-tenant'}]}), graphUser(true, {disabledPlans: ['different-plan']})]);
    expect(await graph(http).assignSeat('operation', 'product', 'person')).toMatchObject({status: 'failed', last_error: 'EXISTING_PLAN_CONFIGURATION_DIFFERS'});
    expect(transport).toHaveBeenCalledTimes(2);
  });
});

describe('provider tenant boundary', () => {
  it('refuses another Google customer before licence mutation', async () => {
    const {http, transport} = fixture([json({id:'google-user',primaryEmail:'employee@example.test',suspended:false,customerId:'different'})]);
    expect(await google(http).assignSeat('operation','product','person')).toMatchObject({status:'failed',last_error:'TENANT_NOT_VERIFIED'});
    expect(transport.mock.calls.map(call => call[1].method)).toEqual(['GET']);
  });
  it('refuses another Graph organization before touching users', async () => {
    const {http, transport} = fixture([json({value:[{id:'different'}]})]);
    expect(await graph(http).assignSeat('operation','product','person')).toMatchObject({status:'failed',last_error:'TENANT_NOT_VERIFIED'});
    expect(transport.mock.calls.map(call => call[0])).toEqual(['https://graph.microsoft.com/v1.0/organization?$select=id']);
  });
  it('refuses missing tenant mapping before outbound access', async () => {
    const {http, transport} = fixture([]);
    const provider = new GoogleWorkspaceProvider(http,new Map([['person','google-user']]),new Map());
    expect((await provider.suspendAccount('operation','person')).status).toBe('failed');
    expect(transport).not.toHaveBeenCalled();
  });
});

describe('Adobe UMAPI contract fixtures', () => {
  it('resolves current profile name and verifies assignment membership', async () => {
    const {http, transport} = fixture([profiles(), adobeUser([]), json({result: 'success', completed: 1, notCompleted: 0, completedInTestMode: 0}), adobeUser(['Current Profile Name'])]);
    expect((await adobe(http).assignSeat('operation', 'product', 'person')).status).toBe('verified');
    expect(JSON.parse(String(transport.mock.calls[2][1].body))[0].do).toEqual([{add: {group: ['Current Profile Name']}}]);
    expect(JSON.parse(String(transport.mock.calls[2][1].body))[0].useAdobeID).toBe(false);
  });
  it('selects the mapped Adobe ID in both lookup and mutation even with a same-name enterprise account', async () => {
    const user = (groups: string[]) => json({result: 'success', user: {id: 'personal-adobe-user', email: 'employee@example.test', domain: 'example.test', type: 'adobeID', status: 'active', groups}});
    const {http, transport} = fixture([profiles(), user([]), json({result: 'success', completed: 1, notCompleted: 0}), user(['Current Profile Name'])]);
    const provider = new AdobeProvider(http, 'test@AdobeOrg', 'fixture-api-key',
      new Map([['person', {id: 'personal-adobe-user', email: 'employee@example.test', domain: 'example.test', type: 'adobeID'}]]),
      new Map([['product', {profileId: 42, productName: 'Fixture Product'}]]), now);
    expect((await provider.assignSeat('operation', 'product', 'person')).status).toBe('verified');
    expect(transport.mock.calls[1][0]).toContain('?domain=AdobeID');
    expect(transport.mock.calls[3][0]).toContain('?domain=AdobeID');
    expect(JSON.parse(String(transport.mock.calls[2][1].body))[0].useAdobeID).toBe(true);
  });
  it('refuses a different returned identity type before mutation', async () => {
    const {http, transport} = fixture([profiles(), json({result: 'success', user: {id: 'adobe-user', email: 'employee@example.test', domain: 'example.test', type: 'adobeID', status: 'active', groups: []}})]);
    expect(await adobe(http).assignSeat('operation', 'product', 'person')).toMatchObject({status: 'failed', last_error: 'IDENTITY_NOT_VERIFIED'});
    expect(transport.mock.calls.every(call => call[1].method === 'GET')).toBe(true);
  });
  it.each(['partial','error'])('does not treat HTTP 200 %s as success or retry the mutation', async result => {
    const {http, transport} = fixture([profiles(), adobeUser([]), json({result, completed: 0, notCompleted: 1, errors: [{message: 'private data'}]})]);
    expect(await adobe(http).assignSeat('operation', 'product', 'person')).toMatchObject({status: 'pending', last_error: 'ADOBE_ACTION_NOT_CONFIRMED'});
    expect(transport).toHaveBeenCalledTimes(3);
  });
  it('traverses profile pagination before writing', async () => {
    const {http, transport} = fixture([json({result: 'success', lastPage: false, groups: []}), profiles(), adobeUser(['Current Profile Name'])]);
    expect((await adobe(http).assignSeat('operation', 'product', 'person')).status).toBe('verified');
    expect(transport.mock.calls[1][0]).toContain('/1');
    expect(transport.mock.calls.every(v => v[1].method === 'GET')).toBe(true);
  });
  it('refuses reclaim until autoassignment observation exists without mutating vendor', async () => {
    const {http, transport} = fixture([profiles(), adobeUser(['Current Profile Name'])]);
    expect(await adobe(http).reclaimSeat('operation', 'product', 'person')).toMatchObject({status: 'pending', last_error: 'ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE'});
    expect(transport.mock.calls.every(v => v[1].method === 'GET')).toBe(true);
    await expect(adobe(http).isAutoAssignmentOn()).rejects.toThrow('ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE');
  });
  it('refuses effective reclaim inference when other memberships remain', async () => {
    const {http} = fixture([profiles(), adobeUser(['Current Profile Name', 'Inherited Access Group'])]);
    expect(await adobe(http).reclaimSeat('operation', 'product', 'person')).toMatchObject({status: 'pending', last_error: 'OTHER_MEMBERSHIPS_REQUIRE_RECLAIM_REVIEW'});
  });
  it('does not verify Adobe testOnly success as real assignment', async () => {
    const {http} = fixture([profiles(), adobeUser([]), json({result: 'success', completed: 0, completedInTestMode: 1, notCompleted: 0})]);
    expect((await adobe(http).assignSeat('operation', 'product', 'person')).status).toBe('pending');
  });
});
