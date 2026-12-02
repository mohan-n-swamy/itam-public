import type { GoogleWorkspaceAdapter } from '../licence-engine.js';
import { object, outcome, pending, ProviderFailure, ProviderHttp, required, segment, type ProviderResult } from './provider-http.js';

type GoogleProduct = Readonly<{ productId: string; skuId: string }>;
export class GoogleWorkspaceProvider implements GoogleWorkspaceAdapter {
  constructor(private readonly http: ProviderHttp,
    private readonly users: ReadonlyMap<string, string>,
    private readonly products: ReadonlyMap<string, GoogleProduct>,
    private readonly now: () => Date = () => new Date(),
    private readonly customerId?: string) {}

  private async user(person: string): Promise<{id: string; email: string; suspended: boolean}> {
    const customerId = required(this.customerId);
    const id = required(this.users.get(person));
    const response = await this.http.request(`https://admin.googleapis.com/admin/directory/v1/users/${segment(id)}`);
    const user = object(response.body);
    if (response.status !== 200 || user.id !== id || typeof user.suspended !== 'boolean') throw new ProviderFailure('IDENTITY_NOT_VERIFIED');
    if (user.customerId !== customerId) throw new ProviderFailure('TENANT_NOT_VERIFIED');
    return { id, email: required(user.primaryEmail), suspended: user.suspended };
  }

  /** The verified user and the one licence reader, shared by the mutating path and the C75 observation. GET only. */
  private async reader(product: string, person: string) {
      const mapping = this.products.get(product);
      if (!mapping) throw new ProviderFailure('PRODUCT_NOT_MAPPED');
      const user = await this.user(person);
      const base = `https://licensing.googleapis.com/apps/licensing/v1/product/${segment(mapping.productId)}/sku/${segment(mapping.skuId)}/user`;
      const url = `${base}/${segment(user.email)}`;
      const exists = async (): Promise<boolean> => {
        const response = await this.http.request(url);
        if (response.status === 404) return false;
        const value = object(response.body);
        if (response.status !== 200 || value.userId !== user.email || value.productId !== mapping.productId || value.skuId !== mapping.skuId) pending('LICENCE_READBACK_MISMATCH');
        return true;
      };
      return { mapping, user, base, url, exists };
  }
  /** C75: read-only seat presence. A mismatched or unverifiable read throws; the caller files nothing from it. */
  async observeSeat(product: string, person: string): Promise<'present' | 'absent'> {
    return await (await this.reader(product, person)).exists() ? 'present' : 'absent';
  }

  private licence(key: string, product: string, person: string, assign: boolean): Promise<ProviderResult> {
    return outcome(key, async () => {
      const { mapping, user, base, url, exists } = await this.reader(product, person);
      if (assign && user.suspended) throw new ProviderFailure('USER_SUSPENDED');
      if (await exists() !== assign) {
        const mutation = await this.http.request(assign ? base : url, assign ? 'POST' : 'DELETE', assign ? {userId: user.email} : undefined);
        if (mutation.status === 404) pending('LICENCE_MUTATION_NOT_CONFIRMED');
        if (await exists() !== assign) pending('LICENCE_NOT_CONVERGED');
      }
      // Refresh identity to avoid certifying an email mapping changed mid-operation.
      if ((await this.user(person)).email !== user.email) pending('IDENTITY_CHANGED');
      return `${user.id}/${mapping.productId}/${mapping.skuId}`;
    }, this.now).then(result => result.status === 'verified' ? {...result, verified_tenant_id: this.customerId!} : result);
  }
  assignSeat(key: string, product: string, person: string) { return this.licence(key, product, person, true); }
  reclaimSeat(key: string, product: string, person: string) { return this.licence(key, product, person, false); }

  suspendAccount(key: string, person: string): Promise<ProviderResult> {
    return outcome(key, async () => {
      const user = await this.user(person);
      if (!user.suspended) await this.http.request(`https://admin.googleapis.com/admin/directory/v1/users/${segment(user.id)}`, 'PUT', {suspended: true});
      if (!(await this.user(person)).suspended) pending('SUSPENSION_NOT_CONVERGED');
      return user.id;
    }, this.now);
  }

  /** OAuth grants only. Caller explicitly supplies approved client IDs; never claims downstream SSO. */
  revokeThirdPartyTokens(key: string, person: string, clientIds: readonly string[]): Promise<ProviderResult> {
    return outcome(key, async () => {
      const user = await this.user(person);
      const targets = new Set(clientIds.map(required));
      if (!targets.size || targets.size > 100) throw new ProviderFailure('INVALID_TOKEN_TARGETS');
      const url = `https://admin.googleapis.com/admin/directory/v1/users/${segment(user.id)}/tokens`;
      const list = async (): Promise<Set<string>> => {
        const response = await this.http.request(url);
        const body = object(response.body);
        if (response.status !== 200 || body.kind !== 'admin#directory#tokenList') pending('TOKEN_LIST_UNVERIFIED');
        const items = body.items ?? [];
        if (!Array.isArray(items)) pending('TOKEN_LIST_UNVERIFIED');
        return new Set(items.map(item => required(object(item).clientId)));
      };
      const before = await list();
      for (const id of targets) if (before.has(id)) await this.http.request(`${url}/${segment(id)}`, 'DELETE');
      const after = await list();
      if ([...targets].some(id => after.has(id))) pending('TOKENS_NOT_REVOKED');
      return user.id;
    }, this.now);
  }
  /** API acknowledges Google sign-out, but supplies no session enumeration/read-back. */
  signOutGoogleSessions(key: string, person: string): Promise<ProviderResult> {
    return outcome(key, async () => {
      const user = await this.user(person);
      await this.http.request(`https://admin.googleapis.com/admin/directory/v1/users/${segment(user.id)}/signOut`, 'POST');
      return pending('GOOGLE_SIGNOUT_ACKNOWLEDGED_READBACK_UNAVAILABLE');
    }, this.now);
  }
  revokeThirdPartyGrantsAndSso(key: string, _person: string): Promise<ProviderResult> {
    return outcome(key, async () => pending('DOWNSTREAM_SSO_VERIFICATION_UNAVAILABLE'), this.now);
  }
  verifyReadBack(key: string): Promise<ProviderResult> {
    return outcome(key, async () => pending('DURABLE_OPERATION_CONTEXT_REQUIRED'), this.now);
  }
}
