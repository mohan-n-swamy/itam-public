// Named global-role grant/revoke authority: approved-action-authority-2026-09-10.
import type { DbHandle, Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';

export class RbacRefusedError extends Error {
  constructor(name: string, readonly statusCode = 400) { super(name); this.name = name; }
}
function refuse(name: string, status = 400): never { throw new RbacRefusedError(name, status); }

// Approved sheet, docs/ACCESS-POLICY-TEMPLATE.md (approved 2026-09-06), plus
// docs/LOAN-EXTENSION-DECISION-2026-09-08.md. Kept identical to
// access-policy-seed.ts; a change here is a sheet revision or a new dated
// decision. alex.r's role 110 comes from the dated loan-extension decision,
// never the original sheet — the sources stay distinct in APPROVED_SOURCES.
const APPROVED: readonly (readonly [string, readonly number[]])[] = [
  ['staff2@ops.example.org', [70, 110, 120]],
  ['staff1@ops.example.org', [40]],
  ['staff3@ops.example.org', [40]],
  ['staff12@ops.example.org', [50]],
  ['operator@ops.example.org', [10, 70, 80, 110]],
  ['staff13@ops.example.org', [90]],
  ['staff4@ops.example.org', [100]],
];
// Pairs approved by a dated decision after the original sheet. Display names the
// exact source; nothing here is an inferred grant.
const APPROVED_SOURCES: Readonly<Record<string, string>> = {
  'operator@ops.example.org:70': 'admin-read-decision-2026-09-09',
  'operator@ops.example.org:110': 'loan-extension-decision-2026-09-08',
};
export const RBAC_WRITE_REQUIREMENT = 'Only Mohan and ItOpsLead with active Admin access may grant or revoke organization-wide ITAM roles. Grants have no automatic expiry.';
// access-policy.ts ACCESS_ROLE codes; aliases from the sheet's named owners.
export const ROLE_ALIAS: Readonly<Record<number, string>> = { 10: 'IT', 40: 'Finance approver', 50: 'Security approver',
  60: 'Leadership', 70: 'Sysadmin', 80: 'Asset approver', 90: 'Vendor onboarding owner', 100: 'SKU authorization owner',
  110: 'Loaner extension owner', 120: 'Expired-request owner' };
const APPROVED_ROLE_CODES = new Set(Object.keys(ROLE_ALIAS).map(Number));

function text(value: unknown, max = 2000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) refuse('RbacInputRefused');
  return value.trim();
}

export type RbacCommand = Readonly<{ operation: 'grant' | 'revoke'; idempotency_key: string; person_id: string; role_code: number; reason: string }>;
export function parseRbacCommand(input: unknown): RbacCommand {
  if (!input || typeof input !== 'object' || Array.isArray(input)) refuse('RbacInputRefused');
  const row = input as Record<string, unknown>;
  const fields = ['operation', 'idempotency_key', 'person_id', 'role_code', 'reason'] as const;
  if (Object.keys(row).length !== fields.length || fields.some(key => !Object.hasOwn(row, key))) refuse('RbacInputRefused');
  const operation = row.operation;
  if (operation !== 'grant' && operation !== 'revoke') refuse('RbacInputRefused');
  const idempotency = text(row.idempotency_key, 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idempotency)) refuse('RbacInputRefused');
  const role_code = row.role_code;
  if (typeof role_code !== 'number' || !Number.isSafeInteger(role_code) || !APPROVED_ROLE_CODES.has(role_code)) refuse('RbacInputRefused');
  return { operation, idempotency_key: idempotency.toLowerCase(), person_id: text(row.person_id, 128), role_code, reason: text(row.reason) };
}

/** Live role check: active person, exit-date eligible, people feed fresh. Same
 * shape as policy-publication.ts roles(). */
async function actorRoles(tx: Queryable, personId: string): Promise<number[]> {
  const result = await tx.query(`SELECT ARRAY(SELECT role_code FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.revoked_at IS NULL) AS roles
    FROM itam.people_employee p WHERE p.person_id=$1 AND p.status='active'
    AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
    AND EXISTS(SELECT 1 FROM itam.sync_state s WHERE s.source='hrms.employee_master' AND s.status='ok'
      AND s.last_synced_at<=clock_timestamp() AND s.last_synced_at>=clock_timestamp()-interval '24 hours')`, [personId]);
  if (result.rows.length !== 1) refuse('RbacAccessRefused', 403);
  return result.rows[0]!.roles as number[];
}

async function canWrite(tx: Queryable, actor: string, roles: readonly number[]): Promise<boolean> {
  if (!roles.includes(70)) return false;
  const row = (await tx.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1', [actor])).rows[0];
  const email = typeof row?.company_email === 'string' ? row.company_email.toLowerCase() : '';
  if (!['operator@ops.example.org', 'staff2@ops.example.org'].includes(email)) return false;
  try { return (await activeEmployee(tx, email)).personId === actor; } catch { return false; }
}

export type RbacReceipt = Readonly<{ operation: 'grant' | 'revoke'; idempotency_key: string; person_id: string;
  role_code: number; granted_at: string; revoked_at: string | null; audit_event_id: string }>;

function nameOf(row: { first_name: string | null; last_name: string | null }): string {
  return [row.first_name, row.last_name].filter(Boolean).join(' ') || 'Name not recorded';
}

export type RbacGrantRow = Readonly<{ person_id: string; name: string; email: string | null; role_code: number; role: string;
  granted_at: string; revoked_at: string | null; state: 'active' | 'revoked'; authority: string }>;
export type RbacApprovedEntry = Readonly<{ email: string; role_code: number; role: string; person_id: string | null; name: string | null;
  state: 'active' | 'revoked' | 'absent' | 'unresolved'; note: string | null }>;
export type RbacRead = Readonly<{ actor: Readonly<{ person_id: string; roles: readonly { role_code: number; role: string }[] }>;
  can_administer: boolean; writes_available: boolean; writes_requirement: string;
  role_options?: readonly { role_code: number; role: string }[];
  grants: readonly RbacGrantRow[]; approved: readonly RbacApprovedEntry[] }>;

export function createRbacPortal(db: DbHandle) {
  return {
    async read(actorInput: string): Promise<RbacRead> {
      const actor = text(actorInput, 128);
      return db.transaction(async tx => {
        const roles = await actorRoles(tx, actor);
        if (!roles.includes(70) && !roles.includes(50)) refuse('RbacAccessRefused', 403);
        // Each row carries its own original grant evidence from the audit log,
        // matched to the exact grant instance: the approved-sheet seed writes
        // the grant and its audit row in one transaction, so granted_at equals
        // the audit row's recorded_at. An earliest person/role audit cannot
        // establish authority for a later regrant — a row with no audit row at
        // its own grant instant reports an explicit unknown, never a blanket
        // approved-sheet stamp.
        const grants = (await tx.query(`SELECT m.person_id, p.first_name, p.last_name, p.company_email, m.role_code, m.granted_at, m.revoked_at,
          (SELECT a.delta->'after'->>'authority' FROM itam.audit_event a
            WHERE a.entity_type_code=20 AND a.entity_id=m.person_id AND a.action_code=110
              AND (a.delta->'after'->>'role_code')::int=m.role_code
              AND a.recorded_at=m.granted_at
            ORDER BY a.recorded_at ASC LIMIT 1) AS authority
          FROM itam.auth_role_member m JOIN itam.people_employee p ON p.person_id=m.person_id
          ORDER BY m.granted_at DESC LIMIT 500`)).rows as { person_id: string; first_name: string | null; last_name: string | null;
          company_email: string | null; role_code: number; granted_at: Date; revoked_at: Date | null; authority: string | null }[];
        const approved: RbacApprovedEntry[] = [];
        for (const [email, roleCodes] of APPROVED) for (const role_code of roleCodes) {
          let person_id: string | null = null, name: string | null = null, state: RbacApprovedEntry['state'] = 'unresolved', note: string | null = 'Owner not resolvable as a unique active employee';
          try {
            const owner = await activeEmployee(tx, email);
            person_id = owner.personId; name = nameOf({ first_name: owner.first_name, last_name: owner.last_name });
            const rows = (await tx.query('SELECT revoked_at FROM itam.auth_role_member WHERE person_id=$1 AND role_code=$2', [owner.personId, role_code])).rows as { revoked_at: Date | null }[];
            if (rows.length === 0) { state = 'absent'; note = 'No grant row exists for this approved pair'; }
            // A revoked historical instance does not revoke the pair: an active
            // regrant wins the summary. The revoked row is not merged or erased —
            // it stays visible on its own in the grant history above.
            else if (rows.some(row => row.revoked_at === null)) {
              state = 'active';
              note = rows.some(row => row.revoked_at !== null)
                ? 'Active regrant in force; the earlier revoked grant instance is preserved separately in the grant history'
                : null;
            }
            else { state = 'revoked'; note = 'Revoked; restoring requires a new grant by Mohan or ItOpsLead'; }
          } catch { /* unresolved owner stays explicit, never guessed */ }
          const source = APPROVED_SOURCES[`${email}:${role_code}`];
          if (source) note = [note, `Approved by the dated ${source}, not the original sheet.`].filter(Boolean).join(' ');
          approved.push({ email, role_code, role: ROLE_ALIAS[role_code] ?? `Role ${role_code}`, person_id, name, state, note });
        }
        return { actor: { person_id: actor, roles: roles.map(role_code => ({ role_code, role: ROLE_ALIAS[role_code] ?? `Role ${role_code}` })) },
          can_administer: await canWrite(tx, actor, roles), writes_available: true, writes_requirement: RBAC_WRITE_REQUIREMENT,
          role_options: Object.entries(ROLE_ALIAS).map(([code, role]) => ({ role_code: Number(code), role })),
          grants: grants.map(g => ({ person_id: g.person_id, name: nameOf(g), email: g.company_email, role_code: Number(g.role_code),
            role: ROLE_ALIAS[Number(g.role_code)] ?? `Role ${g.role_code}`, granted_at: new Date(g.granted_at).toISOString(),
            revoked_at: g.revoked_at ? new Date(g.revoked_at).toISOString() : null, state: g.revoked_at ? 'revoked' : 'active',
            authority: g.authority ?? 'unknown' })),
          approved };
      });
    },
    async execute(input: unknown, actorInput: string): Promise<RbacReceipt> {
      const command = parseRbacCommand(input), actor = text(actorInput, 128);
      try {
        return await db.transaction(async tx => {
          const result = await tx.query('SELECT itam.apply_rbac_command($1,$2::jsonb) AS receipt', [actor, JSON.stringify(command)]);
          return result.rows[0]!.receipt as RbacReceipt;
        });
      } catch (error) {
        const name = error instanceof Error ? error.message : '';
        const statuses: Record<string, number> = { RbacInputRefused: 400, RbacAccessRefused: 403,
          RbacTargetUnavailable: 404, RbacTargetInactive: 422, RbacIdempotencyConflict: 409,
          RbacAlreadyGranted: 409, RbacNotGranted: 409 };
        if (Object.hasOwn(statuses, name)) refuse(name, statuses[name]);
        throw error;
      }
    },
  };
}
