// C6b — audit-log service code. The executable surface is the contract in
// components/C6.md § CODE (authored under the closed R30 stack: TypeScript on
// Node, Vitest), specified by design/services/watchers.md § 3 and
// lld-sections/24-svc-watchers.md § `audit-log`, read shape from lld-ui.md § S24.
//
// The service is an insert-only witness (watchers.md § 3.1): it owns the record
// of who did what, when, and as which identity. It has no UPDATE or DELETE
// surface at all, no execute path, and changes no domain fact. The insert rides
// the caller's already-open domain-write transaction via the narrow AuditDb
// interface — if the audit insert fails, the domain write does not commit
// (watchers.md § 3.6 row 2; that costs availability on purpose).
//
// itam.audit_event is applied by M13 (partition C6a, 2026-08-31). The row shape
// below is lld-ui.md § S24's read list, and the migration was written against
// THIS type: the seam named here is reconciled, column for column, and
// createAuditDb in src/db/adapters/spine-adapters.ts inserts against it.
// The service mints and returns event_id for immutable operation receipts;
// transaction-bound callers can additionally correlate an intake operation.

import { randomUUID } from 'node:crypto';
import { utcInstant } from '../shared/india-time.js';

// actor_kind — registry-and-movement.md § 2.1, seeded by M02-code-table-seed.up.sql
// lines 109–111: ('actor_kind', 10, 'Human'), ('actor_kind', 20, 'Service identity').
export const ACTOR_KIND_HUMAN = 10;
export const ACTOR_KIND_SERVICE = 20;

// actor_kind_code is 10 for a human from the SSO OAuth session and 20 for a
// service identity (C6.md § CODE; 24-svc-watchers.md § recordAuditEvent). The
// union is discriminated by construction so the kind is never inferred from a
// comment (watchers.md § 3.1).
export type ActorRef =
  | { readonly kind: 'human'; readonly person_id: string }
  | { readonly kind: 'service'; readonly service_identity: string };

// Typed PII wrapper: redacted in toJSON (gotchas 9.1 — "PII fields get typed
// wrappers whose toJSON redacts"). JSON.stringify honours toJSON at any depth,
// so a wrapped email, phone or amount inside a delta value can never serialise.
export class PiiValue<T> {
  constructor(private readonly value: T) {}
  toJSON(): '[REDACTED]' {
    return '[REDACTED]';
  }
}

export function pii<T>(value: T): PiiValue<T> {
  return new PiiValue(value);
}

export type AuditDeltaValue =
  | null
  | boolean
  | number
  | string
  | PiiValue<never>
  | PiiValue<string>
  | PiiValue<number>
  | readonly AuditDeltaValue[]
  | { readonly [key: string]: AuditDeltaValue | undefined };

export type AuditDelta = Readonly<Record<string, AuditDeltaValue | undefined>>;

// The serialiser allowlist, exactly the delta payload keys the sources name:
// before/after for config and alias changes (watchers.md § 3.2 "before and
// after value as a delta payload with PII typed and redacted"); query_scope,
// row_count and format for exports ("export action rows with the query scope,
// row count and format"); corrects_event_id because "a wrong audit row is
// followed by a new row referencing it" (watchers.md § 3.3). Any other key is
// refused, never silently dropped — a dropped key is a hole in the trail.
const DELTA_KEY_ALLOWLIST = [
  'before',
  'after',
  'query_scope',
  'row_count',
  'format',
  'corrects_event_id',
] as const;

export type AuditEventInsert = Readonly<{
  event_id?: string;
  actor_kind_code: number; // 10 human / 20 service
  actor_person_id: string | null;
  service_identity_code: number | null;
  action_code: number;
  entity_type_code: number;
  entity_id: string;
  event_at: string; // timestamptz UTC instant
  recorded_at: string; // timestamptz UTC instant
  request_id: string | null;
  delta: string; // JSONB, produced only by serializeAuditDelta
  intake_confirmation_key?: string;
}>;

// Transaction-scoped: whatever hands this in must already be inside the domain
// write's open transaction (watchers.md § 3.3, gotchas 2.1-adjacent same-
// transaction rule). The interface holds INSERT and a read of the seeded
// service_identity lookup and nothing else — by design there is no update or
// delete method to call.
export type AuditDb = Readonly<{
  insertAuditEvent(row: AuditEventInsert): Promise<void>;
  lookupServiceIdentityCode(alias: string): Promise<number | null>;
}>;

// "throws ActorMissingError: a null actor is impossible by schema and by
// application type, never defaulted to system and never attributed to the last
// known human" (24-svc-watchers.md § recordAuditEvent; watchers.md § 3.7).
export class ActorMissingError extends Error {
  constructor() {
    super(
      'ActorMissingError: a null actor is impossible, not discouraged; never defaulted to system and never attributed to the last known human',
    );
    this.name = 'ActorMissingError';
  }
}

// Serialise the delta through the allowlist with PII redacted in toJSON; a raw
// stringify of a request body is forbidden by lint (gotchas 9.1). Only keys in
// DELTA_KEY_ALLOWLIST reach JSON.stringify, and toJSON runs at every depth.
export function serializeAuditDelta(delta: AuditDelta): string {
  const serialized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(delta)) {
    if (!(DELTA_KEY_ALLOWLIST as readonly string[]).includes(key)) {
      throw new Error(
        `audit-log refusal: delta key '${key}' is not in the serialiser allowlist (${DELTA_KEY_ALLOWLIST.join(', ')}); a raw request body is never serialised`,
      );
    }
    serialized[key] = JSON.parse(JSON.stringify(value === undefined ? null : value));
  }
  return JSON.stringify(serialized);
}

// recordAuditEvent(actor, action_code, entity_type_code, entity_id, delta,
// request_id?): void — C6.md § CODE, transcribed as the house service shape
// (narrow db interface first, exactly like src/shared/job-runner.ts). Inserts
// one audit row inside the caller's already-open domain-write transaction.
export async function recordAuditEvent(
  db: AuditDb,
  actor: ActorRef | null,
  action_code: number,
  entity_type_code: number,
  entity_id: string,
  delta: AuditDelta,
  request_id?: string,
  event_at?: Date | string,
  now: Date = new Date(),
  intake_confirmation_key?: string,
): Promise<string> {
  if (actor === null || actor === undefined) {
    throw new ActorMissingError();
  }

  let actor_kind_code: number;
  let actor_person_id: string | null = null;
  let service_identity_code: number | null = null;

  if (actor.kind === 'human') {
    if (!actor.person_id) {
      throw new ActorMissingError();
    }
    actor_kind_code = ACTOR_KIND_HUMAN;
    actor_person_id = actor.person_id;
  } else {
    // A service actor resolves against the service_identity lookup seeded by
    // C2 (M02 lines 118–123); the set is extensible by seed row, never closed,
    // so resolution goes to the db — an unresolvable identity is rejected,
    // never guessed (watchers.md § 3.7: "if a caller cannot name itself, the
    // write is rejected").
    const code = await db.lookupServiceIdentityCode(actor.service_identity);
    if (code === null) {
      throw new Error(
        `audit-log refusal: service identity '${actor.service_identity}' is not in the seeded service_identity lookup (extensible by seed row, never a closed set)`,
      );
    }
    actor_kind_code = ACTOR_KIND_SERVICE;
    service_identity_code = code;
  }

  // Every write carries both event_at and recorded_at so a backfilled or late
  // arriving row cannot silently reorder history (watchers.md § 3.3, gotchas
  // 2.3). event_at is the caller's when a backfill names one; otherwise it is
  // the same instant as recorded_at.
  const eventInstant = utcInstant(event_at ?? now);
  const recordedInstant = utcInstant(now);

  const event_id = randomUUID();
  await db.insertAuditEvent({
    event_id,
    actor_kind_code,
    actor_person_id,
    service_identity_code,
    action_code,
    entity_type_code,
    entity_id,
    event_at: eventInstant.toISOString(),
    recorded_at: recordedInstant.toISOString(),
    request_id: request_id ?? null,
    delta: serializeAuditDelta(delta),
    ...(intake_confirmation_key === undefined ? {} : { intake_confirmation_key }),
  });
  return event_id;
}

// Update/Delete: refused, in the contract's own wording (C6.md § CODE refusal
// list; watchers.md § 3.7 "It refuses to be edited or deleted"). The module
// exposes no mutation surface to refuse with — this guard exists so any caller
// reaching for one gets the refusal instead of a silent alternative.
export function refuseAuditMutation(operation: 'update' | 'delete'): never {
  throw new Error(
    operation === 'update'
      ? 'Update refused: audit rows are insert-only.'
      : 'Delete refused: audit rows are insert-only.',
  );
}

// Audit reads are deny by default and scope-filtered in the data access layer,
// never in the page component (watchers.md § 3.7). Security and sysadmin see
// the org-wide view, finance sees spend attribution; anything else — including
// an unnamed scope — is refused.
export function assertAuditReadScope(scope: string): void {
  if (scope === 'employee') {
    // N33: whether an employee gets any audit read at all is decided in the
    // permission matrix, and no locked source grants it (PRD role 2 grants none).
    throw new Error('Employee audit read refused unless the permission matrix grants it: N33.');
  }
  if (scope !== 'org_wide' && scope !== 'spend_attribution') {
    throw new Error(
      'Read beyond scope refused: deny by default, filtered in data access layer, never in the page component.',
    );
  }
}

// Audit-log retention is undecided (N36). The PRD sets 7 years or more for the
// movement log and is silent here; aligning is a decision with a date and an
// owner, never a default shipped in code.
export function auditRetention(): never {
  throw new Error('Retention default refused: audit-log retention is NEEDS_LIVE_WIRE / N36.');
}
