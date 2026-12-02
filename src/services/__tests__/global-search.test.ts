import { describe, expect, it } from 'vitest';
import { RequestAccessError } from '../request-workflow.js';
import { globalSearch, type GlobalSearchDb } from '../global-search.js';

function fake(overrides: Partial<GlobalSearchDb> = {}): GlobalSearchDb {
  return {
    findActiveAssetByTag: async () => null,
    findActiveAssetByNormalisedSerial: async () => null,
    findScopedRequestByReference: async () => null,
    ...overrides,
  };
}

describe('globalSearch', () => {
  it('returns exact active asset identifiers, deduping a tag and serial match for the same asset', async () => {
    const result = await globalSearch(fake({
      findActiveAssetByTag: async () => ({ asset_id: 'asset-1' }),
      findActiveAssetByNormalisedSerial: async serial => {
        expect(serial).toBe('ASSET1'); return { asset_id: 'asset-1' };
      },
    }), { person_id: 'it', query: 'asset-1' });
    expect(result).toEqual([{ kind: 'asset', asset_id: 'asset-1' }]);
  });

  it('returns a request only after its existing scoped read authorizes the caller', async () => {
    const result = await globalSearch(fake({
      findScopedRequestByReference: async (reference, person_id) => {
        expect([reference, person_id]).toEqual(['REQ-2026-00001', 'manager']);
        return { request_id: 'request-1' };
      },
    }), { person_id: 'manager', query: 'REQ-2026-00001' });
    expect(result).toEqual([{ kind: 'request', request_id: 'request-1' }]);
  });

  it('does not disclose a request rejected by its existing scope read', async () => {
    const result = await globalSearch(fake({
      findScopedRequestByReference: async () => { throw new RequestAccessError('outside scope'); },
    }), { person_id: 'employee', query: 'TAG-1' });
    expect(result).toEqual([]);
  });

  it('does not turn a source failure into an empty result', async () => {
    await expect(globalSearch(fake({
      findScopedRequestByReference: async () => { throw new Error('database unavailable'); },
    }), { person_id: 'it', query: 'REQ-2026-00001' })).rejects.toThrow('database unavailable');
  });
});
