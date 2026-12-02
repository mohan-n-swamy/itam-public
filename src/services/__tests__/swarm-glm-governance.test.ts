// rigor: small — swarm lane glm-governance; governed by root's .rigor.md full-product section
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '../../db/pool.js';
import { createRbacPortal, RBAC_WRITE_REQUIREMENT } from '../rbac-portal.js';

// Synthetic fixture people. Emails mirror the approved sheet
// (docs/ACCESS-POLICY-TEMPLATE.md) so the sheet resolution path is real; every
// person here is disposable test data, never a live holder claim.
const SYSADMIN = 'sysadmin-person';  // ItOpsLead@ — approved 70,110,120
const FINANCE_ACTOR = 'finance-person'; // FinanceLead@ — approved 40, read refused (no 70/50)
const IT_PERSON = 'it-person';       // alex.r@ — approved 10,80 (sheet) + 110 (loan-extension-decision-2026-09-08)
const EMAILS: Record<string, string> = { [SYSADMIN]: 'staff2@ops.example.org', [FINANCE_ACTOR]: 'staff1@ops.example.org',
  [IT_PERSON]: 'operator@ops.example.org', 'revoked-person': 'staff3@ops.example.org', 'outsider-person': 'outsider@ops.example.org' };
type AuditRow = { entity_id: string; action_code: number; role_code: number; authority: string | null; recorded_at: Date };
const T0 = new Date('2026-09-07T00:00:00Z'), T1 = new Date('2026-09-07T01:00:00Z'), T2 = new Date('2026-09-08T00:00:00Z');

function fixture() {
  // Seed grants: the IT grant carries audit evidence recorded at its own grant
  // instant; the sysadmin grant has none (pre-sheet import shape) and must read
  // as an explicit unknown authority. The regrant row (outsider, role 10 at T2)
  // has only an EARLIER grant instance's audit (T0) — an earliest-match lookup
  // would wrongly stamp it; exact-instance matching must read it unknown.
  const active = new Map<string, number[]>([[SYSADMIN, [70]], [FINANCE_ACTOR, [40]], [IT_PERSON, [10]], ['outsider-person', []]]);
  const revoked = new Set<string>(['revoked-person:40']);
  // Old revoked + newer active grant instance for the same pair (sysadmin role
  // 110): the approved summary must prefer the active regrant, with the revoked
  // instance preserved separately in the grant history.
  const regranted = new Set<string>([`${SYSADMIN}:110`]);
  const audits: AuditRow[] = [
    { entity_id: IT_PERSON, action_code: 110, role_code: 10, authority: 'approved-access-policy-2026-09-06', recorded_at: T0 },
    { entity_id: 'outsider-person', action_code: 110, role_code: 10, authority: 'approved-access-policy-2026-09-06', recorded_at: T0 }];
  const statements: string[] = [];
  const grantRow = (person: string, role: number, granted_at: Date, revoked_at: Date | null, email?: string) => {
    const authority = audits.find(a => a.entity_id === person && a.role_code === role
      && a.recorded_at.getTime() === granted_at.getTime())?.authority ?? null;
    return { person_id: person, first_name: 'Synthetic', last_name: person, company_email: email ?? EMAILS[person] ?? null,
      role_code: role, granted_at, revoked_at, authority };
  };
  const db: DbHandle = {
    async query(sql: string, values: readonly unknown[] = []) {
      const v = values as unknown[]; statements.push(sql);
      if (sql.startsWith('SELECT company_email')) return { rows: EMAILS[String(v[0])] ? [{ company_email: EMAILS[String(v[0])] }] : [], rowCount: 1 };
      if (sql.includes('apply_rbac_command')) throw new Error('RbacAccessRefused');
      if (sql.includes('SELECT ARRAY(SELECT role_code')) {
        return { rows: active.has(String(v[0])) ? [{ roles: active.get(String(v[0])) }] : [], rowCount: 1 };
      }
      if (sql.startsWith('SELECT m.person_id')) {
        const rows = [...active.entries()].flatMap(([person, roles]) =>
          roles.map(role => grantRow(person, role, T0, revoked.has(`${person}:${role}`) ? T1 : null)))
          .concat([...revoked].map(k => { const [person, role] = k.split(':')
            return grantRow(person!, Number(role), T0, T1, 'staff3@ops.example.org') }))
          .concat([...regranted].flatMap(k => { const [person, role] = k.split(':')
            return [grantRow(person!, Number(role), T0, T1), grantRow(person!, Number(role), T2, null)] }))
          .concat([grantRow('outsider-person', 10, T2, null, 'outsider@ops.example.org')]);
        return { rows, rowCount: rows.length };
      }
      if (sql.startsWith('SELECT p.person_id, p.first_name')) {
        const found = Object.entries(EMAILS).filter(([, email]) => email === String(v[0]).toLowerCase()).map(([person]) =>
          ({ person_id: person, first_name: 'Synthetic', last_name: person, company_email: EMAILS[person]! }));
        return { rows: found, rowCount: found.length };
      }
      if (sql.startsWith('SELECT person_id FROM people_employee')) {
        const found = Object.entries(EMAILS).filter(([, email]) => email === String(v[0]).toLowerCase()).map(([person]) => ({ person_id: person }));
        return { rows: found.slice(0, 2), rowCount: found.length };
      }
      if (sql.startsWith('SELECT role_code FROM auth_role_member')) {
        const rows = (active.get(String(v[0])) ?? []).map(role => ({ role_code: role }));
        return { rows, rowCount: rows.length };
      }
      if (sql.startsWith('SELECT revoked_at FROM itam.auth_role_member')) {
        const person = String(v[0]), role = String(v[1]);
        if (regranted.has(`${person}:${role}`)) return { rows: [{ revoked_at: T1 }, { revoked_at: null }], rowCount: 2 };
        if (revoked.has(`${person}:${role}`)) return { rows: [{ revoked_at: new Date() }], rowCount: 1 };
        return { rows: (active.get(person) ?? []).includes(Number(role)) ? [{ revoked_at: null }] : [], rowCount: 0 };
      }
      throw new Error(`unexpected sql: ${sql.slice(0, 60)}`);
    },
    async transaction(fn) { return fn(db); }, end: async () => {},
  };
  return { db, portal: createRbacPortal(db), statements };
}
const command = (operation: 'grant' | 'revoke', person: string, role: number, key = '00000000-0000-4000-8000-0000000000aa') =>
  ({ operation, idempotency_key: key, person_id: person, role_code: role, reason: 'sheet onboarding' });

describe('rbac portal — truthful reads, refused writes', () => {
  it('reads grants with their own original audit evidence, never a blanket sheet stamp', async () => {
    const f = fixture();
    const page = await f.portal.read(SYSADMIN);
    expect(page.actor.person_id).toBe(SYSADMIN);
    expect(page.writes_available).toBe(true);
    expect(page.writes_requirement).toBe(RBAC_WRITE_REQUIREMENT);
    const evidenced = page.grants.find(g => g.person_id === IT_PERSON && g.role_code === 10);
    expect(evidenced?.authority).toBe('approved-access-policy-2026-09-06');
    const imported = page.grants.find(g => g.person_id === SYSADMIN && g.role_code === 70);
    expect(imported?.authority).toBe('unknown');
  });
  it('never stamps a later regrant with an earlier grant instance’s audit evidence', async () => {
    const f = fixture();
    const page = await f.portal.read(SYSADMIN);
    const regrant = page.grants.find(g => g.person_id === 'outsider-person' && g.role_code === 10);
    expect(regrant?.granted_at).toBe(T2.toISOString());
    expect(regrant?.authority).toBe('unknown'); // only a T0 audit exists; the T2 grant instant has none
    const original = page.grants.find(g => g.person_id === IT_PERSON && g.role_code === 10);
    expect(original?.authority).toBe('approved-access-policy-2026-09-06'); // exact-instance match still resolves
    expect(f.statements.find(s => s.startsWith('SELECT m.person_id'))).toContain('a.recorded_at=m.granted_at');
  });
  it('resolves the approved sheet with explicit per-entry states', async () => {
    const f = fixture();
    const page = await f.portal.read(SYSADMIN);
    const activeEntry = page.approved.find(e => e.email === 'operator@ops.example.org' && e.role_code === 10);
    expect(activeEntry).toMatchObject({ state: 'active', person_id: IT_PERSON, note: null });
    const absentEntry = page.approved.find(e => e.email === 'operator@ops.example.org' && e.role_code === 80);
    expect(absentEntry).toMatchObject({ state: 'absent' });
    expect(absentEntry?.note).not.toContain('loan-extension-decision');
    const extensionEntry = page.approved.find(e => e.email === 'operator@ops.example.org' && e.role_code === 110);
    // The dated loan-extension decision (docs/LOAN-EXTENSION-DECISION-2026-09-08.md)
    // adds this pair; its source is named distinctly from the original sheet, and
    // with no grant row the pair reads absent — never an inferred grant.
    expect(extensionEntry).toMatchObject({ state: 'absent', person_id: IT_PERSON });
    expect(extensionEntry?.note).toContain('No grant row exists for this approved pair');
    expect(extensionEntry?.note).toContain('loan-extension-decision-2026-09-08');
    expect(extensionEntry?.note).toContain('not the original sheet');
    const revokedEntry = page.approved.find(e => e.email === 'staff3@ops.example.org' && e.role_code === 40);
    expect(revokedEntry).toMatchObject({ state: 'revoked' });
    expect(revokedEntry?.note).toContain('Mohan or ItOpsLead');
  });
  it('prefers the active regrant in the approved summary and keeps the revoked instance in grant history', async () => {
    const f = fixture();
    const page = await f.portal.read(SYSADMIN);
    const entry = page.approved.find(e => e.email === 'staff2@ops.example.org' && e.role_code === 110);
    // Old row revoked at T1, newer grant active since T2: the pair is active,
    // never marked revoked by the older instance alone.
    expect(entry?.state).toBe('active');
    expect(entry?.note).toContain('revoked grant instance is preserved separately');
    const history = page.grants.filter(g => g.person_id === SYSADMIN && g.role_code === 110);
    expect(history).toHaveLength(2);
    expect(history.some(g => g.state === 'revoked' && g.granted_at === T0.toISOString())).toBe(true);
    expect(history.some(g => g.state === 'active' && g.granted_at === T2.toISOString())).toBe(true);
  });
  it('refuses reads from actors without Sysadmin or Security', async () => {
    const f = fixture();
    await expect(f.portal.read(FINANCE_ACTOR)).rejects.toMatchObject({ name: 'RbacAccessRefused' });
    await expect(f.portal.read('outsider-person')).rejects.toMatchObject({ name: 'RbacAccessRefused' });
  });
  it('preserves database named-authority refusal without converting it into a success', async () => {
    const f = fixture();
    await expect(f.portal.execute(command('grant', IT_PERSON, 80), FINANCE_ACTOR)).rejects.toMatchObject({ name: 'RbacAccessRefused', statusCode: 403 });
    expect(f.statements).toHaveLength(1);
    expect(f.statements[0]).toContain('apply_rbac_command');
  });
  it('still names malformed input precisely instead of hiding behind the authority refusal', async () => {
    const f = fixture();
    const bad = [{}, { operation: 'grant' }, { ...command('grant', IT_PERSON, 80), extra: true },
      command('grant', IT_PERSON, 80, 'not-a-uuid'), command('escalate' as 'grant', IT_PERSON, 80),
      { ...command('grant', IT_PERSON, 80), role_code: 999 }, { ...command('grant', IT_PERSON, 80), reason: '  ' }];
    for (const input of bad) await expect(f.portal.execute(input, SYSADMIN)).rejects.toMatchObject({ name: 'RbacInputRefused' });
    expect(f.statements).toEqual([]);
  });
});
