import { describe, expect, it } from 'vitest';
import type { DbHandle } from '../../db/pool.js';
import { seedApprovedAccessPolicy } from '../access-policy-seed.js';

function fixture() {
  let grants: string[] = [], audits = 0, failAudit = false, missing = false, revoked = false;
  const statements: string[] = [];
  const auditDeltas: any[] = [];
  const db: DbHandle = {
    async query(sql, values = []) {
      statements.push(sql);
      const v = values as string[]; let rows: any[] = [];
      if (sql.startsWith('SELECT p.person_id')) rows = missing && v[0].startsWith('staff1@') ? [] : [{ person_id: v[0] }];
      else if (sql.startsWith('SELECT person_id FROM people_employee')) rows = [{ person_id: v[0] }];
      else if (sql.startsWith('SELECT revoked_at')) rows = revoked ? [{ revoked_at: new Date() }] : grants.includes(`${v[0]}:${v[1]}`) ? [{ revoked_at: null }] : [];
      else if (sql.startsWith('INSERT INTO auth_role_member')) grants.push(`${v[0]}:${v[1]}`);
      else if (sql.startsWith('INSERT INTO audit_event')) { if (failAudit) throw new Error('audit failed'); audits++; auditDeltas.push(JSON.parse(v[2]!)); }
      return { rows, rowCount: rows.length };
    },
    async transaction(fn) {
      const before = [...grants], count = audits;
      try { return await fn(db); } catch (error) { grants = before; audits = count; throw error; }
    }, end: async () => {},
  };
  return { db, statements, auditDeltas, get grants() { return grants; }, get writes() { return [grants.length, audits]; },
    failAudit: () => { failAudit = true; }, missOwner: () => { missing = true; }, revoke: () => { revoked = true; } };
}
describe('approved policy seed', () => {
  it('checks seven owners and twelve memberships without writes', async () => {
    const f = fixture();
    const result = await seedApprovedAccessPolicy(f.db, 'operator@ops.example.org', true);
    expect(result).toMatchObject({ owners_resolved: 7, memberships: 12, pending_memberships: 12, inserted_memberships: 0 });
    expect(f.writes).toEqual([0, 0]);
    expect(f.statements[0]).toContain('READ ONLY');
    expect(f.statements.every((sql) => !/^(INSERT|UPDATE|DELETE)/.test(sql))).toBe(true);
  });
  it('commits grants with audit rows and reruns without writes', async () => {
    const f = fixture();
    expect(await seedApprovedAccessPolicy(f.db, 'operator@ops.example.org', false)).toMatchObject({ inserted_memberships: 12, audit_rows: 12 });
    expect(await seedApprovedAccessPolicy(f.db, 'operator@ops.example.org', false)).toMatchObject({ inserted_memberships: 0, audit_rows: 0 });
    expect(f.writes).toEqual([12, 12]);
    expect(f.grants.filter(grant => grant.endsWith(':110')).sort()).toEqual([
      'operator@ops.example.org:110', 'staff2@ops.example.org:110',
    ]);
    expect(f.grants).toContain('operator@ops.example.org:70');
    expect(f.auditDeltas).toContainEqual({ after: { role_code: 70, authority: 'admin-read-decision-2026-09-09' } });
    expect(f.auditDeltas).toContainEqual({
      after: { role_code: 110, authority: 'loan-extension-decision-2026-09-08' } });
  });
  it('rolls all grants back on audit failure', async () => {
    const f = fixture(); f.failAudit();
    await expect(seedApprovedAccessPolicy(f.db, 'operator@ops.example.org', false)).rejects.toThrow('audit failed');
    expect(f.writes).toEqual([0, 0]);
  });
  it('refuses a missing owner before writing and refuses revoked grants', async () => {
    const missing = fixture(); missing.missOwner();
    await expect(seedApprovedAccessPolicy(missing.db, 'operator@ops.example.org', false)).rejects.toThrow();
    expect(missing.writes).toEqual([0, 0]);
    const revoked = fixture(); revoked.revoke();
    await expect(seedApprovedAccessPolicy(revoked.db, 'operator@ops.example.org', false)).rejects.toThrow('revoked');
    expect(revoked.writes).toEqual([0, 0]);
  });
  it('never defaults or substitutes policy actor', async () => {
    const f = fixture();
    await expect(seedApprovedAccessPolicy(f.db, '', false)).rejects.toThrow('Explicit approved policy actor');
    await expect(seedApprovedAccessPolicy(f.db, 'other@ops.example.org', false)).rejects.toThrow('Explicit approved policy actor');
    expect(f.statements).toEqual([]);
  });
});
