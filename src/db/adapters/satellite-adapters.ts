// satellite-adapters — pg implementations of six service db interfaces
// (connection-service, work-profile, security-gate, licence-engine,
// notification's delivery store, bulk-runner) over src/db/pool.ts's
// Queryable/DbHandle contract. search_path is pinned to itam by the pool, so
// every statement below names its table unqualified.
//
// Authority for every SQL shape here is the applied migration, read
// column-for-column, never the service file's comments alone:
//   migrations/M09-satellites.up.sql — connection / connection_rate /
//     connection_sim_swap (connection-service.ts's ConnectionServiceDb);
//     work_profile_row / work_profile_validation / interview_answer
//     (work-profile.ts's WorkProfileDb); bulk_job / bulk_job_stage /
//     bulk_job_stage_current / bulk_job_parse / bulk_job_dry_run /
//     bulk_job_confirm / bulk_job_row_outcome (bulk-runner.ts's BulkRunnerDb).
//   migrations/M06-facts-and-dials.up.sql — bar_event / compat_verdict_event /
//     wipe_disposal_event / force_replacement_event / loss_event
//     (security-gate.ts's SecurityGateDb / SecurityGateTx).
//   migrations/M11-promised-tables.up.sql — delivery_event
//     (notification.ts's DeliveryDb); licence_product_pool /
//     licence_seat_event / licence_seat_current / licence_vendor_drift_event
//     / licence_product_term (licence-engine.ts's LicenceEngineDb).
//
// Adapters are dumb pipes: SQL in, mapped rows out, db errors propagate
// untranslated. Translation into the service's own refusal types is the
// SERVICE's job (connection-service.ts, work-profile.ts, security-gate.ts,
// licence-engine.ts, notification.ts, bulk-runner.ts), never this file's.
//
// Where an interface method has no applied table, no seeded vocabulary, or
// no column to carry a field the service type requires, it throws a
// NEEDS_LIVE_WIRE error naming the specific gap instead of inventing a
// table, a join, a code mapping or a column. See open_markers below — the
// same list echoed for the wave's open_markers report.

import pg from 'pg';
import type { DbHandle, Queryable } from '../pool.js';
import type {
  AuditEventInput as ConnectionAuditEventInput,
  ConnectionRateRow,
  ConnectionRow,
  ConnectionServiceDb,
  ConnectionSimSwapRow,
  HolderRef,
} from '../../services/connection-service.js';
import type {
  AuditEventInput as WorkProfileAuditEventInput,
  InterviewAnswerRow,
  WorkProfileDb,
  WorkProfileRow,
  WorkProfileValidationRow,
} from '../../services/work-profile.js';
import type {
  BarEventRow,
  CompatVerdictEventRow,
  ForceReplacementEventRow,
  LossEventRow,
  SecurityGateDb,
  SecurityGateTx,
  WipeDisposalEventRow,
} from '../../services/security-gate.js';
import type {
  FreePool,
  LicenceCodeTable,
  LicenceEngineDb,
  LicenceSeatCurrentRow,
  OrphanSeat,
  ReclaimReadiness,
  ReclaimStateAlias,
  SeatEventCarries,
  SeatEventRow,
  SeatsByPersonRow,
  VendorDrift,
} from '../../services/licence-engine.js';
import { needsLiveWireLicenceCodeTable } from '../../services/licence-engine.js';
import type { DeliveryDb, DeliveryEventRow, DeliveryStateAlias, NotificationCodeTable } from '../../services/notification.js';
import { needsLiveWireNotificationCodeTable } from '../../services/notification.js';
import type {
  BulkJobConfirmRow,
  BulkJobDryRunRow,
  BulkJobParseRow,
  BulkJobRow,
  BulkJobRowOutcomeRow,
  BulkJobStageRow,
  BulkOperationType,
  BulkOutcome,
  BulkRowStage,
  BulkRunnerDb,
  BulkStage,
  RowDiffEntry,
} from '../../services/bulk-runner.js';
import { BulkActorRefusedError } from '../../services/bulk-runner.js';
import { activeEmployee } from '../../http/google-auth.js';
import { ACCESS_ROLE } from '../../services/access-policy.js';
import { randomUUID } from 'node:crypto';

// DATE columns (renewal_date, established_on, validated_on, answered_on,
// captured_on) are calendar facts the service types carry as plain
// 'YYYY-MM-DD' strings (E4: only instants are Date; a calendar date is not
// one). node-postgres's default type parser for OID 1082 (date) constructs a
// JS Date at UTC midnight, which silently shifts the calendar day for any
// caller east of UTC — exactly the shape of bug E4 exists to prevent. This
// keeps DATE as the raw text the wire already carries, once, for the whole
// process (pg's type parser registry is global by design; every adapter in
// this codebase shares one pg import, so this call is idempotent alongside
// money-adapters.ts's identical registration).
pg.types.setTypeParser(1082 /* date */, (value: string): string => value);

function toBigInt(value: string | number | bigint): bigint {
  return typeof value === 'bigint' ? value : BigInt(value);
}

function requireOne<T>(rows: readonly T[]): T | null {
  return rows.length === 0 ? null : rows[0];
}

export class NeedsLiveWireError extends Error {}

export const open_markers = {
  connectionHasOpenBillStream:
    "NEEDS_LIVE_WIRE: hasOpenBillStream reads whichever store owns the bill stream — connection-service.ts's own comment names it invoice-store's boundary (§ 1.1 \"Bill stream\"), not this module's table. No applied table records a bill stream's open/closed state (itam.document / itam.document_tag carry no such column); this adapter refuses to invent one.",
  connectionRecordAuditEvent:
    'NEEDS_LIVE_WIRE: itam.audit_event is applied (M13, partition C6a) and this call still cannot be wired — the blocker moved, it did not clear. connection-service.ts\'s AuditEventInput carries {action, entity_type, entity_id, delta} and NO ACTOR, while the applied table makes a null actor impossible by CHECK (audit_event_actor_pairing): exactly one of actor_person_id / service_identity_code must be populated, chosen by actor_kind_code. Supplying one here would default the actor, which 24-svc-watchers.md forbids verbatim ("never defaulted to system and never attributed to the last known human"). Second blocker: entity_type is a word and the entity_type vocabulary is unseeded in M02 — no word-to-code mapping exists and C6a mints none. Both are service-interface changes, not adapter changes.',
  workProfileRecordAuditEvent:
    'NEEDS_LIVE_WIRE: itam.audit_event is applied (M13, partition C6a) and this call still cannot be wired — the blocker moved, it did not clear. work-profile.ts\'s AuditEventInput carries {action, entity_type, entity_id, delta} and NO ACTOR, while the applied table makes a null actor impossible by CHECK (audit_event_actor_pairing): exactly one of actor_person_id / service_identity_code must be populated, chosen by actor_kind_code. Supplying one here would default the actor, which 24-svc-watchers.md forbids verbatim ("never defaulted to system and never attributed to the last known human"). Second blocker: entity_type is a word and the entity_type vocabulary is unseeded in M02 — no word-to-code mapping exists and C6a mints none. Both are service-interface changes, not adapter changes.',
  licenceUpsertSeatCurrent:
    'NEEDS_LIVE_WIRE: upsertSeatCurrent cannot insert into itam.licence_seat_current — its primary key is (product_id, person_id, vendor_seat_external_id) with person_id NOT NULL, but LicenceSeatCurrentRow (licence-engine.ts) carries no person_id field. licence-engine.ts\'s own comment names this exact tension against external_identity\'s rule and defers it to C21c; this adapter refuses to invent a person_id.',
  licenceSeatEventKindCode:
    "NEEDS_LIVE_WIRE / N53: insertSeatEvent/listSeatEvents need the 'seat_event_kind' code_alias mapping to translate SeatEventRow.event_kind's word alias to itam.licence_seat_event.event_kind_code (bare SMALLINT, unseeded). Pass a real LicenceCodeTable to createLicenceEngineDb to resolve this once N53 closes; the default (needsLiveWireLicenceCodeTable) refuses by design.",
  licenceReclaimStateCode:
    "NEEDS_LIVE_WIRE / N53: getReclaimReadiness needs the 'reclaim_state' code_alias mapping to translate itam.licence_seat_current.reclaim_state_code back to ReclaimStateAlias. Pass a real LicenceCodeTable to createLicenceEngineDb to resolve this once N53 closes; the default (needsLiveWireLicenceCodeTable) refuses by design.",
  notificationDeliveryStateCode:
    "NEEDS_LIVE_WIRE / R32c: insertDeliveryEvent/listDeliveryEvents need the 'delivery_state' code_alias mapping to translate DeliveryStateAlias to itam.delivery_event.delivery_state_code (bare SMALLINT; C2 asserts zero delivery_state rows). Pass a real NotificationCodeTable to createNotificationDeliveryDb to resolve this once the seed lands; the default (needsLiveWireNotificationCodeTable) refuses by design.",
  licenceActorRoleCodeDropped:
    'DATA-LOSS MARKER, not a refusal: itam.licence_seat_event has no column for LicenceActorRef.actor_role_code (the table carries actor_kind_code/actor_id/origin_system_code only) — a real schema/service mismatch between M11 (applied independently) and licence-engine.ts\'s LicenceActorRef shape. insertSeatEvent persists actor_employee_id as actor_id and leaves actor_kind_code NULL (nothing derives a human/service kind from a role code); actor_role_code itself is silently unwritable and is NOT this adapter\'s to fix (cannot touch migrations or services).',
  connectionRateAppendOnlyConflict:
    'SCHEMA CONFLICT MARKER, not a refusal: connection-service.ts\'s closeConnectionRate contract requires an UPDATE of connection_rate.valid_to, but M09\'s connection_rate_append_only trigger (migrations/M09-satellites.up.sql:123-125) raises on ANY UPDATE to itam.connection_rate — the same append-only guard function connection_sim_swap uses. This adapter implements the UPDATE the service interface calls for; against a live database it would fail the trigger every time. A real defect in the applied migration set, out of scope for this adapter (cannot touch migrations or services).',
} as const;

// =============================================================================
// connection-service (M09/C27: connection / connection_rate /
// connection_sim_swap)
// =============================================================================

function mapConnectionRow(row: Record<string, unknown>): ConnectionRow {
  return {
    connection_id: row.connection_id as string,
    provider_ref: row.provider_ref as string,
    service_class_code: row.service_class_code as number,
    provider_identifier: row.provider_identifier as string,
    plan_name: row.plan_name as string,
    holder_kind_code: row.holder_kind_code as number | null,
    holder_person_ref: row.holder_person_ref as string | null,
    holder_location_ref: row.holder_location_ref as string | null,
    accountable_person_ref: row.accountable_person_ref as string | null,
    asset_ref: row.asset_ref as string | null,
    bill_stream_key: row.bill_stream_key as string,
    contract_ref: row.contract_ref as string | null,
    renewal_date: row.renewal_date as string,
    monthly_cost_paise: toBigInt(row.monthly_cost_paise as string | number),
    currency: row.currency as string,
    current_iccid: row.current_iccid as string | null,
    state_code: row.state_code as number,
    recorded_at: row.recorded_at as Date,
  };
}

function mapConnectionRateRow(row: Record<string, unknown>): ConnectionRateRow {
  return {
    rate_id: row.rate_id as string,
    connection_id: row.connection_id as string,
    from_paise: toBigInt(row.from_paise as string | number),
    to_paise: toBigInt(row.to_paise as string | number),
    actor_id: row.actor_id as string,
    recorded_at: row.recorded_at as Date,
    valid_from: row.valid_from as Date,
    valid_to: row.valid_to as Date | null,
  };
}

function mapConnectionSimSwapRow(row: Record<string, unknown>): ConnectionSimSwapRow {
  return {
    swap_id: row.swap_id as string,
    connection_id: row.connection_id as string,
    old_iccid: row.old_iccid as string,
    new_iccid: row.new_iccid as string,
    actor_id: row.actor_id as string,
    swapped_on: row.swapped_on as string,
    recorded_at: row.recorded_at as Date,
  };
}

function buildConnectionServiceDb(q: Queryable, txRunner: DbHandle['transaction'] | null): ConnectionServiceDb {
  return {
    transaction: async <T,>(fn: (tx: ConnectionServiceDb) => Promise<T>): Promise<T> => {
      if (txRunner) {
        return txRunner((tx: Queryable): Promise<T> => fn(buildConnectionServiceDb(tx, null)));
      }
      // Already inside a transaction (nested call): one BEGIN/COMMIT per
      // db.transaction() call (pool.ts's contract) — run on the same
      // connection rather than attempting a second BEGIN.
      return fn(buildConnectionServiceDb(q, null));
    },

    insertConnection: async (row: ConnectionRow): Promise<void> => {
      await q.query(
        `INSERT INTO connection (
           connection_id, provider_ref, service_class_code, provider_identifier,
           plan_name, holder_kind_code, holder_person_ref, holder_location_ref,
           accountable_person_ref, asset_ref, bill_stream_key, contract_ref,
           renewal_date, monthly_cost_paise, currency, current_iccid,
           state_code, recorded_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
        [
          row.connection_id,
          row.provider_ref,
          row.service_class_code,
          row.provider_identifier,
          row.plan_name,
          row.holder_kind_code,
          row.holder_person_ref,
          row.holder_location_ref,
          row.accountable_person_ref,
          row.asset_ref,
          row.bill_stream_key,
          row.contract_ref,
          row.renewal_date,
          row.monthly_cost_paise,
          row.currency,
          row.current_iccid,
          row.state_code,
          row.recorded_at,
        ],
      );
    },

    findConnection: async (connection_id: string): Promise<ConnectionRow | null> => {
      const { rows } = await q.query(`SELECT * FROM connection WHERE connection_id = $1`, [connection_id]);
      const row = requireOne(rows);
      return row ? mapConnectionRow(row) : null;
    },

    updateConnectionHolder: async (connection_id: string, holder: HolderRef): Promise<void> => {
      await q.query(
        `UPDATE connection
            SET holder_kind_code = $2, holder_person_ref = $3,
                holder_location_ref = $4, accountable_person_ref = $5
          WHERE connection_id = $1`,
        [
          connection_id,
          holder.kind,
          holder.holder_person_ref,
          holder.holder_location_ref,
          holder.accountable_person_ref,
        ],
      );
    },

    updateConnectionState: async (connection_id: string, state_code: number): Promise<void> => {
      await q.query(`UPDATE connection SET state_code = $2 WHERE connection_id = $1`, [connection_id, state_code]);
    },

    updateConnectionCurrentIccid: async (connection_id: string, new_iccid: string): Promise<void> => {
      await q.query(`UPDATE connection SET current_iccid = $2 WHERE connection_id = $1`, [connection_id, new_iccid]);
    },

    updateConnectionMonthlyCost: async (connection_id: string, monthly_cost_paise: bigint): Promise<void> => {
      await q.query(`UPDATE connection SET monthly_cost_paise = $2 WHERE connection_id = $1`, [
        connection_id,
        monthly_cost_paise,
      ]);
    },

    findOpenConnectionRate: async (connection_id: string): Promise<ConnectionRateRow | null> => {
      const { rows } = await q.query(
        `SELECT * FROM connection_rate WHERE connection_id = $1 AND valid_to IS NULL ORDER BY valid_from DESC LIMIT 1`,
        [connection_id],
      );
      const row = requireOne(rows);
      return row ? mapConnectionRateRow(row) : null;
    },

    insertConnectionRate: async (row: ConnectionRateRow): Promise<void> => {
      await q.query(
        `INSERT INTO connection_rate (
           rate_id, connection_id, from_paise, to_paise, actor_id,
           recorded_at, valid_from, valid_to
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          row.rate_id,
          row.connection_id,
          row.from_paise,
          row.to_paise,
          row.actor_id,
          row.recorded_at,
          row.valid_from,
          row.valid_to,
        ],
      );
    },

    // See open_markers.connectionRateAppendOnlyConflict: this is the UPDATE
    // the service contract calls for. connection_rate carries the same
    // append-only trigger connection_sim_swap does (M09:123-125), so this
    // statement, run against a live database, always raises. Implemented
    // literally per the interface — not this adapter's schema to fix.
    closeConnectionRate: async (rate_id: string, valid_to: Date): Promise<void> => {
      await q.query(`UPDATE connection_rate SET valid_to = $2 WHERE rate_id = $1`, [rate_id, valid_to]);
    },

    insertConnectionSimSwap: async (row: ConnectionSimSwapRow): Promise<void> => {
      await q.query(
        `INSERT INTO connection_sim_swap (
           swap_id, connection_id, old_iccid, new_iccid, actor_id,
           swapped_on, recorded_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [row.swap_id, row.connection_id, row.old_iccid, row.new_iccid, row.actor_id, row.swapped_on, row.recorded_at],
      );
    },

    // NEEDS_LIVE_WIRE: see open_markers.connectionHasOpenBillStream.
    hasOpenBillStream: async (_connection_id: string): Promise<boolean> => {
      throw new NeedsLiveWireError(open_markers.connectionHasOpenBillStream);
    },

    listNullHolderConnections: async (): Promise<readonly ConnectionRow[]> => {
      const { rows } = await q.query(`SELECT * FROM connection WHERE holder_kind_code IS NULL`, []);
      return rows.map(mapConnectionRow);
    },

    // NEEDS_LIVE_WIRE: see open_markers.connectionRecordAuditEvent.
    recordAuditEvent: async (_input: ConnectionAuditEventInput): Promise<void> => {
      throw new NeedsLiveWireError(open_markers.connectionRecordAuditEvent);
    },
  };
}

export function createConnectionServiceDb(db: DbHandle): ConnectionServiceDb {
  return buildConnectionServiceDb(db, db.transaction.bind(db));
}

// =============================================================================
// work-profile (M09/C28: work_profile_row / work_profile_validation /
// interview_answer)
// =============================================================================

function mapWorkProfileRow(row: Record<string, unknown>): WorkProfileRow {
  return {
    profile_row_id: row.profile_row_id as string,
    person_id: row.person_id as string,
    work_profile_code: row.work_profile_code as number,
    basis: row.basis as WorkProfileRow['basis'],
    corroborator_ref: row.corroborator_ref as string | null,
    classifying_hod_person_id: row.classifying_hod_person_id as string,
    established_on: row.established_on as string,
    recorded_at: row.recorded_at as Date,
  };
}

function mapWorkProfileValidationRow(row: Record<string, unknown>): WorkProfileValidationRow {
  return {
    validation_id: row.validation_id as string,
    person_id: row.person_id as string,
    validated_on: row.validated_on as string,
    actor_person_id: row.actor_person_id as string,
    recorded_at: row.recorded_at as Date,
  };
}

function mapInterviewAnswerRow(row: Record<string, unknown>): InterviewAnswerRow {
  return {
    answer_id: row.answer_id as string,
    person_id: row.person_id as string,
    question_ref: row.question_ref as string,
    answer_value: row.answer_value as string,
    answered_on: row.answered_on as string,
    recorded_at: row.recorded_at as Date,
  };
}

function buildWorkProfileDb(q: Queryable, txRunner: DbHandle['transaction'] | null): WorkProfileDb {
  return {
    transaction: async <T,>(fn: (tx: WorkProfileDb) => Promise<T>): Promise<T> => {
      if (txRunner) {
        return txRunner((tx: Queryable): Promise<T> => fn(buildWorkProfileDb(tx, null)));
      }
      return fn(buildWorkProfileDb(q, null));
    },

    insertWorkProfileRow: async (row: WorkProfileRow): Promise<void> => {
      await q.query(
        `INSERT INTO work_profile_row (
           profile_row_id, person_id, work_profile_code, basis,
           corroborator_ref, classifying_hod_person_id, established_on,
           recorded_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          row.profile_row_id,
          row.person_id,
          row.work_profile_code,
          row.basis,
          row.corroborator_ref,
          row.classifying_hod_person_id,
          row.established_on,
          row.recorded_at,
        ],
      );
    },

    findLatestWorkProfileRow: async (person_id: string): Promise<WorkProfileRow | null> => {
      const { rows } = await q.query(
        `SELECT * FROM work_profile_row WHERE person_id = $1 ORDER BY recorded_at DESC LIMIT 1`,
        [person_id],
      );
      const row = requireOne(rows);
      return row ? mapWorkProfileRow(row) : null;
    },

    insertWorkProfileValidation: async (row: WorkProfileValidationRow): Promise<void> => {
      await q.query(
        `INSERT INTO work_profile_validation (
           validation_id, person_id, validated_on, actor_person_id, recorded_at
         ) VALUES ($1,$2,$3,$4,$5)`,
        [row.validation_id, row.person_id, row.validated_on, row.actor_person_id, row.recorded_at],
      );
    },

    findLatestValidation: async (person_id: string): Promise<WorkProfileValidationRow | null> => {
      const { rows } = await q.query(
        `SELECT * FROM work_profile_validation WHERE person_id = $1 ORDER BY validated_on DESC, recorded_at DESC LIMIT 1`,
        [person_id],
      );
      const row = requireOne(rows);
      return row ? mapWorkProfileValidationRow(row) : null;
    },

    insertInterviewAnswer: async (row: InterviewAnswerRow): Promise<void> => {
      await q.query(
        `INSERT INTO interview_answer (
           answer_id, person_id, question_ref, answer_value, answered_on, recorded_at
         ) VALUES ($1,$2,$3,$4,$5,$6)`,
        [row.answer_id, row.person_id, row.question_ref, row.answer_value, row.answered_on, row.recorded_at],
      );
    },

    listInterviewAnswers: async (person_id: string): Promise<readonly InterviewAnswerRow[]> => {
      const { rows } = await q.query(
        `SELECT * FROM interview_answer WHERE person_id = $1 ORDER BY answered_on ASC`,
        [person_id],
      );
      return rows.map(mapInterviewAnswerRow);
    },

    // NEEDS_LIVE_WIRE: see open_markers.workProfileRecordAuditEvent.
    recordAuditEvent: async (_input: WorkProfileAuditEventInput): Promise<void> => {
      throw new NeedsLiveWireError(open_markers.workProfileRecordAuditEvent);
    },
  };
}

export function createWorkProfileDb(db: DbHandle): WorkProfileDb {
  return buildWorkProfileDb(db, db.transaction.bind(db));
}

// =============================================================================
// security-gate (M06/C14a: bar_event / compat_verdict_event /
// wipe_disposal_event / force_replacement_event / loss_event)
// =============================================================================

function mapBarEventRow(row: Record<string, unknown>): BarEventRow {
  return {
    event_id: row.event_id as string,
    asset_id: row.asset_id as string,
    event_kind_code: row.event_kind_code as number,
    reason_code: row.reason_code as number | null,
    actor_kind_code: row.actor_kind_code as number,
    actor_id: row.actor_id as string,
    event_at: row.event_at as Date,
    recorded_at: row.recorded_at as Date,
    corrects_event_id: row.corrects_event_id as string | null,
  };
}

function mapCompatVerdictEventRow(row: Record<string, unknown>): CompatVerdictEventRow {
  return {
    event_id: row.event_id as string,
    asset_id: row.asset_id as string,
    compat_verdict_code: row.compat_verdict_code as number,
    verdict_source_code: row.verdict_source_code as number,
    captured_on: row.captured_on as string,
    actor_kind_code: row.actor_kind_code as number,
    actor_id: row.actor_id as string,
    event_at: row.event_at as Date,
    recorded_at: row.recorded_at as Date,
    corrects_event_id: row.corrects_event_id as string | null,
  };
}

function mapWipeDisposalEventRow(row: Record<string, unknown>): WipeDisposalEventRow {
  return {
    event_id: row.event_id as string,
    asset_id: row.asset_id as string,
    event_kind_code: row.event_kind_code as number,
    method: row.method as string | null,
    document_id: row.document_id as string | null,
    actor_kind_code: row.actor_kind_code as number,
    actor_id: row.actor_id as string,
    event_at: row.event_at as Date,
    recorded_at: row.recorded_at as Date,
    corrects_event_id: row.corrects_event_id as string | null,
  };
}

function mapForceReplacementEventRow(row: Record<string, unknown>): ForceReplacementEventRow {
  return {
    event_id: row.event_id as string,
    asset_id: row.asset_id as string,
    request_id: row.request_id as string,
    trigger_code: row.trigger_code as number,
    actor_kind_code: row.actor_kind_code as number,
    actor_id: row.actor_id as string,
    event_at: row.event_at as Date,
    recorded_at: row.recorded_at as Date,
    corrects_event_id: row.corrects_event_id as string | null,
  };
}

function mapLossEventRow(row: Record<string, unknown>): LossEventRow {
  return {
    event_id: row.event_id as string,
    asset_id: row.asset_id as string,
    event_kind_code: row.event_kind_code as number,
    circumstances: row.circumstances as string | null,
    findings: row.findings as string | null,
    external_reference: row.external_reference as string | null,
    actor_kind_code: row.actor_kind_code as number,
    actor_id: row.actor_id as string,
    event_at: row.event_at as Date,
    recorded_at: row.recorded_at as Date,
    corrects_event_id: row.corrects_event_id as string | null,
  };
}

function buildSecurityGateTx(q: Queryable): SecurityGateTx {
  return {
    listBarEvents: async (asset_id: string): Promise<readonly BarEventRow[]> => {
      const { rows } = await q.query(`SELECT * FROM bar_event WHERE asset_id = $1 ORDER BY event_at`, [asset_id]);
      return rows.map(mapBarEventRow);
    },

    listBarEventsBulk: async (asset_ids: readonly string[]): Promise<readonly BarEventRow[]> => {
      const { rows } = await q.query(`SELECT * FROM bar_event WHERE asset_id = ANY($1) ORDER BY event_at`, [
        asset_ids,
      ]);
      return rows.map(mapBarEventRow);
    },

    insertBarEvent: async (row: BarEventRow): Promise<void> => {
      await q.query(
        `INSERT INTO bar_event (
           event_id, asset_id, event_kind_code, reason_code, actor_kind_code,
           actor_id, event_at, recorded_at, corrects_event_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          row.event_id,
          row.asset_id,
          row.event_kind_code,
          row.reason_code,
          row.actor_kind_code,
          row.actor_id,
          row.event_at,
          row.recorded_at,
          row.corrects_event_id,
        ],
      );
    },

    insertCompatVerdictEvent: async (row: CompatVerdictEventRow): Promise<void> => {
      await q.query(
        `INSERT INTO compat_verdict_event (
           event_id, asset_id, compat_verdict_code, verdict_source_code,
           captured_on, actor_kind_code, actor_id, event_at, recorded_at,
           corrects_event_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          row.event_id,
          row.asset_id,
          row.compat_verdict_code,
          row.verdict_source_code,
          row.captured_on,
          row.actor_kind_code,
          row.actor_id,
          row.event_at,
          row.recorded_at,
          row.corrects_event_id,
        ],
      );
    },

    listWipeDisposalEvents: async (asset_id: string): Promise<readonly WipeDisposalEventRow[]> => {
      const { rows } = await q.query(`SELECT * FROM wipe_disposal_event WHERE asset_id = $1 ORDER BY event_at`, [
        asset_id,
      ]);
      return rows.map(mapWipeDisposalEventRow);
    },

    insertWipeDisposalEvent: async (row: WipeDisposalEventRow): Promise<void> => {
      await q.query(
        `INSERT INTO wipe_disposal_event (
           event_id, asset_id, event_kind_code, method, document_id,
           actor_kind_code, actor_id, event_at, recorded_at, corrects_event_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          row.event_id,
          row.asset_id,
          row.event_kind_code,
          row.method,
          row.document_id,
          row.actor_kind_code,
          row.actor_id,
          row.event_at,
          row.recorded_at,
          row.corrects_event_id,
        ],
      );
    },

    insertForceReplacementEvent: async (row: ForceReplacementEventRow): Promise<void> => {
      await q.query(
        `INSERT INTO force_replacement_event (
           event_id, asset_id, request_id, trigger_code, actor_kind_code,
           actor_id, event_at, recorded_at, corrects_event_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          row.event_id,
          row.asset_id,
          row.request_id,
          row.trigger_code,
          row.actor_kind_code,
          row.actor_id,
          row.event_at,
          row.recorded_at,
          row.corrects_event_id,
        ],
      );
    },

    insertLossEvent: async (row: LossEventRow): Promise<void> => {
      await q.query(
        `INSERT INTO loss_event (
           event_id, asset_id, event_kind_code, circumstances, findings,
           external_reference, actor_kind_code, actor_id, event_at,
           recorded_at, corrects_event_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          row.event_id,
          row.asset_id,
          row.event_kind_code,
          row.circumstances,
          row.findings,
          row.external_reference,
          row.actor_kind_code,
          row.actor_id,
          row.event_at,
          row.recorded_at,
          row.corrects_event_id,
        ],
      );
    },
  };
}

export function createSecurityGateDb(db: DbHandle): SecurityGateDb {
  return {
    transaction: async <T,>(fn: (tx: SecurityGateTx) => Promise<T>): Promise<T> =>
      db.transaction((tx: Queryable): Promise<T> => fn(buildSecurityGateTx(tx))),
  };
}

// =============================================================================
// licence-engine (M11/C21b: licence_product_pool / licence_seat_event /
// licence_seat_current / licence_vendor_drift_event)
// =============================================================================

/** event_kind alias -> event_kind_code (N53) crosses this adapter through an
 * injected LicenceCodeTable exactly the way licence-engine.ts's own
 * comments describe the seam being crossed generally — defaults to
 * needsLiveWireLicenceCodeTable() (see open_markers.licenceSeatEventKindCode). */
export type LicenceEngineAdapterDeps = Readonly<{ codes?: LicenceCodeTable }>;

function seatEventInsertColumns(
  row: Omit<SeatEventRow, 'event_id'>,
  event_id: string,
  codes: LicenceCodeTable,
): Readonly<{ sql: string; values: readonly unknown[] }> {
  const carries = row as unknown as SeatEventCarries;
  const event_kind_code = codes.codeFor('seat_event_kind', row.event_kind);

  // See open_markers.licenceActorRoleCodeDropped: LicenceActorRef's
  // actor_role_code has no column on itam.licence_seat_event. actor_id
  // carries actor_employee_id where the event kind has an actor; every
  // other actor-shaped field below is null when the variant does not carry
  // it, never guessed.
  const actor_id = 'actor' in carries ? carries.actor.actor_employee_id : null;
  const origin_system_code = 'origin_system_code' in carries ? carries.origin_system_code : null;
  const request_id = 'request_id' in carries ? carries.request_id : null;
  const product_id = 'product_id' in carries ? carries.product_id : null;
  const person_id = 'person_id' in carries ? carries.person_id : null;
  const vendor_call_outcome = 'vendor_call_outcome' in carries ? carries.vendor_call_outcome : null;
  const pool_position_at_refusal = 'pool_position_at_refusal' in carries ? carries.pool_position_at_refusal : null;
  const leaver_signal_id = 'leaver_signal_id' in carries ? carries.leaver_signal_id : null;
  const snapshot_id = 'snapshot_id' in carries ? carries.snapshot_id : null;
  const proposal_expires_at = 'proposal_expires_at' in carries ? carries.proposal_expires_at : null;
  const confirmed_by = 'confirmed_by' in carries ? carries.confirmed_by : null;
  const vendor_response = 'vendor_response' in carries ? JSON.stringify(carries.vendor_response) : null;
  const revoked = 'revoked' in carries ? carries.revoked : null;
  const resulting_pool_position = 'resulting_pool_position' in carries ? carries.resulting_pool_position : null;
  const corrects_event_id = 'corrects_event_id' in carries ? carries.corrects_event_id : null;

  return {
    sql: `INSERT INTO licence_seat_event (
            event_id, event_kind_code, request_id, product_id, person_id,
            actor_kind_code, actor_id, origin_system_code, vendor_call_outcome,
            pool_position_at_refusal, leaver_signal_id, snapshot_id,
            proposal_expires_at, confirmed_by, vendor_response, revoked,
            resulting_pool_position, event_at, recorded_at, corrects_event_id
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
          RETURNING *`,
    values: [
      event_id,
      event_kind_code,
      request_id,
      product_id,
      person_id,
      null, // actor_kind_code: not derivable from LicenceActorRef.actor_role_code
      actor_id,
      origin_system_code,
      vendor_call_outcome,
      pool_position_at_refusal,
      leaver_signal_id,
      snapshot_id,
      proposal_expires_at,
      confirmed_by,
      vendor_response,
      revoked,
      resulting_pool_position,
      row.event_at,
      row.recorded_at,
      corrects_event_id,
    ],
  };
}

function mapSeatEventRow(row: Record<string, unknown>, codes: LicenceCodeTable): SeatEventRow {
  const event_kind = codes.aliasFor('seat_event_kind', row.event_kind_code as number) as SeatEventCarries['event_kind'];
  const event_at = row.event_at as Date;
  const recorded_at = row.recorded_at as Date;
  const base = { event_id: row.event_id as string, event_at: event_at.toISOString(), recorded_at: recorded_at.toISOString() };
  const vendor_response = row.vendor_response ? JSON.parse(row.vendor_response as string) : undefined;
  const proposal_expires_at = row.proposal_expires_at as Date | null;

  switch (event_kind) {
    case 'seat_assigned':
      return {
        ...base,
        event_kind,
        request_id: row.request_id as string,
        actor: { actor_employee_id: row.actor_id as string | null, actor_role_code: 0, origin_system_code: row.origin_system_code as number },
        origin_system_code: row.origin_system_code as number,
        product_id: row.product_id as string,
        person_id: row.person_id as string,
        vendor_call_outcome: row.vendor_call_outcome as 'verified' | 'pending',
      };
    case 'assignment_blocked':
      return {
        ...base,
        event_kind,
        request_id: row.request_id as string,
        product_id: row.product_id as string,
        pool_position_at_refusal: row.pool_position_at_refusal as number,
      };
    case 'reclaim_proposed':
      return {
        ...base,
        event_kind,
        person_id: row.person_id as string,
        leaver_signal_id: row.leaver_signal_id as string,
        snapshot_id: row.snapshot_id as string,
        proposal_expires_at: (proposal_expires_at as Date).toISOString(),
      };
    case 'reclaim_confirmed':
      return {
        ...base,
        event_kind,
        person_id: row.person_id as string,
        confirmed_by: row.confirmed_by as 'next_snapshot' | 'human_acknowledgement',
      };
    case 'suspend_executed':
      return { ...base, event_kind, person_id: row.person_id as string, vendor_response };
    case 'token_revocation_executed':
      return {
        ...base,
        event_kind,
        person_id: row.person_id as string,
        revoked: row.revoked as 'third_party_oauth_grants_and_sso_sessions',
        vendor_response,
      };
    case 'seat_reclaimed':
      return {
        ...base,
        event_kind,
        person_id: row.person_id as string,
        product_id: row.product_id as string,
        resulting_pool_position: row.resulting_pool_position as number,
      };
    case 'reversal':
      if (typeof row.product_id !== 'string' || typeof row.corrects_event_id !== 'string') {
        throw new Error('LicenceReversalIdentityUnavailable');
      }
      return { ...base, event_kind, corrects_event_id: row.corrects_event_id,
        product_id: row.product_id, person_id: row.person_id as string | null };
    default:
      throw new Error(`Unknown licence seat event ${event_kind}`);
  }
}

function mapFreePoolRow(row: Record<string, unknown>, product_id: string): FreePool {
  const seats_owned = row.seats_owned as number;
  const seats_assigned = Number(row.seats_assigned);
  return {
    product_id,
    seats_owned,
    seats_assigned,
    seats_free: seats_owned - seats_assigned,
    computed_at: (row.computed_at as Date).toISOString(),
  };
}

function mapSeatsByPersonRow(row: Record<string, unknown>): SeatsByPersonRow {
  return {
    product_id: row.product_id as string,
    vendor_seat_external_id: row.vendor_seat_external_id as string,
    assigned_at: (row.assigned_at as Date).toISOString(),
    assignment_source_code: row.assignment_source_code as number,
  };
}

function mapOrphanSeatRow(row: Record<string, unknown>): OrphanSeat {
  return {
    product_id: row.product_id as string,
    person_id: row.person_id as string,
    vendor_seat_external_id: row.vendor_seat_external_id as string,
    orphan_reason: row.orphan_reason as OrphanSeat['orphan_reason'],
  };
}

function mapVendorDriftRow(row: Record<string, unknown>): VendorDrift {
  return {
    vendor_code: row.vendor_code as VendorDrift['vendor_code'],
    product_id: (row.product_id as string | null) ?? '',
    diff_description: row.diff_description as string,
    detected_at: (row.detected_at as Date).toISOString(),
  };
}

function buildLicenceEngineDb(
  q: Queryable,
  txRunner: DbHandle['transaction'] | null,
  codes: LicenceCodeTable,
): LicenceEngineDb {
  return {
    transaction: async <T,>(fn: (tx: LicenceEngineDb) => Promise<T>): Promise<T> => {
      if (txRunner) {
        return txRunner((tx: Queryable): Promise<T> => fn(buildLicenceEngineDb(tx, null, codes)));
      }
      return fn(buildLicenceEngineDb(q, null, codes));
    },

    insertSeatEvent: async (row: Omit<SeatEventRow, 'event_id'>): Promise<SeatEventRow> => {
      const event_id = randomUUID();
      const { sql, values } = seatEventInsertColumns(row, event_id, codes);
      const { rows } = await q.query(sql, values);
      return mapSeatEventRow(requireOne(rows) as Record<string, unknown>, codes);
    },

    listSeatEvents: async (product_id: string, person_id?: string): Promise<readonly SeatEventRow[]> => {
      const { rows } = person_id
        ? await q.query(
            `SELECT * FROM licence_seat_event WHERE product_id = $1 AND person_id = $2 ORDER BY event_at`,
            [product_id, person_id],
          )
        : await q.query(`SELECT * FROM licence_seat_event WHERE product_id = $1 ORDER BY event_at`, [product_id]);
      return rows.map((row: Record<string, unknown>) => mapSeatEventRow(row, codes));
    },

    // NEEDS_LIVE_WIRE: see open_markers.licenceUpsertSeatCurrent.
    upsertSeatCurrent: async (_row: LicenceSeatCurrentRow): Promise<void> => {
      throw new NeedsLiveWireError(open_markers.licenceUpsertSeatCurrent);
    },

    removeSeatCurrent: async (product_id: string, vendor_seat_external_id: string): Promise<void> => {
      await q.query(`DELETE FROM licence_seat_current WHERE product_id = $1 AND vendor_seat_external_id = $2`, [
        product_id,
        vendor_seat_external_id,
      ]);
    },

    getFreePool: async (product_id: string): Promise<FreePool> => {
      const { rows } = await q.query(
        `SELECT p.seats_owned, p.computed_at,
                (SELECT COUNT(*) FROM licence_seat_current c WHERE c.product_id = p.product_id) AS seats_assigned
           FROM licence_product_pool p
          WHERE p.product_id = $1`,
        [product_id],
      );
      const row = requireOne(rows);
      if (!row) {
        throw new Error(`licence-engine adapter: no licence_product_pool row for product '${product_id}'`);
      }
      return mapFreePoolRow(row, product_id);
    },

    getSeatsByPerson: async (person_id: string): Promise<readonly SeatsByPersonRow[]> => {
      const { rows } = await q.query(
        `SELECT product_id, vendor_seat_external_id, assigned_at, assignment_source_code
           FROM licence_seat_current WHERE person_id = $1`,
        [person_id],
      );
      return rows.map(mapSeatsByPersonRow);
    },

    // Real SQL, not NEEDS_LIVE_WIRE: people_employee.status/date_of_exit
    // (M04-spine) give the two reachable orphan reasons. 'no_live_person_record'
    // cannot occur through this join — licence_seat_current.person_id carries
    // a NOT NULL FK to people_employee (M11), so it never returns that reason.
    getOrphanSeats: async (): Promise<readonly OrphanSeat[]> => {
      const { rows } = await q.query(
        `SELECT c.product_id, c.person_id, c.vendor_seat_external_id,
                CASE WHEN p.status <> 'active' THEN 'holder_inactive'
                     ELSE 'date_of_exit_passed' END AS orphan_reason
           FROM licence_seat_current c
           JOIN people_employee p ON p.person_id = c.person_id
          WHERE p.status <> 'active'
             OR (p.date_of_exit IS NOT NULL AND p.date_of_exit < CURRENT_DATE)`,
        [],
      );
      return rows.map(mapOrphanSeatRow);
    },

    getVendorDrift: async (vendor_code: VendorDrift['vendor_code']): Promise<readonly VendorDrift[]> => {
      const { rows } = await q.query(
        `SELECT * FROM licence_vendor_drift_event WHERE vendor_code = $1 ORDER BY detected_at DESC`,
        [vendor_code],
      );
      return rows.map(mapVendorDriftRow);
    },

    // NEEDS_LIVE_WIRE: see open_markers.licenceReclaimStateCode.
    getReclaimReadiness: async (_person_id: string): Promise<readonly ReclaimReadiness[]> => {
      throw new NeedsLiveWireError(open_markers.licenceReclaimStateCode);
    },
  };
}

export function createLicenceEngineDb(db: DbHandle, deps: LicenceEngineAdapterDeps = {}): LicenceEngineDb {
  const codes = deps.codes ?? needsLiveWireLicenceCodeTable();
  return buildLicenceEngineDb(db, db.transaction.bind(db), codes);
}

// =============================================================================
// notification delivery store (M11/C20b: delivery_event)
// =============================================================================

export type NotificationDeliveryAdapterDeps = Readonly<{ codes?: NotificationCodeTable }>;

function mapDeliveryEventRow(row: Record<string, unknown>, codes: NotificationCodeTable): DeliveryEventRow {
  const sent_at = row.sent_at as Date | null;
  return {
    notification_id: row.notification_id as string,
    destination_type_code: row.destination_type_code as number,
    slack_channel_or_user_id: row.slack_channel_or_user_id as string,
    delivery_state_code: row.delivery_state_code as number,
    delivery_state_alias: (row.delivery_state_alias ?? codes.aliasFor('delivery_state', row.delivery_state_code as number)) as DeliveryStateAlias,
    sent_at: sent_at ? sent_at.toISOString() : null,
    last_error: row.last_error as string | null,
    retry_count: row.retry_count as number,
    event_at: (row.event_at as Date).toISOString(),
  };
}

function buildDeliveryDb(q: Queryable, codes: NotificationCodeTable): DeliveryDb {
  return {
    insertDeliveryEvent: async (row: DeliveryEventRow): Promise<void> => {
      // See open_markers.notificationDeliveryStateCode: delivery_state_code
      // is derived from the alias the service already resolved onto the row
      // (row.delivery_state_code is authoritative when present; codeFor is
      // the fallback for a caller that only set the alias).
      const delivery_state_code = row.delivery_state_code ?? codes.codeFor('delivery_state', row.delivery_state_alias);
      await q.query(
        `INSERT INTO delivery_event (
           delivery_event_id, notification_id, destination_type_code,
           slack_channel_or_user_id, delivery_state_code, sent_at,
           last_error, retry_count, event_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          randomUUID(),
          row.notification_id,
          row.destination_type_code,
          row.slack_channel_or_user_id,
          delivery_state_code,
          row.sent_at,
          row.last_error,
          row.retry_count,
          row.event_at,
        ],
      );
    },

    listDeliveryEvents: async (notification_id: string): Promise<readonly DeliveryEventRow[]> => {
      const { rows } = await q.query(
        `SELECT e.*, a.alias AS delivery_state_alias FROM delivery_event e
         LEFT JOIN code_alias a ON a.vocabulary = 'delivery_state' AND a.code = e.delivery_state_code AND a.active
         WHERE e.notification_id = $1 ORDER BY e.event_at, e.delivery_event_id`,
        [notification_id],
      );
      return rows.map((row: Record<string, unknown>) => mapDeliveryEventRow(row, codes));
    },
  };
}

export function createNotificationDeliveryDb(db: DbHandle, deps: NotificationDeliveryAdapterDeps = {}): DeliveryDb {
  const codes = deps.codes ?? needsLiveWireNotificationCodeTable();
  return buildDeliveryDb(db, codes);
}

// =============================================================================
// bulk-runner (M09/C30: bulk_job / bulk_job_stage / bulk_job_stage_current /
// bulk_job_parse / bulk_job_dry_run / bulk_job_confirm / bulk_job_row_outcome)
// =============================================================================

function mapBulkJobRow(row: Record<string, unknown>): BulkJobRow {
  return {
    job_id: row.job_id as string,
    file_digest: row.file_digest as string,
    operation_type: row.operation_type as BulkOperationType,
    declared_scope: row.declared_scope as string,
    natural_key_column: row.natural_key_column as string,
    drive_class: row.drive_class as BulkJobRow['drive_class'],
    actor: row.actor as string,
    idempotency_key: row.idempotency_key as string,
    created_at: row.created_at as Date,
    recorded_at: row.recorded_at as Date,
  };
}

function mapBulkJobDryRunRow(row: Record<string, unknown>): BulkJobDryRunRow {
  return {
    dry_run_id: row.dry_run_id as string,
    job_id: row.job_id as string,
    n_created: row.n_created as number,
    n_updated: row.n_updated as number,
    n_unchanged: row.n_unchanged as number,
    n_skipped: row.n_skipped as number,
    n_rejected: row.n_rejected as number,
    blast_radius_count: row.blast_radius_count as number,
    addressed_scope_count: row.addressed_scope_count as number,
    scope_as_at: row.scope_as_at as Date,
    row_diff: row.row_diff as readonly RowDiffEntry[],
    payload_digest: (row.payload_digest as string | null | undefined) ?? null,
    approval_binding: (row.approval_binding as BulkJobDryRunRow['approval_binding']) ?? null,
    computed_at: row.computed_at as Date,
    recorded_at: row.recorded_at as Date,
  };
}

function mapBulkJobConfirmRow(row: Record<string, unknown>): BulkJobConfirmRow {
  return {
    confirm_id: row.confirm_id as string,
    job_id: row.job_id as string,
    dry_run_id: row.dry_run_id as string,
    confirmer: row.confirmer as string,
    written_reason: row.written_reason as string,
    recorded_at: row.recorded_at as Date,
  };
}

function mapBulkJobRowOutcomeRow(row: Record<string, unknown>): BulkJobRowOutcomeRow {
  return {
    outcome_id: row.outcome_id as string,
    job_id: row.job_id as string,
    produced_by_stage: row.produced_by_stage as BulkRowStage,
    natural_key_value: row.natural_key_value as string,
    outcome: row.outcome as BulkOutcome,
    reason: row.reason as string | null,
    movement_row_id: row.movement_row_id as string | null,
    audit_row_id: row.audit_row_id as string | null,
    recorded_at: row.recorded_at as Date,
  };
}

function buildBulkRunnerDb(q: Queryable, txRunner: DbHandle['transaction'] | null): BulkRunnerDb {
  return {
    transaction: async <T,>(fn: (tx: BulkRunnerDb) => Promise<T>): Promise<T> => {
      if (txRunner) {
        return txRunner((tx: Queryable): Promise<T> => fn(buildBulkRunnerDb(tx, null)));
      }
      return fn(buildBulkRunnerDb(q, null));
    },

    // The runner's own transactional connection: injected single-item handlers
    // write through it so a domain row and its outcome row commit together.
    inner: q,

    // Stable job lock. bulk_job is append-only and itam_app has only
    // SELECT+INSERT, so SELECT FOR UPDATE is neither needed nor permitted.
    // A transaction advisory lock serialises every stage writer without
    // widening table privileges or modifying the job row.
    lockJob: async (job_id: string): Promise<void> => {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('bulk-job:' || $1, 0))", [job_id]);
    },

    // Live check after the lock wait, inside this transaction: the actor is an
    // active employee on a fresh hrms feed (shared activeEmployee, the same
    // predicate every protected request passes) who currently holds IT. IT is
    // the role SCREEN-LIST places S39 under (job flows A3 intake, B1 bulk issue,
    // H3 legacy import); no source names any other bulk-jobs role.
    assertActorAuthorized: async (actor: string): Promise<void> => {
      const person = await q.query(`SELECT company_email FROM people_employee WHERE person_id = $1`, [actor]);
      if (person.rows.length !== 1 || typeof person.rows[0].company_email !== 'string') {
        throw new BulkActorRefusedError('bulk-runner actor refused: no employee row for this actor');
      }
      let identity: Awaited<ReturnType<typeof activeEmployee>>;
      try {
        identity = await activeEmployee(q, String(person.rows[0].company_email).toLowerCase(), actor);
      } catch (error) {
        throw new BulkActorRefusedError(`bulk-runner actor refused: ${error instanceof Error ? error.message : String(error)}`);
      }
      if (!identity.roles.includes(ACCESS_ROLE.it)) {
        throw new BulkActorRefusedError('bulk-runner actor refused: the actor does not currently hold IT');
      }
    },

    findJob: async (job_id: string): Promise<BulkJobRow | null> => {
      const { rows } = await q.query(`SELECT * FROM bulk_job WHERE job_id = $1`, [job_id]);
      const row = requireOne(rows);
      return row ? mapBulkJobRow(row) : null;
    },

    findJobByIdempotencyKey: async (idempotency_key: string): Promise<BulkJobRow | null> => {
      const { rows } = await q.query(`SELECT * FROM bulk_job WHERE idempotency_key = $1`, [idempotency_key]);
      const row = requireOne(rows);
      return row ? mapBulkJobRow(row) : null;
    },

    insertJob: async (row: BulkJobRow): Promise<void> => {
      await q.query(
        `INSERT INTO bulk_job (
           job_id, file_digest, operation_type, declared_scope,
           natural_key_column, drive_class, actor, idempotency_key,
           created_at, recorded_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          row.job_id,
          row.file_digest,
          row.operation_type,
          row.declared_scope,
          row.natural_key_column,
          row.drive_class,
          row.actor,
          row.idempotency_key,
          row.created_at,
          row.recorded_at,
        ],
      );
    },

    // The projection: bulk_job_stage_current is maintained by
    // bulk_stage_applies_legal_advancement (migrations/M09-satellites.up.sql,
    // triggered BEFORE INSERT ON bulk_job_stage) — read directly, never
    // derived here by replay.
    findCurrentStage: async (job_id: string): Promise<BulkStage | null> => {
      const { rows } = await q.query(`SELECT stage FROM bulk_job_stage_current WHERE job_id = $1`, [job_id]);
      const row = requireOne(rows);
      return row ? (row.stage as BulkStage) : null;
    },

    insertStage: async (row: BulkJobStageRow): Promise<void> => {
      await q.query(
        `INSERT INTO bulk_job_stage (
           stage_id, job_id, from_stage, to_stage, actor, stamped_at, recorded_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [row.stage_id, row.job_id, row.from_stage, row.to_stage, row.actor, row.stamped_at, row.recorded_at],
      );
    },

    insertParse: async (row: BulkJobParseRow): Promise<void> => {
      await q.query(
        `INSERT INTO bulk_job_parse (job_id, column_mapping, natural_key_column, recorded_at)
         VALUES ($1,$2,$3,$4)`,
        [row.job_id, JSON.stringify(row.column_mapping), row.natural_key_column, row.recorded_at],
      );
    },

    insertDryRun: async (row: BulkJobDryRunRow): Promise<void> => {
      await q.query(
        `INSERT INTO bulk_job_dry_run (
           dry_run_id, job_id, n_created, n_updated, n_unchanged, n_skipped,
           n_rejected, blast_radius_count, addressed_scope_count,
           scope_as_at, row_diff, payload_digest, computed_at, recorded_at, approval_binding
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [
          row.dry_run_id,
          row.job_id,
          row.n_created,
          row.n_updated,
          row.n_unchanged,
          row.n_skipped,
          row.n_rejected,
          row.blast_radius_count,
          row.addressed_scope_count,
          row.scope_as_at,
          JSON.stringify(row.row_diff),
          row.payload_digest,
          row.computed_at,
          row.recorded_at,
          row.approval_binding ? JSON.stringify(row.approval_binding) : null,
        ],
      );
    },

    findLatestDryRun: async (job_id: string): Promise<BulkJobDryRunRow | null> => {
      const { rows } = await q.query(
        `SELECT * FROM bulk_job_dry_run WHERE job_id = $1 ORDER BY (revision IS NOT NULL) DESC, revision DESC, recorded_at DESC, dry_run_id DESC LIMIT 1`,
        [job_id],
      );
      const row = requireOne(rows);
      return row ? mapBulkJobDryRunRow(row) : null;
    },

    insertConfirm: async (row: BulkJobConfirmRow): Promise<void> => {
      await q.query(
        `INSERT INTO bulk_job_confirm (confirm_id, job_id, dry_run_id, confirmer, written_reason, recorded_at)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [row.confirm_id, row.job_id, row.dry_run_id, row.confirmer, row.written_reason, row.recorded_at],
      );
    },

    findConfirmForDryRun: async (job_id: string, dry_run_id: string): Promise<BulkJobConfirmRow | null> => {
      const { rows } = await q.query(`SELECT * FROM bulk_job_confirm WHERE job_id = $1 AND dry_run_id = $2`, [
        job_id,
        dry_run_id,
      ]);
      const row = requireOne(rows);
      return row ? mapBulkJobConfirmRow(row) : null;
    },

    insertRowOutcome: async (row: BulkJobRowOutcomeRow): Promise<void> => {
      await q.query(
        `INSERT INTO bulk_job_row_outcome (
           outcome_id, job_id, produced_by_stage, natural_key_value, outcome,
           reason, movement_row_id, audit_row_id, recorded_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          row.outcome_id,
          row.job_id,
          row.produced_by_stage,
          row.natural_key_value,
          row.outcome,
          row.reason,
          row.movement_row_id,
          row.audit_row_id,
          row.recorded_at,
        ],
      );
    },

    listRowOutcomes: async (job_id: string, stage?: BulkRowStage): Promise<readonly BulkJobRowOutcomeRow[]> => {
      const { rows } = stage
        ? await q.query(
            `SELECT * FROM bulk_job_row_outcome WHERE job_id = $1 AND produced_by_stage = $2 ORDER BY recorded_at`,
            [job_id, stage],
          )
        : await q.query(`SELECT * FROM bulk_job_row_outcome WHERE job_id = $1 ORDER BY recorded_at`, [job_id]);
      return rows.map(mapBulkJobRowOutcomeRow);
    },
  };
}

export function createBulkRunnerDb(db: DbHandle): BulkRunnerDb {
  return buildBulkRunnerDb(db, db.transaction.bind(db));
}
