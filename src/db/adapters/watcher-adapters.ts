// watcher-adapters — pg-backed implementations of the four watcher-cluster db
// interfaces, over src/db/pool.ts's Queryable/DbHandle. search_path is pinned to
// itam per connection (pool.ts), so every statement below uses UNQUALIFIED table
// names, exactly as the migrations that created them do for the tables outside
// the itam.* namespace (sync_state, people_employee, people_movement_event,
// reminder_event) and as search_path resolves for the itam.*-qualified ones
// (reconciliation_*) all the same.
//
// Adapters are dumb pipes (per this pack's own convention, mirrored from every
// service file's own db-interface comment): parameterised SQL only, row mapping
// to the service's row types, and no error translation — whatever pg throws
// propagates untranslated, because translation is the service's job.
//
// One factory per service db interface:
//   createSyncHealthDb        — src/services/sync-health.ts's SyncHealthDb
//   createReminderEngineDb    — src/services/reminder-engine.ts's ReminderEngineDb
//   createReconciliationDb    — src/services/reconciliation.ts's ReconciliationDb
//   createhrmsSyncQueries — src/services/hrms-sync.ts's hrmsSyncQueries
//
// Storage and authority boundaries:
//   - createSyncHealthDb uses M12/C5b's append-only event tables. Source inventory,
//     code mappings, staleness policy and producers remain the services' live-wire
//     seams; this adapter supplies none of those facts.
//   - createhrmsSyncQueries.recordAuditEvent: wired with the explicit
//     approved service actor (kind 20 / service 10 / action 100 / entity 10).
//     The adapter never invents an actor — AuditEventInput carries the codes.

import { serializeAuditDelta } from '../../services/audit-log.js';
import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../pool.js';
import { indiaDateFromInstant } from '../../shared/india-time.js';
import type {
  BreakerTransitionRow,
  SyncHealthDb,
  SyncRunRow,
} from '../../services/sync-health.js';
import {
  CUSTODY_STATE_ISSUED_TO_PERSON,
  CUSTODY_STATE_PENDING_INSPECTION,
  CUSTODY_STATE_PENDING_RETRIEVAL,
  MOVEMENT_KIND_LOAN,
  QUEUE_OVERDUE_LOANERS,
  QUEUE_PENDING_RETRIEVAL,
  QUEUE_WIPE_PENDING,
  REMINDER_EVENT_SEND,
  WIPE_EVIDENCE_KIND_CODES,
  type ActorKindCode,
  type QueueSourceFact,
  type ReminderEngineDb,
  type ReminderEventRow,
  type ReminderEventTypeCode,
  type S8QueueFactSource,
} from '../../services/reminder-engine.js';
import type {
  CycleScope,
  DiscrepancyEventKind,
  DiscrepancyEventRow,
  ObservationKind,
  ReconciliationAccuracyReportRow,
  ReconciliationCycleClosureRow,
  ReconciliationCycleRow,
  ReconciliationDb,
  ReconciliationObservationRow,
} from '../../services/reconciliation.js';
import type {
  AuditEventInput,
  hrmsSyncQueries,
  MovementEventInsert,
  NormalizedEmployeeRow,
  PreviousEmployeeSnapshotRow,
  SyncStateUpdateInput,
} from '../../services/hrms-sync.js';
import { hrms_EXTERNAL_SYSTEM_CODE } from '../../services/hrms-sync.js';
import type { PersonStatus } from '../../services/people-read.js';

// ---------------------------------------------------------------------------
// A DATE column (reminder_event.snooze_until) arrives from pg as a JS Date at
// LOCAL midnight of that calendar day (node-postgres's default DATE parser
// builds `new Date(y, m, d)`); the service types the field as a 'YYYY-MM-DD'
// string. Read the local calendar parts back — toISOString() would shift the
// day whenever the process runs east of UTC (actual PG rehearsal 2026-09-08:
// '2030-01-01' read back as '2029-12-31' under Asia/Kolkata).
// ---------------------------------------------------------------------------
function dateColumnToString(value: unknown): string {
  if (value instanceof Date) {
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  return String(value);
}

// ===========================================================================
// createSyncHealthDb — SyncHealthDb over M12's sync_run / breaker_transition.
// LLD20 specifies append-only writes and ascending event-time reads. The caller
// supplies the transaction; database constraints/errors are not reinterpreted.
// ===========================================================================

const SYNC_RUN_COLUMNS =
  'sync_run_id, source_code, started_at, finished_at, outcome_code, rows_seen, ' +
  'breaker_verdict_code, error_code, idempotency_key';
const BREAKER_TRANSITION_COLUMNS =
  'breaker_transition_id, source_code, sync_run_id, breaker_state_code, ' +
  'breaker_reason_code, transitioned_at';

function mapSyncRunRow(r: Record<string, unknown>): SyncRunRow {
  return {
    sync_run_id: r.sync_run_id as string,
    source_code: r.source_code as string,
    started_at: r.started_at as Date,
    finished_at: r.finished_at as Date,
    outcome_code: Number(r.outcome_code),
    rows_seen: Number(r.rows_seen),
    breaker_verdict_code: r.breaker_verdict_code === null ? null : Number(r.breaker_verdict_code),
    error_code: r.error_code === null ? null : Number(r.error_code),
    idempotency_key: r.idempotency_key as string,
  };
}

function mapBreakerTransitionRow(r: Record<string, unknown>): BreakerTransitionRow {
  return {
    breaker_transition_id: r.breaker_transition_id as string,
    source_code: r.source_code as string,
    sync_run_id: r.sync_run_id as string,
    breaker_state_code: Number(r.breaker_state_code),
    breaker_reason_code: r.breaker_reason_code === null ? null : Number(r.breaker_reason_code),
    transitioned_at: r.transitioned_at as Date,
  };
}

export function createSyncHealthDb(db: Queryable): SyncHealthDb {
  return {
    async insertSyncRun(row: SyncRunRow): Promise<void> {
      await db.query(
        `INSERT INTO sync_run (${SYNC_RUN_COLUMNS}) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [row.sync_run_id, row.source_code, row.started_at, row.finished_at, row.outcome_code,
          row.rows_seen, row.breaker_verdict_code, row.error_code, row.idempotency_key],
      );
    },
    async insertBreakerTransition(row: BreakerTransitionRow): Promise<void> {
      await db.query(
        `INSERT INTO breaker_transition (${BREAKER_TRANSITION_COLUMNS}) VALUES ($1, $2, $3, $4, $5, $6)`,
        [row.breaker_transition_id, row.source_code, row.sync_run_id, row.breaker_state_code,
          row.breaker_reason_code, row.transitioned_at],
      );
    },
    async listSyncRuns(source_code: string): Promise<readonly SyncRunRow[]> {
      const res = await db.query(
        `SELECT ${SYNC_RUN_COLUMNS} FROM sync_run WHERE source_code = $1 ORDER BY started_at ASC`,
        [source_code],
      );
      return res.rows.map(mapSyncRunRow);
    },
    async listBreakerTransitions(source_code: string): Promise<readonly BreakerTransitionRow[]> {
      const res = await db.query(
        `SELECT ${BREAKER_TRANSITION_COLUMNS} FROM breaker_transition ` +
          'WHERE source_code = $1 ORDER BY transitioned_at ASC',
        [source_code],
      );
      return res.rows.map(mapBreakerTransitionRow);
    },
    async findSyncRun(sync_run_id: string): Promise<SyncRunRow | null> {
      const res = await db.query(`SELECT ${SYNC_RUN_COLUMNS} FROM sync_run WHERE sync_run_id = $1`, [sync_run_id]);
      return res.rows.length === 0 ? null : mapSyncRunRow(res.rows[0]);
    },
    async findSyncRunByIdempotencyKey(idempotency_key: string): Promise<SyncRunRow | null> {
      const res = await db.query(`SELECT ${SYNC_RUN_COLUMNS} FROM sync_run WHERE idempotency_key = $1`, [idempotency_key]);
      return res.rows.length === 0 ? null : mapSyncRunRow(res.rows[0]);
    },
  };
}

// ===========================================================================
// createReminderEngineDb — ReminderEngineDb over the applied `reminder_event`
// table (migrations/M08-readers-and-watchers.up.sql, partition C24). Column
// list mirrors the DDL field for field.
// ===========================================================================

const REMINDER_EVENT_COLUMNS =
  'reminder_event_id, event_type_code, exception_row_id, rung, channel, recipient, ' +
  'actor_kind_code, actor_id, reason_code, snooze_until, cleared_by_event_id, ' +
  'idempotency_key, event_at, recorded_at';

function mapReminderEventRow(r: Record<string, unknown>): ReminderEventRow {
  return {
    reminder_event_id: r.reminder_event_id as string,
    event_type_code: Number(r.event_type_code) as ReminderEventTypeCode,
    exception_row_id: r.exception_row_id as string,
    rung: r.rung === null ? null : Number(r.rung),
    channel: r.channel as string | null,
    recipient: r.recipient as string | null,
    actor_kind_code: r.actor_kind_code === null ? null : (Number(r.actor_kind_code) as ActorKindCode),
    actor_id: r.actor_id as string | null,
    reason_code: r.reason_code === null ? null : Number(r.reason_code),
    snooze_until: r.snooze_until === null ? null : dateColumnToString(r.snooze_until),
    cleared_by_event_id: r.cleared_by_event_id as string | null,
    idempotency_key: r.idempotency_key as string | null,
    event_at: r.event_at as Date,
    recorded_at: r.recorded_at as Date,
  };
}

/** pg adapter for src/services/reminder-engine.ts's ReminderEngineDb. */
export function createReminderEngineDb(db: Queryable): ReminderEngineDb {
  return {
    async insertReminderEvent(row: ReminderEventRow): Promise<void> {
      await db.query(
        `INSERT INTO reminder_event (${REMINDER_EVENT_COLUMNS}) ` +
          'VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)',
        [
          row.reminder_event_id,
          row.event_type_code,
          row.exception_row_id,
          row.rung,
          row.channel,
          row.recipient,
          row.actor_kind_code,
          row.actor_id,
          row.reason_code,
          row.snooze_until,
          row.cleared_by_event_id,
          row.idempotency_key,
          row.event_at,
          row.recorded_at,
        ],
      );
    },

    async findSendByIdempotencyKey(idempotency_key: string): Promise<ReminderEventRow | null> {
      // Mirrors reminder_event_send_idempotency_uq exactly: a partial unique
      // index scoped to event_type_code = 10 (send rows only).
      const res = await db.query(
        `SELECT ${REMINDER_EVENT_COLUMNS} FROM reminder_event ` +
          'WHERE idempotency_key = $1 AND event_type_code = $2',
        [idempotency_key, REMINDER_EVENT_SEND],
      );
      return res.rows.length === 0 ? null : mapReminderEventRow(res.rows[0]);
    },

    async listReminderEvents(exception_row_id: string): Promise<readonly ReminderEventRow[]> {
      const res = await db.query(
        `SELECT ${REMINDER_EVENT_COLUMNS} FROM reminder_event WHERE exception_row_id = $1`,
        [exception_row_id],
      );
      return res.rows.map(mapReminderEventRow);
    },
  };
}

// ===========================================================================
// createQueueFactReader — the S8 due-fact readers (swarm lane kimi-queues,
// 2026-09-08). Each reader is the verbatim lawful query its source names:
//   - overdue loaners: current custody 0120, latest movement kind 20 (loan),
//     loaner_return_by < today (watchers.md § 1.2: "state 0120 with
//     movement_kind_code = loan and loaner_return_by < today, never a query
//     over the loaner-pool state"; 24-svc-watchers.md § runReminderSweep).
//   - pending retrieval: custody state 0180 (M02 seed), custodian person joined
//     for status and exit date.
//   - wipe pending: custody state 0190 + data_bearing + no wipe attested/verified
//     event (watchers.md § 1.2; wipe_event_kind codes seeded by M25).
// exception_row_id is the custody movement UUID (as_of_movement_id) — provenance
// to the source row, no minting. Comparison dates arrive as parameters; the
// India-calendar "today" is computed by the caller (india-time.ts), never here.
// ===========================================================================

const QUEUE_FACT_SELECT =
  'cs.as_of_movement_id AS exception_row_id, cs.asset_id, m.loaner_return_by::text AS loaner_return_by, ' +
  'm.event_at, cs.custodian_person_id, p.first_name, p.last_name, p.status AS person_status, ' +
  'p.date_of_exit::text AS date_of_exit, a.serial_number, a.asset_tag, a.model, ' +
  'a.purchase_date::text AS purchase_date, a.ram, a.disk';

const QUEUE_FACT_JOINS =
  'FROM asset_current_state cs ' +
  'JOIN movement m ON m.movement_id = cs.as_of_movement_id ' +
  'JOIN asset a ON a.asset_id = cs.asset_id ' +
  'LEFT JOIN people_employee p ON p.person_id = cs.custodian_person_id';

function mapQueueHolder(r: Record<string, unknown>): QueueSourceFact['holder'] {
  if (r.custodian_person_id === null) return null;
  const first = r.first_name as string | null;
  const last = r.last_name as string | null;
  const display = [first, last].filter((part) => part !== null && part !== '').join(' ');
  return {
    person_id: r.custodian_person_id as string,
    display_name: display === '' ? null : display,
    person_status: r.person_status as string,
    date_of_exit: r.date_of_exit as string | null,
  };
}

function mapQueueAsset(r: Record<string, unknown>): QueueSourceFact['asset'] {
  return {
    asset_id: r.asset_id as string,
    serial_number: r.serial_number as string | null,
    asset_tag: r.asset_tag as string | null,
    model: r.model as string | null,
    purchase_date: r.purchase_date as string | null,
    ram: r.ram as string | null,
    disk: r.disk as string | null,
  };
}

/** The read seam people-routes.ts's S8 endpoints consume — the service-level
 * S8QueueFactSource, aliased here so the adapter's factory name reads in
 * watcher terms. Implemented by this pg adapter in production and faked in
 * route tests, per the house pattern. */
export type QueueFactReader = S8QueueFactSource;

export function createQueueFactReader(db: Queryable): QueueFactReader {
  return {
    async listOverdueLoanerFacts(today: string): Promise<readonly QueueSourceFact[]> {
      const res = await db.query(
        `SELECT ${QUEUE_FACT_SELECT} ${QUEUE_FACT_JOINS} ` +
          'WHERE cs.state_code = $1 AND cs.custodian_kind_code = 10 ' +
          'AND m.movement_kind_code = $2 AND m.loaner_return_by < $3::date ' +
          'ORDER BY m.loaner_return_by ASC',
        [CUSTODY_STATE_ISSUED_TO_PERSON, MOVEMENT_KIND_LOAN, today],
      );
      return res.rows.map((r: Record<string, unknown>): QueueSourceFact => ({
        exception_row_id: r.exception_row_id as string,
        exception_type_code: QUEUE_OVERDUE_LOANERS,
        first_due_at: r.loaner_return_by as string,
        holder: mapQueueHolder(r),
        asset: mapQueueAsset(r),
      }));
    },

    async listPendingRetrievalFacts(): Promise<readonly QueueSourceFact[]> {
      const res = await db.query(
        `SELECT ${QUEUE_FACT_SELECT} ${QUEUE_FACT_JOINS} ` +
          'WHERE cs.state_code = $1 ORDER BY m.event_at ASC',
        [CUSTODY_STATE_PENDING_RETRIEVAL],
      );
      return res.rows.map((r: Record<string, unknown>): QueueSourceFact => ({
        exception_row_id: r.exception_row_id as string,
        exception_type_code: QUEUE_PENDING_RETRIEVAL,
        // S8 dwell: every 0180 row is aged from the day it entered Pending Retrieval, whatever moved it
        // there; most carry no HR exit date. This is NOT the exit-recovery deadline. C68 derives that
        // (HR exit date + published exit_recovery.deadline_days) in exit-recovery.ts and the 809 reminder
        // sweep only, so "overdue" here means "has sat a day", not "past the deadline". Recorded as a
        // dated divergence in C68.md; unifying it changes the S8 contract and is the S8 owner's call.
        first_due_at: indiaDateFromInstant(r.event_at as Date),
        holder: mapQueueHolder(r),
        asset: mapQueueAsset(r),
      }));
    },

    async listWipePendingFacts(): Promise<readonly QueueSourceFact[]> {
      const res = await db.query(
        `SELECT ${QUEUE_FACT_SELECT} ${QUEUE_FACT_JOINS} ` +
          'WHERE cs.state_code = $1 AND a.data_bearing ' +
          'AND NOT EXISTS (SELECT 1 FROM wipe_disposal_event w ' +
          '  WHERE w.asset_id = cs.asset_id AND w.event_kind_code = ANY($2::smallint[])) ' +
          'ORDER BY m.event_at ASC',
        [CUSTODY_STATE_PENDING_INSPECTION, WIPE_EVIDENCE_KIND_CODES],
      );
      return res.rows.map((r: Record<string, unknown>): QueueSourceFact => ({
        exception_row_id: r.exception_row_id as string,
        exception_type_code: QUEUE_WIPE_PENDING,
        first_due_at: indiaDateFromInstant(r.event_at as Date),
        holder: mapQueueHolder(r),
        asset: mapQueueAsset(r),
      }));
    },

    async listReminderEventsForRows(exception_row_ids: readonly string[]): Promise<readonly ReminderEventRow[]> {
      if (exception_row_ids.length === 0) return [];
      const res = await db.query(
        `SELECT ${REMINDER_EVENT_COLUMNS} FROM reminder_event WHERE exception_row_id = ANY($1::uuid[])`,
        [exception_row_ids],
      );
      return res.rows.map(mapReminderEventRow);
    },
  };
}

// ===========================================================================
// createReconciliationDb — ReconciliationDb over the five applied
// reconciliation_ tables (migrations/M08-readers-and-watchers.up.sql,
// partition C25). All five mirror ReconciliationCycleRow etc. column for
// column, verified against the DDL before this file was written.
// ===========================================================================

function mapCycleRow(r: Record<string, unknown>): ReconciliationCycleRow {
  return {
    cycle_id: r.cycle_id as string,
    // jsonb comes back pre-parsed by pg; the column's own contract is "as
    // open as the schema is" (reconciliation.ts), so no shape is asserted here.
    scope: r.scope as CycleScope,
    window_start: r.window_start as Date,
    window_end: r.window_end as Date,
    opened_by_actor_id: r.opened_by_actor_id as string,
    opened_at: r.opened_at as Date,
  };
}

function mapCycleClosureRow(r: Record<string, unknown>): ReconciliationCycleClosureRow {
  return {
    cycle_id: r.cycle_id as string,
    closed_by_actor_id: r.closed_by_actor_id as string,
    closed_at: r.closed_at as Date,
  };
}

function mapObservationRow(r: Record<string, unknown>): ReconciliationObservationRow {
  return {
    observation_id: r.observation_id as string,
    cycle_id: r.cycle_id as string,
    observation_kind: r.observation_kind as ObservationKind,
    serial_normalised: r.serial_normalised as string,
    location_code: r.location_code as string,
    custodian_person_id: r.custodian_person_id as string | null,
    observed_at: r.observed_at as Date,
    recorded_at: r.recorded_at as Date,
    idempotency_key: r.idempotency_key as string,
  };
}

function mapDiscrepancyEventRow(r: Record<string, unknown>): DiscrepancyEventRow {
  return {
    discrepancy_event_id: r.discrepancy_event_id as string,
    cycle_id: r.cycle_id as string,
    event_kind: r.event_kind as DiscrepancyEventKind,
    observation_id: r.observation_id as string | null,
    asset_id: r.asset_id as string | null,
    discrepancy_type_code: r.discrepancy_type_code === null ? null : Number(r.discrepancy_type_code),
    resolves_discrepancy_event_id: r.resolves_discrepancy_event_id as string | null,
    resolved_by_movement_id: r.resolved_by_movement_id as string | null,
    event_at: r.event_at as Date,
    recorded_at: r.recorded_at as Date,
  };
}

function mapAccuracyReportRow(r: Record<string, unknown>): ReconciliationAccuracyReportRow {
  return {
    report_id: r.report_id as string,
    cycle_id: r.cycle_id as string,
    matched_count: Number(r.matched_count),
    in_scope_count: Number(r.in_scope_count),
    computed_at: r.computed_at as Date,
  };
}

/** Builds a ReconciliationDb over one Queryable (either the pool's top-level
 * query or one transaction's tx handle). `transaction` on this bound instance
 * is a passthrough — it invokes `fn` with itself rather than opening a second
 * BEGIN — because pool.ts's DbHandle offers no nested-transaction/savepoint
 * primitive and a Queryable handed to us here (inside `db.transaction`'s own
 * callback, or as the top-level query surface with no wrapping transaction
 * yet) has no `transaction` method of its own to delegate to. The real
 * BEGIN/COMMIT/ROLLBACK happens exactly once, in createReconciliationDb below. */
function bindReconciliationDb(q: Queryable): ReconciliationDb {
  const self: ReconciliationDb = {
    async transaction<T>(fn: (tx: ReconciliationDb) => Promise<T>): Promise<T> {
      return fn(self);
    },

    async insertCycle(row: ReconciliationCycleRow): Promise<void> {
      await q.query(
        'INSERT INTO reconciliation_cycle ' +
          '(cycle_id, scope, window_start, window_end, opened_by_actor_id, opened_at) ' +
          'VALUES ($1, $2, $3, $4, $5, $6)',
        [
          row.cycle_id,
          JSON.stringify(row.scope),
          row.window_start,
          row.window_end,
          row.opened_by_actor_id,
          row.opened_at,
        ],
      );
    },

    async findCycle(cycle_id: string): Promise<ReconciliationCycleRow | null> {
      const res = await q.query(
        'SELECT cycle_id, scope, window_start, window_end, opened_by_actor_id, opened_at ' +
          'FROM reconciliation_cycle WHERE cycle_id = $1',
        [cycle_id],
      );
      return res.rows.length === 0 ? null : mapCycleRow(res.rows[0]);
    },

    async findCycleClosure(cycle_id: string): Promise<ReconciliationCycleClosureRow | null> {
      const res = await q.query(
        'SELECT cycle_id, closed_by_actor_id, closed_at FROM reconciliation_cycle_closure ' +
          'WHERE cycle_id = $1',
        [cycle_id],
      );
      return res.rows.length === 0 ? null : mapCycleClosureRow(res.rows[0]);
    },

    async insertCycleClosure(row: ReconciliationCycleClosureRow): Promise<void> {
      await q.query(
        'INSERT INTO reconciliation_cycle_closure (cycle_id, closed_by_actor_id, closed_at) ' +
          'VALUES ($1, $2, $3)',
        [row.cycle_id, row.closed_by_actor_id, row.closed_at],
      );
    },

    async findObservationByIdempotencyKey(
      idempotency_key: string,
    ): Promise<ReconciliationObservationRow | null> {
      const res = await q.query(
        'SELECT observation_id, cycle_id, observation_kind, serial_normalised, location_code, ' +
          'custodian_person_id, observed_at, recorded_at, idempotency_key ' +
          'FROM reconciliation_observation WHERE idempotency_key = $1',
        [idempotency_key],
      );
      return res.rows.length === 0 ? null : mapObservationRow(res.rows[0]);
    },

    async insertObservation(row: ReconciliationObservationRow): Promise<void> {
      await q.query(
        'INSERT INTO reconciliation_observation ' +
          '(observation_id, cycle_id, observation_kind, serial_normalised, location_code, ' +
          'custodian_person_id, observed_at, recorded_at, idempotency_key) ' +
          'VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [
          row.observation_id,
          row.cycle_id,
          row.observation_kind,
          row.serial_normalised,
          row.location_code,
          row.custodian_person_id,
          row.observed_at,
          row.recorded_at,
          row.idempotency_key,
        ],
      );
    },

    async listObservationsForCycle(cycle_id: string): Promise<readonly ReconciliationObservationRow[]> {
      const res = await q.query(
        'SELECT observation_id, cycle_id, observation_kind, serial_normalised, location_code, ' +
          'custodian_person_id, observed_at, recorded_at, idempotency_key ' +
          'FROM reconciliation_observation WHERE cycle_id = $1 ORDER BY observed_at',
        [cycle_id],
      );
      return res.rows.map(mapObservationRow);
    },

    async insertDiscrepancyEvent(row: DiscrepancyEventRow): Promise<void> {
      await q.query(
        'INSERT INTO reconciliation_discrepancy_event ' +
          '(discrepancy_event_id, cycle_id, event_kind, observation_id, asset_id, ' +
          'discrepancy_type_code, resolves_discrepancy_event_id, resolved_by_movement_id, ' +
          'event_at, recorded_at) ' +
          'VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
        [
          row.discrepancy_event_id,
          row.cycle_id,
          row.event_kind,
          row.observation_id,
          row.asset_id,
          row.discrepancy_type_code,
          row.resolves_discrepancy_event_id,
          row.resolved_by_movement_id,
          row.event_at,
          row.recorded_at,
        ],
      );
    },

    async listDiscrepancyEventsForCycle(cycle_id: string): Promise<readonly DiscrepancyEventRow[]> {
      const res = await q.query(
        'SELECT discrepancy_event_id, cycle_id, event_kind, observation_id, asset_id, ' +
          'discrepancy_type_code, resolves_discrepancy_event_id, resolved_by_movement_id, ' +
          'event_at, recorded_at ' +
          'FROM reconciliation_discrepancy_event WHERE cycle_id = $1 ORDER BY event_at',
        [cycle_id],
      );
      return res.rows.map(mapDiscrepancyEventRow);
    },

    async insertAccuracyReport(row: ReconciliationAccuracyReportRow): Promise<void> {
      await q.query(
        'INSERT INTO reconciliation_accuracy_report ' +
          '(report_id, cycle_id, matched_count, in_scope_count, computed_at) ' +
          'VALUES ($1, $2, $3, $4, $5)',
        [row.report_id, row.cycle_id, row.matched_count, row.in_scope_count, row.computed_at],
      );
    },

    async findLatestCompletedCycleReport(): Promise<
      Readonly<{ cycle_id: string; in_scope_count: number; computed_at: Date }> | null
    > {
      // N47: "the count produced by the most recent completed cycle" — a
      // completed cycle has both a closure row and at least one accuracy
      // report row; the JOIN encodes "both", ORDER BY ... LIMIT 1 encodes
      // "the latest computed_at among those wins on a recomputed cycle".
      const res = await q.query(
        'SELECT ar.cycle_id AS cycle_id, ar.in_scope_count AS in_scope_count, ' +
          'ar.computed_at AS computed_at ' +
          'FROM reconciliation_accuracy_report ar ' +
          'JOIN reconciliation_cycle_closure c ON c.cycle_id = ar.cycle_id ' +
          'ORDER BY ar.computed_at DESC ' +
          'LIMIT 1',
        [],
      );
      if (res.rows.length === 0) {
        return null;
      }
      const r = res.rows[0] as Record<string, unknown>;
      return {
        cycle_id: r.cycle_id as string,
        in_scope_count: Number(r.in_scope_count),
        computed_at: r.computed_at as Date,
      };
    },

    async findLatestAccuracyReportForCycle(cycle_id: string): Promise<ReconciliationAccuracyReportRow | null> {
      // The two counts only — the ratio is formed by reconciliation.ts
      // accuracyPercent() at read time and never stored or computed in SQL
      // (C25.md § CODE: "no rounding convention is minted here"). No JOIN on
      // the closure: an OPEN cycle's latest report is exactly what S7 shows.
      const res = await q.query(
        'SELECT report_id, cycle_id, matched_count, in_scope_count, computed_at ' +
          'FROM reconciliation_accuracy_report ' +
          'WHERE cycle_id = $1 ' +
          'ORDER BY computed_at DESC ' +
          'LIMIT 1',
        [cycle_id],
      );
      if (res.rows.length === 0) {
        return null;
      }
      return mapAccuracyReportRow(res.rows[0] as Record<string, unknown>);
    },
  };
  return self;
}

/** pg adapter for src/services/reconciliation.ts's ReconciliationDb. The
 * top-level `transaction` is the one place a real BEGIN/COMMIT/ROLLBACK
 * happens (via DbHandle.transaction); everything else — including calls made
 * without ever entering a transaction — runs directly against the pool. */
export function createReconciliationDb(db: DbHandle): ReconciliationDb {
  const top = bindReconciliationDb(db);
  return {
    ...top,
    async transaction<T>(fn: (tx: ReconciliationDb) => Promise<T>): Promise<T> {
      return db.transaction((tx: Queryable) => fn(bindReconciliationDb(tx)));
    },
  };
}

/** Compose physical scan, derived discrepancies and human audit on the caller's transaction. */
export function createReconciliationTxAdapter(tx: Queryable): ReconciliationDb {
  return bindReconciliationDb(tx);
}

// ===========================================================================
// createhrmsSyncQueries — hrmsSyncQueries over people_employee,
// people_movement_event, external_identity, sync_state (M04 C4a) and
// audit_event (M13 C6a). Identity resolves through external_identity first;
// people_employee.hrms_employee_id is bootstrap fallback only. Conflicts
// that would corrupt person↔vendor mapping refuse before write.
// ===========================================================================

/** @deprecated Audit is wired with the explicit approved service actor; retained
 * so older tests that imported the constant still resolve. */
export const AUDIT_EVENT_NEEDS_LIVE_WIRE =
  'NEEDS_LIVE_WIRE: retired — hrms sync audit is wired with explicit actor_kind 20 / ' +
  'service_identity 10 / action 100 / entity_type 10 (M02+M18+M19).';

function mapPreviousEmployeeSnapshotRow(r: Record<string, unknown>): PreviousEmployeeSnapshotRow {
  return {
    ...r,
    person_id: r.person_id as string,
    status: r.status as PersonStatus,
    absent_syncs: Number(r.absent_syncs),
    date_of_exit: r.date_of_exit == null ? null : String(r.date_of_exit),
  };
}

async function assertIdentityWritable(
  db: Queryable,
  person_id: string,
  hrms_employee_id: string,
): Promise<void> {
  const mapped = await db.query(
    'SELECT person_id FROM external_identity ' +
      'WHERE system_code = $1 AND external_id = $2 AND valid_to IS NULL LIMIT 2',
    [hrms_EXTERNAL_SYSTEM_CODE, hrms_employee_id],
  );
  if (mapped.rows.length > 1) {
    throw new Error('ambiguous open hrms external_identity mapping');
  }
  if (mapped.rows.length === 1) {
    const mappedPersonId = (mapped.rows[0] as Record<string, unknown>).person_id as string;
    if (mappedPersonId !== person_id) {
      throw new Error('hrms employee ID already mapped to a different person');
    }
  }

  const openForPerson = await db.query(
    'SELECT external_id FROM external_identity ' +
      'WHERE person_id = $1 AND system_code = $2 AND valid_to IS NULL LIMIT 2',
    [person_id, hrms_EXTERNAL_SYSTEM_CODE],
  );
  if (openForPerson.rows.length > 1) {
    throw new Error('person has multiple open hrms external_identity rows');
  }
  if (openForPerson.rows.length === 1) {
    const openId = (openForPerson.rows[0] as Record<string, unknown>).external_id as string;
    if (openId !== hrms_employee_id) {
      throw new Error('refusing hrms ID change for existing person mapping');
    }
  }

  const existing = await db.query(
    'SELECT hrms_employee_id FROM people_employee WHERE person_id = $1 LIMIT 1',
    [person_id],
  );
  if (existing.rows.length === 1) {
    const currentId = (existing.rows[0] as Record<string, unknown>).hrms_employee_id as string;
    if (currentId !== hrms_employee_id) {
      throw new Error('refusing hrms ID change for existing person row');
    }
  }
}

/** pg adapter for src/services/hrms-sync.ts's hrmsSyncQueries. Only
 * the db-shaped deps are this adapter's job — the HTTP fetcher
 * (hrmsFeedFetcher) is a separate injected seam. */
export function createhrmsSyncQueries(db: Queryable): hrmsSyncQueries {
  return {
    async getAllPreviousRows(): Promise<readonly PreviousEmployeeSnapshotRow[]> {
      const res = await db.query('SELECT person_id, status, absent_syncs, date_of_exit::text AS date_of_exit, ' +
        'hrms_employee_id, first_name, last_name, company_email, employee_status, date_of_joining::text AS date_of_joining, ' +
        'departments_hierarchy, sub_function, designation, office_city, office_state, manager_hrms_id, l2_manager_employee_id, hod_employee_id FROM people_employee', []);
      return res.rows.map(mapPreviousEmployeeSnapshotRow);
    },

    async getExistingPersonId(hrms_employee_id: string): Promise<string | null> {
      // Prefer the open external_identity mapping — never name/email inference.
      const mapped = await db.query(
        'SELECT person_id FROM external_identity ' +
          'WHERE system_code = $1 AND external_id = $2 AND valid_to IS NULL LIMIT 2',
        [hrms_EXTERNAL_SYSTEM_CODE, hrms_employee_id],
      );
      if (mapped.rows.length > 1) {
        throw new Error('ambiguous open hrms external_identity mapping');
      }
      if (mapped.rows.length === 1) {
        return (mapped.rows[0] as Record<string, unknown>).person_id as string;
      }

      // Bootstrap fallback for rows loaded before external_identity existed.
      const legacy = await db.query(
        'SELECT person_id FROM people_employee WHERE hrms_employee_id = $1 LIMIT 2',
        [hrms_employee_id],
      );
      if (legacy.rows.length > 1) throw new Error('ambiguous existing hrms employee ID');
      if (legacy.rows.length === 1) return (legacy.rows[0] as Record<string, unknown>).person_id as string;
      // A previously used external ID is not a new person. Resolve only through
      // recorded history; upsert's current-ID check then refuses a silent reissue.
      const historical = await db.query(
        'SELECT DISTINCT person_id FROM external_identity WHERE system_code = $1 AND external_id = $2 LIMIT 2',
        [hrms_EXTERNAL_SYSTEM_CODE, hrms_employee_id],
      );
      if (historical.rows.length > 1) throw new Error('ambiguous historical hrms identity');
      return historical.rows.length === 0 ? null : historical.rows[0].person_id as string;
    },

    async upsertEmployee(row: NormalizedEmployeeRow & Readonly<{ absent_syncs: number }>): Promise<void> {
      await assertIdentityWritable(db, row.person_id, row.hrms_employee_id);

      await db.query(
        'INSERT INTO people_employee ' +
          '(person_id, hrms_employee_id, first_name, last_name, company_email, status, ' +
          'employee_status, absent_syncs, date_of_joining, date_of_exit, departments_hierarchy, ' +
          'sub_function, designation, office_city, office_state, manager_hrms_id, ' +
          'l2_manager_employee_id, hod_employee_id) ' +
          'VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) ' +
          'ON CONFLICT (person_id) DO UPDATE SET ' +
          'hrms_employee_id = EXCLUDED.hrms_employee_id, ' +
          'first_name = EXCLUDED.first_name, ' +
          'last_name = EXCLUDED.last_name, ' +
          'company_email = EXCLUDED.company_email, ' +
          'status = EXCLUDED.status, ' +
          'employee_status = EXCLUDED.employee_status, ' +
          'absent_syncs = EXCLUDED.absent_syncs, ' +
          'date_of_joining = EXCLUDED.date_of_joining, ' +
          'date_of_exit = EXCLUDED.date_of_exit, ' +
          'departments_hierarchy = EXCLUDED.departments_hierarchy, ' +
          'sub_function = EXCLUDED.sub_function, ' +
          'designation = EXCLUDED.designation, ' +
          'office_city = EXCLUDED.office_city, ' +
          'office_state = EXCLUDED.office_state, ' +
          'manager_hrms_id = EXCLUDED.manager_hrms_id, ' +
          'l2_manager_employee_id = EXCLUDED.l2_manager_employee_id, ' +
          'hod_employee_id = EXCLUDED.hod_employee_id',
        [
          row.person_id,
          row.hrms_employee_id,
          row.first_name,
          row.last_name,
          row.company_email,
          row.status,
          row.employee_status,
          row.absent_syncs,
          row.date_of_joining,
          row.date_of_exit,
          row.departments_hierarchy,
          row.sub_function,
          row.designation,
          row.office_city,
          row.office_state,
          row.manager_hrms_id,
          row.l2_manager_employee_id,
          row.hod_employee_id,
        ],
      );

      // Bootstrap or refresh the open external_identity mapping for this person.
      const open = await db.query(
        'SELECT external_id FROM external_identity ' +
          'WHERE person_id = $1 AND system_code = $2 AND valid_to IS NULL LIMIT 1',
        [row.person_id, hrms_EXTERNAL_SYSTEM_CODE],
      );
      if (open.rows.length === 0) {
        await db.query(
          'INSERT INTO external_identity (person_id, system_code, external_id, valid_from, valid_to) ' +
            'VALUES ($1, $2, $3, now(), NULL)',
          [row.person_id, hrms_EXTERNAL_SYSTEM_CODE, row.hrms_employee_id],
        );
      }
    },

    async markMissing(person_id: string, absent_syncs: number, status: 'missing' | 'exited' = 'missing'): Promise<void> {
      await db.query(
        "UPDATE people_employee SET status = $3, absent_syncs = $2 WHERE person_id = $1",
        [person_id, absent_syncs, status],
      );
    },

    async insertMovementEvent(row: MovementEventInsert): Promise<void> {
      await db.query(
        'INSERT INTO people_movement_event (event_id, person_id, event_type, payload, detected_at) ' +
          'VALUES ($1, $2, $3, $4, $5)',
        [row.event_id, row.person_id, row.event_type, JSON.stringify(row.payload), row.detected_at],
      );
    },

    async updateSyncState(row: SyncStateUpdateInput): Promise<void> {
      await db.query(
        'INSERT INTO sync_state (source, last_synced_at, status, error, records_synced) ' +
          'VALUES ($1, $2, $3, $4, $5) ' +
          'ON CONFLICT (source) DO UPDATE SET ' +
          'last_synced_at = EXCLUDED.last_synced_at, ' +
          'status = EXCLUDED.status, ' +
          'error = EXCLUDED.error, ' +
          'records_synced = EXCLUDED.records_synced',
        [row.source, row.last_synced_at, row.status, row.error, row.records_synced],
      );
    },

    async recordAuditEvent(input: AuditEventInput): Promise<void> {
      await db.query(
        'INSERT INTO audit_event (event_id, actor_kind_code, actor_person_id, service_identity_code, action_code, entity_type_code, entity_id, event_at, recorded_at, request_id, delta) ' +
          'VALUES ($1, $2, NULL, $3, $4, $5, $6, now(), now(), NULL, $7)',
        [randomUUID(), input.actor_kind_code, input.service_identity_code, input.action_code, input.entity_type_code, input.entity_id, serializeAuditDelta(input.delta)],
      );
    },
  };
}
