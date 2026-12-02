import { activeEmployee } from '../../http/google-auth.js';
import { readReservation, reservationAsset, lockReservationAuthority } from './joiner-reservation-adapters.js';
import { normaliseSerial } from '../../services/asset-registry.js';
import { confirmIntake } from '../../services/intake.js';
import { createIntakeTxAdapter } from './intake-adapters.js';
import { appendServiceEvent } from '../../services/finance-facts.js';
import { createFinanceFactsTxAdapter } from './money-adapters.js';
import { indiaDateFromInstant } from '../../shared/india-time.js';
import { requestAssetOwnership } from '../../services/request-asset-ownership.js';
import { createAssetRegistryDb } from './spine-adapters.js';
// rigor: small — Astra corrective pass, same bounded loan-extension slice.
import type { Money } from '../../shared/money.js';
import { randomUUID } from 'node:crypto';
import { paise } from '../../shared/money.js';
import type {
  ApprovalRouterDb,
  HierarchyRow,
  PoolCheckResult,
  RoleGrantCode,
  RoleGrantRow,
  SubstrateWatermark,
} from '../../services/approval-router.js';
import type {
  CatalogDb,
  CatalogGradeSkuRuleRow,
  CatalogSkuRow,
  CatalogSkuUpgradeabilityRow,
  CatalogSkuVersionRow,
  SkuCode,
} from '../../services/catalog.js';
import type {
  CurrentAssetCoverage,
  FulfilmentResolverDeps,
  RefurbishedOption,
  ReallocationCandidate,
  RentalOption,
  RepairHistory,
  StockCandidate,
  Upgradeability,
} from '../../services/fulfilment-resolver.js';
import type {
  ItamRequestRow,
  RequestCurrentRow,
  RequestEventKind,
  RequestEventRow,
  RequestWorkflowDb,
  RequestPortalDb,
  RequestPortalTx,
  StateTransitionRow,
  LoanExtensionDb,
  LoanExtensionRow,
  LoanExtensionEventRow,
  LoanExtensionCurrentRow,
  LoanExtensionCurrentLoan,
  LoanExtensionStateTransitionRow,
  LoanExtensionReceipt,
  LoanExtensionOperation,
  // rigor: small — Astra corrective pass, same bounded loan-extension slice.
} from '../../services/request-workflow.js';
import type { PersonStatus } from '../../services/people-read.js';
import type { DbHandle, Queryable } from '../pool.js';
import { isRequestOperator, RequestAccessError, RequestInputError, LoanExtensionRefusedError, LoanExtensionConflictError } from '../../services/request-workflow.js';
import { createAuditDb, createMovementDb } from './spine-adapters.js';
import { recordAuditEvent } from '../../services/audit-log.js';
import { readCustodySafety } from './custody-adapters.js';
import { readPublishedPolicy } from '../../services/policy-publication.js';
import { createProvisionalTx } from './provisional-adapters.js';

export type RequestWorkflowTx = RequestWorkflowDb;

export const open_markers = {
  refurbishedOption:
    'NEEDS_LIVE_WIRE: refurbished/ex-lease availability and acceptable warranty terms have no applied table; findRefurbishedOption halts rather than invent storage.',
  stockCityScope:
    'NEEDS_LIVE_WIRE: ready-to-deploy stock is city-scoped, but no applied location table maps custodian_location_id to office_city; findReadyToDeployStock halts rather than count stock outside the city.',
  rentalCityScope:
    'NEEDS_LIVE_WIRE: rental options are city-scoped, but no applied location table maps holder_location_ref to office_city; findRentalOption halts rather than guess the city predicate.',
} as const;

type PgRow = Record<string, unknown>;

export function createRequestWorkflowDb(db: DbHandle): RequestWorkflowDb {
  return requestWorkflowDb(db, db);
}

export function createCatalogDb(db: Queryable): CatalogDb {
  return catalogDb(db);
}

export function createFulfilmentResolverDeps(db: Queryable): FulfilmentResolverDeps {
  return fulfilmentResolverDeps(db);
}

export function createApprovalRouterDb(db: Queryable): ApprovalRouterDb {
  return approvalRouterDb(db);
}

export function createRequestPortalDb(db: DbHandle): RequestPortalDb {
  return { transaction: fn => db.transaction(q => fn(requestPortalTx(q))) };
}

// rigor: small — Astra corrective pass. Loan extension: reads/writes the
// tables and vocabulary proposed in schema-proposal.sql (loan_extension_request,
// loan_extension_event, loan_extension_current, plus state_transition
// domain_code='loan_extension' on flow 14, and code_alias action/entity_type
// 490 'Loan extension'). These queries fail against the current, unmigrated
// schema — see result.md's UNRUN rehearsal note. Kept here under this lane's
// narrow door-adapters.ts exception (request-extension plumbing only); no
// other custody write path is touched, and applyMovement() itself is untouched.
export function createLoanExtensionDb(db: DbHandle): LoanExtensionDb {
  return loanExtensionDb(db, db);
}

function loanExtensionDb(q: Queryable, txSource: Pick<DbHandle, 'transaction'>): LoanExtensionDb {
  return {
    transaction: <T>(fn: (tx: LoanExtensionDb) => Promise<T>): Promise<T> =>
      txSource.transaction((tx: Queryable): Promise<T> => fn(loanExtensionDb(tx, { transaction: async (inner) => inner(tx) }))),
    lockOperation: async (idempotency_key) => {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('loan-extension-op:' || $1, 0))", [idempotency_key]);
    },
    lockAsset: async (asset_id) => {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:' || $1::uuid::text, 0))", [asset_id]);
    },
    lockExtension: async (extension_id) => {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('loan-extension:' || $1::uuid::text, 0))", [extension_id]);
    },
    // Mirrors custody-adapters.ts's findReceipt (lines ~110-120) exactly:
    // entity_type_code 490, delta->'after'->>'loan_extension_operation_key' = key.
    findReceipt: async (idempotency_key) => {
      const rows = (await q.query(
        `SELECT event_id, actor_person_id, delta->'after' AS data
           FROM audit_event WHERE entity_type_code = 490 AND delta->'after'->>'loan_extension_operation_key' = $1`,
        [idempotency_key],
      )).rows;
      if (rows.length > 1) throw new LoanExtensionConflictError('More than one stored receipt for this idempotency key');
      if (!rows[0]) return null;
      const { actor_person_id, data } = rows[0] as PgRow & { data: PgRow };
      const receipt: LoanExtensionReceipt = {
        idempotency_key, operation: data.operation as LoanExtensionOperation, extension_id: String(data.extension_id),
        extension_state_code: Number(data.extension_state_code), event_ids: (data.event_ids as unknown[]).map(String),
        audit_event_id: String(rows[0]!.event_id), movement_id: data.movement_id === null ? null : String(data.movement_id),
        approved_return_by: data.approved_return_by === null ? null : String(data.approved_return_by),
        previous_return_by: data.previous_return_by === null ? null : String(data.previous_return_by),
      };
      return { actor_id: String(actor_person_id), input_hash: String(data.input_hash), receipt };
    },
    insertExtension: async (row: LoanExtensionRow): Promise<void> => {
      await q.query(
        `INSERT INTO loan_extension_request (
          extension_id, idempotency_key, asset_id, requester_employee_id,
          current_loan_movement_id, current_return_by, requested_return_by,
          reason, minimum_days_policy_version_id, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [row.extension_id, row.idempotency_key, row.asset_id, row.requester_employee_id,
          row.current_loan_movement_id, row.current_return_by, row.requested_return_by,
          row.reason, row.minimum_days_policy_version_id, row.created_at],
      );
    },
    findExtension: async (extension_id: string): Promise<LoanExtensionRow | null> => {
      const result = await q.query(
        `SELECT extension_id, idempotency_key, asset_id, requester_employee_id,
                current_loan_movement_id, current_return_by::text, requested_return_by::text,
                reason, minimum_days_policy_version_id, created_at
           FROM loan_extension_request WHERE extension_id = $1`,
        [extension_id],
      );
      return result.rows[0] ? mapLoanExtension(result.rows[0] as PgRow) : null;
    },
    insertExtensionEvent: async (row: Omit<LoanExtensionEventRow, 'event_id'>): Promise<LoanExtensionEventRow> => {
      const result = await q.query(
        `INSERT INTO loan_extension_event (
          extension_id, event_kind, approval_leg, from_state_code, to_state_code,
          actor_employee_id, actor_role_code, origin_system_code, event_at, delta
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING event_id, extension_id, event_kind, approval_leg, from_state_code,
                  to_state_code, actor_employee_id, actor_role_code, origin_system_code,
                  event_at, delta`,
        [row.extension_id, row.event_kind, row.approval_leg, row.from_state_code, row.to_state_code,
          row.actor_employee_id, row.actor_role_code, row.origin_system_code, row.event_at, row.delta],
      );
      return mapLoanExtensionEvent(requireRow(result.rows[0]));
    },
    listExtensionEvents: async (extension_id: string): Promise<readonly LoanExtensionEventRow[]> => {
      const result = await q.query(
        `SELECT event_id, extension_id, event_kind, approval_leg, from_state_code,
                to_state_code, actor_employee_id, actor_role_code, origin_system_code, event_at, delta
           FROM loan_extension_event WHERE extension_id = $1 ORDER BY event_at ASC, event_id ASC`,
        [extension_id],
      );
      return result.rows.map((row: unknown): LoanExtensionEventRow => mapLoanExtensionEvent(row as PgRow));
    },
    upsertExtensionCurrent: async (row: LoanExtensionCurrentRow): Promise<void> => {
      await q.query(
        `INSERT INTO loan_extension_current (extension_id, extension_state_code, last_transition_at)
        VALUES ($1, $2, $3)
        ON CONFLICT (extension_id) DO UPDATE
          SET extension_state_code = EXCLUDED.extension_state_code, last_transition_at = EXCLUDED.last_transition_at`,
        [row.extension_id, row.extension_state_code, row.last_transition_at],
      );
    },
    findExtensionStateTransition: async (input): Promise<LoanExtensionStateTransitionRow | null> => {
      const result = await q.query(
        `SELECT domain_code, from_state_code, to_state_code, actor_role, guard
           FROM state_transition
          WHERE domain_code = $1 AND from_state_code = $2 AND to_state_code = $3 AND actor_role = $4`,
        [input.domain_code, input.from_state_code, input.to_state_code, input.actor_role],
      );
      return result.rows[0] ? (result.rows[0] as LoanExtensionStateTransitionRow) : null;
    },
    getPerson: async (id, authorise = false) => {
      const result = await q.query(`SELECT p.person_id,
        p.first_name || COALESCE(' ' || NULLIF(p.last_name, ''), '') AS name,
        p.company_email, p.office_city, p.date_of_joining::text,
        ARRAY(SELECT role_code FROM auth_role_member WHERE person_id = p.person_id AND revoked_at IS NULL) AS roles
        FROM people_employee p WHERE p.person_id = $1 AND (NOT $2 OR p.status = 'active')
        AND (NOT $2 OR p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
        AND EXISTS (SELECT 1 FROM sync_state WHERE source = 'hrms.employee_master' AND status = 'ok'
          AND last_synced_at > now() - interval '24 hours' AND last_synced_at <= now())`, [id, authorise]);
      if (result.rows.length !== 1) throw new RequestAccessError('Employee unavailable or HR feed stale');
      const row = result.rows[0];
      return { ...row, company_email: row.company_email ?? '', roles: row.roles.map(Number) };
    },
    // Astra: role checks need the same freshness posture as
    // custody-adapters.ts's assertAccess (status active, exit date, HR sync
    // fresh) — bare role_code membership is not enough.
    isLoanerExtensionApprover: async (person_id) => hasActiveRole(q, person_id, 110),
    isItActor: async (person_id) => hasActiveRole(q, person_id, 10),
    readCurrentLoan: async (asset_id): Promise<LoanExtensionCurrentLoan | null> => {
      const row = (await q.query(
        `WITH RECURSIVE chain AS (
           SELECT m.movement_id, m.corrects_movement_id, m.event_at
             FROM movement m JOIN asset_current_state c ON c.as_of_movement_id = m.movement_id
            WHERE c.asset_id = $1
           UNION ALL
           SELECT m.movement_id, m.corrects_movement_id, m.event_at
             FROM movement m JOIN chain ON m.movement_id = chain.corrects_movement_id
         )
         SELECT a.asset_id, c.as_of_movement_id AS current_movement_id, c.state_code,
                m.movement_kind_code, c.custodian_person_id, c.custodian_location_id,
                m.loaner_return_by::text AS current_return_by,
                (SELECT chain.movement_id FROM chain WHERE chain.corrects_movement_id IS NULL) AS original_movement_id,
                (SELECT chain.event_at FROM chain WHERE chain.corrects_movement_id IS NULL) AS original_observed_at
           FROM asset a JOIN asset_current_state c USING (asset_id)
           JOIN movement m ON m.movement_id = c.as_of_movement_id
          WHERE a.asset_id = $1 AND a.active AND a.merged_into_id IS NULL`,
        [asset_id],
      )).rows[0] as PgRow | undefined;
      if (!row) return null;
      return {
        asset_id: String(row.asset_id), current_movement_id: String(row.current_movement_id),
        state_code: Number(row.state_code), movement_kind_code: Number(row.movement_kind_code),
        custodian_person_id: nullableString(row.custodian_person_id), custodian_location_id: nullableString(row.custodian_location_id),
        current_return_by: row.current_return_by === null ? null : String(row.current_return_by),
        original_movement_id: String(row.original_movement_id), original_observed_at: row.original_observed_at as Date,
      };
    },
    readExtensionMinimumDays: async (decidedAt) => {
      const policy = await readPublishedPolicy(q, decidedAt);
      const value = policy?.values['loaner.extension_minimum_days'];
      if (!policy || typeof value !== 'number') throw new LoanExtensionRefusedError('loaner.extension_minimum_days is not published');
      return { version_id: policy.version_id, minimum_days: value };
    },
    applyExtensionMovement: async (input) => {
      // action_code 490 'Loan extension' and the 120->120 transition row are
      // both proposed in schema-proposal.sql, not yet seeded; this call
      // refuses as IllegalTransitionRefusedError until root lands that
      // migration (result.md UNRUN note). attribute_delta carries the exact
      // binding root's SQL guard reads (integration.md documents these keys).
      const moved = await createMovementDb(q).applyMovement({
        asset_id: input.asset_id, from_state_code: 120, to_state_code: 120, action_code: 490,
        custodian_kind_code: input.custodian_person_id ? 10 : 20,
        custodian_person_id: input.custodian_person_id, custodian_location_id: input.custodian_location_id,
        actor_kind_code: 10, actor_id: input.executor_person_id, origin_system_code: 10, movement_kind_code: 20,
        event_at: input.now, loaner_return_by: input.new_return_by,
        corrects_movement_id: input.expected_movement_id,
        attribute_delta: { loan_extension: { extension_id: input.extension_id, approval_event_id: input.approval_event_id,
          approved_return_by: input.new_return_by, previous_return_by: input.previous_return_by,
          previous_movement_id: input.expected_movement_id, holder_person_id: input.holder_person_id,
          executor_person_id: input.executor_person_id, policy_version_id: input.policy_version_id } },
      });
      return { movement_id: moved.movement_id };
    },
    // Reuses the shared audit mechanism (audit-log.ts recordAuditEvent), the
    // same posture custody-portal.ts uses for its own receipts: the receipt
    // IS the delta.after payload, replayed back out by findReceipt above.
    recordExtensionAudit: async (input) => {
      return recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: input.actor_person_id }, 490, 490,
        input.extension_id, { after: {
          loan_extension_operation_key: input.idempotency_key, input_hash: input.input_hash, operation: input.operation,
          extension_id: input.receipt.extension_id, extension_state_code: input.receipt.extension_state_code,
          event_ids: input.receipt.event_ids, movement_id: input.receipt.movement_id,
          approved_return_by: input.receipt.approved_return_by, previous_return_by: input.receipt.previous_return_by,
        } }, input.extension_id, input.now, input.now);
    },
    listExtensionIds: async (viewer) => {
      const result = await q.query(
        `SELECT extension_id FROM loan_extension_request
          WHERE requester_employee_id = $1 OR $2 OR $3 ORDER BY created_at DESC`,
        [viewer.person_id, viewer.roles.includes(110), viewer.roles.includes(10) || viewer.roles.includes(70)],
      );
      return result.rows.map(row => String(row.extension_id));
    },
  };
}

async function hasActiveRole(q: Queryable, person_id: string, role_code: number): Promise<boolean> {
  const rows = (await q.query(
    `SELECT 1 FROM auth_role_member r JOIN people_employee p USING (person_id)
      WHERE r.person_id = $1 AND r.role_code = $2 AND r.revoked_at IS NULL AND p.status = 'active'
        AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
        AND EXISTS (SELECT 1 FROM sync_state WHERE source = 'hrms.employee_master' AND status = 'ok'
          AND last_synced_at > clock_timestamp() - interval '24 hours' AND last_synced_at <= clock_timestamp())`,
    [person_id, role_code],
  )).rows;
  return rows.length > 0;
}

function mapLoanExtension(row: PgRow): LoanExtensionRow {
  return {
    extension_id: String(row.extension_id), idempotency_key: String(row.idempotency_key),
    asset_id: String(row.asset_id), requester_employee_id: String(row.requester_employee_id),
    current_loan_movement_id: String(row.current_loan_movement_id), current_return_by: String(row.current_return_by),
    requested_return_by: String(row.requested_return_by), reason: String(row.reason),
    minimum_days_policy_version_id: String(row.minimum_days_policy_version_id), created_at: row.created_at as Date,
  };
}

function mapLoanExtensionEvent(row: PgRow): LoanExtensionEventRow {
  return {
    event_id: toBigInt(row.event_id), extension_id: String(row.extension_id),
    event_kind: row.event_kind as LoanExtensionEventRow['event_kind'],
    approval_leg: row.approval_leg as LoanExtensionEventRow['approval_leg'],
    from_state_code: row.from_state_code === null ? null : Number(row.from_state_code),
    to_state_code: row.to_state_code === null ? null : Number(row.to_state_code),
    actor_employee_id: nullableString(row.actor_employee_id), actor_role_code: Number(row.actor_role_code),
    origin_system_code: Number(row.origin_system_code), event_at: row.event_at as Date,
    delta: row.delta as Readonly<Record<string, unknown>>,
  };
}

export function requestPortalTx(q: Queryable): RequestPortalTx {
  const workflow = requestWorkflowDb(q, { transaction: fn => fn(q) });
  const provisional = createProvisionalTx(q);
  const stockAvailable: RequestPortalTx['stockAvailable'] = async (id, requester) => {
    const stock = await q.query(`SELECT s.asset_id FROM asset_current_state s
      JOIN asset a USING (asset_id) JOIN asset_location l ON l.location_id = s.custodian_location_id
      WHERE s.asset_id = $1 AND s.state_code = 110 AND a.active AND a.person_issuable
        AND l.active AND lower(btrim(l.city)) = lower(btrim($2))`, [id, requester.office_city]);
    if (stock.rows.length !== 1) return false;
    const safety = await readCustodySafety(q, id);
    if (safety.blockers.length) throw new RequestInputError(`This unit requires resolution before issue: ${safety.blockers.join(', ')}`);
    return true;
  };
  return {
    workflow, approval: approvalRouterDb(q),
    getComponentAsset: async (assetId, requesterId) => {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:' || $1::uuid::text,0))", [assetId]);
      const result = await q.query(`SELECT a.asset_id,a.serial_number,a.ram,a.os,a.model,a.cpu,a.current_capture_id,s.as_of_movement_id FROM itam.asset a JOIN itam.asset_current_state s USING(asset_id)
        WHERE a.asset_id=$1 AND a.active AND a.merged_into_id IS NULL AND a.asset_class_code IN(10,30)
          AND s.state_code IN(120,130) AND ${requestAssetOwnership('a.asset_id', '$2')}`, [assetId, requesterId]);
      if (result.rows.length !== 1) throw new RequestInputError('Assigned device is unavailable');
      const row = result.rows[0], ram = /^(\d+)\s*(?:GB)?$/i.exec(String(row.ram ?? '').trim());
      const serial = normaliseSerial(String(row.serial_number ?? ''));
      if (!serial || !ram || !row.as_of_movement_id) throw new RequestInputError('Current serial, RAM and custody must be recorded before component work');
      return { asset_id: assetId, ram_gb: Number(ram[1]), serial_number: serial,
        expected_capture_id: row.current_capture_id ?? null, expected_movement_id: String(row.as_of_movement_id),
        os: row.os ?? null, model: row.model ?? null, cpu: row.cpu ?? null };
    },
    lockComponentAsset: async (input, plan) => {
      const intake = createIntakeTxAdapter(q);
      await intake.lockConfirmation(input.idempotency_key);
      await intake.lockAsset({ asset_id: plan.asset.asset_id, expected_serial: plan.asset.serial_number,
        proposed_serial: input.serial_number, expected_capture_id: plan.asset.expected_capture_id,
        expected_movement_id: plan.asset.expected_movement_id });
    },
    completeComponentUpgrade: async (input, plan, requesterId) => {
      // All participants share this transaction. Intake retains its own key/version locks and immutable capture projection.
      const intake = createIntakeTxAdapter(q);
      const assertOperator = async () => {
        const result = await q.query(`SELECT p.person_id FROM itam.people_employee p WHERE p.person_id=$1 AND p.status='active'
          AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
          AND EXISTS(SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.revoked_at IS NULL
            AND (r.role_code=10 OR (r.role_code=70 AND lower(p.company_email) IN('staff2@ops.example.org','operator@ops.example.org'))))
          AND EXISTS(SELECT 1 FROM itam.sync_state WHERE source='hrms.employee_master' AND status='ok'
            AND last_synced_at>clock_timestamp()-interval '24 hours' AND last_synced_at<=clock_timestamp())`, [input.person_id]);
        if (result.rows.length !== 1) throw new RequestAccessError('Only active IT may confirm component observations');
      };
      await assertOperator();
      const owned = await q.query(`SELECT a.asset_id FROM itam.asset a WHERE a.asset_id=$1 AND ${requestAssetOwnership('a.asset_id', '$2')}`, [plan.asset.asset_id, requesterId]);
      if (owned.rows.length !== 1) throw new RequestAccessError('The employee no longer holds this device');
      const context = await intake.readContext(plan.asset.asset_id);
      if (!context) throw new RequestInputError('Current configuration is unavailable');
      const captured = await confirmIntake({ transaction: fn => fn({ ...intake, assertHumanAccess: assertOperator }) },
        { kind: 'human', person_id: input.person_id }, {
          idempotency_key: input.idempotency_key, operation: 'recapture', asset_id: plan.asset.asset_id,
          expected_serial: plan.asset.serial_number, expected_capture_id: plan.asset.expected_capture_id,
          expected_movement_id: plan.asset.expected_movement_id, serial_number: input.serial_number,
          captured_on: indiaDateFromInstant(input.observed_at), observed_at: input.observed_at,
          confirmed_fields: { ...context.confirmed_fields, ram: `${input.installed_ram_gb} GB` },
          source_code: 10, config_source_code: 10, enrichment_status_code: 10, vendor_system_code: null,
        });
      if (!captured.movement_ids[0] || captured.capture_id !== (await intake.readContext(plan.asset.asset_id))?.expected_capture_id)
        throw new RequestInputError('Component observation did not become the current configuration');
      const code = (await q.query("SELECT code FROM itam.code_alias WHERE vocabulary='service_event_type' AND alias='RAM upgrade completed' AND active")).rows;
      if (code.length !== 1) throw new RequestInputError('Component completion vocabulary is unavailable');
      const service = await appendServiceEvent(createFinanceFactsTxAdapter(q), { asset_id: plan.asset.asset_id,
        actor: { actor_kind: 'human', actor_id: input.person_id }, event_type_code: Number(code[0].code),
        event_at: new Date(input.observed_at), vendor_name: null, cost_paise: BigInt(input.actual_cost_paise), currency: 'INR',
        description: JSON.stringify({ request_id: input.request_id, evidence_ref: input.evidence_ref, eligibility_ref: plan.eligibility_ref,
          compatibility_ref: plan.compatibility_ref, max_memory_gb: plan.max_memory_gb, previous_ram_gb: plan.asset.ram_gb, installed_ram_gb: input.installed_ram_gb,
          functional_check_passed: true, capture_id: captured.capture_id, remaining_life_until: plan.remaining_life_until }),
        ticket_id: input.request_id, document_id: null, corrects_event_id: null });
      const auditId = await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: input.person_id }, 140, 30,
        plan.asset.asset_id, { after: { operation: 'component_upgrade', request_id: input.request_id,
          capture_id: captured.capture_id, service_event_id: service.event_id, movement_id: captured.movement_ids[0],
          observed_at: input.observed_at, installed_ram_gb: input.installed_ram_gb, functional_check_passed: true,
          actual_cost_paise: input.actual_cost_paise, evidence_ref: input.evidence_ref } }, input.request_id, new Date(input.observed_at), new Date());
      return { capture_id: captured.capture_id, service_event_id: service.event_id,
        movement_id: captured.movement_ids[0], audit_event_ids: [...captured.audit_event_ids, auditId] };
    },
    getOwnedAssetSnapshot: async (asset_id, person_id) => {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:' || $1::uuid::text,0))", [asset_id]);
      const held = await q.query(`SELECT a.asset_id FROM asset a WHERE a.asset_id=$1 AND a.active
        AND a.asset_class_code IN (10,30) AND ${requestAssetOwnership('a.asset_id', '$2')}`, [asset_id, person_id]);
      if (held.rows.length !== 1) return null;
      const asset = await createAssetRegistryDb({ query: q.query, transaction: fn => fn(q), end: async () => {} })
        .transaction(tx => tx.findAssetById(asset_id));
      if (!asset) return null;
      const sources = await q.query(`SELECT i.staging_row_id,s.file_digest,s.sheet_tab,s.sheet_row_number,
        s.status_raw AS status_reported,s.site_raw AS location_reported,
        CASE WHEN s.sheet_tab='Printer Asset Register' THEN NULL ELSE s.row_payload->>15 END AS assigned_to,
        CASE WHEN s.sheet_tab='Printer Asset Register' THEN NULL ELSE s.row_payload->>16 END AS employee_id,
        jsonb_array_length(i.issues) AS issue_count,i.imported_at
        FROM itam.asset_import_row i JOIN itam.legacy_import_staging s USING(staging_row_id) WHERE i.asset_id=$1
        ORDER BY s.file_digest,s.sheet_tab,s.sheet_row_number`, [asset_id]);
      return JSON.parse(JSON.stringify({ ...asset, source_links: sources.rows })) as Record<string, unknown>;
    },
    // A seat event or any provider operation (an ambiguous 1540 included) is work a cancel cannot undo.
    hasSoftwareCommittedWork: async request_id => (await q.query(`SELECT 1 WHERE EXISTS(SELECT 1 FROM licence_seat_event WHERE request_id=$1)
      OR EXISTS(SELECT 1 FROM provider_assignment WHERE request_id=$1)`, [request_id])).rows.length === 1,
    hasProviderAssignment: async request_id => (await q.query('SELECT 1 FROM provider_assignment WHERE request_id=$1', [request_id])).rows.length === 1,
    getUpgradeRouting: async person_id => {
      const rows = (await q.query(`WITH RECURSIVE chain AS (
        SELECT p.person_id,p.hrms_employee_id,p.manager_hrms_id,p.company_email,p.status,p.date_of_exit,
          ARRAY[p.hrms_employee_id]::text[] AS path,0 AS depth,false AS cycle
          FROM people_employee p WHERE p.person_id=$1
        UNION ALL SELECT p.person_id,p.hrms_employee_id,p.manager_hrms_id,p.company_email,p.status,p.date_of_exit,
          c.path||p.hrms_employee_id,c.depth+1,p.hrms_employee_id=ANY(c.path)
          FROM chain c JOIN people_employee p ON p.hrms_employee_id=c.manager_hrms_id
          WHERE NOT c.cycle AND c.depth<100)
        SELECT *,date_of_exit IS NULL OR date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date AS current
          FROM chain ORDER BY depth`, [person_id])).rows;
      const owners = new Set(['operator@ops.example.org','staff4@ops.example.org','staff5@ops.example.org','staff6@ops.example.org',
        'staff1@ops.example.org','staff7@ops.example.org','staff8@ops.example.org','staff9@ops.example.org']);
      let owner: PgRow | undefined;
      for (const row of rows) {
        if (row.cycle || row.status !== 'active' || !row.current) throw new RequestInputError('The HR owner chain is invalid or inactive');
        if (row.depth > 0 && owners.has(String(row.company_email).toLowerCase())) { owner = row; break; }
      }
      if (!owner) throw new RequestInputError('The HR hierarchy does not resolve to an organisation owner');
      const named = (await q.query(`SELECT person_id,lower(company_email) AS company_email FROM people_employee
        WHERE lower(company_email)=ANY($1::text[]) AND status='active'
        AND (date_of_exit IS NULL OR date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)`,
      [[String(owner.company_email).toLowerCase(), 'staff9@ops.example.org']])).rows;
      const ownersForEmail = named.filter(p => p.company_email === String(owner!.company_email).toLowerCase());
      const CoFounder = named.filter(p => p.company_email === 'staff9@ops.example.org');
      if (ownersForEmail.length !== 1 || ownersForEmail[0].person_id !== owner.person_id || CoFounder.length !== 1) {
        throw new RequestInputError('A named approver is unavailable or ambiguous');
      }
      return { owner_person_id: String(owner.person_id), CoFounder_person_id: String(CoFounder[0].person_id) };
    },
    getProvisional: provisional.lockProvisionalRow,
    createProvisional: async (input, created_by_person_id, now) => {
      const provisional_id = randomUUID();
      await provisional.insertProvisional({ provisional_id, input, created_by_person_id, created_at: now });
      const row = await provisional.lockProvisionalRow(provisional_id);
      if (!row) throw new RequestInputError('Provisional beneficiary was not saved');
      return row;
    },
    isCurrentManager: async person_id => (await q.query(`SELECT 1 FROM people_employee report
      JOIN people_employee manager ON manager.hrms_employee_id = report.manager_hrms_id
      WHERE manager.person_id = $1 AND report.status IN ('active', 'pending') LIMIT 1`, [person_id])).rows.length === 1,
    getEligibleBeneficiary: async person_id => {
      const result = await q.query(`SELECT p.person_id,
        p.first_name || COALESCE(' ' || NULLIF(p.last_name, ''), '') AS name,
        p.company_email, p.office_city, p.date_of_joining::text,
        ARRAY(SELECT role_code FROM auth_role_member WHERE person_id = p.person_id AND revoked_at IS NULL) AS roles
        FROM people_employee p WHERE p.person_id = $1 AND p.status IN ('active', 'pending')
          AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
          AND EXISTS (SELECT 1 FROM sync_state WHERE source = 'hrms.employee_master' AND status = 'ok'
            AND last_synced_at > now() - interval '24 hours' AND last_synced_at <= now()) FOR UPDATE`, [person_id]);
      if (result.rows.length !== 1) return null;
      const row = result.rows[0];
      return { ...row, company_email: row.company_email ?? '', roles: row.roles.map(Number) };
    },
    getBeneficiaryFields: async person_id => {
      const result = await q.query('SELECT company_email, office_city FROM people_employee WHERE person_id = $1', [person_id]);
      if (result.rows.length !== 1) return null;
      return { company_email: nullableString(result.rows[0]!.company_email), office_city: nullableString(result.rows[0]!.office_city) };
    },
    resolveProvisionalCity: async location_text => {
      if (!location_text?.trim()) return null;
      const result = await q.query(`SELECT DISTINCT city FROM asset_location
        WHERE active AND lower(btrim(city)) = lower(btrim($1))`, [location_text]);
      return result.rows.length === 1 ? String(result.rows[0]!.city) : null;
    },
    getPerson: async (id, authorise = false) => {
      const result = await q.query(`SELECT p.person_id,
        p.first_name || COALESCE(' ' || NULLIF(p.last_name, ''), '') AS name,
        p.company_email, p.office_city, p.date_of_joining::text,
        (p.status='active' AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)) AS active,
        ARRAY(SELECT role_code FROM auth_role_member WHERE person_id = p.person_id AND revoked_at IS NULL) AS roles
        FROM people_employee p WHERE p.person_id = $1 AND (NOT $2 OR p.status = 'active')
        AND (NOT $2 OR p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
        AND EXISTS (SELECT 1 FROM sync_state WHERE source = 'hrms.employee_master' AND status = 'ok'
          AND last_synced_at > now() - interval '24 hours' AND last_synced_at <= now())`, [id, authorise]);
      if (result.rows.length !== 1) throw new RequestAccessError('Employee unavailable or HR feed stale');
      const row = result.rows[0];
      return { ...row, company_email: row.company_email ?? '', roles: row.roles.map(Number) };
    },
    getSoftwareFinanceApprovers: async () => {
      try { const person=await activeEmployee(q,'staff1@ops.example.org');
        return person.roles.includes(40)?[{person_id:person.personId,company_email:'staff1@ops.example.org',leg_rule:'finance-grant' as const}]:[];
      } catch { return []; }
    },
    getRoleMembers: async code => {
      const result = await q.query(`SELECT p.person_id, p.company_email FROM auth_role_member g
        JOIN people_employee p ON p.person_id = g.person_id WHERE g.role_code = $1 AND g.revoked_at IS NULL
        AND p.status = 'active' AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
        AND p.company_email IS NOT NULL ORDER BY p.person_id`, [code]);
      return result.rows.map(row => ({ ...row, leg_rule: code === 40 ? 'finance-grant' as const : 'security-grant' as const }));
    },
    getActorRoleCode: async role => {
      const result = await q.query("SELECT code FROM code_alias WHERE vocabulary = 'request_actor_role' AND alias = $1", [role]);
      if (result.rows.length !== 1) throw new Error('NEEDS_LIVE_WIRE: request actor role vocabulary requires M24');
      return Number(result.rows[0].code);
    },
    listRequestIds: async (viewer, filters) => {
      const values: unknown[] = [viewer.person_id, viewer.roles.includes(10) || viewer.roles.includes(70), viewer.roles.includes(40), viewer.roles.includes(50), viewer.company_email];
      const where = [`(r.requester_employee_id = $1 OR $2 OR (h.effective_manager_email = $5 AND NOT EXISTS (SELECT 1 FROM request_event routing WHERE routing.request_id=r.request_id AND routing.delta->'routing'->>'policy'='named-org-owner-v1'))
        OR EXISTS (SELECT 1 FROM request_event routing WHERE routing.request_id=r.request_id AND routing.delta->'routing'->>'policy'='named-org-owner-v1' AND routing.delta->'routing'->'alternative_approver_person_ids' ? $1)
        OR pp.hiring_manager_person_id = $1
        OR (c.request_state_code = 240 AND $3) OR (c.request_state_code = 225 AND $4)
        OR EXISTS (SELECT 1 FROM request_event e WHERE e.request_id = r.request_id AND e.actor_employee_id = $1 AND e.approval_leg IS NOT NULL))`];
      for (const [key, column] of Object.entries({ requester_person_id: 'r.requester_employee_id',
        request_state_code: 'c.request_state_code', sku_code: 'r.sku_code', trigger_code: 'r.trigger_code' })) {
        const value = filters[key as keyof typeof filters];
        if (value !== undefined) { values.push(value); where.push(`${column} = $${values.length}`); }
      }
      if (filters.beneficiary_kind === 'provisional') where.push('r.beneficiary_provisional_id IS NOT NULL AND pp.reconciled_person_id IS NULL');
      if (filters.beneficiary_kind === 'reconciled') where.push('pp.reconciled_person_id IS NOT NULL');
      if (filters.beneficiary_id !== undefined) {
        values.push(filters.beneficiary_id);
        where.push(`${filters.beneficiary_kind === 'reconciled' ? 'pp.reconciled_person_id' : 'r.beneficiary_provisional_id::text'} = $${values.length}`);
      }
      const result = await q.query(`SELECT r.request_id FROM request r JOIN request_current c USING (request_id)
        LEFT JOIN (${REQUEST_HIERARCHY_SQL}) h ON h.person_id = r.requester_employee_id
        LEFT JOIN provisional_person pp ON pp.provisional_id = r.beneficiary_provisional_id
        WHERE ${where.join(' AND ')} ORDER BY r.created_at DESC, r.request_id DESC`, values);
      return result.rows.map(row => String(row.request_id));
    },
    confirmSku: async (id, code) => {
      const sku = await q.query('SELECT sku_code FROM catalog_sku WHERE sku_code = $1 AND active', [code]);
      if (sku.rows.length !== 1) throw new RequestInputError('Confirmed SKU must be an active catalogue entry');
      await q.query('UPDATE request SET sku_code = $2 WHERE request_id = $1', [id, code]);
    },
    assetExists: async id => (await q.query('SELECT asset_id FROM asset WHERE asset_id = $1 AND active', [id])).rows.length === 1,
    stockAvailable,
    saveAttestation: async (request, actor, evidence, now) => {
      if (![20, 50].includes(Number(request.trigger_code))) return;
      await q.query(`INSERT INTO request_attested_evidence (request_id, trigger_code, it_actor_employee_id, evidence_ref, attested_at)
        VALUES ($1, $2, $3, $4, $5)`, [request.request_id, request.trigger_code, actor.actor_employee_id, evidence, now]);
    },
    saveFulfilment: async (id, verdict, now) => {
      for (const rung of verdict.rungs) await q.query(`INSERT INTO request_fulfilment_rung
        (request_id, evaluated_at, rung, outcome, refusal_reason) VALUES ($1, $2, $3, $4, $5)`,
      [id, now, rung.rung, rung.outcome === 'passed' ? 'selected' : rung.outcome,
        rung.outcome === 'passed' ? null : `${rung.reason_code}: ${rung.reason_detail}`]);
    },
    getReservation: id => readReservation(q,id),
    issueReserved: async (id,recipient,actor,now,requestId) => {
      const reservation=await readReservation(q,requestId);
      if(!reservation || reservation.asset_id!==id) throw new RequestInputError('The request reservation is unavailable');
      await lockReservationAuthority(q,actor.actor_employee_id!);
      const asset=await reservationAsset(q,id,reservation.request_payload.sku_code,recipient.office_city!,160,reservation.reserve_movement_id);
      if(['serial_number','model','cpu','ram','disk','os','current_capture_id','spec_text'].some(key=>asset[key]!==reservation.asset_snapshot[key]))
        throw new RequestInputError('Reserved configuration or catalogue specification changed; resolve the reservation before issue');
      // Authorization and beneficiary liveness must survive an asset-lock wait.
      const current=requestPortalTx(q),person=await current.getPerson(actor.actor_employee_id!,true);
      if(!isRequestOperator(person)) throw new RequestAccessError('Reserved issue requires current IT authority');
      const provisional=await current.getProvisional!(reservation.beneficiary_provisional_id);
      if(provisional?.reconciled_person_id!==recipient.person_id || !await current.getEligibleBeneficiary!(recipient.person_id)) throw new RequestInputError('The reconciled beneficiary is no longer eligible');
      const moved=await createMovementDb(q).applyMovement({asset_id:id,from_state_code:160,to_state_code:120,action_code:10,
        custodian_kind_code:10,custodian_person_id:recipient.person_id,custodian_location_id:null,actor_kind_code:10,actor_id:actor.actor_employee_id!,
        origin_system_code:10,movement_kind_code:10,event_at:now,attribute_delta:{joiner_reservation_id:reservation.reservation_id,request_id:requestId}});
      await recordAuditEvent(createAuditDb(q),{kind:'human',person_id:actor.actor_employee_id!},10,30,id,
        {after:{movement_id:moved.movement_id,reservation_id:reservation.reservation_id,state_code:120}},requestId,now,now);
      return moved.movement_id;
    },
    issueStock: async (id, requester, actor, now, requestId) => {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:' || $1::uuid::text, 0))", [id]);
      if (!await stockAvailable(id, requester)) return null;
      const moved = await createMovementDb(q).applyMovement({ asset_id: id, from_state_code: 110, to_state_code: 120,
        action_code: 10, custodian_kind_code: 10, custodian_person_id: requester.person_id, custodian_location_id: null,
        actor_kind_code: 10, actor_id: actor.actor_employee_id!, origin_system_code: 10, movement_kind_code: 10,
        event_at: now, attribute_delta: null });
      await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: actor.actor_employee_id! },
        10, 30, id, { after: { movement_id: moved.movement_id, state_code: moved.state_code } }, requestId, now, now);
      return moved.movement_id;
    },
  };
}

function requestWorkflowDb(q: Queryable, txSource: Pick<DbHandle, 'transaction'>): RequestWorkflowDb {
  return {
    transaction: <T>(fn: (tx: RequestWorkflowDb) => Promise<T>): Promise<T> =>
      txSource.transaction((tx: Queryable): Promise<T> => fn(requestWorkflowDb(tx, { transaction: async (inner) => inner(tx) }))),
    lockSubmission: async (key) => {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('request-submit:' || $1, 0))", [key]);
    },
    lockRequest: async (id) => {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('request:' || $1, 0))", [id]);
    },
    insertRequest: async (row: ItamRequestRow): Promise<void> => {
      await q.query(
        `INSERT INTO request (
          request_id, idempotency_key, request_ref, requester_employee_id,
          trigger_code, sku_code, platform_choice, beneficiary_provisional_id, created_at, software_product_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          row.request_id,
          row.idempotency_key,
          row.request_ref,
          row.requester_employee_id,
          row.trigger_code,
          row.sku_code,
          row.platform_choice,
          row.beneficiary_provisional_id ?? null,
          row.created_at,
          row.software_product_id ?? null,
        ],
      );
    },
    findRequest: async (request_id: string): Promise<ItamRequestRow | null> => {
      const result = await q.query(
        `SELECT request_id, idempotency_key, request_ref, requester_employee_id,
                trigger_code, sku_code, platform_choice, beneficiary_provisional_id, created_at, software_product_id
           FROM request
          WHERE request_id = $1`,
        [request_id],
      );
      return result.rows[0] ? mapRequest(result.rows[0] as PgRow) : null;
    },
    findRequestByIdempotencyKey: async (idempotency_key: string): Promise<ItamRequestRow | null> => {
      const result = await q.query(
        `SELECT request_id, idempotency_key, request_ref, requester_employee_id,
                trigger_code, sku_code, platform_choice, beneficiary_provisional_id, created_at, software_product_id
           FROM request
          WHERE idempotency_key = $1`,
        [idempotency_key],
      );
      return result.rows[0] ? mapRequest(result.rows[0] as PgRow) : null;
    },
    updateRequestReference: async (request_id: string, request_ref: string): Promise<ItamRequestRow> => {
      const result = await q.query(
        `UPDATE request
            SET request_ref = $2
          WHERE request_id = $1
          RETURNING request_id, idempotency_key, request_ref, requester_employee_id,
                    trigger_code, sku_code, platform_choice, beneficiary_provisional_id, created_at, software_product_id`,
        [request_id, request_ref],
      );
      return mapRequest(requireRow(result.rows[0]));
    },
    nextRequestReference: async (year: number): Promise<string> => {
      // ponytail: serialize reference allocation per year; use a sequence if submit throughput requires it.
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('request-reference:' || $1, 0))", [String(year)]);
      const result = await q.query(
        `SELECT COALESCE(MAX((substring(request_ref FROM 10 FOR 5))::integer), 0) + 1 AS next_no
           FROM request
          WHERE request_ref LIKE $1`,
        [`REQ-${year}-%`],
      );
      return `REQ-${year}-${String(Number((requireRow(result.rows[0]).next_no))).padStart(5, '0')}`;
    },
    insertRequestEvent: async (row: Omit<RequestEventRow, 'event_id'>): Promise<RequestEventRow> => {
      const result = await q.query(
        `INSERT INTO request_event (
          request_id, event_kind, approval_leg, from_state_code, to_state_code,
          actor_employee_id, actor_role_code, origin_system_code, event_at,
          corrects_event_id, delta
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING event_id, request_id, event_kind, approval_leg, from_state_code,
                  to_state_code, actor_employee_id, actor_role_code, origin_system_code,
                  event_at, corrects_event_id, delta`,
        [
          row.request_id,
          row.event_kind,
          row.approval_leg,
          row.from_state_code,
          row.to_state_code,
          row.actor_employee_id,
          row.actor_role_code,
          row.origin_system_code,
          row.event_at,
          row.corrects_event_id,
          row.delta,
        ],
      );
      return mapRequestEvent(requireRow(result.rows[0]));
    },
    upsertRequestCurrent: async (row: RequestCurrentRow): Promise<void> => {
      await q.query(
        `INSERT INTO request_current (
          request_id, request_state_code, submitted_at, last_transition_at
        ) VALUES ($1, $2, $3, $4)
        ON CONFLICT (request_id) DO UPDATE
          SET request_state_code = EXCLUDED.request_state_code,
              submitted_at = EXCLUDED.submitted_at,
              last_transition_at = EXCLUDED.last_transition_at`,
        [row.request_id, row.request_state_code, row.submitted_at, row.last_transition_at],
      );
    },
    findRequestCurrent: async (request_id: string): Promise<RequestCurrentRow | null> => {
      const result = await q.query(
        `SELECT request_id, request_state_code, submitted_at, last_transition_at
           FROM request_current
          WHERE request_id = $1`,
        [request_id],
      );
      return result.rows[0] ? mapRequestCurrent(result.rows[0] as PgRow) : null;
    },
    listRequestEvents: async (request_id: string): Promise<readonly RequestEventRow[]> => {
      const result = await q.query(
        `SELECT event_id, request_id, event_kind, approval_leg, from_state_code,
                to_state_code, actor_employee_id, actor_role_code, origin_system_code,
                event_at, corrects_event_id, delta
           FROM request_event
          WHERE request_id = $1
          ORDER BY event_at ASC, event_id ASC`,
        [request_id],
      );
      return result.rows.map((row: unknown): RequestEventRow => mapRequestEvent(row as PgRow));
    },
    findStateTransition: async (input): Promise<StateTransitionRow | null> => {
      const result = await q.query(
        `SELECT domain_code, from_state_code, to_state_code, actor_role, guard
           FROM state_transition
          WHERE domain_code = $1
            AND from_state_code = $2
            AND to_state_code = $3
            AND actor_role = $4`,
        [input.domain_code, input.from_state_code, input.to_state_code, input.actor_role],
      );
      return result.rows[0] ? (result.rows[0] as StateTransitionRow) : null;
    },
    hasFinanceApprovalEvent: async (request_id: string): Promise<boolean> => {
      const result = await q.query(
        `SELECT 1
           FROM request_event
          WHERE request_id = $1
            AND event_kind = 'approval'
            AND approval_leg = 'finance'
          LIMIT 1`,
        [request_id],
      );
      return result.rowCount !== null ? result.rowCount > 0 : result.rows.length > 0;
    },
  };
}

function catalogDb(q: Queryable): CatalogDb {
  return {
    findSku: async (sku_code: SkuCode): Promise<CatalogSkuRow | null> => {
      const result = await q.query(
        `SELECT sku_code, active, spec_text, platform_choice_allowed
           FROM catalog_sku
          WHERE sku_code = $1`,
        [sku_code],
      );
      return result.rows[0] ? (result.rows[0] as CatalogSkuRow) : null;
    },
    listSkuVersions: async (sku_code: SkuCode): Promise<readonly CatalogSkuVersionRow[]> => {
      const result = await q.query(
        `SELECT sku_code, effective_from::text, sku_alias, unit_price_paise, superseded_on::text
           FROM catalog_sku_version
          WHERE sku_code = $1
          ORDER BY effective_from DESC`,
        [sku_code],
      );
      return result.rows.map((row: unknown): CatalogSkuVersionRow => mapSkuVersion(row as PgRow));
    },
    listSkuUpgradeability: async (sku_code: SkuCode): Promise<readonly CatalogSkuUpgradeabilityRow[]> => {
      const result = await q.query(
        `SELECT sku_code, effective_from::text, superseded_on::text, memory_upgradeable,
                max_memory_gb, storage_upgradeable, max_storage_gb
           FROM catalog_sku_upgradeability
          WHERE sku_code = $1
          ORDER BY effective_from DESC`,
        [sku_code],
      );
      return result.rows.map((row): CatalogSkuUpgradeabilityRow => ({ ...row,
        effective_from: catalogCalendarDate(row.effective_from),
        superseded_on: row.superseded_on === null ? null : catalogCalendarDate(row.superseded_on) }));
    },
    listGradeSkuRules: async (grade_code: string): Promise<readonly CatalogGradeSkuRuleRow[]> => {
      const result = await q.query(
        `SELECT rule_id, grade_code, role_class, resolved_sku_code,
                resolution_reason_code, effective_from::text, superseded_on::text
           FROM catalog_grade_sku_rule
          WHERE grade_code = $1
          ORDER BY effective_from DESC, rule_id DESC`,
        [grade_code],
      );
      return result.rows.map((row: unknown): CatalogGradeSkuRuleRow => mapGradeRule(row as PgRow));
    },
    listActiveSkus: async (): Promise<readonly CatalogSkuRow[]> => {
      const result = await q.query(
        `SELECT sku_code, active, spec_text, platform_choice_allowed
           FROM catalog_sku
          WHERE active = TRUE
          ORDER BY sku_code ASC`,
      );
      return result.rows.map((row: unknown): CatalogSkuRow => row as CatalogSkuRow);
    },
  };
}

function fulfilmentResolverDeps(q: Queryable): FulfilmentResolverDeps {
  return {
    getCurrentAssetCoverage: async (requester_person_id: string): Promise<CurrentAssetCoverage | null> => {
      const result = await q.query(
        `SELECT acs.asset_id,
                EXISTS (
                  SELECT 1 FROM coverage c
                   WHERE c.asset_id = acs.asset_id
                     AND c.valid_to IS NULL
                     AND c.coverage_until >= CURRENT_DATE
                ) AS in_coverage_today,
                -- C67/M59: the asset's latest warranty check. No check, Unknown5930 or a human override reads as unknown, never as not-covered.
                (SELECT CASE WHEN wc.override_actor_id IS NOT NULL THEN NULL WHEN wc.verdict_code = 5910 THEN TRUE
                             WHEN wc.verdict_code = 5920 THEN FALSE END
                   FROM warranty_check wc WHERE wc.asset_id = acs.asset_id
                  ORDER BY wc.checked_at DESC, wc.check_id DESC LIMIT 1) AS fault_covered
           FROM asset_current_state acs
          WHERE acs.custodian_kind_code = 10
            AND acs.custodian_person_id = $1
          ORDER BY acs.updated_at DESC
          LIMIT 1`,
        [requester_person_id],
      );
      const row = result.rows[0] as PgRow | undefined;
      if (!row) return null;
      return { asset_id: String(row.asset_id), in_coverage_today: row.in_coverage_today === true,
        fault_covered: typeof row.fault_covered === 'boolean' ? row.fault_covered : 'unknown' };
    },
    getUpgradeability: async (sku_code: number): Promise<Upgradeability | null> => {
      const result = await q.query(
        `SELECT memory_upgradeable, max_memory_gb, storage_upgradeable, max_storage_gb
           FROM catalog_sku_upgradeability
          WHERE sku_code = $1
            AND effective_from <= CURRENT_DATE
            AND (superseded_on IS NULL OR superseded_on > CURRENT_DATE)
          ORDER BY effective_from DESC
          LIMIT 1`,
        [sku_code],
      );
      return result.rows[0] ? (result.rows[0] as Upgradeability) : null;
    },
    getRepairHistory: async (requester_person_id: string): Promise<RepairHistory | null> => {
      const result = await q.query(
        // C67: the cost is the sum of the gated records on the asset's latest live Repair sent20, never whichever event is newest;
        // a later Repair received30 cannot mask it and two cost rows are one repair. NULL = a repair with no gated cost.
        `SELECT acs.asset_id,
                (SELECT sum(k.cost_paise) FROM repair_cost_record k WHERE k.repair_event_id = (
                   SELECT sent.event_id FROM service_event sent
                    WHERE sent.asset_id = acs.asset_id AND sent.event_type_code = 20 AND sent.corrects_event_id IS NULL
                      AND NOT EXISTS(SELECT 1 FROM service_event undone WHERE undone.corrects_event_id = sent.event_id)
                    ORDER BY sent.event_at DESC, sent.recorded_at DESC, sent.event_id DESC LIMIT 1)) AS repair_cost_paise
           FROM asset_current_state acs
           JOIN service_event se ON se.asset_id = acs.asset_id
          WHERE acs.custodian_kind_code = 10
            AND acs.custodian_person_id = $1
            -- Repair sent20 / Repair received30 only decide that a repair exists: an inspection, upgrade, fault report or ticket link is not a repair.
            AND se.event_type_code IN (20,30)
            AND se.corrects_event_id IS NULL
            AND NOT EXISTS(SELECT 1 FROM service_event reversal WHERE reversal.corrects_event_id = se.event_id)
          ORDER BY se.event_at DESC, se.recorded_at DESC, se.event_id DESC
          LIMIT 1`,
        [requester_person_id],
      );
      return result.rows[0] ? mapRepairHistory(result.rows[0] as PgRow) : null;
    },
    getReplacementSkuPriceToday: async (sku_code: number): Promise<Money> => {
      const result = await q.query(
        `SELECT unit_price_paise
           FROM catalog_sku_version
          WHERE sku_code = $1
            AND effective_from <= CURRENT_DATE
            AND (superseded_on IS NULL OR superseded_on > CURRENT_DATE)
          ORDER BY effective_from DESC
          LIMIT 1`,
        [sku_code],
      );
      const row = result.rows[0] as PgRow | undefined;
      if (!row || row.unit_price_paise === null) {
        throw new Error(
          `NEEDS_LIVE_WIRE: sku_code=${sku_code} unit_price_paise is unresolved; a card with an unresolved price renders the label, not a figure (the-door.md § 3, N37)`,
        );
      }
      return paise(toBigInt(row.unit_price_paise));
    },
    findReadyToDeployStock: async (sku_code: number, office_city: string): Promise<readonly StockCandidate[]> => {
      void sku_code;
      void office_city;
      throw new Error(open_markers.stockCityScope);
    },
    findReallocationCandidates: async (sku_code: number): Promise<readonly ReallocationCandidate[]> => {
      const result = await q.query(
        `SELECT a.asset_id,
                acs.custodian_person_id AS holder_person_id,
                (p.status IN ('active', 'pending')) AS holder_active
           FROM asset a
           JOIN asset_current_state acs ON acs.asset_id = a.asset_id
           JOIN people_employee p ON p.person_id = acs.custodian_person_id
          WHERE a.asset_class_code = $1
            AND acs.custodian_kind_code = 10
          ORDER BY a.asset_id ASC`,
        [sku_code],
      );
      return result.rows.map((row: unknown): ReallocationCandidate => row as ReallocationCandidate);
    },
    findRentalOption: async (sku_code: number, office_city: string): Promise<RentalOption | null> => {
      void sku_code;
      void office_city;
      throw new Error(open_markers.rentalCityScope);
    },
    findRefurbishedOption: async (_sku_code: number): Promise<RefurbishedOption | null> => {
      throw new Error(open_markers.refurbishedOption);
    },
  };
}

const REQUEST_HIERARCHY_SQL = `SELECT p.person_id, p.hrms_employee_id,
                p.first_name || COALESCE(' ' || NULLIF(p.last_name, ''), '') AS name,
                p.company_email,
                m.person_id AS manager_person_id, m.company_email AS manager_email,
                m.first_name || COALESCE(' ' || NULLIF(m.last_name, ''), '') AS manager_resolved_name, m.status AS manager_status,
                l2.person_id AS l2_person_id, l2.company_email AS l2_email,
                l2.first_name || COALESCE(' ' || NULLIF(l2.last_name, ''), '') AS l2_manager_name, l2.status AS l2_status,
                hod.person_id AS hod_person_id, hod.company_email AS hod_email, hod.status AS hod_status,
                COALESCE(
                  CASE WHEN m.status <> 'exited' THEN m.company_email END,
                  CASE WHEN l2.status <> 'exited' THEN l2.company_email END,
                  CASE WHEN hod.status <> 'exited' THEN hod.company_email END
                ) AS effective_manager_email
           FROM people_employee p
           LEFT JOIN people_employee m ON m.hrms_employee_id = p.manager_hrms_id
           LEFT JOIN people_employee l2 ON l2.hrms_employee_id = p.l2_manager_employee_id
           LEFT JOIN people_employee hod ON hod.hrms_employee_id = p.hod_employee_id`;

function approvalRouterDb(q: Queryable): ApprovalRouterDb {
  const roleGrants = async (role_grant_code: RoleGrantCode): Promise<readonly RoleGrantRow[]> => {
    const result = await q.query(`SELECT p.hrms_employee_id FROM auth_role_member g
      JOIN people_employee p ON p.person_id = g.person_id WHERE g.role_code = $1 AND g.revoked_at IS NULL
      AND p.status = 'active' ORDER BY p.person_id`, [role_grant_code === 'FINANCE_APPROVER' ? 40 : 50]);
    return result.rows.map(row => ({ role_grant_code, hrms_employee_id: String(row.hrms_employee_id) }));
  };
  return {
    getHierarchyRow: async (person_id: string): Promise<HierarchyRow | null> => {
      const result = await q.query(
        `${REQUEST_HIERARCHY_SQL} WHERE p.person_id = $1`,
        [person_id],
      );
      return result.rows[0] ? (result.rows[0] as HierarchyRow) : null;
    },
    getSubstrateWatermark: async (): Promise<SubstrateWatermark | null> => {
      const result = await q.query(
        `SELECT last_synced_at AS read_at
           FROM sync_state
          WHERE source = $1
            AND last_synced_at IS NOT NULL`,
        ['hrms.employee_master'],
      );
      return result.rows[0] ? { read_at: (result.rows[0] as PgRow).read_at as Date } : null;
    },
    getPoolCheckResult: async (request_id: string): Promise<PoolCheckResult | null> => {
      const result = await q.query(`SELECT delta->'pool_check'->>'selected_rung' AS selected_rung
        FROM request_event WHERE request_id = $1 AND delta ? 'pool_check' ORDER BY event_at DESC, event_id DESC LIMIT 1`, [request_id]);
      const selected = result.rows[0]?.selected_rung;
      return selected === '4' ? { requires_purchase: false } : selected === '9' ? { requires_purchase: true } : null;
    },
    getRoleGrants: roleGrants,
    getRoleGrant: async (code): Promise<RoleGrantRow | null> => {
      const rows = await roleGrants(code);
      if (rows.length > 1) throw new Error('Multiple equal approvers: use getRoleGrants');
      return rows[0] ?? null;
    },
    getGrantTargetPerson: async (
      hrms_employee_id: string,
    ): Promise<Readonly<{ person_id: string; company_email: string | null; status: PersonStatus }> | null> => {
      const result = await q.query(
        `SELECT person_id, company_email, status
           FROM people_employee
          WHERE hrms_employee_id = $1`,
        [hrms_employee_id],
      );
      return result.rows[0]
        ? (result.rows[0] as Readonly<{ person_id: string; company_email: string | null; status: PersonStatus }>)
        : null;
    },
  };
}

function mapRequest(row: PgRow): ItamRequestRow {
  return {
    request_id: String(row.request_id),
    idempotency_key: String(row.idempotency_key),
    request_ref: nullableString(row.request_ref),
    requester_employee_id: String(row.requester_employee_id),
    trigger_code: row.trigger_code === null ? null : Number(row.trigger_code),
    software_product_id: nullableString(row.software_product_id),
    sku_code: row.sku_code === null ? null : (Number(row.sku_code) as SkuCode),
    platform_choice: row.platform_choice as boolean | null,
    beneficiary_provisional_id: nullableString(row.beneficiary_provisional_id),
    created_at: row.created_at as Date,
  };
}

function mapRequestEvent(row: PgRow): RequestEventRow {
  return {
    event_id: toBigInt(row.event_id),
    request_id: String(row.request_id),
    event_kind: row.event_kind as RequestEventKind,
    approval_leg: row.approval_leg as RequestEventRow['approval_leg'],
    from_state_code: row.from_state_code === null ? null : Number(row.from_state_code),
    to_state_code: row.to_state_code === null ? null : Number(row.to_state_code),
    actor_employee_id: nullableString(row.actor_employee_id),
    actor_role_code: Number(row.actor_role_code),
    origin_system_code: Number(row.origin_system_code),
    event_at: row.event_at as Date,
    corrects_event_id: row.corrects_event_id === null ? null : toBigInt(row.corrects_event_id),
    delta: row.delta as Readonly<Record<string, unknown>>,
  };
}

function mapRequestCurrent(row: PgRow): RequestCurrentRow {
  return {
    request_id: String(row.request_id),
    request_state_code: Number(row.request_state_code),
    submitted_at: row.submitted_at as Date | null,
    last_transition_at: row.last_transition_at as Date,
  };
}

// DATE is a calendar fact. Other adapters install a string DATE parser globally;
// explicit SQL text and UTC midnight keep this service's Date API independent of
// module import order and the Node process timezone.
function catalogCalendarDate(value: unknown): Date {
  return value instanceof Date ? value : new Date(`${String(value)}T00:00:00.000Z`);
}

function mapSkuVersion(row: PgRow): CatalogSkuVersionRow {
  return {
    sku_code: Number(row.sku_code) as SkuCode,
    effective_from: catalogCalendarDate(row.effective_from),
    sku_alias: String(row.sku_alias),
    unit_price_paise: row.unit_price_paise === null ? null : toBigInt(row.unit_price_paise),
    superseded_on: row.superseded_on === null ? null : catalogCalendarDate(row.superseded_on),
  };
}

function mapGradeRule(row: PgRow): CatalogGradeSkuRuleRow {
  return {
    rule_id: toBigInt(row.rule_id),
    grade_code: nullableString(row.grade_code),
    role_class: nullableString(row.role_class),
    resolved_sku_code: Number(row.resolved_sku_code) as SkuCode,
    resolution_reason_code: Number(row.resolution_reason_code),
    effective_from: catalogCalendarDate(row.effective_from),
    superseded_on: row.superseded_on === null ? null : catalogCalendarDate(row.superseded_on),
  };
}

function mapRepairHistory(row: PgRow): RepairHistory {
  return {
    asset_id: String(row.asset_id),
    repair_cost_paise: row.repair_cost_paise === null ? null : toBigInt(row.repair_cost_paise),
  };
}

function mapRentalOption(row: PgRow): RentalOption {
  return {
    connection_id: String(row.connection_id),
    monthly_cost_paise: toBigInt(row.monthly_cost_paise),
  };
}

function toBigInt(value: unknown): bigint {
  return typeof value === 'bigint' ? value : BigInt(String(value));
}

function nullableString(value: unknown): string | null {
  return value === null ? null : String(value);
}

function requireRow(row: unknown): PgRow {
  if (!row) throw new Error('db adapter invariant: expected one returned row');
  return row as PgRow;
}
