import { normaliseSerial } from './asset-registry.js';
import { randomUUID, createHash } from 'node:crypto';
import { resolveManagerLeg, type ApprovalRouterDb, type LegRule, type ResolvedApprover } from './approval-router.js';
import { assertRungNineReachable, type FulfilmentVerdict } from './fulfilment-resolver.js';
import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';
import { assertProvisionalInput, type ProvisionalPersonInput, type ProvisionalPersonRow } from './provisional-person.js';

export const REQUEST_STATE_DRAFT = 205;
export const REQUEST_STATE_SUBMITTED = 210;
export const REQUEST_STATE_EXECUTING = 250;
export const REQUEST_STATE_ISSUED = 260;
export const REQUEST_STATE_COMPONENT_UPGRADED = 265;
export const REQUEST_STATE_REJECTED = 280;
export const REQUEST_STATE_CANCELLED = 285;
export const REQUEST_STATE_EXPIRED = 290;
// rigor: small — Astra corrective pass, root-ratified numbering.
// Loan extension has its OWN request table and its own state_transition
// domain_code ('loan_extension'), proposed in schema-proposal.sql — the
// acquisition `request` table's trigger_code is NOT NULL CHECK IN
// (10,20,30,40,50) (migrations/M07-the-door.up.sql:193-194) and structurally
// cannot hold an extension row. Flow 14 (Astra's correction, root-feedback.md):
// registry-and-movement.md reserves 99 flows and states this product uses
// only a handful (custody=01, request=02, repair=03, transfer=04,
// disposal=05, reconciliation=06); flow 14 is unused by any seeded
// state_transition row (grep swept every migrations/*.sql), so this is a
// clean flow of its own rather than domain-partitioning flow 02's tail —
// not a sixth acquisition trigger and not new rows on the 31-row locked M03
// 'request' set. Dated decision: docs/LOAN-EXTENSION-DECISION-2026-09-08.md.
export const LOAN_EXTENSION_STATE_REQUESTED = 1410;
export const LOAN_EXTENSION_STATE_APPROVED = 1420;
export const LOAN_EXTENSION_STATE_EXECUTED = 1430;
export const LOAN_EXTENSION_STATE_REJECTED = 1440;

export type RequestStateCode = number;
export type RequestEventKind =
  | 'transition'
  | 'approval'
  | 'rejection'
  | 'execution_attempt'
  | 'reversal'
  | 'evidence_attestation';
export type ApprovalLeg = 'manager' | 'security' | 'finance';
// Loan-extension approval/rejection events live in their own append-only
// log (loan_extension_event, schema-proposal.sql) — a sibling of
// request_event, not a widened CHECK on it. See "Loan extension" below.
export type LoanExtensionEventKind = 'transition' | 'approval' | 'rejection' | 'execution_attempt';
export type LoanExtensionApprovalLeg = 'loaner_extension';

export type ActorRef = Readonly<{
  actor_employee_id: string | null;
  actor_role: string;
  actor_role_code: number;
  origin_system_code: number;
}>;

export type ItamRequestRow = Readonly<{
  request_id: string;
  idempotency_key: string;
  request_ref: string | null;
  requester_employee_id: string;
  trigger_code: number | null;
  software_product_id?: string | null;
  sku_code: number | null;
  platform_choice: boolean | null;
  /** R24: null for a self request; the provisional record remains outside people_employee. */
  beneficiary_provisional_id?: string | null;
  created_at: Date;
}>;

export type RequestEventRow = Readonly<{
  event_id: bigint;
  request_id: string;
  event_kind: RequestEventKind;
  approval_leg: ApprovalLeg | null;
  from_state_code: RequestStateCode | null;
  to_state_code: RequestStateCode | null;
  actor_employee_id: string | null;
  actor_role_code: number;
  origin_system_code: number;
  event_at: Date;
  corrects_event_id: bigint | null;
  delta: Readonly<Record<string, unknown>>;
}>;

export type RequestCurrentRow = Readonly<{
  request_id: string;
  request_state_code: RequestStateCode;
  submitted_at: Date | null;
  last_transition_at: Date;
}>;

export type StateTransitionRow = Readonly<{
  domain_code: 'request';
  from_state_code: RequestStateCode;
  to_state_code: RequestStateCode;
  actor_role: string;
  guard: string;
}>;

export type RequestStamp = Readonly<{
  request_id: string;
  request_ref: string | null;
  request_state_code: RequestStateCode;
  submitted_at: Date | null;
  last_transition_at: Date;
  terminal_outcome: 'component_upgraded' | 'issued' | 'rejected' | 'cancelled' | 'expired' | null;
}>;

export type RequestWorkflowDb = Readonly<{
  transaction<T>(fn: (tx: RequestWorkflowDb) => Promise<T>): Promise<T>;
  lockSubmission(idempotency_key: string): Promise<void>;
  lockRequest(request_id: string): Promise<void>;
  insertRequest(row: ItamRequestRow): Promise<void>;
  findRequest(request_id: string): Promise<ItamRequestRow | null>;
  findRequestByIdempotencyKey(idempotency_key: string): Promise<ItamRequestRow | null>;
  updateRequestReference(request_id: string, request_ref: string): Promise<ItamRequestRow>;
  nextRequestReference(year: number): Promise<string>;
  insertRequestEvent(row: Omit<RequestEventRow, 'event_id'>): Promise<RequestEventRow>;
  upsertRequestCurrent(row: RequestCurrentRow): Promise<void>;
  findRequestCurrent(request_id: string): Promise<RequestCurrentRow | null>;
  listRequestEvents(request_id: string): Promise<readonly RequestEventRow[]>;
  findStateTransition(input: Readonly<{
    domain_code: 'request';
    from_state_code: RequestStateCode;
    to_state_code: RequestStateCode;
    actor_role: string;
  }>): Promise<StateTransitionRow | null>;
  hasFinanceApprovalEvent(request_id: string): Promise<boolean>;
}>;

export type ReminderLadderPolicy = Readonly<{
  hasReminderLadderRun(request_id: string, from_state_code: RequestStateCode, now: Date): Promise<boolean>;
}>;

export type RequestWorkflowGuards = Readonly<{
  cancellationHasCommittedWork?: (request_id: string) => Promise<boolean>;
  reminderLadder?: ReminderLadderPolicy;
}>;

export class DuplicateIdempotencyKeyError extends Error {}
export class IllegalTransitionError extends Error {}
export class NoFinanceApprovalError extends Error {}
export class CancellationRefusedError extends Error {}
export class ExpiryRefusedError extends Error {}

export type SubmitRequestInput = Readonly<{
  idempotency_key: string;
  requester_employee_id: string;
  trigger_code: number | null;
  software_product_id?: string | null;
  sku_code: number | null;
  platform_choice: boolean | null;
  beneficiary?: ProvisionalPersonInput;
  beneficiary_provisional_id?: string;
  required_manager_person_id?: string;
  existing_asset_id?: string;
  request_reason?: string;
  request_context?: Readonly<Record<string, unknown>>;
  actor: ActorRef;
  now?: Date;
}>;

export type TransitionInput = Readonly<{
  request_id: string;
  to_state_code: RequestStateCode;
  actor: ActorRef;
  now?: Date;
  delta?: Readonly<Record<string, unknown>>;
}>;

/** the-door.md § 1 R10: request references are issued at state 0210, in that same transaction. */
export async function submitRequest(
  db: RequestWorkflowDb,
  input: SubmitRequestInput,
): Promise<Readonly<{ request: ItamRequestRow; stamp: RequestStamp }>> {
  return db.transaction(async (tx: RequestWorkflowDb): Promise<Readonly<{ request: ItamRequestRow; stamp: RequestStamp }>> => {
    await tx.lockSubmission(input.idempotency_key);
    const now = input.now ?? new Date();
    const existing = await tx.findRequestByIdempotencyKey(input.idempotency_key);
    if (existing && (existing.requester_employee_id !== input.requester_employee_id ||
        (existing.software_product_id ?? null) !== (input.software_product_id ?? null) ||
        existing.trigger_code !== input.trigger_code || existing.sku_code !== input.sku_code ||
        existing.platform_choice !== input.platform_choice ||
        (existing.beneficiary_provisional_id ?? null) !== (input.beneficiary_provisional_id ?? null))) {
      throw new DuplicateIdempotencyKeyError('Idempotency key belongs to a different request');
    }
    if (existing && existing.request_ref !== null) {
      return { request: existing, stamp: await stampFromEventLog(tx, existing) };
    }

    const draft =
      existing ??
      ({
        request_id: randomUUID(),
        idempotency_key: input.idempotency_key,
        request_ref: null,
        requester_employee_id: input.requester_employee_id,
        trigger_code: input.trigger_code,
        software_product_id: input.software_product_id ?? null,
        sku_code: input.sku_code,
        platform_choice: input.platform_choice,
        beneficiary_provisional_id: input.beneficiary_provisional_id ?? null,
        created_at: now,
      } satisfies ItamRequestRow);

    if (!existing) {
      await tx.insertRequest(draft);
    }

    await assertLegalTransition(tx, {
      from_state_code: REQUEST_STATE_DRAFT,
      to_state_code: REQUEST_STATE_SUBMITTED,
      actor_role: input.actor.actor_role,
    });

    const request_ref = await tx.nextRequestReference(now.getUTCFullYear());
    const request = await tx.updateRequestReference(draft.request_id, request_ref);
    await appendTransitionEvent(tx, {
      request_id: request.request_id,
      from_state_code: REQUEST_STATE_DRAFT,
      to_state_code: REQUEST_STATE_SUBMITTED,
      actor: input.actor,
      now,
      delta: { request_ref, ...(input.request_context ? { request_context: input.request_context } : {}), ...(input.required_manager_person_id ? { required_manager_person_id: input.required_manager_person_id } : {}) },
    });
    const stamp = await stampFromEventLog(tx, request);
    await tx.upsertRequestCurrent({
      request_id: request.request_id,
      request_state_code: stamp.request_state_code,
      submitted_at: stamp.submitted_at,
      last_transition_at: stamp.last_transition_at,
    });
    return { request, stamp };
  });
}

/** lld-sections/22-svc-door.md: legality comes from itam.state_transition and mutation is event+projection in one transaction. */
export async function transition(
  db: RequestWorkflowDb,
  guards: RequestWorkflowGuards,
  input: TransitionInput,
): Promise<RequestStamp> {
  return db.transaction(async (tx: RequestWorkflowDb): Promise<RequestStamp> => {
    await tx.lockRequest(input.request_id);
    const now = input.now ?? new Date();
    const request = await requireRequest(tx, input.request_id);
    const before = await stampFromEventLog(tx, request);
    refuseTerminalOutcome(before.request_state_code);

    await assertLegalTransition(tx, {
      from_state_code: before.request_state_code,
      to_state_code: input.to_state_code,
      actor_role: input.actor.actor_role,
    });
    await assertFinanceGuard(tx, input.request_id, before.request_state_code, input.to_state_code);
    await assertCancellationGuard(guards, input.request_id, before.request_state_code, input.to_state_code);
    await assertExpiryGuard(guards, input.request_id, before.request_state_code, input.to_state_code, now);

    await appendTransitionEvent(tx, {
      request_id: input.request_id,
      from_state_code: before.request_state_code,
      to_state_code: input.to_state_code,
      actor: input.actor,
      now,
      delta: input.delta ?? {},
    });
    const after = await stampFromEventLog(tx, request);
    await tx.upsertRequestCurrent({
      request_id: input.request_id,
      request_state_code: after.request_state_code,
      submitted_at: after.submitted_at,
      last_transition_at: after.last_transition_at,
    });
    return after;
  });
}

/** lld-sections/22-svc-door.md: approval rows live in the same append-only request event log as transitions. */
export async function appendApprovalEvent(
  db: RequestWorkflowDb,
  input: Readonly<{
    request_id: string;
    approval_leg: ApprovalLeg;
    actor: ActorRef;
    now?: Date;
    delta?: Readonly<Record<string, unknown>>;
  }>,
): Promise<RequestEventRow> {
  return db.transaction(async (tx: RequestWorkflowDb): Promise<RequestEventRow> => {
    await tx.lockRequest(input.request_id);
    await requireRequest(tx, input.request_id);
    return tx.insertRequestEvent({
      request_id: input.request_id,
      event_kind: 'approval',
      approval_leg: input.approval_leg,
      from_state_code: null,
      to_state_code: null,
      actor_employee_id: input.actor.actor_employee_id,
      actor_role_code: input.actor.actor_role_code,
      origin_system_code: input.actor.origin_system_code,
      event_at: input.now ?? new Date(),
      corrects_event_id: null,
      delta: input.delta ?? {},
    });
  });
}

/** the-door.md § 1 R10: every stamp is derived from the append-only event log, never the projection. */
export async function getRequestStamp(db: RequestWorkflowDb, request_id: string): Promise<RequestStamp> {
  const request = await requireRequest(db, request_id);
  return stampFromEventLog(db, request);
}

function needsLiveWireExpiryPolicy(): never {
  throw new Error(
    'NEEDS_LIVE_WIRE: expiry dial N and the stale-approval reminder ladder policy are unset; expiry fires only after the reminder ladder has run (the-door.md § 1).',
  );
}

async function requireRequest(db: RequestWorkflowDb, request_id: string): Promise<ItamRequestRow> {
  const request = await db.findRequest(request_id);
  if (!request) {
    throw new Error(`request-workflow refusal: request '${request_id}' was not found`);
  }
  return request;
}

async function assertLegalTransition(
  db: RequestWorkflowDb,
  input: Readonly<{ from_state_code: RequestStateCode; to_state_code: RequestStateCode; actor_role: string }>,
): Promise<void> {
  const row = await db.findStateTransition({ domain_code: 'request', ...input });
  if (!row) {
    throw new IllegalTransitionError(
      `request-workflow transition refused: no itam.state_transition row matches domain_code=request, from_state_code=${input.from_state_code}, to_state_code=${input.to_state_code}, actor_role=${input.actor_role}`,
    );
  }
}

async function appendTransitionEvent(
  db: RequestWorkflowDb,
  input: Readonly<{
    request_id: string;
    from_state_code: RequestStateCode;
    to_state_code: RequestStateCode;
    actor: ActorRef;
    now: Date;
    delta: Readonly<Record<string, unknown>>;
  }>,
): Promise<RequestEventRow> {
  return db.insertRequestEvent({
    request_id: input.request_id,
    event_kind: 'transition',
    approval_leg: null,
    from_state_code: input.from_state_code,
    to_state_code: input.to_state_code,
    actor_employee_id: input.actor.actor_employee_id,
    actor_role_code: input.actor.actor_role_code,
    origin_system_code: input.actor.origin_system_code,
    event_at: input.now,
    corrects_event_id: null,
    delta: input.delta,
  });
}

async function assertFinanceGuard(
  db: RequestWorkflowDb,
  request_id: string,
  from_state_code: RequestStateCode,
  to_state_code: RequestStateCode,
): Promise<void> {
  if (to_state_code === REQUEST_STATE_COMPONENT_UPGRADED) {
    const completed = (await db.listRequestEvents(request_id)).some(event => {
      const receipt = event.delta.component_completion as Record<string, unknown> | undefined;
      return event.event_kind === 'execution_attempt' && receipt && typeof receipt.capture_id === 'string'
        && typeof receipt.service_event_id === 'string' && typeof receipt.movement_id === 'string';
    });
    if (!completed || !await db.hasFinanceApprovalEvent(request_id))
      throw new NoFinanceApprovalError('Component completion requires Finance approval and committed capture/service evidence');
  }
  if (from_state_code === REQUEST_STATE_EXECUTING && to_state_code === 270 && !(await db.hasFinanceApprovalEvent(request_id))) {
    throw new NoFinanceApprovalError(
      "no committed spend without finance: a transition to 0270 requires an event_kind=approval, approval_leg=finance row in the request's own event log (the-door.md gate 3)",
    );
  }
}

async function assertCancellationGuard(
  guards: RequestWorkflowGuards,
  request_id: string,
  from_state_code: RequestStateCode,
  to_state_code: RequestStateCode,
): Promise<void> {
  if (from_state_code === REQUEST_STATE_EXECUTING && to_state_code === REQUEST_STATE_CANCELLED) {
    const committed = await guards.cancellationHasCommittedWork?.(request_id);
    if (committed !== false) {
      throw new CancellationRefusedError(
        'Withdrawal before execution. Refused from 0250 once a movement or a vendor seat-assign call has committed — at that point the exit is a return movement, not a cancellation.',
      );
    }
  }
}

async function assertExpiryGuard(
  guards: RequestWorkflowGuards,
  request_id: string,
  from_state_code: RequestStateCode,
  to_state_code: RequestStateCode,
  now: Date,
): Promise<void> {
  if (to_state_code !== REQUEST_STATE_EXPIRED) return;
  if (![220, 225, 240].includes(fromStatePlain(from_state_code))) {
    throw new ExpiryRefusedError(
      'No approver action for N days (P policy dial), and the reminder ladder has already run. Only approval-pending states expire; 0230 and 0250 are system states and expiring them would hide a stuck job.',
    );
  }
  if (!guards.reminderLadder) needsLiveWireExpiryPolicy();
  if (!(await guards.reminderLadder.hasReminderLadderRun(request_id, from_state_code, now))) {
    throw new ExpiryRefusedError(
      'No approver action for N days (P policy dial), and the reminder ladder has already run. Only approval-pending states expire; 0230 and 0250 are system states and expiring them would hide a stuck job.',
    );
  }
}

function refuseTerminalOutcome(state: RequestStateCode): void {
  if ([REQUEST_STATE_ISSUED, REQUEST_STATE_COMPONENT_UPGRADED, REQUEST_STATE_REJECTED, REQUEST_STATE_CANCELLED, REQUEST_STATE_EXPIRED].includes(state)) {
    throw new IllegalTransitionError('request-workflow transition refused: issued, component upgraded, rejected, cancelled and expired are terminal outcomes');
  }
}

function fromStatePlain(state: RequestStateCode): number {
  return state;
}

function terminalOutcome(state: RequestStateCode): RequestStamp['terminal_outcome'] {
  if (state === REQUEST_STATE_COMPONENT_UPGRADED) return 'component_upgraded';
  if (state === REQUEST_STATE_ISSUED) return 'issued';
  if (state === REQUEST_STATE_REJECTED) return 'rejected';
  if (state === REQUEST_STATE_CANCELLED) return 'cancelled';
  if (state === REQUEST_STATE_EXPIRED) return 'expired';
  return null;
}

async function stampFromEventLog(db: RequestWorkflowDb, request: ItamRequestRow): Promise<RequestStamp> {
  const events = await db.listRequestEvents(request.request_id);
  const transitions = events.filter(
    (event: RequestEventRow): boolean => event.event_kind === 'transition' && event.to_state_code !== null,
  );
  const last = transitions[transitions.length - 1];
  const submitted = transitions.find(
    (event: RequestEventRow): boolean =>
      event.from_state_code === REQUEST_STATE_DRAFT && event.to_state_code === REQUEST_STATE_SUBMITTED,
  );
  const state = last?.to_state_code ?? REQUEST_STATE_DRAFT;
  return {
    request_id: request.request_id,
    request_ref: request.request_ref,
    request_state_code: state,
    submitted_at: submitted?.event_at ?? null,
    last_transition_at: last?.event_at ?? request.created_at,
    terminal_outcome: terminalOutcome(state),
  };
}

// C35: portal operations carry the initiating human. Only this service selects
// the server's M03 routing edges; callers never supply an actor role or a state.
export type RequestDecisionAction = 'approve' | 'reject' | 'cancel';
export type PortalRole = 'IT' | 'Employee' | 'Manager' | 'Finance' | 'Security';
export type PortalPerson = Readonly<{
  person_id: string; name: string; company_email: string; roles: readonly number[];
  office_city: string | null; date_of_joining: string | null; active?: boolean;
}>;
export type PortalRequestFilters = Readonly<{
  requester_person_id?: string; request_state_code?: number; sku_code?: number; trigger_code?: number;
  beneficiary_id?: string; beneficiary_kind?: 'provisional' | 'reconciled';
}>;
export type PortalBeneficiaryRead = Readonly<{
  provisional_id: string; full_name: string; start_date: string; role_text: string | null; level_text: string | null;
  location_text: string | null; hiring_manager_person_id: string; reconciled_person_id: string | null; company_email: string | null; office_city: string | null;
}>;
export type PortalRequestRead = Readonly<{
  request: ItamRequestRow; stamp: RequestStamp; requester: PortalPerson;
  beneficiary?: PortalBeneficiaryRead | null;
  approvers: readonly ResolvedApprover[]; allowed_actions: readonly string[];
  events: readonly RequestEventRow[]; pending_reason: string | null;
}>;
function hasCommittedPortalWork(events: readonly RequestEventRow[]): boolean {
  const cancelled = new Set(events.filter(e => e.event_kind === 'transition' && e.from_state_code === 270 && e.to_state_code === 250)
    .map(e => e.delta.procurement_cancelled_order_id).filter((id): id is string => typeof id === 'string'));
  return events.some(e => (e.event_kind === 'execution_attempt' && typeof e.delta.movement_id === 'string')
    || typeof e.delta.reservation_id === 'string'
    || (typeof e.delta.procurement_order_id === 'string' && !cancelled.has(e.delta.procurement_order_id)));
}
export type TriggerEvidence = Readonly<{
  evidence_ref: string; asset_id?: string; sku_code: number;
  facts: Readonly<Record<string, unknown>>;
}>;
export type ComponentUpgradeInput = Readonly<{ memory_upgradeable: true; max_memory_gb: number; compatibility_ref: string; target_ram_gb: number; quoted_cost_paise: number; remaining_life_until: string; eligibility_ref: string }>;
export type ComponentAsset = Readonly<{ asset_id: string; ram_gb: number; serial_number: string;
  expected_capture_id: string | null; expected_movement_id: string; os: string | null; model: string | null; cpu: string | null }>;
export type ComponentUpgradePlan = ComponentUpgradeInput & Readonly<{ asset: ComponentAsset }>;
export type ComponentCompletionInput = Readonly<{ request_id: string; person_id: string; expected_state_code: number;
  idempotency_key: string; serial_number: string; observed_at: string; evidence_ref: string;
  installed_ram_gb: number; functional_check_passed: true; actual_cost_paise: number }>;
export type ComponentCompletionReceipt = Readonly<{ capture_id: string; service_event_id: string; movement_id: string; audit_event_ids: readonly string[] }>;
export type PortalFulfilment = Readonly<{
  evidence_ref: string; asset_id?: string; city_confirmed?: boolean; verdict: FulfilmentVerdict; component_upgrade?: ComponentUpgradeInput;
}>;
export type RequestPortalTx = Readonly<{
  workflow: RequestWorkflowDb;
  getComponentAsset?(asset_id: string, requester_id: string): Promise<ComponentAsset>;
  lockComponentAsset?(input: ComponentCompletionInput, plan: ComponentUpgradePlan): Promise<void>;
  completeComponentUpgrade?(input: ComponentCompletionInput, plan: ComponentUpgradePlan, requester_id: string): Promise<ComponentCompletionReceipt>;
  approval: Pick<ApprovalRouterDb, 'getHierarchyRow'>;
  hasSoftwareCommittedWork?(request_id: string): Promise<boolean>;
  hasProviderAssignment?(request_id: string): Promise<boolean>;
  getUpgradeRouting?(person_id: string): Promise<Readonly<{ owner_person_id: string; CoFounder_person_id: string }>>;
  getOwnedAssetSnapshot?(asset_id: string, person_id: string): Promise<Readonly<Record<string, unknown>> | null>;
  getPerson(person_id: string, authorise?: boolean): Promise<PortalPerson>;
  /** R24 seam; implementations must use the same physical transaction as workflow. */
  getProvisional?(provisional_id: string): Promise<ProvisionalPersonRow | null>;
  createProvisional?(input: ProvisionalPersonInput, created_by_person_id: string, now: Date): Promise<ProvisionalPersonRow>;
  isCurrentManager?(person_id: string): Promise<boolean>;
  /** Locks and rechecks a reconciled issue target; pending is permitted, exited/stale is not. */
  getEligibleBeneficiary?(person_id: string): Promise<PortalPerson | null>;
  getBeneficiaryFields?(person_id: string): Promise<Readonly<{ company_email: string | null; office_city: string | null }> | null>;
  /** Exact active asset_location city resolution; null means absent or ambiguous typed location. */
  resolveProvisionalCity?(location_text: string | null): Promise<string | null>;
  getSoftwareFinanceApprovers?(): Promise<readonly ResolvedApprover[]>;
  getRoleMembers(role_code: number): Promise<readonly ResolvedApprover[]>;
  getActorRoleCode(role: PortalRole): Promise<number>;
  listRequestIds(person: PortalPerson, filters: PortalRequestFilters): Promise<readonly string[]>;
  confirmSku(request_id: string, sku_code: number): Promise<void>;
  assetExists(asset_id: string): Promise<boolean>;
  stockAvailable(asset_id: string, requester: PortalPerson): Promise<boolean>;
  saveAttestation(request: ItamRequestRow, actor: ActorRef, evidence: TriggerEvidence, now: Date): Promise<void>;
  saveFulfilment(request_id: string, verdict: FulfilmentVerdict, now: Date): Promise<void>;
  getReservation?(request_id: string): Promise<{ asset_id: string; reservation_id: string; beneficiary_provisional_id: string } | null>;
  issueReserved?(asset_id: string, requester: PortalPerson, actor: ActorRef, now: Date, request_id: string): Promise<string>;
  issueStock(asset_id: string, requester: PortalPerson, actor: ActorRef, now: Date, request_id: string): Promise<string | null>;
}>;
export type RequestPortalDb = Readonly<{
  transaction<T>(fn: (tx: RequestPortalTx) => Promise<T>): Promise<T>;
}>;
export class RequestAccessError extends Error {}
export class RequestInputError extends Error {}
export class RequestConflictError extends Error {}

export function isRequestOperator(person: Pick<PortalPerson, 'roles' | 'company_email'>): boolean {
  return person.roles.includes(10) || (person.roles.includes(70) && ['staff2@ops.example.org', 'operator@ops.example.org'].includes(person.company_email.toLowerCase()));
}

async function portalActor(tx: RequestPortalTx, person: PortalPerson, role: PortalRole): Promise<ActorRef> {
  const aliases = { IT: 'IT', Employee: 'requester', Manager: 'manager', Finance: 'finance', Security: 'security' } as const;
  return { actor_employee_id: person.person_id, actor_role: aliases[role],
    actor_role_code: await tx.getActorRoleCode(role), origin_system_code: 10 }; // M02 Portal
}

async function portalRead(tx: RequestPortalTx, request: ItamRequestRow, viewer: PortalPerson): Promise<PortalRequestRead> {
  const stamp = await getRequestStamp(tx.workflow, request.request_id);
  const events = await tx.workflow.listRequestEvents(request.request_id);
  const requester = await tx.getPerson(request.requester_employee_id);
  const provisional = request.beneficiary_provisional_id ? await tx.getProvisional?.(request.beneficiary_provisional_id) : null;
  if (request.beneficiary_provisional_id && !provisional) throw new RequestConflictError('The request beneficiary is unavailable');
  const beneficiary = provisional ? await beneficiaryRead(tx, provisional) : null;
  const ownerFirst = managerRouting(events)?.policy === 'named-org-owner-v1';
  const software=!!request.software_product_id;
  const verified = events.some(e => e.event_kind === 'evidence_attestation');
  let manager: ResolvedApprover | undefined;
  try { if (!ownerFirst) manager = await resolveManagerLeg(tx.approval, requester.person_id); }
  catch (error) {
    if (!(error instanceof Error) || !['ChainUnresolvableError', 'ApproverEmailMissingError'].includes(error.constructor.name)) throw error;
  }
  const state = stamp.request_state_code;
  const snapshottedManagerIds = requiredManagerIds(events);
  const approvers = state === 220 && snapshottedManagerIds.length
    ? await requiredApprovers(tx, snapshottedManagerIds, events)
    : state === 225 ? await tx.getRoleMembers(50)
      : state === 240 ? (software ? await tx.getSoftwareFinanceApprovers?.() ?? [] : await tx.getRoleMembers(40)) : manager ? [manager] : [];
  const own = viewer.person_id === requester.person_id;
  const it = isRequestOperator(viewer);
  const stepApprover = approvers.some(a => a.person_id === viewer.person_id);
  const participated = events.some(e => e.actor_employee_id === viewer.person_id && e.approval_leg !== null);
  const alreadyApprovedManager = state === 220 && events.some(e =>
    e.actor_employee_id === viewer.person_id && e.event_kind === 'approval' && e.approval_leg === 'manager',
  );
  if (!own && !it && !viewer.roles.includes(70) && manager?.person_id !== viewer.person_id && beneficiary?.hiring_manager_person_id !== viewer.person_id && !(ownerFirst && snapshottedManagerIds.includes(viewer.person_id)) && !stepApprover && !participated) {
    throw new RequestAccessError('Request is outside your scope');
  }
  const committed = hasCommittedPortalWork(events) || (software && state === 250 && await tx.hasSoftwareCommittedWork?.(request.request_id) === true);
  const allowed: string[] = [];
  if ([210, 220, 225, 230, 240, 250].includes(state) && (own || it) && !(state === 250 && committed)) allowed.push('cancel');
  if ([220, 225, 240].includes(state) && stepApprover && (state !== 220 || (!own && !alreadyApprovedManager)) && (!software || !own)) allowed.push('approve', 'reject');
  if (!software && it && (ownerFirst ? !own : !own || ![20, 50].includes(Number(request.trigger_code))) && (ownerFirst ? state === 230 && !verified : state === 210)) allowed.push('verify');
  if (it && state === 230 && (!ownerFirst || verified)) allowed.push(software?'software_pool_check':'fulfil');
  // software_assign opens the provider screen; every write behind it re-decides state 250 itself. At 260 it
  // stays only for a request that has a provider operation, so the verified identity and history remain readable.
  if (software && it && (state === 250 || (state === 260 && await tx.hasProviderAssignment?.(request.request_id) === true))) allowed.push('software_assign');
  if (!software && it && state === 250) {
    if (events.some(e => e.delta.component_upgrade)) allowed.push('complete_component');
    else { if(!events.some(e=>typeof e.delta.reservation_id==='string')) allowed.push('fulfil'); allowed.push('execute'); }
  }
  const pending = state === 210 ? 'IT must verify the trigger against its evidence.'
    : state === 220 && !ownerFirst && !manager ? 'The HR reporting chain does not resolve to an approver.'
      : ownerFirst && state === 230 && !verified ? 'ItOpsLead must verify the device and request evidence.'
      : state === 230 ? 'IT must record the fulfilment checks and the selected unit or purchase need.'
        : state === 250 ? 'IT must complete the approved fulfilment.' : null;
  return { request, stamp, requester, beneficiary, approvers, allowed_actions: allowed, events, pending_reason: pending };
}

async function beneficiaryRead(tx: RequestPortalTx, row: ProvisionalPersonRow): Promise<PortalBeneficiaryRead> {
  const reconciled = row.reconciled_person_id
    ? await tx.getBeneficiaryFields?.(row.reconciled_person_id) ?? await tx.getPerson(row.reconciled_person_id).then(person => ({ company_email: person.company_email || null, office_city: person.office_city }))
    : null;
  return { provisional_id: row.provisional_id, full_name: row.full_name, start_date: row.start_date,
    role_text: row.role_text, level_text: row.level_text, location_text: row.location_text,
    hiring_manager_person_id: row.hiring_manager_person_id, reconciled_person_id: row.reconciled_person_id,
    company_email: reconciled ? reconciled.company_email : 'Company email: issued on day one',
    office_city: reconciled ? reconciled.office_city : await tx.resolveProvisionalCity?.(row.location_text) ?? null };
}

function managerRouting(events: readonly RequestEventRow[]): Record<string, unknown> | null {
  const routing = [...events].reverse().find(event => event.event_kind === 'transition' && event.to_state_code === 220)?.delta.routing;
  return routing && typeof routing === 'object' && !Array.isArray(routing) ? routing as Record<string, unknown> : null;
}

export function requiredManagerIds(events: readonly RequestEventRow[]): readonly string[] {
  const route = managerRouting(events);
  if (!route) return [];
  const ids = route.policy === 'named-org-owner-v1' ? route.alternative_approver_person_ids : route.required_manager_person_ids;
  if (Array.isArray(ids) && ids.every(id => typeof id === 'string')) return [...new Set(ids)] as string[];
  return typeof route.manager_person_id === 'string' ? [route.manager_person_id] : [];
}

function submittedRequiredManagerId(events: readonly RequestEventRow[]): string | null {
  const submitted = events.find(event => event.event_kind === 'transition' && event.from_state_code === 205 && event.to_state_code === 210);
  return typeof submitted?.delta.required_manager_person_id === 'string' ? submitted.delta.required_manager_person_id : null;
}

function isLegRule(value: unknown): value is LegRule {
  return value === 'manager' || value === 'L2' || value === 'HOD' || value === 'finance-grant' || value === 'security-grant';
}

async function requiredApprovers(tx: RequestPortalTx, ids: readonly string[], events: readonly RequestEventRow[]): Promise<readonly ResolvedApprover[]> {
  const routing = managerRouting(events);
  const people = await Promise.all(ids.map(person_id => tx.getPerson(person_id)));
  return people.filter(person => person.active !== false).map(person => {
    const leg_rule = routing?.manager_person_id === person.person_id && isLegRule(routing.leg_rule) ? routing.leg_rule : 'manager';
    return { person_id: person.person_id, company_email: person.company_email, leg_rule };
  });
}

export async function readPortalRequest(db: RequestPortalDb, request_id: string, person_id: string): Promise<PortalRequestRead | null> {
  return db.transaction(async tx => {
    const viewer = await tx.getPerson(person_id, true);
    const request = await tx.workflow.findRequest(request_id);
    return request ? portalRead(tx, request, viewer) : null;
  });
}

export async function listPortalRequests(db: RequestPortalDb, filters: PortalRequestFilters, person_id: string): Promise<readonly PortalRequestRead[]> {
  return db.transaction(async tx => {
    const viewer = await tx.getPerson(person_id, true);
    const ids = await tx.listRequestIds(viewer, filters);
    const reads: PortalRequestRead[] = [];
    for (const id of ids) {
      const request = await requireRequest(tx.workflow, id);
      reads.push(await portalRead(tx, request, viewer));
    }
    return reads;
  });
}

export async function submitPortalRequest(db: RequestPortalDb, input: SubmitRequestInput): Promise<PortalRequestRead> {
  return db.transaction(async tx => {
    if (!input.actor.actor_employee_id || input.requester_employee_id !== input.actor.actor_employee_id) {
      throw new RequestAccessError('Requests must be submitted for the signed-in employee');
    }
    if (input.software_product_id != null || input.trigger_code === null || ![10, 20, 30, 40, 50].includes(input.trigger_code) || !input.idempotency_key.trim() || input.idempotency_key.length > 200) {
      throw new RequestInputError('A valid request trigger and idempotency key are required');
    }
    if (input.sku_code !== null) throw new RequestInputError('IT confirms the role-derived SKU with the trigger evidence');
    if (input.beneficiary && input.beneficiary_provisional_id) throw new RequestInputError('Choose a new beneficiary or an existing provisional beneficiary');
    const needsAsset = [10, 20, 40, 50].includes(input.trigger_code);
    if (needsAsset && (input.beneficiary || input.beneficiary_provisional_id)) throw new RequestInputError('On-behalf requests are available only for new joiners');
    if (input.request_reason !== undefined && typeof input.request_reason !== 'string') throw new RequestInputError('Request reason must be text');
    const reason = input.request_reason?.trim();
    const viewer = await tx.getPerson(input.requester_employee_id, true);
    await tx.workflow.lockSubmission(input.idempotency_key);
    const previous = await tx.workflow.findRequestByIdempotencyKey(input.idempotency_key);
    if (previous) {
      const replayBeneficiaryMatches = input.beneficiary
        ? !!previous.beneficiary_provisional_id && await provisionalMatches(tx, previous.beneficiary_provisional_id, input.beneficiary)
        : (previous.beneficiary_provisional_id ?? null) === (input.beneficiary_provisional_id ?? null);
      const priorContext = (await tx.workflow.listRequestEvents(previous.request_id)).find(e => e.from_state_code === 205 && e.to_state_code === 210)?.delta.request_context as Record<string, unknown> | undefined;
      if ((priorContext?.asset_id ?? undefined) !== input.existing_asset_id || (priorContext?.reason ?? undefined) !== reason) throw new DuplicateIdempotencyKeyError('Idempotency key belongs to a different request context');
      if (previous.requester_employee_id !== viewer.person_id || previous.trigger_code !== input.trigger_code ||
          previous.platform_choice !== input.platform_choice ||
          !replayBeneficiaryMatches) throw new DuplicateIdempotencyKeyError('Idempotency key belongs to a different request');
      await tx.workflow.lockRequest(previous.request_id);
      return portalRead(tx, previous, viewer);
    }
    if (needsAsset && (!input.existing_asset_id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.existing_asset_id) || !reason || reason.length > 2000)) {
      throw new RequestInputError('Select your existing asset and explain the request in 1–2000 characters');
    }
    if (!needsAsset && (input.existing_asset_id !== undefined || input.request_reason !== undefined)) throw new RequestInputError('New joiner requests do not refer to an existing asset');
    let beneficiary_provisional_id = input.beneficiary_provisional_id;
    let required_manager_person_id: string | undefined;
    if (input.beneficiary) {
      assertProvisionalInput(input.beneficiary);
      const namedManager = await tx.getPerson(input.beneficiary.hiring_manager_person_id, true);
      if (!viewer.roles.includes(10) && (namedManager.person_id !== viewer.person_id || !await tx.isCurrentManager?.(viewer.person_id))) {
        throw new RequestAccessError('Only IT or the exact named hiring manager may raise for a joiner');
      }
      if (viewer.roles.includes(10)) required_manager_person_id = namedManager.person_id;
      if (!tx.createProvisional) throw new RequestInputError('Provisional beneficiary storage is not configured');
      beneficiary_provisional_id = (await tx.createProvisional(input.beneficiary, viewer.person_id, new Date())).provisional_id;
    } else if (beneficiary_provisional_id) {
      const row = await tx.getProvisional?.(beneficiary_provisional_id);
      if (!row) throw new RequestInputError('The provisional beneficiary was not found');
      // This assignment was already created under the stricter new-row check.
      // Reuse trusts its persisted exact named-manager fact, not a new report lookup.
      if (!viewer.roles.includes(10) && row.hiring_manager_person_id !== viewer.person_id) {
        throw new RequestAccessError('Only IT or the exact named hiring manager may raise for a joiner');
      }
      if (viewer.roles.includes(10)) required_manager_person_id = row.hiring_manager_person_id;
    }
    const snapshot = needsAsset ? await tx.getOwnedAssetSnapshot?.(input.existing_asset_id!, viewer.person_id) : null;
    if (needsAsset && !snapshot) throw new RequestAccessError('Selected asset is not in your own holdings');
    const ownerRoute = [40, 50].includes(input.trigger_code) ? await tx.getUpgradeRouting?.(viewer.person_id) : null;
    if ([40, 50].includes(input.trigger_code) && !ownerRoute) throw new RequestInputError('The HR hierarchy does not resolve to an organisation owner');
    const result = await submitRequest(tx.workflow, { ...input, beneficiary_provisional_id, required_manager_person_id,
      request_context: snapshot ? { asset_id: input.existing_asset_id, reason, asset_snapshot: snapshot } : undefined,
      actor: await portalActor(tx, viewer, 'Employee') });
    if (ownerRoute) await transition(tx.workflow, {}, { request_id: result.request.request_id, to_state_code: 220,
      actor: { ...await portalActor(tx, viewer, 'Employee'), actor_role: 'system' },
      delta: { version: 1, routing: { policy: 'named-org-owner-v1', manager_person_id: ownerRoute.owner_person_id,
        leg_rule: 'manager', alternative_approver_person_ids: [...new Set([ownerRoute.owner_person_id, ownerRoute.CoFounder_person_id])].filter(id => id !== viewer.person_id) } } });
    return portalRead(tx, result.request, viewer);
  });
}

async function provisionalMatches(tx: RequestPortalTx, provisionalId: string, input: ProvisionalPersonInput): Promise<boolean> {
  const row = await tx.getProvisional?.(provisionalId);
  return !!row && row.full_name === input.full_name.trim() && row.start_date === input.start_date &&
    row.role_text === input.role_text && row.level_text === input.level_text && row.location_text === input.location_text &&
    row.hiring_manager_person_id === input.hiring_manager_person_id;
}

async function requireEligibleBeneficiary(tx: RequestPortalTx, personId: string): Promise<PortalPerson> {
  const person = await tx.getEligibleBeneficiary?.(personId);
  if (!person) throw new RequestConflictError('The reconciled beneficiary is no longer eligible for issue');
  return person;
}

async function lockedPortalRead(tx: RequestPortalTx, request_id: string, person_id: string, expected_state_code: number): Promise<PortalRequestRead> {
  await tx.workflow.lockRequest(request_id);
  const read = await portalRead(tx, await requireRequest(tx.workflow, request_id), await tx.getPerson(person_id, true));
  if (read.stamp.request_state_code !== expected_state_code) throw new RequestConflictError('The request changed. Reload before acting.');
  return read;
}

export async function decidePortalRequest(db: RequestPortalDb, input: Readonly<{
  request_id: string; person_id: string; action: RequestDecisionAction; expected_state_code: number; reason?: string;
}>): Promise<PortalRequestRead> {
  return db.transaction(async tx => {
    const read = await lockedPortalRead(tx, input.request_id, input.person_id, input.expected_state_code);
    if (!read.allowed_actions.includes(input.action)) throw new RequestAccessError('You cannot perform this request action');
    const viewer = await tx.getPerson(input.person_id, true);
    const state = read.stamp.request_state_code;
    const reason = input.reason?.trim();
    if ((reason && reason.length > 1000) || (input.action === 'reject' && !reason)) throw new RequestInputError('Rejection requires a reason of at most 1000 characters');
    const role: PortalRole = input.action === 'cancel' ? (viewer.person_id === read.requester.person_id ? 'Employee' : 'IT')
      : state === 220 ? 'Manager' : state === 225 ? 'Security' : 'Finance';
    const actor = await portalActor(tx, viewer, role);
    const now = new Date();
    const required = state === 220 ? requiredManagerIds(read.events) : [];
    if (input.action !== 'cancel' && state === 220 && (!required.includes(viewer.person_id) || viewer.person_id === read.requester.person_id)) {
      throw new RequestAccessError('Only a required manager other than the raiser may decide this request');
    }
    if (input.action !== 'cancel' && state === 220 && read.events.some(event => event.event_kind === 'approval' && event.approval_leg === 'manager' && event.actor_employee_id === viewer.person_id)) {
      throw new RequestConflictError('This manager has already approved the request');
    }
    if (input.action !== 'cancel') {
      await tx.workflow.insertRequestEvent({ request_id: input.request_id,
        event_kind: input.action === 'approve' ? 'approval' : 'rejection',
        approval_leg: state === 220 ? 'manager' : state === 225 ? 'security' : 'finance',
        from_state_code: null, to_state_code: null, actor_employee_id: actor.actor_employee_id,
        actor_role_code: actor.actor_role_code, origin_system_code: actor.origin_system_code,
        event_at: now, corrects_event_id: null, delta: { ...(reason ? { reason } : {}),
          ...(read.request.software_product_id ? {software_product_id:read.request.software_product_id,required_actor_person_id:viewer.person_id,software_approval_policy:state===240?'named-FinanceLead-finance':state===225?'security-exception':'source-manager'} : {}),
          ...(state === 220 ? { version: 1, required_actor_person_id: viewer.person_id, required_set: required } : {}) } });
    }
    const evidence = [...read.events].reverse().find(e => e.event_kind === 'evidence_attestation');
    const ownerFirst = managerRouting(read.events)?.policy === 'named-org-owner-v1';
    const needsSecurity = !read.request.software_product_id && !ownerFirst && typeof evidence?.delta.asset_id === 'string'; // Existing N30 safe direction: hold an asset-linked request for Security.
    const approved = state === 220 ? new Set(read.events.filter(event => event.event_kind === 'approval' && event.approval_leg === 'manager')
      .map(event => event.actor_employee_id).filter((id): id is string => id !== null).concat(input.action === 'approve' ? [viewer.person_id] : [])) : new Set<string>();
    const to_state_code = input.action === 'cancel' ? 285 : input.action === 'reject' ? 280
      : state === 220 && !ownerFirst && required.some(id => !approved.has(id)) ? 220
        : state === 220 ? (needsSecurity ? 225 : 230) : state === 225 ? 230 : 250;
    if (to_state_code === state) return portalRead(tx, read.request, viewer);
    await transition(tx.workflow, { cancellationHasCommittedWork: async () => hasCommittedPortalWork(read.events)
      || (Boolean(read.request.software_product_id) && await tx.hasSoftwareCommittedWork?.(input.request_id) === true) },
    { request_id: input.request_id, to_state_code, actor, now, delta: reason ? { reason } : {} });
    return portalRead(tx, read.request, viewer);
  });
}

function assertEvidenceRef(value: string): void {
  if (typeof value !== 'string' || !value.trim() || value.length > 2000) throw new RequestInputError('A source reference of at most 2000 characters is required');
}

function validateTriggerEvidence(trigger: number, evidence: TriggerEvidence, requester: PortalPerson, platformChoice: boolean | null, now: Date): void {
  assertEvidenceRef(evidence.evidence_ref);
  const f = evidence.facts;
  const fields: Record<number, readonly string[]> = {
    10: ['os', 'is_intel_mac', 'purchase_date'],
    20: ['repairs_last_12_months', 'repair_cost_paise', 'replacement_price_paise'],
    30: ['new_joiner_confirmed', 'no_healthy_loaner_in_city'],
    40: ['became_developer', 'promotion_confirmed', 'grade'],
    50: ['is_memory_bound_m1', 'memory_pressure_verified', 'swap_verified', 'workload_constraint_verified', 'constraint_details',
      'measurement_from', 'measurement_to', 'workload_ref'],
  };
  if (!f || typeof f !== 'object' || Array.isArray(f) || Object.keys(f).some(key => !fields[trigger]?.includes(key))) {
    throw new RequestInputError('Evidence fields do not match the request trigger');
  }
  const date = (v: unknown): number => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
    && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v ? Date.parse(v) : NaN;
  const paise = (v: unknown): bigint | null => typeof v === 'string' && /^\d{1,30}$/.test(v) ? BigInt(v) : null;
  let verified = false;
  if (trigger === 10) {
    const cutoff = new Date(now); cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 5);
    verified = !!evidence.asset_id && ((typeof f.os === 'string' && /^Windows 10(?:\b|$)/i.test(f.os)) ||
      f.is_intel_mac === true || date(f.purchase_date) <= cutoff.getTime());
  } else if (trigger === 20) {
    const repair = paise(f.repair_cost_paise); const replacement = paise(f.replacement_price_paise);
    verified = !!evidence.asset_id && ((Number.isSafeInteger(f.repairs_last_12_months) && Number(f.repairs_last_12_months) >= 3) ||
      (repair !== null && replacement !== null && replacement > 0n && repair * 2n >= replacement));
  } else if (trigger === 30) {
    verified = !!requester.office_city && !!requester.date_of_joining && f.new_joiner_confirmed === true && f.no_healthy_loaner_in_city === true;
  } else if (trigger === 40) {
    verified = f.became_developer === true || (f.promotion_confirmed === true && platformChoice === true &&
      typeof f.grade === 'string' && ['3A', '3B', '3C', '4A', '4B', '5A', '5B'].includes(f.grade));
  } else if (trigger === 50) {
    const constraintVerified = Object.hasOwn(f, 'workload_constraint_verified') || Object.hasOwn(f, 'constraint_details')
      ? f.workload_constraint_verified === true && typeof f.constraint_details === 'string' && !!f.constraint_details.trim() && f.constraint_details.length <= 2000
      : f.is_memory_bound_m1 === true && f.memory_pressure_verified === true && f.swap_verified === true;
    verified = !!evidence.asset_id && constraintVerified &&
      typeof f.workload_ref === 'string' && !!f.workload_ref.trim() && f.workload_ref.length <= 2000 && date(f.measurement_to) <= now.getTime() &&
      date(f.measurement_to) - date(f.measurement_from) >= 7 * 86400000;
  }
  if (!verified) throw new RequestInputError('Recorded evidence does not establish this trigger under the laptop policy');
}

export async function verifyPortalRequest(db: RequestPortalDb, input: Readonly<{
  request_id: string; person_id: string; expected_state_code: number; evidence: TriggerEvidence;
}>): Promise<PortalRequestRead> {
  return db.transaction(async tx => {
    const read = await lockedPortalRead(tx, input.request_id, input.person_id, input.expected_state_code);
    if (!read.allowed_actions.includes('verify')) throw new RequestAccessError('A separate IT employee must verify the trigger');
    const now = new Date();
    const provisional = read.request.beneficiary_provisional_id ? await tx.getProvisional?.(read.request.beneficiary_provisional_id) : null;
    if (read.request.beneficiary_provisional_id && !provisional) throw new RequestConflictError('The request beneficiary is unavailable');
    const subject = provisional?.reconciled_person_id ? await requireEligibleBeneficiary(tx, provisional.reconciled_person_id)
      : provisional ? { person_id: '', name: provisional.full_name, company_email: '', roles: [],
        office_city: await tx.resolveProvisionalCity?.(provisional.location_text) ?? null, date_of_joining: provisional.start_date }
        : read.requester;
    validateTriggerEvidence(read.request.trigger_code!, input.evidence, subject, read.request.platform_choice, now);
    if (![1, 2, 3, 4].includes(input.evidence.sku_code)) throw new RequestInputError('IT must confirm the role-derived catalogue SKU');
    if (read.request.trigger_code === 40 && input.evidence.sku_code !== (input.evidence.facts.became_developer === true ? 1 : 2)) {
      throw new RequestInputError('The confirmed SKU does not match the verified role change');
    }
    if (input.evidence.asset_id && !await tx.assetExists(input.evidence.asset_id)) throw new RequestInputError('Evidence asset was not found');
    const ownerFirst = managerRouting(read.events)?.policy === 'named-org-owner-v1';
    const context = read.events.find(e => e.from_state_code === 205 && e.to_state_code === 210)?.delta.request_context as Record<string, unknown> | undefined;
    if (context && input.evidence.asset_id !== context.asset_id) throw new RequestInputError('Evidence must refer to the submitted asset');
    const manager = ownerFirst ? null : await resolveManagerLeg(tx.approval, read.requester.person_id);
    const beneficiary = read.request.beneficiary_provisional_id ? await tx.getProvisional?.(read.request.beneficiary_provisional_id) : null;
    if (read.request.beneficiary_provisional_id && !beneficiary) throw new RequestConflictError('The request beneficiary is unavailable');
    const submittedRequirement = submittedRequiredManagerId(read.events);
    const requiredManagerIds = [...new Set([...(manager ? [manager.person_id] : []),
      ...(submittedRequirement ? [submittedRequirement] : [])])];
    if (requiredManagerIds.includes(read.requester.person_id)) throw new RequestAccessError('A requester cannot approve their own need');
    const actor = await portalActor(tx, await tx.getPerson(input.person_id), 'IT');
    await tx.confirmSku(input.request_id, input.evidence.sku_code);
    await tx.saveAttestation(read.request, actor, input.evidence, now);
    await tx.workflow.insertRequestEvent({ request_id: input.request_id, event_kind: 'evidence_attestation', approval_leg: null,
      from_state_code: null, to_state_code: null, actor_employee_id: actor.actor_employee_id,
      actor_role_code: actor.actor_role_code, origin_system_code: actor.origin_system_code, event_at: now,
      corrects_event_id: null, delta: { version: 1, trigger_code: read.request.trigger_code, ...input.evidence } });
    await transition(tx.workflow, {}, { request_id: input.request_id, to_state_code: ownerFirst ? 225 : 220,
      actor: { ...actor, actor_role: 'system' }, now,
      delta: ownerFirst ? { version: 1, reason: 'Asset-linked evidence requires Security review' } : { version: 1, routing: { manager_person_id: manager!.person_id, leg_rule: manager!.leg_rule,
        required_manager_person_ids: requiredManagerIds } } });
    return portalRead(tx, await requireRequest(tx.workflow, input.request_id), await tx.getPerson(input.person_id));
  });
}

export async function fulfilPortalRequest(db: RequestPortalDb, input: Readonly<{
  request_id: string; person_id: string; expected_state_code: number; fulfilment: PortalFulfilment;
}>): Promise<PortalRequestRead> {
  return db.transaction(async tx => {
    const read = await lockedPortalRead(tx, input.request_id, input.person_id, input.expected_state_code);
    if (!read.allowed_actions.includes('fulfil')) throw new RequestAccessError('IT must record the fulfilment checks');
    const provisional = read.request.beneficiary_provisional_id ? await tx.getProvisional?.(read.request.beneficiary_provisional_id) : null;
    if (read.request.beneficiary_provisional_id && !provisional) throw new RequestConflictError('The request beneficiary is unavailable');
    const subject = provisional?.reconciled_person_id ? await requireEligibleBeneficiary(tx, provisional.reconciled_person_id)
      : provisional ? { person_id: '', name: provisional.full_name, company_email: '', roles: [],
        office_city: await tx.resolveProvisionalCity?.(provisional.location_text) ?? null, date_of_joining: provisional.start_date }
        : read.requester;
    assertEvidenceRef(input.fulfilment.evidence_ref);
    const { verdict, asset_id } = input.fulfilment;
    const selected = verdict.selected_rung;
    if (read.stamp.request_state_code === 250 && selected !== 4) throw new RequestInputError('Execution requires selection of the received unit');
    if (![2, 4, 9].includes(selected ?? -1) || verdict.rungs.length !== (selected ?? 0) + 1 ||
        verdict.rungs.some((r, i) => r.rung !== i || !r.reason_code.trim() || !r.reason_detail.trim() ||
          (i === selected ? r.outcome !== 'passed' : !['refused', 'unevaluable'].includes(r.outcome)))) {
      throw new RequestInputError('Record every rung through the selected component, stock or purchase outcome');
    }
    assertRungNineReachable(verdict, input.request_id);
    let component: ComponentUpgradePlan | undefined;
    if (selected === 2) {
      const context = read.events.find(e => e.from_state_code === 205 && e.to_state_code === 210)?.delta.request_context as { asset_id: string } | undefined;
      if (![40, 50].includes(Number(read.request.trigger_code)) || !context || asset_id !== context.asset_id || !tx.getComponentAsset)
        throw new RequestInputError('Component upgrade must use the submitted assigned device');
      const plan = input.fulfilment.component_upgrade;
      validateComponentPlan(plan, new Date());
      const asset = await tx.getComponentAsset(context.asset_id, read.requester.person_id);
      await tx.getPerson(read.requester.person_id, true); // Re-authorise after the asset-lock wait.
      assertComponentCapacity(asset, plan!);
      component = { ...plan!, asset };
    } else if (input.fulfilment.component_upgrade) throw new RequestInputError('Component details require rung 2');
    if (read.request.sku_code === null) throw new RequestInputError('IT must confirm the role-derived SKU before fulfilment');
    if (selected === 4 && (!asset_id || !await tx.stockAvailable(asset_id, subject) || !subject.office_city || input.fulfilment.city_confirmed !== true)) {
      throw new RequestInputError('Stock selection requires an existing unit and confirmed availability in the beneficiary city');
    }
    const actor = await portalActor(tx, await tx.getPerson(input.person_id), 'IT');
    const now = new Date();
    await tx.saveFulfilment(input.request_id, verdict, now);
    const delta = { version: 1, ...(component ? { component_upgrade: component } : {}), pool_check: {
        selected_rung: selected, asset_id: asset_id ?? null, evidence_ref: input.fulfilment.evidence_ref,
        office_city: subject.office_city, city_confirmed: input.fulfilment.city_confirmed === true } };
    if (read.stamp.request_state_code === 250) await tx.workflow.insertRequestEvent({ request_id: input.request_id,
      event_kind: 'execution_attempt', approval_leg: null, from_state_code: null, to_state_code: null,
      actor_employee_id: actor.actor_employee_id, actor_role_code: actor.actor_role_code, origin_system_code: actor.origin_system_code,
      event_at: now, corrects_event_id: null, delta });
    else await transition(tx.workflow, {}, { request_id: input.request_id, to_state_code: selected === 4 ? 250 : 240,
      actor: { ...actor, actor_role: 'system' }, now, delta });
    return portalRead(tx, read.request, await tx.getPerson(input.person_id));
  });
}

export async function executePortalRequest(db: RequestPortalDb, input: Readonly<{
  request_id: string; person_id: string; expected_state_code: number;
}>): Promise<PortalRequestRead> {
  return db.transaction(async tx => {
    const read = await lockedPortalRead(tx, input.request_id, input.person_id, input.expected_state_code);
    if (!read.allowed_actions.includes('execute')) throw new RequestAccessError('IT must execute the approved request');
    const pool = [...read.events].reverse().find(e => e.delta.pool_check)?.delta.pool_check as Record<string, unknown> | undefined;
    if (pool?.selected_rung !== 4 || typeof pool.asset_id !== 'string') throw new RequestInputError('Record the purchased unit and its receipt before issuing this request');
    const actor = await portalActor(tx, await tx.getPerson(input.person_id), 'IT');
    const now = new Date();
    let recipient = read.requester;
    if (read.request.beneficiary_provisional_id) {
      const beneficiary = await tx.getProvisional?.(read.request.beneficiary_provisional_id);
      if (!beneficiary?.reconciled_person_id) throw new RequestConflictError('The provisional beneficiary must be reconciled before issue');
      // Re-read eligibility after both request and provisional locks; never issue to the raiser.
      recipient = await requireEligibleBeneficiary(tx, beneficiary.reconciled_person_id);
    }
    const reservation=await tx.getReservation?.(input.request_id);
    if(reservation && (read.request.trigger_code!==30 || reservation.asset_id!==pool.asset_id || reservation.beneficiary_provisional_id!==read.request.beneficiary_provisional_id)) throw new RequestConflictError('Reserved unit no longer matches the approved joiner request');
    if(reservation && !tx.issueReserved) throw new RequestConflictError('Reserved issue is unavailable');
    const movement = reservation ? await tx.issueReserved!(reservation.asset_id,recipient,actor,now,input.request_id) : await tx.issueStock(pool.asset_id, recipient, actor, now, input.request_id);
    if (movement) await tx.workflow.insertRequestEvent({ request_id: input.request_id, event_kind: 'execution_attempt', approval_leg: null,
      from_state_code: null, to_state_code: null, actor_employee_id: actor.actor_employee_id, actor_role_code: actor.actor_role_code,
      origin_system_code: actor.origin_system_code, event_at: now, corrects_event_id: null, delta: { version: 1, movement_id: movement, asset_id: pool.asset_id } });
    await transition(tx.workflow, {}, { request_id: input.request_id, to_state_code: movement ? 260 : 240,
      actor: { ...actor, actor_role: 'system' }, now,
      delta: movement ? { movement_id: movement } : { reason: 'The selected unit is no longer available; finance approval is required.' } });
    return portalRead(tx, read.request, await tx.getPerson(input.person_id));
  });
}

function validateComponentPlan(plan: ComponentUpgradeInput | undefined, now: Date): void {
  if (!plan || plan.memory_upgradeable !== true || !Number.isInteger(plan.max_memory_gb) || plan.max_memory_gb < 16 || plan.max_memory_gb > 1024 || !Number.isInteger(plan.target_ram_gb) || plan.target_ram_gb < 16 || plan.target_ram_gb > 1024
    || !Number.isInteger(plan.quoted_cost_paise) || plan.quoted_cost_paise < 0 || plan.quoted_cost_paise > 2147483647)
    throw new RequestInputError('Record target RAM and component quote in integer paise');
  assertEvidenceRef(plan.eligibility_ref);
  assertEvidenceRef(plan.compatibility_ref);
  if (plan.eligibility_ref.length > 500 || plan.compatibility_ref.length > 500) throw new RequestInputError('Component references must not exceed 500 characters');
  try { parseIndiaDate(plan.remaining_life_until); } catch { throw new RequestInputError('Record the sourced remaining-life date'); }
  const anniversary = new Date(`${indiaDateFromInstant(now.toISOString())}T00:00:00Z`); anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
  if (plan.remaining_life_until <= anniversary.toISOString().slice(0, 10))
    throw new RequestInputError('RAM upgrade requires more than one year of remaining life');
}
function assertComponentCapacity(asset: ComponentAsset, plan: ComponentUpgradeInput): void {
  if (plan.memory_upgradeable !== true || plan.target_ram_gb > plan.max_memory_gb
    || !Number.isInteger(asset.ram_gb) || asset.ram_gb <= 0 || plan.target_ram_gb <= asset.ram_gb
    || /mac|darwin|apple|\bM[1-9]\b/i.test([asset.os, asset.model, asset.cpu].filter(Boolean).join(' ')))
    throw new RequestInputError('The held device must have verified upgradeable memory and a sufficient physical maximum; Mac memory upgrades are not supported');
}
/** Component completion never issues another device or changes its custodian. */
export async function completePortalComponentUpgrade(db: RequestPortalDb, input: ComponentCompletionInput): Promise<PortalRequestRead> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.idempotency_key)
    || input.functional_check_passed !== true || !Number.isInteger(input.installed_ram_gb)
    || !Number.isInteger(input.actual_cost_paise) || input.actual_cost_paise < 0 || input.actual_cost_paise > 2147483647)
    throw new RequestInputError('Record the component completion and a positive functional check');
  const serial = normaliseSerial(input.serial_number);
  if (!serial || typeof input.observed_at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(input.observed_at)
    || !Number.isFinite(Date.parse(input.observed_at)) || Date.parse(input.observed_at) > Date.now())
    throw new RequestInputError('Record the observed serial and a valid past completion time');
  try { parseIndiaDate(input.observed_at.slice(0, 10)); } catch { throw new RequestInputError('Invalid completion date'); }
  assertEvidenceRef(input.evidence_ref);
  const command = { ...input, serial_number: serial, observed_at: new Date(input.observed_at).toISOString() };
  const hash = createHash('sha256').update(JSON.stringify([command.request_id, command.person_id, command.idempotency_key,
    command.serial_number, command.observed_at, command.evidence_ref, command.installed_ram_gb, command.functional_check_passed, command.actual_cost_paise])).digest('hex');
  return db.transaction(async tx => {
    await tx.workflow.lockRequest(input.request_id);
    const request = await requireRequest(tx.workflow, input.request_id);
    const viewer = await tx.getPerson(input.person_id, true);
    if (!isRequestOperator(viewer)) throw new RequestAccessError('Only IT may record component completion');
    const read = await portalRead(tx, request, viewer);
    const previous = read.events.find(e => (e.delta.component_completion as Record<string, unknown> | undefined)?.idempotency_key === input.idempotency_key);
    if (previous) {
      if ((previous.delta.component_completion as Record<string, unknown>).input_hash !== hash || previous.actor_employee_id !== input.person_id)
        throw new RequestConflictError('Component completion key conflicts with the recorded attempt');
      return read;
    }
    if (input.expected_state_code !== 250 || read.stamp.request_state_code !== 250 || !read.allowed_actions.includes('complete_component'))
      throw new RequestConflictError('Component completion requires the current approved execution state');
    const planned = [...read.events].reverse().find(e => e.delta.component_upgrade);
    const plan = planned?.delta.component_upgrade as ComponentUpgradePlan | undefined;
    if (!plan || !tx.getComponentAsset || !tx.completeComponentUpgrade) throw new RequestInputError('Component plan is unavailable');
    validateComponentPlan(plan, new Date());
    if (!await tx.workflow.hasFinanceApprovalEvent(input.request_id)) throw new NoFinanceApprovalError('Finance must approve the component quote');
    if (Date.parse(command.observed_at) < read.stamp.last_transition_at.getTime()) throw new RequestInputError('Completion must follow finance approval');
    if (command.installed_ram_gb !== plan.target_ram_gb || command.actual_cost_paise > plan.quoted_cost_paise)
      throw new RequestInputError('Installed RAM and cost must remain within the approved plan');
    await tx.lockComponentAsset?.(command, plan);
    const current = await tx.getComponentAsset(plan.asset.asset_id, read.requester.person_id);
    await tx.getPerson(read.requester.person_id, true); // An exited holder cannot receive new component work.
    assertComponentCapacity(current, plan);
    if (current.serial_number !== serial || current.ram_gb !== plan.asset.ram_gb
      || current.expected_capture_id !== plan.asset.expected_capture_id || current.expected_movement_id !== plan.asset.expected_movement_id)
      throw new RequestConflictError('The device changed after the component plan; re-assess before completion');
    const receipt = await tx.completeComponentUpgrade(command, plan, read.requester.person_id);
    const actor = await portalActor(tx, viewer, 'IT'); const now = new Date();
    const completion = { ...command, input_hash: hash, asset_id: plan.asset.asset_id, ...receipt };
    await tx.workflow.insertRequestEvent({ request_id: input.request_id, event_kind: 'execution_attempt', approval_leg: null,
      from_state_code: null, to_state_code: null, actor_employee_id: actor.actor_employee_id,
      actor_role_code: actor.actor_role_code, origin_system_code: actor.origin_system_code, event_at: now, corrects_event_id: null,
      delta: { version: 1, movement_id: receipt.movement_id, component_completion: completion } });
    await transition(tx.workflow, {}, { request_id: input.request_id, to_state_code: REQUEST_STATE_COMPONENT_UPGRADED,
      actor: { ...actor, actor_role: 'system' }, now, delta: { component_completion: completion } });
    return portalRead(tx, request, viewer);
  });
}

// --- Loan extension --------------------------------------------------------
// rigor: small — Astra corrective pass (root-feedback.md, second round).
// docs/LOAN-EXTENSION-DECISION-2026-09-08.md (Mohan, 2026-09-08): ItOpsLead or
// Mohan approves; minimum 3 additional India calendar days beyond the
// current approved return date; no maximum. docs/ACCESS-POLICY-TEMPLATE.md:16
// names ItOpsLead as the loaner-extension owner; access-policy role 110
// (loanerOwner, src/services/access-policy.ts:6) resolves both live.
//
// Root-ratified plan: a separate typed extension intent, not a sixth
// acquisition trigger and not new rows on the acquisition `request` table,
// which is structurally an acquisition table (trigger_code SMALLINT NOT
// NULL CHECK IN (10,20,30,40,50), migrations/M07-the-door.up.sql:193-194)
// and cannot hold an extension row. This module owns its own request-shaped
// table (loan_extension_request), its own append-only event log
// (loan_extension_event), and its own state_transition domain_code
// ('loan_extension') on flow 14 (1410 requested, 1420 approved, 1430
// executed, 1440 rejected — Astra's correction, replacing an earlier,
// wrong reuse of flow 02's tail). Every state write consults that
// transition table exactly as `transition()` above consults domain_code
// 'request'; nothing here hardcodes a legal edge. Astra's correction:
// a seeded state_transition row makes an edge LEGAL, it does not itself
// enforce that this specific extension was actually approved with matching
// asset/deadline/approval/holder/executor — that binding lives in the
// movement's own attribute_delta (applyExtensionMovement below) and in
// root's own SQL guard, assembled from this proposal, not claimed here.
//
// The custody-side write is `applyMovement()`'s existing 120->120 edge
// (proposed, not yet seeded): movement_kind_code stays 20 (loan) per root's
// instruction, corrects_movement_id points at the superseded due-date row.
// action_code 490 / entity_type_code 490 "Loan extension" (Astra's
// correction: 110 is already 'Role grant', migrations/M20-google-auth.up.sql:9
// — colliding with it would misattribute every extension audit row as a
// role grant). 490 is unused in both vocabularies as of this sweep of every
// migrations/*.up.sql action/entity_type INSERT.
//
// Idempotency/receipt pattern mirrors executeCustodyCommand exactly
// (custody-portal.ts:172-284): lockOperation(key) -> findReceipt(key) ->
// if found, verify actor_id/input_hash match and return the STORED receipt,
// never a fresh read -> else proceed and store a receipt via the shared
// recordAuditEvent mechanism (action 490, entity_type 490), reusing the
// existing audit trail rather than inventing a parallel one.

export class LoanExtensionRefusedError extends Error {}
export class LoanExtensionAccessError extends Error {}
export class LoanExtensionConflictError extends Error {}

export type LoanExtensionStateCode = number;
export type LoanExtensionOperation = 'raise' | 'decide' | 'execute';

export type LoanExtensionRow = Readonly<{
  extension_id: string;
  idempotency_key: string;
  asset_id: string;
  requester_employee_id: string; // people_employee.person_id is TEXT (migrations/M04-spine.up.sql:91), never UUID
  current_loan_movement_id: string;
  current_return_by: string; // India calendar date, YYYY-MM-DD
  requested_return_by: string;
  reason: string;
  minimum_days_policy_version_id: string; // policy_publication.version_id, UUID (migrations/M29-policy-publication.up.sql:13)
  created_at: Date;
}>;

export type LoanExtensionEventRow = Readonly<{
  event_id: bigint;
  extension_id: string;
  event_kind: LoanExtensionEventKind;
  approval_leg: LoanExtensionApprovalLeg | null;
  from_state_code: LoanExtensionStateCode | null;
  to_state_code: LoanExtensionStateCode | null;
  actor_employee_id: string | null;
  actor_role_code: number;
  origin_system_code: number;
  event_at: Date;
  delta: Readonly<Record<string, unknown>>;
}>;

export type LoanExtensionCurrentRow = Readonly<{
  extension_id: string;
  extension_state_code: LoanExtensionStateCode;
  last_transition_at: Date;
}>;

export type LoanExtensionCurrentLoan = Readonly<{
  asset_id: string;
  current_movement_id: string;
  state_code: number;
  movement_kind_code: number;
  custodian_person_id: string | null;
  custodian_location_id: string | null;
  current_return_by: string | null; // null when the watermark movement carries no loaner_return_by; the service, not the adapter, decides what that means
  /** Walks corrects_movement_id from the watermark to its root — the "arbitrary correction chain" seam root asked to expose, so original physical observation stays reachable through any number of prior extensions. */
  original_movement_id: string;
  original_observed_at: Date;
}>;

export type LoanExtensionStateTransitionRow = Readonly<{
  domain_code: 'loan_extension';
  from_state_code: LoanExtensionStateCode;
  to_state_code: LoanExtensionStateCode;
  actor_role: string;
  guard: string;
}>;

export type LoanExtensionReceipt = Readonly<{
  idempotency_key: string;
  operation: LoanExtensionOperation;
  extension_id: string;
  extension_state_code: LoanExtensionStateCode;
  event_ids: readonly string[];
  audit_event_id: string;
  movement_id: string | null;
  approved_return_by: string | null;
  previous_return_by: string | null;
}>;

export type LoanExtensionDb = Readonly<{
  transaction<T>(fn: (tx: LoanExtensionDb) => Promise<T>): Promise<T>;
  /** locks 'loan-extension-op:<idempotency_key>', the operation-key lock; asset/extension locks are taken separately, after the receipt replay check, matching executeCustodyCommand's own order. */
  lockOperation(idempotency_key: string): Promise<void>;
  /** 'portal-custody:<asset_id>' — the same lock key and order as custody-adapters.ts's own asset lock (custody-adapters.ts:82). */
  lockAsset(asset_id: string): Promise<void>;
  /** 'loan-extension:<extension_id>' — a new namespace, no collision with any existing lock key. */
  lockExtension(extension_id: string): Promise<void>;
  /** Replays a stored receipt by idempotency key, mirroring findReceipt in custody-adapters.ts:110-120: entity_type_code 490, delta->'after'->>'loan_extension_operation_key' = key. Throws on more than one matching row (conflict), same as custody. */
  findReceipt(idempotency_key: string): Promise<null | Readonly<{ actor_id: string; input_hash: string; receipt: LoanExtensionReceipt }>>;
  insertExtension(row: LoanExtensionRow): Promise<void>;
  findExtension(extension_id: string): Promise<LoanExtensionRow | null>;
  insertExtensionEvent(row: Omit<LoanExtensionEventRow, 'event_id'>): Promise<LoanExtensionEventRow>;
  listExtensionEvents(extension_id: string): Promise<readonly LoanExtensionEventRow[]>;
  upsertExtensionCurrent(row: LoanExtensionCurrentRow): Promise<void>;
  findExtensionStateTransition(input: Readonly<{
    domain_code: 'loan_extension';
    from_state_code: LoanExtensionStateCode;
    to_state_code: LoanExtensionStateCode;
    actor_role: string;
  }>): Promise<LoanExtensionStateTransitionRow | null>;
  /** authorise=true also checks status/exit-date/HR-freshness, same posture as custody-adapters.ts's assertAccess; every call site in this module passes true after the relevant lock, per Astra's post-lock recheck correction. */
  getPerson(person_id: string, authorise?: boolean): Promise<PortalPerson>;
  /** True iff person_id currently holds an unrevoked, HR-live access-policy role 110 (loanerOwner) grant — checked with the same freshness posture as custody-adapters.ts's assertAccess (status active, exit date, HR sync fresh), not bare role membership. */
  isLoanerExtensionApprover(person_id: string): Promise<boolean>;
  /** Same freshness posture as isLoanerExtensionApprover, for access-policy role 10 (IT). */
  isItActor(person_id: string): Promise<boolean>;
  /** Reads the current custody row for the asset; null if the asset does not exist. Caller holds lockAsset first. */
  readCurrentLoan(asset_id: string): Promise<LoanExtensionCurrentLoan | null>;
  /** Published loaner.extension_minimum_days, read live at decision time; never hardcoded (custody-portal.ts's readLoanerMaximumDays is the sibling read). Throws if unpublished — an unset dial is a refusal, not a default. */
  readExtensionMinimumDays(decidedAt: Date): Promise<Readonly<{ version_id: string; minimum_days: number }>>;
  /** Writes the administrative 120->120 movement (action_code 490 "Loan extension", proposed) once approved and re-confirmed still valid; corrects_movement_id = the row being extended. attribute_delta binds { loan_extension: { extension_id, approval_event_id, approved_return_by, previous_return_by, previous_movement_id, holder_person_id, executor_person_id, policy_version_id } } — the exact fields root's SQL guard reads. */
  applyExtensionMovement(input: Readonly<{
    asset_id: string;
    expected_movement_id: string;
    custodian_person_id: string | null;
    custodian_location_id: string | null;
    new_return_by: string;
    previous_return_by: string | null;
    holder_person_id: string;
    executor_person_id: string;
    now: Date;
    extension_id: string;
    approval_event_id: string;
    policy_version_id: string;
  }>): Promise<Readonly<{ movement_id: string }>>;
  /** Records one audit row via the shared recordAuditEvent mechanism (audit-log.ts), action 490 / entity_type 490, entity_id = extension_id. Returns the audit_event_id for the receipt. */
  recordExtensionAudit(input: Readonly<{
    actor_person_id: string;
    extension_id: string;
    idempotency_key: string;
    input_hash: string;
    operation: LoanExtensionOperation;
    receipt: Omit<LoanExtensionReceipt, 'audit_event_id'>;
    now: Date;
  }>): Promise<string>;
  /** Scopes extension ids visible to a viewer: their own requests, or any if they hold role 110 or role 10. */
  listExtensionIds(viewer: PortalPerson): Promise<readonly string[]>;
}>;

export type LoanExtensionRead = Readonly<{
  extension: LoanExtensionRow;
  extension_state_code: LoanExtensionStateCode;
  last_transition_at: Date;
  events: readonly LoanExtensionEventRow[];
  allowed_actions: readonly ('approve' | 'reject' | 'execute')[];
  original_observed_at?: Date;
}>;

function indiaDaysBetween(a: string, b: string): number {
  const from = parseIndiaDate(a);
  const to = parseIndiaDate(b);
  const fromUtc = Date.UTC(from.year, from.month - 1, from.day);
  const toUtc = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

function extensionCommandHash(command: Readonly<Record<string, unknown>>): string {
  return createHash('sha256').update(JSON.stringify(command)).digest('hex');
}

async function requireExtension(db: LoanExtensionDb, extension_id: string): Promise<LoanExtensionRow> {
  const row = await db.findExtension(extension_id);
  if (!row) throw new LoanExtensionRefusedError(`loan extension '${extension_id}' was not found`);
  return row;
}

async function extensionStampFromLog(db: LoanExtensionDb, extension_id: string): Promise<Readonly<{ state_code: LoanExtensionStateCode; last_transition_at: Date }>> {
  const events = await db.listExtensionEvents(extension_id);
  const transitions = events.filter(e => e.event_kind === 'transition' && e.to_state_code !== null);
  const last = transitions[transitions.length - 1];
  return { state_code: last?.to_state_code ?? LOAN_EXTENSION_STATE_REQUESTED, last_transition_at: last?.event_at ?? events[0]?.event_at ?? new Date(0) };
}

async function assertLegalExtensionTransition(db: LoanExtensionDb, input: Readonly<{ from_state_code: LoanExtensionStateCode; to_state_code: LoanExtensionStateCode; actor_role: string }>): Promise<void> {
  const row = await db.findExtensionStateTransition({ domain_code: 'loan_extension', ...input });
  if (!row) {
    throw new LoanExtensionRefusedError(
      `loan-extension transition refused: no itam.state_transition row matches domain_code=loan_extension, from_state_code=${input.from_state_code}, to_state_code=${input.to_state_code}, actor_role=${input.actor_role}`,
    );
  }
}

async function loanExtensionRead(db: LoanExtensionDb, extension: LoanExtensionRow, viewerRoles: readonly number[]): Promise<LoanExtensionRead> {
  const stamp = await extensionStampFromLog(db, extension.extension_id);
  const events = await db.listExtensionEvents(extension.extension_id);
  const isApprover = viewerRoles.includes(110);
  const isIt = viewerRoles.includes(10);
  const allowed: ('approve' | 'reject' | 'execute')[] = [];
  if (stamp.state_code === LOAN_EXTENSION_STATE_REQUESTED && isApprover) allowed.push('approve', 'reject');
  if (stamp.state_code === LOAN_EXTENSION_STATE_APPROVED && isIt) allowed.push('execute');
  return { extension, extension_state_code: stamp.state_code, last_transition_at: stamp.last_transition_at, events, allowed_actions: allowed };
}

export async function readPortalLoanExtension(db: LoanExtensionDb, extension_id: string, person_id: string): Promise<LoanExtensionRead | null> {
  return db.transaction(async tx => {
    const viewer = await tx.getPerson(person_id, true);
    const extension = await tx.findExtension(extension_id);
    if (!extension) return null;
    if (extension.requester_employee_id !== person_id && !viewer.roles.includes(110) && !viewer.roles.includes(10) && !viewer.roles.includes(70)) {
      throw new LoanExtensionAccessError('This loan extension is outside your scope');
    }
    return loanExtensionRead(tx, extension, viewer.roles);
  });
}

export async function listPortalLoanExtensions(db: LoanExtensionDb, person_id: string): Promise<readonly LoanExtensionRead[]> {
  return db.transaction(async tx => {
    const viewer = await tx.getPerson(person_id, true);
    const ids = await tx.listExtensionIds(viewer);
    const reads: LoanExtensionRead[] = [];
    for (const id of ids) reads.push(await loanExtensionRead(tx, await requireExtension(tx, id), viewer.roles));
    return reads;
  });
}

/** requestLoanExtension: the current holder raises an extension against their own active loan. Idempotent and receipted, same pattern as executeCustodyCommand. */
export async function requestLoanExtension(db: LoanExtensionDb, input: Readonly<{
  idempotency_key: string;
  requester_employee_id: string;
  asset_id: string;
  requested_return_by: string; // YYYY-MM-DD
  reason: string;
  actor: ActorRef;
  now?: Date;
}>): Promise<LoanExtensionRead> {
  if (!input.actor.actor_employee_id || input.requester_employee_id !== input.actor.actor_employee_id) {
    throw new LoanExtensionAccessError('An extension may only be raised for the signed-in employee');
  }
  const command = { operation: 'raise' as const, idempotency_key: input.idempotency_key, asset_id: input.asset_id,
    requester_employee_id: input.requester_employee_id, requested_return_by: input.requested_return_by, reason: input.reason.trim() };
  const hash = extensionCommandHash(command);
  return db.transaction(async tx => {
    await tx.lockOperation(input.idempotency_key);
    const replay = await tx.findReceipt(input.idempotency_key);
    if (replay) {
      if (replay.actor_id !== input.requester_employee_id || replay.input_hash !== hash) {
        throw new LoanExtensionConflictError('Idempotency key belongs to a different loan extension command');
      }
      return requireExtension(tx, replay.receipt.extension_id).then(row => loanExtensionRead(tx, row, []));
    }
    const now = input.now ?? new Date();
    if (!input.reason.trim() || input.reason.length > 2000) {
      throw new LoanExtensionRefusedError('An extension requires a stated reason of at most 2000 characters');
    }
    parseIndiaDate(input.requested_return_by);
    await tx.lockAsset(input.asset_id);
    // Astra's correction: recheck the requester's own live employment
    // (active, not exited, fresh HR) after the asset lock, not just at the
    // top of the function — a lock wait can span a status change.
    await tx.getPerson(input.requester_employee_id, true);
    const loan = await tx.readCurrentLoan(input.asset_id);
    if (!loan || loan.state_code !== 120 || loan.movement_kind_code !== 20 || loan.current_return_by === null) {
      throw new LoanExtensionRefusedError('This asset is not currently on an active, dated loan');
    }
    if (loan.custodian_person_id !== input.requester_employee_id) {
      throw new LoanExtensionRefusedError("Only the current holder's own loan may be extended by this request");
    }
    const dial = await tx.readExtensionMinimumDays(now);
    const addedDays = indiaDaysBetween(loan.current_return_by, input.requested_return_by);
    if (addedDays < dial.minimum_days) {
      throw new LoanExtensionRefusedError(
        `Requested return date must add at least ${dial.minimum_days} India calendar day(s) beyond the current approved return date (loaner.extension_minimum_days v${dial.version_id})`,
      );
    }
    const extension: LoanExtensionRow = {
      extension_id: randomUUID(),
      idempotency_key: input.idempotency_key,
      asset_id: input.asset_id,
      requester_employee_id: input.requester_employee_id,
      current_loan_movement_id: loan.current_movement_id,
      current_return_by: loan.current_return_by,
      requested_return_by: input.requested_return_by,
      reason: input.reason.trim(),
      minimum_days_policy_version_id: dial.version_id,
      created_at: now,
    };
    await tx.insertExtension(extension);
    const raised = await tx.insertExtensionEvent({
      extension_id: extension.extension_id, event_kind: 'transition', approval_leg: null,
      from_state_code: null, to_state_code: LOAN_EXTENSION_STATE_REQUESTED,
      actor_employee_id: input.actor.actor_employee_id, actor_role_code: input.actor.actor_role_code,
      origin_system_code: input.actor.origin_system_code, event_at: now, delta: { version: 1 },
    });
    await tx.upsertExtensionCurrent({ extension_id: extension.extension_id, extension_state_code: LOAN_EXTENSION_STATE_REQUESTED, last_transition_at: now });
    const receiptBody: Omit<LoanExtensionReceipt, 'audit_event_id'> = { idempotency_key: input.idempotency_key,
      operation: 'raise', extension_id: extension.extension_id, extension_state_code: LOAN_EXTENSION_STATE_REQUESTED,
      event_ids: [String(raised.event_id)], movement_id: null, approved_return_by: null, previous_return_by: null };
    await tx.recordExtensionAudit({ actor_person_id: input.requester_employee_id, extension_id: extension.extension_id,
      idempotency_key: input.idempotency_key, input_hash: hash, operation: 'raise', receipt: receiptBody, now });
    const viewer = await tx.getPerson(input.requester_employee_id);
    return loanExtensionRead(tx, extension, viewer.roles);
  });
}

/** decideLoanExtension: only an explicit, live access-policy role-110 holder (ItOpsLead or Mohan) may approve or reject. Idempotent and receipted. */
export async function decideLoanExtension(db: LoanExtensionDb, input: Readonly<{
  idempotency_key: string; extension_id: string; person_id: string; expected_state_code: LoanExtensionStateCode;
  action: 'approve' | 'reject'; reason?: string; now?: Date;
}>): Promise<LoanExtensionRead> {
  const command = { operation: 'decide' as const, idempotency_key: input.idempotency_key, extension_id: input.extension_id,
    person_id: input.person_id, expected_state_code: input.expected_state_code, action: input.action, reason: input.reason?.trim() ?? null };
  const hash = extensionCommandHash(command);
  return db.transaction(async tx => {
    await tx.lockOperation(input.idempotency_key);
    const replay = await tx.findReceipt(input.idempotency_key);
    if (replay) {
      if (replay.actor_id !== input.person_id || replay.input_hash !== hash) {
        throw new LoanExtensionConflictError('Idempotency key belongs to a different loan extension command');
      }
      return requireExtension(tx, replay.receipt.extension_id).then(row => loanExtensionRead(tx, row, []));
    }
    await tx.lockExtension(input.extension_id);
    const extension = await requireExtension(tx, input.extension_id);
    const stamp = await extensionStampFromLog(tx, extension.extension_id);
    if (stamp.state_code !== input.expected_state_code) {
      throw new LoanExtensionConflictError('The extension request changed. Reload before acting.');
    }
    // Astra's correction: recheck role-110 membership after lockExtension —
    // a revoked grant during the lock wait must refuse identically to never
    // having held it, not be waved through on a pre-lock read.
    if (!(await tx.isLoanerExtensionApprover(input.person_id))) {
      throw new LoanExtensionAccessError('Only an explicit, current loaner-extension approver (access-policy role 110) may decide this extension');
    }
    if (input.person_id === extension.requester_employee_id) {
      throw new LoanExtensionAccessError('A requester cannot approve their own loan extension');
    }
    const now = input.now ?? new Date();
    const approver = await tx.getPerson(input.person_id, true);
    const reason = input.reason?.trim();
    if (input.action === 'reject' && (!reason || reason.length > 1000)) {
      throw new LoanExtensionRefusedError('Rejection requires a reason of at most 1000 characters');
    }
    const to_state_code = input.action === 'approve' ? LOAN_EXTENSION_STATE_APPROVED : LOAN_EXTENSION_STATE_REJECTED;
    await assertLegalExtensionTransition(tx, { from_state_code: stamp.state_code, to_state_code, actor_role: 'loaner_extension_approver' });
    const approvalEvent = await tx.insertExtensionEvent({
      extension_id: input.extension_id, event_kind: input.action === 'approve' ? 'approval' : 'rejection',
      approval_leg: 'loaner_extension', from_state_code: null, to_state_code: null,
      actor_employee_id: approver.person_id, actor_role_code: 110, origin_system_code: 10, event_at: now,
      delta: { version: 1, approved_return_by: extension.requested_return_by, ...(reason ? { reason } : {}) },
    });
    const transitioned = await tx.insertExtensionEvent({
      extension_id: input.extension_id, event_kind: 'transition', approval_leg: null,
      from_state_code: stamp.state_code, to_state_code,
      actor_employee_id: approver.person_id, actor_role_code: 110, origin_system_code: 10, event_at: now,
      delta: { version: 1, approval_event_id: String(approvalEvent.event_id) },
    });
    await tx.upsertExtensionCurrent({ extension_id: input.extension_id, extension_state_code: to_state_code, last_transition_at: now });
    const receiptBody: Omit<LoanExtensionReceipt, 'audit_event_id'> = { idempotency_key: input.idempotency_key,
      operation: 'decide', extension_id: input.extension_id, extension_state_code: to_state_code,
      event_ids: [String(approvalEvent.event_id), String(transitioned.event_id)], movement_id: null,
      approved_return_by: input.action === 'approve' ? extension.requested_return_by : null, previous_return_by: null };
    await tx.recordExtensionAudit({ actor_person_id: approver.person_id, extension_id: input.extension_id,
      idempotency_key: input.idempotency_key, input_hash: hash, operation: 'decide', receipt: receiptBody, now });
    const viewer = await tx.getPerson(input.person_id);
    return loanExtensionRead(tx, extension, viewer.roles);
  });
}

/** executeLoanExtension: IT writes the administrative 120->120 movement. Re-validates the loan under lock; a stale watermark, state or holder change since approval refuses rather than silently re-targeting or claiming a fresh physical observation. Idempotent and receipted. */
export async function executeLoanExtension(db: LoanExtensionDb, input: Readonly<{
  idempotency_key: string; extension_id: string; person_id: string; expected_state_code: LoanExtensionStateCode; now?: Date;
}>): Promise<LoanExtensionRead> {
  const command = { operation: 'execute' as const, idempotency_key: input.idempotency_key, extension_id: input.extension_id,
    person_id: input.person_id, expected_state_code: input.expected_state_code };
  const hash = extensionCommandHash(command);
  return db.transaction(async tx => {
    await tx.lockOperation(input.idempotency_key);
    const replay = await tx.findReceipt(input.idempotency_key);
    if (replay) {
      if (replay.actor_id !== input.person_id || replay.input_hash !== hash) {
        throw new LoanExtensionConflictError('Idempotency key belongs to a different loan extension command');
      }
      return requireExtension(tx, replay.receipt.extension_id).then(row => loanExtensionRead(tx, row, []));
    }
    await tx.lockExtension(input.extension_id);
    const extension = await requireExtension(tx, input.extension_id);
    const stamp = await extensionStampFromLog(tx, extension.extension_id);
    if (stamp.state_code !== input.expected_state_code) {
      throw new LoanExtensionConflictError('The extension request changed. Reload before acting.');
    }
    const events = await tx.listExtensionEvents(input.extension_id);
    const approval = events.find(e => e.event_kind === 'approval' && e.approval_leg === 'loaner_extension');
    if (!approval) throw new LoanExtensionRefusedError('No recorded approval event for this extension');
    const approvedReturnBy = String(approval.delta.approved_return_by ?? extension.requested_return_by);
    await tx.lockAsset(extension.asset_id);
    // Astra's correction: recheck IT membership AFTER the asset lock, not
    // before — a lock wait can span a revocation, and getPerson employment
    // alone (checked once above via requireExtension) does not substitute
    // for a live role-10 grant check.
    if (!(await tx.isItActor(input.person_id))) {
      throw new LoanExtensionAccessError('Only IT may execute an approved loan extension');
    }
    const actor = await tx.getPerson(input.person_id, true);
    await assertLegalExtensionTransition(tx, { from_state_code: stamp.state_code, to_state_code: LOAN_EXTENSION_STATE_EXECUTED, actor_role: 'IT' });
    const now = input.now ?? new Date();
    const loan = await tx.readCurrentLoan(extension.asset_id);
    // Preserve original physical observation: this never claims a fresh
    // recovery or a holder change. A watermark, state, or holder drift since
    // the request was raised means the approved extension no longer
    // describes reality, and the correct exit is to re-raise against the
    // current loan rather than force the stale approval through.
    if (!loan || loan.current_movement_id !== extension.current_loan_movement_id || loan.state_code !== 120 ||
        loan.movement_kind_code !== 20 || loan.custodian_person_id !== extension.requester_employee_id) {
      throw new LoanExtensionRefusedError('The loan changed since this extension was approved; re-raise the extension against the current loan');
    }
    const movement = await tx.applyExtensionMovement({
      asset_id: extension.asset_id, expected_movement_id: extension.current_loan_movement_id,
      custodian_person_id: loan.custodian_person_id, custodian_location_id: loan.custodian_location_id,
      new_return_by: approvedReturnBy, previous_return_by: extension.current_return_by,
      holder_person_id: extension.requester_employee_id, executor_person_id: actor.person_id, now,
      extension_id: input.extension_id, approval_event_id: String(approval.event_id),
      policy_version_id: extension.minimum_days_policy_version_id,
    });
    const executed = await tx.insertExtensionEvent({
      extension_id: input.extension_id, event_kind: 'execution_attempt', approval_leg: null,
      from_state_code: null, to_state_code: null, actor_employee_id: actor.person_id, actor_role_code: 10,
      origin_system_code: 10, event_at: now, delta: { version: 1, movement_id: movement.movement_id, previous_movement_id: extension.current_loan_movement_id },
    });
    const transitioned = await tx.insertExtensionEvent({
      extension_id: input.extension_id, event_kind: 'transition', approval_leg: null,
      from_state_code: stamp.state_code, to_state_code: LOAN_EXTENSION_STATE_EXECUTED,
      actor_employee_id: actor.person_id, actor_role_code: 10, origin_system_code: 10, event_at: now,
      delta: { version: 1, movement_id: movement.movement_id },
    });
    await tx.upsertExtensionCurrent({ extension_id: input.extension_id, extension_state_code: LOAN_EXTENSION_STATE_EXECUTED, last_transition_at: now });
    const receiptBody: Omit<LoanExtensionReceipt, 'audit_event_id'> = { idempotency_key: input.idempotency_key,
      operation: 'execute', extension_id: input.extension_id, extension_state_code: LOAN_EXTENSION_STATE_EXECUTED,
      event_ids: [String(executed.event_id), String(transitioned.event_id)], movement_id: movement.movement_id,
      approved_return_by: approvedReturnBy, previous_return_by: extension.current_return_by };
    await tx.recordExtensionAudit({ actor_person_id: actor.person_id, extension_id: input.extension_id,
      idempotency_key: input.idempotency_key, input_hash: hash, operation: 'execute', receipt: receiptBody, now });
    const viewer = await tx.getPerson(input.person_id);
    return loanExtensionRead(tx, extension, viewer.roles);
  });
}
