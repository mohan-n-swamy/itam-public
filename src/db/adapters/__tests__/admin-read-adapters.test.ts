import { describe, expect, it } from 'vitest';
import type { DbHandle, Queryable } from '../../pool.js';
import { createCustodyPortalDb } from '../custody-adapters.js';
import { createSponsoredPortalDb, createLocationPortalDb, createConnectionPortalDb } from '../people-place-adapters.js';
import { createRequestPortalDb, createLoanExtensionDb } from '../door-adapters.js';

function handle(roles: number[], email?: string) {
  const calls: { sql: string; values: readonly unknown[] }[] = [];
  const db: DbHandle = {
    query: async (sql: string, values: readonly unknown[] = []) => {
      calls.push({ sql, values });
      const allowed = Array.isArray(values[1]) ? values[1] as number[] : [10, 50, 70];
      return { rows: sql.includes('SELECT r.role_code') ? roles.filter(r => allowed.includes(r)).map(role_code => ({ role_code, company_email: email })) : [], rowCount: 0 };
    },
    transaction: async <T>(work: (tx: Queryable) => Promise<T>) => work(db),
    end: async () => {},
  };
  return { db, calls };
}

describe('admin operational reads do not confer writes', () => {
  it.each([createSponsoredPortalDb, createLocationPortalDb, createConnectionPortalDb])('separates place/person read and write authority', async create => {
    const { db } = handle([70]);
    const portal = create(db);
    await expect(portal.transaction(tx => tx.assertAccess('admin', 'read'))).resolves.toEqual([70]);
    await expect(portal.transaction(tx => tx.assertAccess('admin', 'write'))).rejects.toMatchObject({ statusCode: 403 });
    await expect(create(handle([]).db).transaction(tx => tx.assertAccess('revoked', 'read'))).rejects.toMatchObject({ statusCode: 403 });
  });
  it('keeps custody operational and security authority separate from admin reads', async () => {
    const portal = createCustodyPortalDb(handle([70]).db);
    await expect(portal.transaction(tx => tx.assertAccess('admin', 'read'))).resolves.toEqual([70]);
    await expect(portal.transaction(tx => tx.assertAccess('admin', 'it'))).rejects.toMatchObject({ statusCode: 403 });
    await expect(portal.transaction(tx => tx.assertAccess('admin', 'security'))).rejects.toMatchObject({ statusCode: 403 });
  });
  it.each(['staff2@ops.example.org', 'operator@ops.example.org'])('exposes IT custody operations for the named active admin %s', async email => {
    const portal = createCustodyPortalDb(handle([70], email).db);
    await expect(portal.transaction(tx => tx.assertAccess('operator', 'read'))).resolves.toEqual([70, 10]);
    await expect(portal.transaction(tx => tx.assertAccess('operator', 'it'))).resolves.toEqual([70, 10]);
    await expect(createCustodyPortalDb(handle([70], 'staff10@ops.example.org').db).transaction(tx => tx.assertAccess('other', 'it'))).rejects.toMatchObject({ statusCode: 403 });
  });
  it('passes organization scope to request and extension lists for admin', async () => {
    const { db, calls } = handle([70]);
    const viewer = { person_id: 'admin', name: 'Admin', company_email: 'admin@example.test', roles: [70], office_city: null, date_of_joining: null };
    await createRequestPortalDb(db).transaction(tx => tx.listRequestIds(viewer, {}));
    expect(calls.at(-1)!.values.slice(0, 4)).toEqual(['admin', true, false, false]);
    await createLoanExtensionDb(db).listExtensionIds(viewer);
    expect(calls.at(-1)!.values).toEqual(['admin', false, true]);
  });
});
