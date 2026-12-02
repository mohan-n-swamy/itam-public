// approval-router (C17a) — cut now that R30 has closed N-STACK (TypeScript on
// Node; prd.md line 31: "N-STACK closes: TypeScript on Node") and C17.md's own
// "N-STACK is open (pinned by C0)" is stale against that close — the split's
// own escape hatch: C17a is "the service code (write only when N-STACK ...
// closes)". This module is that write, scoped exactly to what
// components/C17.md's corpus names and refusing everything it names as still
// open.
//
// Sources (every non-obvious value below cites one of these):
//   specs/001-itam-phase1/components/C17.md — the read-first split, the six
//     gate refusals, the corpus transcription, the STOP list.
//   specs/001-itam-phase1/design/services/identity-and-routing.md § 2 — the
//     base contract: the three legs, the null-chain rule, the six throws.
//   specs/001-itam-phase1/lld-services.md § `approval-router` — the
//     verbatim signatures and reads-per-leg table this file's doc comments
//     quote from.
//   specs/001-itam-phase1/lld-sections/10-tables-core.md line 315 — the
//     verbatim `people.hierarchy_v` exposed column list.
//   src/services/people-read.ts — `PersonStatus`, the closed status
//     enumeration this module reuses rather than restating.
//
// House pattern: a narrow injected db interface, no pg client, no service
// call to another service's HTTP/DB layer — see request-workflow.ts and
// notification.ts.
//
// `appendRoutingDecision(request_id, chain): void` is C17.md's other
// verbatim signature. Its single write's row shape is the file's own
// "unnumbered wire, N53's family: the routing-decision representation" —
// no `event_kind` exists for it in `request_event`'s closed six-value
// CHECK, and reusing `approval_leg`'s three-value vocabulary for the
// router's five-value `leg_rule` would silently equate two vocabularies
// the sources keep distinct (C17.md, read-first section). Widening that
// CHECK is the door sibling's migration after an LLD amendment, never this
// component's improvisation — so the exported function below keeps the
// verbatim signature and throws by name instead of inventing a schema.

import type { PersonStatus } from './people-read.js';

/** identity-and-routing.md § 2.2: "a trigger_code from the closed set
 * 10 | 20 | 30 | 40 | 50 (EOL, Died, New joiner, Role change, Outgrown —
 * permanent codes, mutable aliases, branches only through named constants
 * in one module, gotcha 5.3)." No sixth trigger code is ever minted. */
export const TRIGGER_EOL = 10;
export const TRIGGER_DIED = 20;
export const TRIGGER_NEW_JOINER = 30;
export const TRIGGER_ROLE_CHANGE = 40;
export const TRIGGER_OUTGROWN = 50;
const VALID_TRIGGER_CODES: ReadonlySet<number> = new Set([
  TRIGGER_EOL,
  TRIGGER_DIED,
  TRIGGER_NEW_JOINER,
  TRIGGER_ROLE_CHANGE,
  TRIGGER_OUTGROWN,
]);
export type TriggerCode =
  | typeof TRIGGER_EOL
  | typeof TRIGGER_DIED
  | typeof TRIGGER_NEW_JOINER
  | typeof TRIGGER_ROLE_CHANGE
  | typeof TRIGGER_OUTGROWN;

/** lld-services.md § approval-router: "Return: the ordered chain of
 * {person_id, company_email, leg_rule} — leg_rule ∈ {manager, L2, HOD,
 * finance-grant, security-grant}." */
export type LegRule = 'manager' | 'L2' | 'HOD' | 'finance-grant' | 'security-grant';

export type ResolvedApprover = Readonly<{
  person_id: string;
  company_email: string;
  leg_rule: LegRule;
}>;

/** lld-services.md § approval-router: "Handover to notification is exactly
 * person_id plus company_email and nothing more." Carried on every
 * approver row already; ResolvedChain adds nothing beyond the ordered
 * list. */
export type ResolvedChain = Readonly<{
  approvers: readonly ResolvedApprover[];
}>;

export type RequestRef = Readonly<{
  request_id: string;
  /** never a name (lld-services.md § approval-router, "Arguments: the
   * requester's person_id (never a name)"). */
  requester_person_id: string;
  /** null when the request carries no specific asset (e.g. a new-joiner
   * first issue). Non-null is what makes leg 3 ("touching a barred asset
   * or a machine with an open re-issue-blocking issue") reachable at all —
   * see resolveApprovalChain's security-leg step below. */
  asset_id: string | null;
}>;

/** lld-sections/10-tables-core.md line 315, verbatim column list. Exposed
 * as a view over people_employee; "the view's COALESCE escalation is
 * reused, never restated — ITAM writing its own version is exactly the
 * drift the view exists to prevent" (lld-services.md § approval-router).
 * This module only reads the columns it needs to identify which leg
 * `effective_manager_email` escalated to and to branch the null-chain
 * rule; it never recomputes the COALESCE itself. */
export type HierarchyRow = Readonly<{
  person_id: string;
  hrms_employee_id: string;
  name: string;
  company_email: string | null;
  manager_person_id: string | null;
  manager_email: string | null;
  manager_resolved_name: string | null;
  manager_status: PersonStatus | null;
  l2_person_id: string | null;
  l2_email: string | null;
  l2_manager_name: string | null;
  l2_status: PersonStatus | null;
  hod_person_id: string | null;
  hod_email: string | null;
  hod_status: PersonStatus | null;
  effective_manager_email: string | null;
}>;

/** identity-and-routing.md § 2.2 leg 2 / leg 3: "FINANCE_APPROVER role
 * grant (mapped to a hrms_employee_id, re-homed per G1 to entity Q /
 * S22), resolved live through people-read to a person, email and status on
 * every request." The `hrms_employee_id` behind each grant is N34 —
 * "Sysadmin configuration at setup. Never hardcoded" — so this module never
 * embeds one; it only reads whatever the grant db returns. */
export type RoleGrantCode = 'FINANCE_APPROVER' | 'SECURITY_APPROVER';

export type RoleGrantRow = Readonly<{
  role_grant_code: RoleGrantCode;
  hrms_employee_id: string;
}>;

/** identity-and-routing.md § 2.2 leg 2, gate 2.8's PoolCheckNotRecordedError:
 * "request-workflow has recorded no pool-check result, so the finance leg
 * does not fire." `requires_purchase` is the pool-check's own verdict —
 * stock satisfying the request means no new purchase and no finance leg;
 * this module never computes stock availability itself. */
export type PoolCheckResult = Readonly<{
  requires_purchase: boolean;
}>;

/** identity-and-routing.md § 2.2 leg 1 substrate read: the watermark the
 * hierarchy read was made against, checked against the N19 staleness bound
 * (StaleSubstrateRefusedError). Mirrors people-read.ts's own
 * `getPersonCurrent` staleness pattern: the bound is a caller-supplied
 * argument, never an embedded default. */
export type SubstrateWatermark = Readonly<{
  read_at: Date;
}>;

export type ApprovalRouterDb = Readonly<{
  getHierarchyRow(person_id: string): Promise<HierarchyRow | null>;
  getSubstrateWatermark(): Promise<SubstrateWatermark | null>;
  getPoolCheckResult(request_id: string): Promise<PoolCheckResult | null>;
  getRoleGrant(role_grant_code: RoleGrantCode): Promise<RoleGrantRow | null>;
  /** A role can have several equal holders (approved access policy, 2026-09-06). */
  getRoleGrants?(role_grant_code: RoleGrantCode): Promise<readonly RoleGrantRow[]>;
  /** Resolves a grant's hrms_employee_id to today's person_id and
   * status through people-read's own external_identity seam
   * (people-read.ts: "hrms_employee_id is resolved through
   * external_identity, never stored on an ITAM domain table"). Null means
   * the identity is unresolved — treated identically to "exited or
   * missing" per FinanceGrantMissingError's wording. */
  getGrantTargetPerson(
    hrms_employee_id: string,
  ): Promise<Readonly<{ person_id: string; company_email: string | null; status: PersonStatus }> | null>;
}>;

/** identity-and-routing.md § 2.8: "approval-router must refuse to act at
 * five points." Six classes named in the corpus (gates 2.8.1-2.8.4 and
 * 2.3); one class per named refusal, never softened into a validation. */
export class InvalidTriggerCodeError extends Error {}
export class ChainUnresolvableError extends Error {}
export class ApproverEmailMissingError extends Error {}
export class StaleSubstrateRefusedError extends Error {}
export class PoolCheckNotRecordedError extends Error {}
export class FinanceGrantMissingError extends Error {}

export type ResolveApprovalChainInput = Readonly<{
  request: RequestRef;
  trigger_code: number;
  /** N19: "routing authorises spend, so it falls on the strict side; the
   * signature carries the bound, never a number" (C17.md STOP list). No
   * embedded default — mirrors people-read.ts's getPersonCurrent. */
  staleSubstrateBoundMs: number;
  now?: Date;
}>;

/**
 * resolveApprovalChain(request, trigger_code): ResolvedChain —
 * lld-services.md § approval-router, C17.md's corpus.
 *
 * Pure resolution; writes nothing (identity-and-routing.md § 2.4:
 * "approval-router writes nothing to custody, nothing to people, and
 * nothing that mutates a request's state" — verbatim, quoted in C17.md's
 * CODE section as one of the two forbidding quotations).
 */
export async function resolveApprovalChain(db: ApprovalRouterDb, input: ResolveApprovalChainInput): Promise<ResolvedChain> {
  const now = input.now ?? new Date();

  // Gate: InvalidTriggerCodeError. "Rejected at the form with the reason
  // shown, not routed; the named non-triggers ... are rejected explicitly,
  // never silently accepted" (lld-services.md § approval-router).
  if (!VALID_TRIGGER_CODES.has(input.trigger_code)) {
    throw new InvalidTriggerCodeError(
      `resolveApprovalChain refusal: trigger_code ${input.trigger_code} is outside the closed set {10, 20, 30, 40, 50} ` +
        '(lld-services.md § approval-router: EOL, Died, New joiner, Role change, Outgrown — no sixth code is ever minted)',
    );
  }

  // Gate: StaleSubstrateRefusedError. "Routing authorises spend, so it
  // falls on the strict side of the people-read bound; the bound value
  // itself is NEEDS_LIVE_WIRE" (lld-services.md § approval-router). The
  // bound's own value (N19) is required from the caller, never defaulted —
  // this function refuses to invent one, same discipline as
  // people-read.ts's getPersonCurrent.
  if (!Number.isFinite(input.staleSubstrateBoundMs) || input.staleSubstrateBoundMs < 0) {
    throw new Error(
      'NEEDS_LIVE_WIRE: N19 routing staleness bound is a policy dial owned by the Sysadmin role ' +
        '(C17.md STOP list); resolveApprovalChain refuses to default it.',
    );
  }
  const watermark = await db.getSubstrateWatermark();
  const substrateAgeMs = watermark ? now.getTime() - watermark.read_at.getTime() : Number.POSITIVE_INFINITY;
  if (substrateAgeMs > input.staleSubstrateBoundMs) {
    throw new StaleSubstrateRefusedError(
      `resolveApprovalChain refusal: substrate is ${substrateAgeMs}ms old, past the ${input.staleSubstrateBoundMs}ms ` +
        'staleness bound (N19); routing authorises spend, so this falls on the strict side',
    );
  }

  const approvers: ResolvedApprover[] = [];

  // Leg 1 — the need: the requester's manager chain, resolved from
  // people.hierarchy_v, COALESCE reused never restated.
  approvers.push(await resolveManagerLeg(db, input.request.requester_person_id));

  // Leg 2 — the spend: FinanceLead, as finance approver. Gate:
  // PoolCheckNotRecordedError before the finance leg is even asked
  // whether it fires ("FinanceLead seeing a request a free seat could have
  // satisfied is the failure this ordering prevents").
  const poolCheck = await db.getPoolCheckResult(input.request.request_id);
  if (!poolCheck) {
    throw new PoolCheckNotRecordedError(
      `resolveApprovalChain refusal: request-workflow has recorded no pool-check result for request ` +
        `${input.request.request_id}; the finance leg does not fire without one`,
    );
  }
  if (poolCheck.requires_purchase) {
    if (db.getRoleGrants) {
      const grants = await db.getRoleGrants('FINANCE_APPROVER');
      if (!grants.length) throw new FinanceGrantMissingError('Finance approver grant is absent');
      for (const grant of grants) approvers.push(await resolveGrantLeg(
        { ...db, getRoleGrant: async () => grant }, 'FINANCE_APPROVER', 'finance-grant'));
    } else approvers.push(await resolveGrantLeg(db, 'FINANCE_APPROVER', 'finance-grant'));
  }

  // Leg 3 — the policy exception: security. C17.md's corpus, verbatim:
  // "the exact predicate marking a request a policy exception is stated
  // nowhere ... until stated, a request touching a barred asset or a
  // machine with an open re-issue-blocking issue holds for security, the
  // safe direction." A request with no asset in play never reaches this
  // leg at all (identity-and-routing.md § 2.2 leg 3's condition needs
  // security-gate's bar/compatibility verdict for an asset that does not
  // exist here); a request that DOES carry an asset is exactly where the
  // predicate would have to be evaluated to decide whether leg 3 fires —
  // "when consulted" — and N30 is unstated, so this halts rather than
  // guess. security-gate itself is not built (no src/services/security-gate
  // exists), so there is no verdict this function could read even if it
  // tried.
  if (input.request.asset_id !== null) {
    throw new Error(
      'NEEDS_LIVE_WIRE: N30 the security-exception predicate that would decide whether the policy-exception leg ' +
        `fires for asset ${input.request.asset_id} is stated nowhere (identity-and-routing.md § 2.2 leg 3, PRD open ` +
        "question 9). C17.md's safe direction: a request touching a barred asset or a machine with an open " +
        're-issue-blocking issue holds for security rather than routing past it — resolveApprovalChain halts here ' +
        'instead of guessing the predicate.',
    );
  }

  return { approvers };
}

export async function resolveManagerLeg(db: Pick<ApprovalRouterDb, 'getHierarchyRow'>, requester_person_id: string): Promise<ResolvedApprover> {
  const hierarchy = await db.getHierarchyRow(requester_person_id);
  if (!hierarchy) {
    throw new ChainUnresolvableError(
      `resolveApprovalChain refusal: no people.hierarchy_v row for requester ${requester_person_id}; ` +
        'no fallback approver exists — a null chain is an exception, always (identity-and-routing.md § 2.8 point 1)',
    );
  }

  // identity-and-routing.md § 2.3 point 0: "null effective_manager_email is
  // two different failures." Branch on the three *_status columns BEFORE
  // interpreting the null.
  if (hierarchy.effective_manager_email === null) {
    const allExited =
      hierarchy.manager_status === 'exited' && hierarchy.l2_status === 'exited' && hierarchy.hod_status === 'exited';
    if (allExited) {
      throw new ChainUnresolvableError(
        `resolveApprovalChain refusal: requester ${requester_person_id}'s manager, L2 and HOD are all exited; ` +
          'no fallback approver exists — a null chain is an exception, always (identity-and-routing.md § 2.8 point 1)',
      );
    }
    throw new ApproverEmailMissingError(
      `resolveApprovalChain refusal: requester ${requester_person_id}'s escalation identified an approver with no ` +
        'company_email on record; the fix is a hrms correction, not an escalation (identity-and-routing.md § 2.3)',
    );
  }

  // The COALESCE already picked the winner (effective_manager_email is
  // non-null here); identify which leg it came from — first non-exited
  // member carrying that same email, manager then L2 then HOD, mirroring
  // the view's own escalation order without recomputing it.
  if (hierarchy.manager_status !== 'exited' && hierarchy.manager_email === hierarchy.effective_manager_email && hierarchy.manager_person_id) {
    return { person_id: hierarchy.manager_person_id, company_email: hierarchy.effective_manager_email, leg_rule: 'manager' };
  }
  if (hierarchy.l2_status !== 'exited' && hierarchy.l2_email === hierarchy.effective_manager_email && hierarchy.l2_person_id) {
    return { person_id: hierarchy.l2_person_id, company_email: hierarchy.effective_manager_email, leg_rule: 'L2' };
  }
  if (hierarchy.hod_status !== 'exited' && hierarchy.hod_email === hierarchy.effective_manager_email && hierarchy.hod_person_id) {
    return { person_id: hierarchy.hod_person_id, company_email: hierarchy.effective_manager_email, leg_rule: 'HOD' };
  }

  // The view's own invariant broke (effective_manager_email set but no
  // chain member matches it): this is a hierarchy_v data-quality exception,
  // not a case the corpus names — treated as the null-chain's sibling
  // rather than silently trusting a string with no attributable person.
  throw new ApproverEmailMissingError(
    `resolveApprovalChain refusal: requester ${requester_person_id}'s effective_manager_email ` +
      `'${hierarchy.effective_manager_email}' does not match any non-exited chain member's own email; ` +
      'the escalation cannot attribute an approver to it',
  );
}

async function resolveGrantLeg(
  db: ApprovalRouterDb,
  role_grant_code: RoleGrantCode,
  leg_rule: 'finance-grant' | 'security-grant',
): Promise<ResolvedApprover> {
  const grant = await db.getRoleGrant(role_grant_code);
  if (!grant) {
    throw new FinanceGrantMissingError(
      `resolveApprovalChain refusal: ${role_grant_code} grant is absent (identity-and-routing.md § 2.2 leg 2/3, ` +
        "gate 2.8: \"Grant missing or grant target exited\"). N34: the grant's hrms_employee_id is Sysadmin " +
        'configuration at setup, never hardcoded here — this module reads it live and has none to fall back on.',
    );
  }
  const target = await db.getGrantTargetPerson(grant.hrms_employee_id);
  if (!target || target.status === 'exited') {
    throw new FinanceGrantMissingError(
      `resolveApprovalChain refusal: ${role_grant_code} grant's target is exited or unresolved ` +
        '(identity-and-routing.md § 2.2: "Grant missing or grant target exited")',
    );
  }
  if (!target.company_email) {
    throw new ApproverEmailMissingError(
      `resolveApprovalChain refusal: ${role_grant_code} grant's target ${target.person_id} has no company_email on record`,
    );
  }
  return { person_id: target.person_id, company_email: target.company_email, leg_rule };
}

/**
 * appendRoutingDecision(request_id, chain): void — lld-services.md §
 * approval-router's other verbatim signature. C17.md names the row's
 * fields ("resolved_at, the requester person_id, each approver person_id,
 * the leg_rule that selected them, and the substrate read watermark") but
 * not its storage: the only approval log in the LLD is `request_event`,
 * whose `event_kind` CHECK is the closed six-value set with no
 * routing-decision kind, and whose `approval_leg` vocabulary
 * (manager/security/finance) is not the router's five-value `leg_rule`
 * (manager/L2/HOD/finance-grant/security-grant). Minting a seventh
 * `event_kind` or reusing `approval_leg` for L2/HOD is the door sibling's
 * migration to make after an LLD amendment, never this component's
 * improvisation (C17.md, read-first section, "unnumbered wire, N53's
 * family"). This function keeps the verbatim signature and halts by name
 * rather than inventing the row shape.
 */
export function appendRoutingDecision(_request_id: string, _chain: ResolvedChain): never {
  throw new Error(
    'NEEDS_LIVE_WIRE: the routing-decision row representation in request_event is undecided ' +
      "(C17.md unnumbered wire, N53 family) — neither a seventh event_kind nor reuse of approval_leg's three-value " +
      "vocabulary for the router's five-value leg_rule has been resolved by an LLD amendment. appendRoutingDecision " +
      'halts rather than guess the schema.',
  );
}
