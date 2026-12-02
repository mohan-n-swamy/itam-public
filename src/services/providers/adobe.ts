import type { AdobeAdapter } from '../licence-engine.js';
import { object, outcome, pending, ProviderFailure, ProviderHttp, required, segment, strings, type ProviderResult } from './provider-http.js';

type AdobeUser = Readonly<{ id: string; email: string; domain: string; type: 'adobeID' | 'enterpriseID' | 'federatedID' }>;
type AdobeProduct = Readonly<{ profileId: number; productName: string }>;
export class AdobeProvider implements AdobeAdapter {
  constructor(private readonly http: ProviderHttp, private readonly orgId: string, private readonly apiKey: string,
    private readonly users: ReadonlyMap<string, AdobeUser>, private readonly products: ReadonlyMap<string, AdobeProduct>,
    private readonly now: () => Date = () => new Date()) {}

  private async profiles(): Promise<Record<string, unknown>[]> {
    const groups: Record<string, unknown>[] = [];
    // Bounded traversal: never treat a partial catalogue as absence.
    for (let page = 0; page < 100; page++) {
      const response = await this.http.request(`https://usermanagement.adobe.io/v2/usermanagement/groups/${segment(this.orgId)}/${page}`, 'GET', undefined, {'x-api-key': required(this.apiKey)});
      const body = object(response.body);
      if (response.status !== 200 || body.result !== 'success' || !Array.isArray(body.groups) || typeof body.lastPage !== 'boolean') pending('PROFILE_CATALOGUE_UNVERIFIED');
      groups.push(...body.groups.map(object));
      if (body.lastPage) return groups;
    }
    return pending('PROFILE_CATALOGUE_LIMIT');
  }

  private change(key: string, product: string, person: string, assign: boolean): Promise<ProviderResult> {
    return outcome(key, async () => {
      const user = this.users.get(person);
      const mapping = this.products.get(product);
      if (!user || !mapping) throw new ProviderFailure('MAPPING_REQUIRED');
      if (!['adobeID', 'enterpriseID', 'federatedID'].includes(user.type)) throw new ProviderFailure('IDENTITY_TYPE_UNSUPPORTED');
      // Adobe's read selector and action selector differ. Bind both to the mapped type.
      const lookupDomain = user.type === 'adobeID' ? 'AdobeID' : required(user.domain);
      const groups = await this.profiles();
      const profiles = groups.filter(v => v.type === 'PRODUCT_PROFILE' && v.groupId === mapping.profileId && v.productName === mapping.productName);
      if (profiles.length !== 1) throw new ProviderFailure('PROFILE_MAPPING_NOT_VERIFIED');
      const profile = required(profiles[0].groupName);
      const headers = {'x-api-key': required(this.apiKey)};
      const read = async (): Promise<boolean> => {
        const response = await this.http.request(`https://usermanagement.adobe.io/v2/usermanagement/organizations/${segment(this.orgId)}/users/${segment(user.email)}?domain=${segment(lookupDomain)}`, 'GET', undefined, headers);
        const body = object(response.body);
        const observed = object(body.user);
        if (response.status !== 200 || body.result !== 'success' || observed.id !== user.id || observed.type !== user.type ||
            observed.email !== user.email || observed.domain !== user.domain || observed.status !== 'active') throw new ProviderFailure('IDENTITY_NOT_VERIFIED');
        const memberships = strings(observed.groups ?? []);
        // UMAPI does not establish a complete inherited entitlement graph. Fail closed
        // for other memberships rather than claiming removal of effective access.
        if (!assign && memberships.some(name => name !== profile)) pending('OTHER_MEMBERSHIPS_REQUIRE_RECLAIM_REVIEW');
        return memberships.includes(profile);
      };
      if (await read() !== assign) {
        if (!assign) return pending('ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE');
        const response = await this.http.request(`https://usermanagement.adobe.io/v2/usermanagement/action/${segment(this.orgId)}`, 'POST', [
          {user: user.email, domain: user.domain, useAdobeID: user.type === 'adobeID', requestID: key, do: [{add: {group: [profile]}}]},
        ], headers);
        const body = object(response.body);
        if (response.status !== 200 || body.result !== 'success' || body.completed !== 1 || body.notCompleted !== 0 ||
            (body.completedInTestMode !== undefined && body.completedInTestMode !== 0) ||
            (body.errors !== undefined && (!Array.isArray(body.errors) || body.errors.length !== 0))) pending('ADOBE_ACTION_NOT_CONFIRMED');
        if (!(await read())) pending('PROFILE_MEMBERSHIP_NOT_CONVERGED');
      }
      if (!assign) return pending('ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE');
      return `${this.orgId}/${user.id}/${mapping.profileId}`;
    }, this.now).then(result => result.status === 'verified' ? {...result, verified_tenant_id: this.orgId} : result);
  }
  assignSeat(key: string, product: string, person: string) { return this.change(key, product, person, true); }
  reclaimSeat(key: string, product: string, person: string) { return this.change(key, product, person, false); }
  async isAutoAssignmentOn(): Promise<boolean> { return pending('ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE'); }
}
