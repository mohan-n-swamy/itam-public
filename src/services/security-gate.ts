// C14b security-gate service — pure service over narrow injected db seams.
// Sources:
//   specs/001-itam-phase1/components/C14b.md § CODE: exported surface,
//     enforcement callers, event vocabulary, and named refusals.
//   specs/001-itam-phase1/lld-sections/17-security-gate-tables.md §§ 1-5:
//     applied five-family table shapes mirrored by row/input types below.
//   specs/001-itam-phase1/design/services/gates-and-truth.md §§ 1.1-1.7:
//     append-only latest-event reads, wipe gate order, and refusal wording.
//   migrations/M06-facts-and-dials.up.sql:414-500: applied C14a DDL.

import { randomUUID } from 'node:crypto';
import { applyMovement, type ApplyMovementInput, type MovementDb, type MovementResultRow } from './movement.js';

export const ACTOR_KIND_HUMAN = 10;
export const ACTOR_KIND_SERVICE = 20;

export type ActorKindCode = typeof ACTOR_KIND_HUMAN | typeof ACTOR_KIND_SERVICE;

export type GateActor = Readonly<{
  actor_kind_code: ActorKindCode;
  actor_id: string;
}>;

export type BarEventRow = Readonly<{
  event_id: string;
  asset_id: string;
  event_kind_code: number;
  reason_code: number | null;
  actor_kind_code: number;
  actor_id: string;
  event_at: Date;
  recorded_at: Date;
  corrects_event_id: string | null;
}>;

export type CompatVerdictEventRow = Readonly<{
  event_id: string;
  asset_id: string;
  compat_verdict_code: number;
  verdict_source_code: number;
  captured_on: string;
  actor_kind_code: number;
  actor_id: string;
  event_at: Date;
  recorded_at: Date;
  corrects_event_id: string | null;
}>;

export type WipeDisposalEventRow = Readonly<{
  event_id: string;
  asset_id: string;
  event_kind_code: number;
  method: string | null;
  document_id: string | null;
  actor_kind_code: number;
  actor_id: string;
  event_at: Date;
  recorded_at: Date;
  corrects_event_id: string | null;
}>;

export type ForceReplacementEventRow = Readonly<{
  event_id: string;
  asset_id: string;
  request_id: string;
  trigger_code: number;
  actor_kind_code: number;
  actor_id: string;
  event_at: Date;
  recorded_at: Date;
  corrects_event_id: string | null;
}>;

export type LossEventRow = Readonly<{
  event_id: string;
  asset_id: string;
  event_kind_code: number;
  circumstances: string | null;
  findings: string | null;
  external_reference: string | null;
  actor_kind_code: number;
  actor_id: string;
  event_at: Date;
  recorded_at: Date;
  corrects_event_id: string | null;
}>;

export type BarState = Readonly<{
  bar_state_code: number;
  bar_state_alias: string;
  reason_code: number | null;
  event_at: Date;
}>;

export type WipeGate = 'backup_confirmed' | 'wipe_attested' | 'wipe_verified' | 'itad_certificate_attached';

export type SecurityGateVocabulary = Readonly<{
  isBarPlaced(event_kind_code: number): boolean;
  isBarLifted(event_kind_code: number): boolean;
  barStateCodeFor(alias: 'barred' | 'not_barred'): number;
  barStateAliasFor(code: number): string;
  wipeGateFor(event_kind_code: number): WipeGate;
}>;

export type GateEvent =
  | Readonly<{
      family: 'bar';
      asset_id: string;
      event_kind_code: number;
      reason_code: number | null;
      actor: GateActor;
      event_at?: Date;
      recorded_at?: Date;
      corrects_event_id?: string | null;
    }>
  | Readonly<{
      family: 'compat_verdict';
      asset_id: string;
      compat_verdict_code: number;
      verdict_source_code: number;
      captured_on: string;
      actor: GateActor;
      event_at?: Date;
      recorded_at?: Date;
      corrects_event_id?: string | null;
    }>
  | Readonly<{
      family: 'wipe_disposal';
      asset_id: string;
      event_kind_code: number;
      method?: string | null;
      document_id?: string | null;
      actor: GateActor;
      event_at?: Date;
      recorded_at?: Date;
      corrects_event_id?: string | null;
    }>
  | Readonly<{
      family: 'loss';
      asset_id: string;
      event_kind_code: number;
      circumstances?: string | null;
      findings?: string | null;
      external_reference?: string | null;
      actor: GateActor;
      event_at?: Date;
      recorded_at?: Date;
      corrects_event_id?: string | null;
    }>;

export type SecurityGateTx = Readonly<{
  listBarEvents(asset_id: string): Promise<readonly BarEventRow[]>;
  listBarEventsBulk(asset_ids: readonly string[]): Promise<readonly BarEventRow[]>;
  insertBarEvent(row: BarEventRow): Promise<void>;
  insertCompatVerdictEvent(row: CompatVerdictEventRow): Promise<void>;
  listWipeDisposalEvents(asset_id: string): Promise<readonly WipeDisposalEventRow[]>;
  insertWipeDisposalEvent(row: WipeDisposalEventRow): Promise<void>;
  insertForceReplacementEvent(row: ForceReplacementEventRow): Promise<void>;
  insertLossEvent(row: LossEventRow): Promise<void>;
}>;

export type SecurityGateDb = Readonly<{
  transaction<T>(fn: (tx: SecurityGateTx) => Promise<T>): Promise<T>;
}>;

export type AuditSink = Readonly<{
  recordGateEvent(input: Readonly<{ family: GateEvent['family'] | 'force_replacement'; event_id: string; actor: GateActor }>): Promise<void>;
}>;

export type RequestWorkflowPort = Readonly<{
  raiseReplacementRequest(input: Readonly<{ asset_id: string; trigger_code: number; actor: GateActor; now: Date }>): Promise<Readonly<{ request_id: string }>>;
}>;

export class BarredAssetReissueRefusedError extends Error {}
export class BackupRequiredBeforeWipeError extends Error {}
export class WipeRequiredBeforeReissueError extends Error {}
export class WipeRequiredBeforeEwasteError extends Error {}
export class DisposalCertificateRequiredError extends Error {}
export class AttesterVerifierMatchError extends Error {}
export class MissingCloseRefusedError extends Error {}

export function needsLiveWireForceReplacementTriggerMapping(): never {
  throw new Error('NEEDS_LIVE_WIRE: N29 forced-replacement trigger mapping');
}

export function refuseEndpointSyncVerdictWriter(): never {
  throw new Error(
    'NEEDS_LIVE_WIRE: endpoint-sync verdict writer refused — no service identity holds verdict-write rights (C14-SUPERSEDED marker; gates-and-truth.md § 1.3).',
  );
}

/** gates-and-truth.md § 1.2a: latest bar event wins; no stored is_barred flag. */
export async function isBarred(db: SecurityGateDb, vocabulary: SecurityGateVocabulary, asset_id: string): Promise<BarState> {
  return db.transaction(async (tx: SecurityGateTx): Promise<BarState> => {
    const events = await tx.listBarEvents(asset_id);
    return barStateFromEvents(vocabulary, events);
  });
}

/** gates-and-truth.md § 1.2a: bulk shape for pool-read/S9 without an N+1. */
export async function isBarredBulk(
  db: SecurityGateDb,
  vocabulary: SecurityGateVocabulary,
  asset_ids: readonly string[],
): Promise<ReadonlyMap<string, BarState>> {
  return db.transaction(async (tx: SecurityGateTx): Promise<ReadonlyMap<string, BarState>> => {
    const events = await tx.listBarEventsBulk(asset_ids);
    const byAsset = new Map<string, BarEventRow[]>();
    for (const event of events) {
      const rows = byAsset.get(event.asset_id) ?? [];
      rows.push(event);
      byAsset.set(event.asset_id, rows);
    }
    return new Map(asset_ids.map((asset_id: string): readonly [string, BarState] => [asset_id, barStateFromEvents(vocabulary, byAsset.get(asset_id) ?? [])]));
  });
}

/** C14b.md § CODE: every write appends against one of C14a's five family tables. */
export async function recordGateEvent(
  db: SecurityGateDb,
  vocabulary: SecurityGateVocabulary,
  event: GateEvent,
  auditSink?: AuditSink,
): Promise<string> {
  return db.transaction(async (tx: SecurityGateTx): Promise<string> => {
    const event_id = randomUUID();
    if (event.family === 'compat_verdict' && event.actor.actor_kind_code === ACTOR_KIND_SERVICE) {
      refuseEndpointSyncVerdictWriter();
    }
    if (event.family === 'wipe_disposal') {
      await assertWipeWriteAllowed(tx, vocabulary, event);
    }
    // A loss event may close the investigation; it never moves or closes the asset
    // (gates-and-truth §1.1). Loss codes are not wipe/disposal gate codes.

    await insertGateEvent(tx, event_id, event);
    await auditSink?.recordGateEvent({ family: event.family, event_id, actor: event.actor });
    return event_id;
  });
}

/** gates-and-truth.md § 1.3: raises a request carrying an existing trigger_code; N29 decides which one. */
export async function raiseForceReplacement(
  db: SecurityGateDb,
  requestWorkflow: RequestWorkflowPort,
  input: Readonly<{ asset_id: string; trigger_code: number | null; actor: GateActor; now?: Date }>,
  auditSink?: AuditSink,
): Promise<ForceReplacementEventRow> {
  if (input.trigger_code === null) {
    needsLiveWireForceReplacementTriggerMapping();
  }
  const trigger_code = input.trigger_code;
  return db.transaction(async (tx: SecurityGateTx): Promise<ForceReplacementEventRow> => {
    const now = input.now ?? new Date();
    const request = await requestWorkflow.raiseReplacementRequest({
      asset_id: input.asset_id,
      trigger_code,
      actor: input.actor,
      now,
    });
    const row: ForceReplacementEventRow = {
      event_id: randomUUID(),
      asset_id: input.asset_id,
      request_id: request.request_id,
      trigger_code,
      actor_kind_code: input.actor.actor_kind_code,
      actor_id: input.actor.actor_id,
      event_at: now,
      recorded_at: now,
      corrects_event_id: null,
    };
    await tx.insertForceReplacementEvent(row);
    await auditSink?.recordGateEvent({ family: 'force_replacement', event_id: row.event_id, actor: input.actor });
    return row;
  });
}

/** C14b.md § CODE: pool-read filtering is UX optimisation; still calls isBarredBulk. */
export async function filterBarredFromPool<T extends Readonly<{ asset_id: string }>>(
  db: SecurityGateDb,
  vocabulary: SecurityGateVocabulary,
  rows: readonly T[],
): Promise<readonly T[]> {
  const states = await isBarredBulk(db, vocabulary, rows.map((row: T): string => row.asset_id));
  return rows.filter((row: T): boolean => states.get(row.asset_id)?.bar_state_alias !== 'barred');
}

/** gates-and-truth.md § 1.2a: movement-log transition hook enforces inside custody transaction. */
export async function applyMovementWithSecurityGate(
  movementDb: MovementDb,
  gateDb: SecurityGateDb,
  vocabulary: SecurityGateVocabulary,
  input: ApplyMovementInput,
): Promise<MovementResultRow> {
  if (isIssueMovement(input)) {
    await assertAssetMayBeReissued(gateDb, vocabulary, input.asset_id);
  }
  return applyMovement(movementDb, input);
}

/** gates-and-truth.md § 1.7: no re-issue of barred or unwiped data-bearing asset. */
export async function assertAssetMayBeReissued(
  db: SecurityGateDb,
  vocabulary: SecurityGateVocabulary,
  asset_id: string,
): Promise<void> {
  const bar = await isBarred(db, vocabulary, asset_id);
  if (bar.bar_state_alias === 'barred') {
    throw new BarredAssetReissueRefusedError(
      'no re-issue of a barred asset (transition path, not a page component)',
    );
  }
  await db.transaction(async (tx: SecurityGateTx): Promise<void> => {
    const gates = evidenceGates(vocabulary, await tx.listWipeDisposalEvents(asset_id));
    if (gates.backup_confirmed && !gates.wipe_attested) {
      throw new WipeRequiredBeforeReissueError(
        'no re-issue until wiped, for any data-bearing category',
      );
    }
  });
}

/** gates-and-truth.md § 1.7: no recycle/e-waste handover until wiped, verified, and certificate attached. */
export async function assertEwasteHandoverAllowed(
  db: SecurityGateDb,
  vocabulary: SecurityGateVocabulary,
  asset_id: string,
): Promise<void> {
  return db.transaction(async (tx: SecurityGateTx): Promise<void> => {
    const gates = evidenceGates(vocabulary, await tx.listWipeDisposalEvents(asset_id));
    if (!gates.wipe_attested) {
      throw new WipeRequiredBeforeEwasteError(
        'no recycle or e-waste handover until wiped, for any data-bearing category',
      );
    }
    if (!gates.wipe_verified || !gates.itad_certificate_attached) {
      throw new DisposalCertificateRequiredError(
        'no disposal until wipe is verified by a non-attester with the ITAD certificate attached',
      );
    }
  });
}

/** Corrections are reversal plus re-entry; neither reversal nor original is current evidence. */
export function effectiveGateEvents<T extends Readonly<{ event_id: string; corrects_event_id: string | null }>>(events: readonly T[]): T[] {
  const reversed = new Set(events.map(event => event.corrects_event_id).filter(id => id !== null));
  return events.filter(event => event.corrects_event_id === null && !reversed.has(event.event_id));
}

function barStateFromEvents(vocabulary: SecurityGateVocabulary, events: readonly BarEventRow[]): BarState {
  const latest = latestByEventAt(effectiveGateEvents(events));
  if (latest !== null && vocabulary.isBarPlaced(latest.event_kind_code)) {
    const code = vocabulary.barStateCodeFor('barred');
    return {
      bar_state_code: code,
      bar_state_alias: vocabulary.barStateAliasFor(code),
      reason_code: latest.reason_code,
      event_at: latest.event_at,
    };
  }
  if (latest !== null && !vocabulary.isBarLifted(latest.event_kind_code)) {
    throw new Error(`Unknown bar event ${latest.event_kind_code}`);
  }
  const code = vocabulary.barStateCodeFor('not_barred');
  return {
    bar_state_code: code,
    bar_state_alias: vocabulary.barStateAliasFor(code),
    reason_code: latest?.reason_code ?? null,
    event_at: latest?.event_at ?? new Date(0),
  };
}

function latestByEventAt<T extends Readonly<{ event_at: Date; event_id: string }>>(events: readonly T[]): T | null {
  const sorted = [...events].sort((left: T, right: T): number => {
    const byTime = left.event_at.getTime() - right.event_at.getTime();
    return byTime === 0 ? left.event_id.localeCompare(right.event_id) : byTime;
  });
  return sorted.at(-1) ?? null;
}

async function assertWipeWriteAllowed(
  tx: SecurityGateTx,
  vocabulary: SecurityGateVocabulary,
  event: Extract<GateEvent, { family: 'wipe_disposal' }>,
): Promise<void> {
  const gate = vocabulary.wipeGateFor(event.event_kind_code);
  const prior = await tx.listWipeDisposalEvents(event.asset_id);
  const gates = evidenceGates(vocabulary, prior);
  if ((gate === 'wipe_attested' || gate === 'wipe_verified') && !gates.backup_confirmed) {
    throw new BackupRequiredBeforeWipeError('no wipe until backup confirmed');
  }
  if (gate === 'wipe_verified') {
    const attester = latestGateActor(vocabulary, prior, 'wipe_attested');
    if (attester !== null && attester.actor_kind_code === event.actor.actor_kind_code && attester.actor_id === event.actor.actor_id) {
      throw new AttesterVerifierMatchError(
        'AttesterVerifierMatchError: wipe_verified requires a different actor from the attester (C14b.md § CODE; N31 carried).',
      );
    }
  }
}

function evidenceGates(
  vocabulary: SecurityGateVocabulary,
  rows: readonly WipeDisposalEventRow[],
): Readonly<Record<WipeGate, boolean>> {
  const gates: Record<WipeGate, boolean> = {
    backup_confirmed: false,
    wipe_attested: false,
    wipe_verified: false,
    itad_certificate_attached: false,
  };
  for (const row of effectiveGateEvents(rows)) {
    gates[vocabulary.wipeGateFor(row.event_kind_code)] = true;
  }
  return gates;
}

function latestGateActor(
  vocabulary: SecurityGateVocabulary,
  rows: readonly WipeDisposalEventRow[],
  gate: WipeGate,
): Readonly<{ actor_kind_code: number; actor_id: string }> | null {
  const matching = effectiveGateEvents(rows).filter((row: WipeDisposalEventRow): boolean => vocabulary.wipeGateFor(row.event_kind_code) === gate);
  const latest = latestByEventAt(matching);
  return latest === null ? null : { actor_kind_code: latest.actor_kind_code, actor_id: latest.actor_id };
}

function isIssueMovement(input: ApplyMovementInput): boolean {
  return input.action_code === 10 && (input.to_state_code === 120 || input.to_state_code === 130);
}

async function insertGateEvent(tx: SecurityGateTx, event_id: string, event: GateEvent): Promise<void> {
  const event_at = event.event_at ?? new Date();
  const recorded_at = event.recorded_at ?? new Date();
  if (event.family === 'bar') {
    await tx.insertBarEvent({ ...event.actor, event_id, asset_id: event.asset_id, event_kind_code: event.event_kind_code, reason_code: event.reason_code, event_at, recorded_at, corrects_event_id: event.corrects_event_id ?? null });
    return;
  }
  if (event.family === 'compat_verdict') {
    await tx.insertCompatVerdictEvent({ ...event.actor, event_id, asset_id: event.asset_id, compat_verdict_code: event.compat_verdict_code, verdict_source_code: event.verdict_source_code, captured_on: event.captured_on, event_at, recorded_at, corrects_event_id: event.corrects_event_id ?? null });
    return;
  }
  if (event.family === 'wipe_disposal') {
    await tx.insertWipeDisposalEvent({ ...event.actor, event_id, asset_id: event.asset_id, event_kind_code: event.event_kind_code, method: event.method ?? null, document_id: event.document_id ?? null, event_at, recorded_at, corrects_event_id: event.corrects_event_id ?? null });
    return;
  }
  await tx.insertLossEvent({ ...event.actor, event_id, asset_id: event.asset_id, event_kind_code: event.event_kind_code, circumstances: event.circumstances ?? null, findings: event.findings ?? null, external_reference: event.external_reference ?? null, event_at, recorded_at, corrects_event_id: event.corrects_event_id ?? null });
}
