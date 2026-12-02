import type { MicrosoftAdapter } from '../licence-engine.js';
import { object, outcome, pending, ProviderFailure, ProviderHttp, required, segment, strings, type ProviderResult } from './provider-http.js';

type GraphProduct = Readonly<{ skuId: string; disabledPlans: readonly string[] }>;
export class MicrosoftGraphProvider implements MicrosoftAdapter {
  constructor(private readonly http: ProviderHttp,
    private readonly users: ReadonlyMap<string, string>,
    private readonly products: ReadonlyMap<string, GraphProduct>,
    private readonly now: () => Date = () => new Date(),
    private readonly tenantId?: string) {}

  /** Application permission: Organization.Read.All. Observe the authenticated tenant before any user mutation and before
   * any capacity read: SKU GUIDs are the same in every tenant, so a caller-provided URL or SKU alone is no proof. GET only. */
  private async verifiedTenant(): Promise<string> {
      const tenant = required(this.tenantId);
      const organization = await this.http.request('https://graph.microsoft.com/v1.0/organization?$select=id');
      const organizationBody = object(organization.body);
      if (organization.status !== 200 || !Array.isArray(organizationBody.value) ||
          organizationBody.value.length !== 1 || object(organizationBody.value[0]).id !== tenant ||
          organizationBody['@odata.nextLink']) throw new ProviderFailure('TENANT_NOT_VERIFIED');
      return tenant;
  }
  /** The verified tenant and the one licence reader, shared by the mutating path and the C75 observation. GET only. */
  private async reader(product: string, person: string, assign: boolean) {
      await this.verifiedTenant();
      const id = required(this.users.get(person));
      const mapping = this.products.get(product);
      if (!mapping) throw new ProviderFailure('PRODUCT_NOT_MAPPED');
      required(mapping.skuId);
      const disabled = [...mapping.disabledPlans].sort();
      const read = async (): Promise<boolean> => {
        const response = await this.http.request(`https://graph.microsoft.com/v1.0/users/${segment(id)}?$select=id,usageLocation,assignedLicenses,licenseAssignmentStates`);
        const user = object(response.body);
        if (response.status !== 200 || user.id !== id) throw new ProviderFailure('IDENTITY_NOT_VERIFIED');
        if (assign && (typeof user.usageLocation !== 'string' || !/^[A-Z]{2}$/.test(user.usageLocation))) throw new ProviderFailure('USAGE_LOCATION_REQUIRED');
        if (!Array.isArray(user.assignedLicenses) || !Array.isArray(user.licenseAssignmentStates)) pending('LICENCE_READBACK_INCOMPLETE');
        const licences = user.assignedLicenses.map(object).filter(v => v.skuId === mapping.skuId);
        const states = user.licenseAssignmentStates.map(object).filter(v => v.skuId === mapping.skuId);
        if (states.some(v => v.assignedByGroup !== null)) throw new ProviderFailure('INHERITED_ASSIGNMENT_REQUIRES_OWNER');
        if (!licences.length && !states.length) return false;
        if (licences.length !== 1 || states.length !== 1 || states[0].state !== 'Active' ||
            (states[0].error !== null && states[0].error !== 'None')) pending('LICENCE_STATE_NOT_VERIFIED');
        if (assign && (JSON.stringify(strings(licences[0].disabledPlans).sort()) !== JSON.stringify(disabled) ||
            JSON.stringify(strings(states[0].disabledPlans).sort()) !== JSON.stringify(disabled))) throw new ProviderFailure('EXISTING_PLAN_CONFIGURATION_DIFFERS');
        return true;
      };
      return { id, mapping, disabled, read };
  }
  /** C75: read-only. A group-inherited licence is present at the vendor, so it is its own outcome and never drift.
   * An incomplete or unverifiable read throws; the caller files nothing from it. */
  async observeSeat(product: string, person: string): Promise<'present' | 'absent' | 'inherited'> {
    try { return await (await this.reader(product, person, false)).read() ? 'present' : 'absent'; }
    catch (error) {
      if (error instanceof ProviderFailure && error.code === 'INHERITED_ASSIGNMENT_REQUIRES_OWNER') return 'inherited';
      throw error;
    }
  }

  private change(key: string, product: string, person: string, assign: boolean): Promise<ProviderResult> {
    return outcome(key, async () => {
      const { id, mapping, disabled, read } = await this.reader(product, person, assign);
      if (await read() !== assign) {
        const response = await this.http.request(`https://graph.microsoft.com/v1.0/users/${segment(id)}/assignLicense`, 'POST', {
          addLicenses: assign ? [{ skuId: mapping.skuId, disabledPlans: disabled }] : [],
          removeLicenses: assign ? [] : [mapping.skuId],
        });
        if (response.status !== 200) pending('LICENCE_MUTATION_NOT_CONFIRMED');
        if (await read() !== assign) pending('LICENCE_NOT_CONVERGED');
      }
      return `${id}/${mapping.skuId}`;
    }, this.now).then(result => result.status === 'verified' ? {...result, verified_tenant_id: this.tenantId!} : result);
  }
  assignSeat(key: string, product: string, person: string) { return this.change(key, product, person, true); }
  reclaimSeat(key: string, product: string, person: string) { return this.change(key, product, person, false); }

  async getVendorReportedFreeSeatCount(product: string): Promise<number> {
    const mapping = this.products.get(product);
    if (!mapping) throw new ProviderFailure('PRODUCT_NOT_MAPPED');
    await this.verifiedTenant();
    const response = await this.http.request('https://graph.microsoft.com/v1.0/subscribedSkus');
    const body = object(response.body);
    if (response.status !== 200 || !Array.isArray(body.value) || body['@odata.nextLink']) pending('CAPACITY_READ_INCOMPLETE');
    const rows = body.value.map(object).filter(v => v.skuId === mapping.skuId);
    if (rows.length !== 1 || rows[0].capabilityStatus !== 'Enabled' || rows[0].appliesTo !== 'User') pending('CAPACITY_UNAVAILABLE');
    const prepaid = object(rows[0].prepaidUnits).enabled;
    const consumed = rows[0].consumedUnits;
    if (typeof prepaid !== 'number' || typeof consumed !== 'number' || !Number.isSafeInteger(prepaid) ||
        !Number.isSafeInteger(consumed) || prepaid < 0 || consumed < 0) pending('CAPACITY_INVALID');
    // Reconciliation observation only; never feeds local event-derived pool arithmetic.
    return Math.max(0, prepaid - consumed);
  }
}
