import type { DbHandle } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { serializeAuditDelta } from './audit-log.js';

// Approved sheet plus dated loan-extension and ADMIN-READ-DECISION-2026-09-09 decisions. No legacy memberships.
const APPROVED = [
  ['staff2@ops.example.org', [70, 110, 120]],
  ['staff1@ops.example.org', [40]],
  ['staff3@ops.example.org', [40]],
  ['staff12@ops.example.org', [50]],
  ['operator@ops.example.org', [10, 70, 80, 110]],
  ['staff13@ops.example.org', [90]],
  ['staff4@ops.example.org', [100]],
] as const;

export async function seedApprovedAccessPolicy(db: DbHandle, actorEmail: string, check: boolean) {
  if (actorEmail.toLowerCase() !== 'operator@ops.example.org') throw new Error('Explicit approved policy actor required');
  return db.transaction(async (tx) => {
    await tx.query(check ? 'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY' : 'SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');
    if (!check) await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('auth-approved-policy-seed', 0))");
    const actor = await activeEmployee(tx, actorEmail.toLowerCase());
    const grants: { personId: string; role: number; authority: string }[] = [];
    const owners = new Set<string>();
    for (const [email, roles] of APPROVED) {
      const owner = await activeEmployee(tx, email);
      if (owners.has(owner.personId)) throw new Error('Policy owners resolve ambiguously');
      owners.add(owner.personId);
      for (const role of roles) grants.push({ personId: owner.personId, role,
        authority: email === 'operator@ops.example.org' && role === 70
          ? 'admin-read-decision-2026-09-09' : email === 'operator@ops.example.org' && role === 110
          ? 'loan-extension-decision-2026-09-08' : 'approved-access-policy-2026-09-06' });
    }
    const pending: typeof grants = [];
    for (const grant of grants) {
      const prior = await tx.query('SELECT revoked_at FROM auth_role_member WHERE person_id = $1 AND role_code = $2', [grant.personId, grant.role]);
      if (prior.rows.some((row) => row.revoked_at !== null)) throw new Error('Policy seed refuses to restore a revoked grant');
      if (prior.rows.length === 0) pending.push(grant);
    }
    if (!check) for (const grant of pending) {
      await tx.query('INSERT INTO auth_role_member (person_id, role_code) VALUES ($1, $2)', [grant.personId, grant.role]);
      await tx.query(`INSERT INTO audit_event
        (event_id, actor_kind_code, actor_person_id, service_identity_code, action_code, entity_type_code, entity_id, event_at, recorded_at, request_id, delta)
        VALUES (gen_random_uuid(), 10, $1, NULL, 110, 20, $2, now(), now(), NULL, $3)`,
      [actor.personId, grant.personId, serializeAuditDelta({ after: { role_code: grant.role, authority: grant.authority } })]);
    }
    return { mode: check ? 'check' : 'apply', owners_resolved: owners.size, memberships: grants.length,
      existing_memberships: grants.length - pending.length, pending_memberships: check ? pending.length : 0,
      inserted_memberships: check ? 0 : pending.length, audit_rows: check ? 0 : pending.length,
      role_codes: [...new Set(grants.map((g) => g.role))].sort((a, b) => a - b) };
  });
}
