import { normaliseSerial } from './asset-registry.js';
import { RequestAccessError } from './request-workflow.js';

export type GlobalSearchResult = Readonly<{ kind: 'asset'; asset_id: string } | { kind: 'request'; request_id: string }>;

export type GlobalSearchDb = Readonly<{
  /** Reasserts active HR/feed/role scope in the same statement as the asset read. */
  findActiveAssetByTag(tag: string, person_id: string): Promise<Readonly<{ asset_id: string }> | null>;
  findActiveAssetByNormalisedSerial(serial: string, person_id: string): Promise<Readonly<{ asset_id: string }> | null>;
  findScopedRequestByReference(reference: string, person_id: string): Promise<Readonly<{ request_id: string }> | null>;
}>;

/** Exact shell search only. Its outputs are stable identifiers; detail reads own display and scope. */
export async function globalSearch(
  db: GlobalSearchDb,
  input: Readonly<{ person_id: string; query: string }>,
): Promise<readonly GlobalSearchResult[]> {
  const serial = normaliseSerial(input.query);
  const [tag, serialMatch, request] = await Promise.all([
    db.findActiveAssetByTag(input.query, input.person_id),
    serial !== null ? db.findActiveAssetByNormalisedSerial(serial, input.person_id) : Promise.resolve(null),
    scopedRequest(db, input.query, input.person_id),
  ]);
  const results: GlobalSearchResult[] = [];
  const assetIds = new Set<string>();
  for (const match of [tag, serialMatch]) {
    if (match && !assetIds.has(match.asset_id)) {
      assetIds.add(match.asset_id);
      results.push({ kind: 'asset', asset_id: match.asset_id });
    }
  }
  if (request) results.push({ kind: 'request', request_id: request.request_id });
  return results;
}

async function scopedRequest(db: GlobalSearchDb, reference: string, person_id: string): Promise<Readonly<{ request_id: string }> | null> {
  try {
    return await db.findScopedRequestByReference(reference, person_id);
  } catch (error) {
    if (error instanceof RequestAccessError) return null;
    throw error;
  }
}
