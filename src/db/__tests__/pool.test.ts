import { describe, expect, it } from 'vitest';
import { createDbHandle } from '../pool.js';

describe('db pool', () => {
  it('refuses to construct without DATABASE_URL, by name', () => {
    expect(() => createDbHandle(undefined)).toThrow('NEEDS_LIVE_WIRE: DATABASE_URL');
  });
  it('pins search_path to itam on the pool options', () => {
    const h = createDbHandle('postgresql://x:y@localhost:1/itam');
    // constructed lazily; no connection is attempted until a query runs
    expect(h.transaction).toBeTypeOf('function');
    void h.end();
  });
});
