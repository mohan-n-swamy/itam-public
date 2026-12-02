// C75: one read-only pass over recorded API seats. GET only towards a vendor; every write is a drift row through the store.
import { ProviderFailure, ProviderHttp, type ProviderTransport } from '../services/providers/provider-http.js';
import { GoogleWorkspaceProvider } from '../services/providers/google-workspace.js';
import { MicrosoftGraphProvider } from '../services/providers/microsoft-graph.js';
import { tokenSource, type MintCredential } from '../services/providers/provider-token-mint.js';
import type { ReconcileSeat, ReconciledProvider, VendorReconcileStore } from '../services/vendor-reconcile.js';
import { PROVIDERS, type ProviderTokens } from './provider-assignment-runtime.js';

const CREDENTIAL_FAULTS = ['HTTP_401', 'CREDENTIAL_UNAVAILABLE'];
type Source = { token(): Promise<string>; invalidate?(): void };
type Store = Pick<VendorReconcileStore, 'seats' | 'pools' | 'seatObserved' | 'poolObserved'>;
const observe = (http: ProviderHttp, seat: ReconcileSeat) => {
  const target = seat.mapping!.target;
  if (target.provider === 'google_workspace') return new GoogleWorkspaceProvider(http, new Map([[seat.person_id, target.user_id]]),
    new Map([[seat.product_id, { productId: target.product_id, skuId: target.sku_id }]]), () => new Date(), target.tenant_id).observeSeat(seat.product_id, seat.person_id);
  if (target.provider !== 'microsoft_365') throw new ProviderFailure('PRODUCT_NOT_MAPPED');
  return new MicrosoftGraphProvider(http, new Map([[seat.person_id, target.user_id]]),
    new Map([[seat.product_id, { skuId: target.sku_id, disabledPlans: target.disabled_plans }]]), () => new Date(), target.tenant_id).observeSeat(seat.product_id, seat.person_id);
};

/** No sleep, retry loop or schedule. One failed read never ends the pass: it files nothing and is counted, and the
 * caller exits non-zero. A 401 re-mints once per provider per pass, which is safe because nothing here writes to a vendor.
 * ponytail: sequential reads, one tenant check per seat; batch per tenant when a pass takes too long. */
export async function runVendorReconcile(store: Store, tokens: ProviderTokens, transport: ProviderTransport, now: () => Date = () => new Date()) {
  const live: Partial<Record<ReconciledProvider, Source>> = {}, reminted = new Set<string>();
  const summary = { seats: 0, in_reclaim: 0, unmapped: 0, mapping_inconsistent: 0, inherited: 0, skipped_no_credential: 0, failed: 0, pools_read: 0, sku_ambiguous: 0, pool_open_unreadable: 0,
    credential_rejected: [] as string[], reminted: [] as string[], seat_filings: {} as Record<string, number>, pool_filings: {} as Record<string, number> };
  for (const [provider, credential] of Object.entries(tokens) as [ReconciledProvider, string | MintCredential][]) {
    if (!Object.hasOwn(PROVIDERS, provider)) continue;
    if (typeof credential === 'string') { live[provider] = { token: async () => credential }; continue; }
    const source = tokenSource(credential, transport, now);
    try { await source.token(); live[provider] = source; } catch { summary.credential_rejected.push(provider); }
  }
  if (!Object.keys(live).length) return summary;
  /** Null when the read failed; the failure is already counted. */
  const read = async <T>(provider: ReconciledProvider, work: (http: ProviderHttp) => Promise<T>): Promise<T | null> => {
    const source = live[provider];
    if (!source) { summary.skipped_no_credential += 1; return null; }
    const http = new ProviderHttp(transport, () => source.token(), PROVIDERS[provider].origins);
    const code = (error: unknown) => error instanceof ProviderFailure ? error.code : '';
    try {
      try { return await work(http); }
      catch (error) {
        if (code(error) !== 'HTTP_401' || !source.invalidate || reminted.has(provider)) throw error;
        reminted.add(provider); summary.reminted.push(provider); source.invalidate();
        return await work(http);
      }
    } catch (error) {
      if (CREDENTIAL_FAULTS.includes(code(error))) { delete live[provider]; summary.credential_rejected.push(provider); }
      else summary.failed += 1;
      return null;
    }
  };
  const { seats, in_reclaim, mapping_inconsistent } = await store.seats(Object.keys(live));
  summary.seats = seats.length; summary.in_reclaim = in_reclaim; summary.mapping_inconsistent = mapping_inconsistent;
  for (const seat of seats) {
    if (!seat.mapping) { summary.unmapped += 1; continue; }
    const observed = await read(seat.provider, http => observe(http, seat));
    if (observed === null) continue;
    if (observed === 'inherited') { summary.inherited += 1; continue; }
    try { const filing = await store.seatObserved(seat, observed); summary.seat_filings[filing] = (summary.seat_filings[filing] ?? 0) + 1; }
    catch { summary.failed += 1; }
  }
  // Microsoft only: the Google adapter has no free-count read, so no Google pool row is ever filed.
  // The read set is the mapped products and every product with an open pool row, not today's seats. The pool is read only
  // when the product's heads name exactly one tenant and one SKU, and the adapter verifies that tenant before the read:
  // SKU GUIDs are the same in every tenant. An open pool row that cannot be read fails the pass, never silently stays open.
  for (const { product_id: product, open_pool, targets } of live.microsoft_365 ? await store.pools() : []) {
    const [target] = targets;
    if (targets.length !== 1 || !target?.tenant_id || !target.sku_id) {
      if (targets.length) summary.sku_ambiguous += 1;
      if (open_pool) summary.pool_open_unreadable += 1;
      continue;
    }
    const { tenant_id, sku_id } = target;
    const free = await read('microsoft_365', http => new MicrosoftGraphProvider(http, new Map(), new Map([[product, { skuId: sku_id, disabledPlans: [] }]]),
      () => new Date(), tenant_id).getVendorReportedFreeSeatCount(product));
    if (free === null) continue;
    summary.pools_read += 1;
    try { const filing = await store.poolObserved(product, 'microsoft_365', free); summary.pool_filings[filing] = (summary.pool_filings[filing] ?? 0) + 1; }
    catch { summary.failed += 1; }
  }
  return summary;
}
/** A pass that lost a read, a credential, a mapping head, an open pool row's read or the people feed must not look healthy to whoever runs it. */
export const reconcileFailed = (summary: Awaited<ReturnType<typeof runVendorReconcile>>): boolean =>
  summary.failed > 0 || summary.credential_rejected.length > 0 || summary.mapping_inconsistent > 0 || summary.pool_open_unreadable > 0 ||
  (summary.seat_filings.feed_unusable ?? 0) > 0;
