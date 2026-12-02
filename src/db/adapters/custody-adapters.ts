import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../pool.js';
import { createAuditDb, createMovementDb } from './spine-adapters.js';
import { createFinanceFactsTxAdapter } from './money-adapters.js';
import { createSecurityGateDb } from './satellite-adapters.js';
import { appendServiceEvent } from '../../services/finance-facts.js';
import { loadSecurityGateVocabulary } from '../../services/security-vocabulary.js';
import { effectiveGateEvents, type SecurityGateVocabulary } from '../../services/security-gate.js';
import { CustodyRefusedError, type CustodyAsset, type CustodyPortalDb, type CustodyReceipt,
  type CustodyTx, type CustodyTransfer, type CustodySafety, type LoanLink } from '../../services/custody-portal.js';
import { isBarred } from '../../services/security-gate.js';
import { readPublishedPolicy } from '../../services/policy-publication.js'; // rigor: small
import { SecurityRefusedError, type SecurityAsset, type SecurityConsoleDb, type SecurityLossState, type SecurityTx } from '../../services/security-console.js';

export type CustodyVocabularyLoader = (tx: Queryable) => Promise<SecurityGateVocabulary>;
// rigor: small — root feedback #1 + Astra review 2026-09-08: physical recovery
// clears an unresolved loss only for a movement that is an actual observed
// human return to 0190, not any row that happens to land there. Recovery must
// be: human actor (10), a genuine return/receive-from-repair action (20 Return,
// 50 Receive from repair — never 90 Correct), not an admin correction or
// supersede row (movement_kind_code 40/90, or corrects_movement_id set, or a
// later row corrects it), not a non-observed origin (Legacy sheet import 40 —
// M04 leaves event_at nullable there), carrying custody-portal's own evidence
// (attribute_delta.custody_operation.evidence_ref). An unmapped loss_event_kind
// always blocks regardless of any apparent recovery (fails closed). One
// predicate, three call sites (custody safety(), security-console lossState(),
// the loss_open list view).
export type UnresolvedLoss = Readonly<{ event_id: string; alias: string | null; event_kind_code: number; event_at: string }>;
// rigor: small — Final Astra read corrections: `ca.alias IS NULL` only catches
// a code with no active code_alias row at all. A code with an active row under
// an alias we do not recognize (typo, another lane's migration, a manual fix)
// would have `alias` non-null and slip through the recovery-clearing branch.
// Recognize only the three explicit M30-seeded loss_event_kind aliases as
// mapped; anything else — including a non-null-but-unknown alias — stays
// unmapped and blocking.
// rigor: small — a plain `ca.alias IN (...)` is NULL, not false, when the LEFT
// JOIN found no active code_alias row at all; COALESCE makes "no row" and
// "row with an unrecognized alias" both evaluate as NOT known, so both fail closed.
const KNOWN_LOSS_ALIASES = `COALESCE(ca.alias IN ('Loss reported','Loss investigated','Loss closed unrecovered'), false)`;
const RECOVERY_MOVEMENT = `m.to_state_code=190 AND m.event_at>le.event_at
        AND m.actor_kind_code=10 AND m.action_code IN (20,50) AND m.origin_system_code<>40
        AND m.movement_kind_code NOT IN (40,90) AND m.corrects_movement_id IS NULL
        AND m.intake_confirmation_key IS NULL
        AND m.attribute_delta#>>'{custody_operation,evidence_ref}' IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM itam.movement c WHERE c.corrects_movement_id=m.movement_id)`;
export async function readUnresolvedLoss(q: Queryable, assetId: string): Promise<UnresolvedLoss | null> {
  const rows = (await q.query(`SELECT le.event_id, le.event_kind_code, le.event_at,
      CASE WHEN ${KNOWN_LOSS_ALIASES} THEN ca.alias ELSE NULL END AS alias
    FROM itam.loss_event le
    LEFT JOIN itam.code_alias ca ON ca.vocabulary='loss_event_kind' AND ca.code=le.event_kind_code AND ca.active
    WHERE le.asset_id=$1 AND le.corrects_event_id IS NULL
      AND NOT EXISTS(SELECT 1 FROM itam.loss_event r WHERE r.corrects_event_id=le.event_id)
      AND (NOT (${KNOWN_LOSS_ALIASES}) OR NOT EXISTS(SELECT 1 FROM itam.movement m WHERE m.asset_id=le.asset_id AND ${RECOVERY_MOVEMENT}))
    ORDER BY le.event_at DESC, le.recorded_at DESC LIMIT 1`, [assetId])).rows;
  const row = rows[0] as { event_id: string; event_kind_code: number; event_at: string; alias: string | null } | undefined;
  return row ? { event_id: row.event_id, event_kind_code: row.event_kind_code, event_at: row.event_at, alias: row.alias } : null;
}
// C36 human aliases, resolved exactly; no substring or display-name inference.
// rigor: small
// rigor: small
const ALIASES: Record<string, Record<string, string>> = {
  action: { loaner_pool_entry: 'Enter loaner pool', inspection_to_stock: 'Complete inspection', custody_evidence_recorded: 'Record custody evidence',
    'Bar placed': 'Bar placed', 'Bar lifted': 'Bar lifted', 'Loss reported': 'Loss reported', 'Loss investigated': 'Loss investigated',
    'Loss closed unrecovered': 'Loss closed unrecovered' },
  service_event_type: { inspection_completed: 'Inspection completed', repair_sent: 'Repair sent', repair_received: 'Repair received' },
  wipe_event_kind: { backup_confirmed: 'Backup confirmed', wipe_attested: 'Wipe attested', wipe_verified: 'Wipe verified', itad_certificate_attached: 'ITAD certificate attached' },
  bar_event_kind: { 'Bar placed': 'Bar placed', 'Bar lifted': 'Bar lifted' },
  loss_event_kind: { 'Loss reported': 'Loss reported', 'Loss investigated': 'Loss investigated',
    'Loss closed unrecovered': 'Loss closed unrecovered' },
  // loss_event_kind, bar_reason, and these action rows are seeded by M30
  // (schema-proposal.sql assembled by root); code() resolves them live now.
};
const instant = (value: Date | string): string => new Date(value).toISOString();
function transactionHandle(tx: Queryable): DbHandle { return { query: tx.query, transaction: async fn => fn(tx), end: async () => {} }; }

export function createCustodyPortalDb(db: DbHandle, loadVocabulary: CustodyVocabularyLoader = loadSecurityGateVocabulary): CustodyPortalDb {
  return { transaction: work => db.transaction(tx => work(createCustodyTx(tx, loadVocabulary))) };
}
/** Caller holds portal-custody and owns its transaction; shared issue paths use exactly this readiness read. */
export async function readCustodySafety(q: Queryable, assetId: string): Promise<CustodySafety> {
  const tx = createCustodyTx(q, loadSecurityGateVocabulary), asset = await tx.readAsset(assetId);
  if (!asset) throw new CustodyRefusedError('CustodyAssetNotFound', 404);
  return tx.safety(asset);
}
export type LinkedLoan = LoanLink & Readonly<{ open: boolean; movement_id: string; loaner_asset_id: string; loaner_serial_number: string | null;
  borrower_person_id: string; issued_at: string; loaner_return_by: string | null }>;
/** Every loan issue whose custody_operation names a basis, for one loaner asset or one basis id. Derived, read-only.
 * open: the asset is still Issued0120 and this issue is its latest entry into 0120 from any other state, so a return
 * followed by an ordinary re-issue closes it (extensions are 120->120 and keep it). basis_landed_at: the faulted
 * machine's repair return or return to stock observed after the report, or the bound request's own issue movement.
 * ponytail: unindexed JSONB filter over movement; add an expression index when the movement log outgrows a sequential scan. */
export async function readLoanLinks(q: Queryable, where: 'm.asset_id=$1' | `m.attribute_delta->'custody_operation'->>'${'fault_report_id' | 'request_id'}'=$1`, id: string): Promise<LinkedLoan[]> {
  const rows = (await q.query(`SELECT m.movement_id,m.asset_id,a.serial_number,m.custodian_person_id,m.event_at,
      m.attribute_delta->'custody_operation'->>'fault_report_id' AS fault_report_id,m.attribute_delta->'custody_operation'->>'request_id' AS request_id,
      c.state_code=120 AND m.movement_id=(SELECT i.movement_id FROM itam.movement i WHERE i.asset_id=m.asset_id AND i.from_state_code IS DISTINCT FROM 120 AND i.to_state_code=120
        ORDER BY i.event_at DESC,i.recorded_at DESC,i.movement_id DESC LIMIT 1) AS open,
      cm.loaner_return_by::text AS current_return_by,
      (SELECT min(r.event_at) FROM itam.fault_report f JOIN itam.movement r ON r.asset_id=f.asset_id AND r.event_at>f.recorded_at
          AND r.attribute_delta->'custody_operation'->>'operation' IN ('repair_return','inspection_stock')
        WHERE f.report_id::text=m.attribute_delta->'custody_operation'->>'fault_report_id') AS fault_landed_at,
      (SELECT min(i.event_at) FROM itam.request_event e JOIN itam.movement i ON i.movement_id::text=e.delta->>'movement_id' AND i.to_state_code=120
        WHERE e.request_id::text=m.attribute_delta->'custody_operation'->>'request_id' AND e.event_kind='execution_attempt') AS request_landed_at
    FROM itam.movement m JOIN itam.asset a USING(asset_id) JOIN itam.asset_current_state c USING(asset_id)
    JOIN itam.movement cm ON cm.movement_id=c.as_of_movement_id
    WHERE ${where} AND m.from_state_code=140 AND m.to_state_code=120
      AND (m.attribute_delta->'custody_operation' ? 'fault_report_id' OR m.attribute_delta->'custody_operation' ? 'request_id')
    ORDER BY m.event_at,m.recorded_at,m.movement_id`, [id])).rows;
  return rows.map(row => {
    const landed = row.fault_report_id ? row.fault_landed_at : row.request_landed_at;
    return { kind: row.fault_report_id ? 'fault_report' as const : 'request' as const, id: String(row.fault_report_id ?? row.request_id),
      basis_landed_at: landed ? instant(landed) : null, swap_back_due: Boolean(row.open) && landed !== null, open: Boolean(row.open),
      movement_id: row.movement_id, loaner_asset_id: row.asset_id, loaner_serial_number: row.serial_number, borrower_person_id: row.custodian_person_id,
      issued_at: instant(row.event_at), loaner_return_by: row.open ? row.current_return_by : null };
  });
}
function createCustodyTx(q: Queryable, loadVocabulary: CustodyVocabularyLoader): CustodyTx {
  const gateDb = createSecurityGateDb(transactionHandle(q));
  const code = async (vocabulary: string, key: string) => {
    const alias = ALIASES[vocabulary]?.[key];
    if (!alias) throw new CustodyRefusedError('CustodyVocabularyUnavailable', 503);
    const rows = (await q.query('SELECT code FROM itam.code_alias WHERE vocabulary=$1 AND alias=$2 AND active', [vocabulary, alias])).rows;
    if (rows.length !== 1) throw new CustodyRefusedError('CustodyVocabularyUnavailable', 503);
    return Number(rows[0].code);
  };
  return {
    movement: createMovementDb(q), audit: createAuditDb(q), code,
    async lockOperation(id) { await q.query("SELECT pg_advisory_xact_lock(hashtextextended('custody-operation:' || $1::uuid::text,0))", [id]); },
    async lockAsset(id) { await q.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:' || $1::uuid::text,0))", [id]); },
    async assertAccess(personId, role) {
      const rows = (await q.query(`SELECT r.role_code,p.company_email FROM itam.people_employee p JOIN itam.auth_role_member r USING(person_id)
        WHERE p.person_id=$1 AND p.status='active' AND r.revoked_at IS NULL AND r.role_code IN (10,50,70)
          AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
          AND EXISTS(SELECT 1 FROM itam.sync_state s WHERE s.source='hrms.employee_master' AND s.status='ok'
            AND s.last_synced_at > clock_timestamp()-interval '24 hours' AND s.last_synced_at <= clock_timestamp())`, [personId])).rows;
      const roles = rows.map(row => Number(row.role_code));
      const namedSysadmin = roles.includes(70) && rows.some(row =>
        ['operator@ops.example.org', 'staff2@ops.example.org'].includes(String(row.company_email).toLowerCase()));
      if (role === 'read' ? roles.length === 0 : !(roles.includes(role === 'security' ? 50 : 10) || namedSysadmin)) {
        throw new CustodyRefusedError('CustodyAccessRefused', 403);
      }
      return namedSysadmin && !roles.includes(10) ? [...roles, 10] : roles;
    },
    async findReceipt(key) {
      const rows = (await q.query(`SELECT event_id,actor_person_id,delta->'after' AS data
        FROM itam.audit_event WHERE entity_type_code=30 AND delta->'after'->>'custody_operation_key'=$1`, [key])).rows;
      if (rows.length > 1) throw new CustodyRefusedError('CustodyIdempotencyConflict');
      if (!rows[0]) return null;
      const { event_id, actor_person_id, data } = rows[0];
      const receipt: CustodyReceipt = { idempotency_key: key, asset_id: data.asset_id, operation: data.operation,
        movement_id: data.movement_id, audit_event_id: event_id, service_event_ids: data.service_event_ids,
        gate_event_ids: data.gate_event_ids, state_code: Number(data.state_code), loaner_return_by: data.loaner_return_by };
      return { actor_id: actor_person_id, input_hash: data.input_hash, receipt };
    },
    async now() { return instant((await q.query('SELECT clock_timestamp() AS now')).rows[0].now); },
    async readAsset(id) {
      const row = (await q.query(`SELECT a.asset_id,a.serial_number,a.model,a.person_issuable,a.data_bearing,
        c.state_code,ca.alias AS state_alias,c.as_of_movement_id AS expected_movement_id,m.event_at AS movement_at,m.movement_kind_code,
        c.custodian_person_id,c.custodian_location_id,p.first_name || COALESCE(' ' || p.last_name,'') AS custodian_name,l.name AS location_name,
        m.loaner_return_by::text AS loaner_return_by,
        (SELECT max(r.event_at) FROM itam.movement r WHERE r.asset_id=a.asset_id AND r.intake_confirmation_key IS NULL AND r.to_state_code=190) AS returned_at,
        (SELECT min(r.event_at) FROM itam.movement r WHERE r.asset_id=a.asset_id AND r.intake_confirmation_key IS NULL) AS first_movement_at,
        (SELECT jsonb_build_object('description',e.description,'event_at',e.event_at) FROM itam.service_event e JOIN itam.code_alias ec ON ec.vocabulary='service_event_type' AND ec.code=e.event_type_code
          WHERE e.asset_id=a.asset_id AND ec.alias='Inspection completed' AND ec.active AND e.corrects_event_id IS NULL
            AND NOT EXISTS(SELECT 1 FROM itam.service_event reversal WHERE reversal.corrects_event_id=e.event_id)
          ORDER BY e.event_at DESC,e.recorded_at DESC,e.event_id DESC LIMIT 1) AS inspection,
        m.attribute_delta->'custody_operation' AS command
        FROM itam.asset a JOIN itam.asset_current_state c USING(asset_id) JOIN itam.movement m ON m.movement_id=c.as_of_movement_id
        JOIN itam.code_alias ca ON ca.vocabulary='custody_state' AND ca.code=c.state_code
        LEFT JOIN itam.people_employee p ON p.person_id=c.custodian_person_id LEFT JOIN itam.asset_location l ON l.location_id=c.custodian_location_id
        WHERE a.asset_id=$1 AND a.active AND a.merged_into_id IS NULL`, [id])).rows[0];
      if (!row) return null;
      const command = row.command;
      const transfer: CustodyTransfer | null = row.state_code === 170 && command?.operation === 'transfer_dispatch'
        ? { dispatch_movement_id: row.expected_movement_id, source_location_id: command.source_location_id,
          destination_location_id: command.destination_location_id, carrier: command.carrier,
          courier_reference: command.courier_reference, dispatched_at: command.observed_at } : null;
      let grade: string | null = null;
      try { const inspection = JSON.parse(row.inspection?.description);
        if (['A','B','C'].includes(inspection?.grade) && Date.parse(row.inspection.event_at) >= Date.parse(row.returned_at ?? row.first_movement_at)) grade = inspection.grade;
      } catch { /* An older free-text event is not a grade attestation. */ }
      const { command: ignored, first_movement_at: first, inspection: ignoredInspection, ...fields } = row;
      return { ...fields, movement_at: instant(row.movement_at), returned_at: row.returned_at ? instant(row.returned_at) : null,
        evidence_epoch_at: instant(row.returned_at ?? first), inspection_grade: grade, transfer } as CustodyAsset;
    },
    async listAssetIds(query) {
      const clauses: Record<string, string> = { all: 'TRUE', transfers: 'c.state_code=170',
        loaners: '(c.state_code=140 OR (c.state_code=120 AND m.movement_kind_code=20))', returns: 'c.state_code IN (150,180,190)' };
      const result = await q.query(`SELECT a.asset_id FROM itam.asset a JOIN itam.asset_current_state c USING(asset_id)
        JOIN itam.movement m ON m.movement_id=c.as_of_movement_id WHERE a.active AND a.merged_into_id IS NULL
          AND ${clauses[query.view]} AND ($1::uuid IS NULL OR a.asset_id > $1) ORDER BY a.asset_id LIMIT $2`, [query.after ?? null, query.limit + 1]);
      return result.rows.map(row => String(row.asset_id));
    },
    // Root 2026-09-08: an arrival serialises against location closure on the
    // SAME advisory key location-portal's lockLocation takes ('location-governance:'
    // + id), so a closure and an arrival cannot both pass their checks at once.
    async assertLocation(id) {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('location-governance:' || $1::uuid::text,0))", [id]);
      if ((await q.query('SELECT location_id FROM itam.asset_location WHERE location_id=$1 AND active', [id])).rows.length !== 1) {
        throw new CustodyRefusedError('CustodyLocationUnavailable', 422);
      }
    },
    async assertBorrower(id, locationId) {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('location-governance:' || $1::uuid::text,0))", [locationId]);
      if ((await q.query(`SELECT p.person_id FROM itam.people_employee p JOIN itam.asset_location l
        ON l.location_id=$2 AND l.active AND lower(btrim(l.city))=lower(btrim(p.office_city))
        WHERE p.person_id=$1 AND p.status='active'
          AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)`, [id, locationId])).rows.length !== 1) {
        throw new CustodyRefusedError('CustodyBorrowerUnavailable', 422);
      }
    },
    // Fault-loaner linkage: the basis must exist and name the borrower. A request must be a hardware request in an awaiting
    // state (a whitelist, so draft, every terminal outcome and any later-minted state refuse); a provisional beneficiary must
    // be reconciled to a person first. One open loaner per basis: issues naming the same basis serialise on its own key.
    async assertLoanBasis(basis, borrowerId) {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('loan-basis:' || $1::uuid::text,0))", [basis.id]);
      const row = (await q.query(basis.kind === 'fault_report'
        ? 'SELECT reporter_person_id AS person_id, TRUE AS live FROM itam.fault_report WHERE report_id=$1'
        : `SELECT CASE WHEN r.beneficiary_provisional_id IS NULL THEN r.requester_employee_id ELSE v.reconciled_person_id END AS person_id,
            r.software_product_id IS NULL AND c.request_state_code IN (210,220,225,230,240,250,270) AS live
          FROM itam.request r JOIN itam.request_current c USING(request_id)
          LEFT JOIN itam.provisional_person v ON v.provisional_id=r.beneficiary_provisional_id WHERE r.request_id=$1`, [basis.id])).rows[0];
      if (!row) throw new CustodyRefusedError('CustodyLoanBasisNotFound', 422);
      if (!row.live) throw new CustodyRefusedError('CustodyLoanBasisClosed', 422);
      if (row.person_id !== borrowerId) throw new CustodyRefusedError('CustodyLoanBasisBorrowerConflict', 422);
      const column = basis.kind === 'fault_report' ? 'fault_report_id' : 'request_id';
      if ((await readLoanLinks(q, `m.attribute_delta->'custody_operation'->>'${column}'=$1`, basis.id)).some(link => link.open)) {
        throw new CustodyRefusedError('CustodyLoanBasisAlreadyCovered', 422);
      }
    },
    async readLoanLink(asset) {
      const open = (await readLoanLinks(q, 'm.asset_id=$1', asset.asset_id)).find(link => link.open);
      return open ? { kind: open.kind, id: open.id, basis_landed_at: open.basis_landed_at, swap_back_due: open.swap_back_due } : null;
    },
    async safety(asset) {
      const vocabulary = await loadVocabulary(q);
      const bars = await gateDb.transaction(tx => tx.listBarEvents(asset.asset_id));
      const wipes = await gateDb.transaction(tx => tx.listWipeDisposalEvents(asset.asset_id));
      const issues = await q.query('SELECT issue_id FROM itam.known_issue WHERE asset_id=$1 LIMIT 1', [asset.asset_id]);
      const blockers: string[] = [];
      const latestBar = effectiveGateEvents(bars).sort((a,b) => b.event_at.getTime()-a.event_at.getTime() || b.recorded_at.getTime()-a.recorded_at.getTime())[0];
      if (latestBar) {
        try {
          if (vocabulary.isBarPlaced(latestBar.event_kind_code) || !vocabulary.isBarLifted(latestBar.event_kind_code)) blockers.push('SecurityBarRequiresResolution');
        } catch (error) {
          if (!(error instanceof Error) || !error.message.startsWith('Unknown bar event ')) throw error;
          blockers.push('UnmappedSecurityBarEvent');
        }
      }
      if (issues.rows.length) blockers.push('KnownIssueRequiresResolution');
      // rigor: small — root feedback #1: loss report independently blocks every
      // issue path. Bar lift never clears this (readUnresolvedLoss is a distinct
      // query, not derived from bar state). Cleared only by an actual observed
      // human return to 0190 postdating the report (readUnresolvedLoss's own
      // movement-postdate check), never by investigation closure alone.
      const lossRow = await readUnresolvedLoss(q, asset.asset_id);
      if (lossRow) blockers.push(lossRow.alias === null ? 'UnmappedLossEvent' : 'UnresolvedLossReportRequiresPhysicalRecovery');
      const epoch = Date.parse(asset.evidence_epoch_at);
      const times: Partial<Record<'backup_confirmed' | 'wipe_attested' | 'wipe_verified' | 'itad_certificate_attached', number>> = {};
      for (const row of effectiveGateEvents(wipes)) {
        if (row.event_at.getTime() < epoch || row.corrects_event_id !== null) continue;
        let gate;
        try { gate = vocabulary.wipeGateFor(row.event_kind_code); }
        catch (error) {
          if (!(error instanceof Error) || !error.message.startsWith('Unknown wipe event ')) throw error;
          if (!blockers.includes('UnmappedWipeEvent')) blockers.push('UnmappedWipeEvent');
          continue;
        }
        times[gate] = Math.max(times[gate] ?? Number.NEGATIVE_INFINITY, row.event_at.getTime());
      }
      const backup = times.backup_confirmed !== undefined;
      const wiped = backup && times.wipe_attested !== undefined && times.wipe_attested >= times.backup_confirmed!;
      const verified = wiped && times.wipe_verified !== undefined && times.wipe_verified >= times.wipe_attested!;
      if (asset.data_bearing && asset.returned_at) {
        if (!backup) blockers.push('BackupConfirmationRequired');
        if (!wiped) blockers.push('WipeAttestationRequired');
      }
      return { blockers, backup_confirmed: backup, wipe_attested: wiped, wipe_verified: verified };
    },
    async gate(asset) {
      const vocabulary = await loadVocabulary(q);
      // Bind the existing evidence service to this return's epoch and this transaction.
      // A previous owner's wipe must not authorize this owner's returned device.
      return { vocabulary, db: { transaction: work => gateDb.transaction(tx => work({ ...tx,
        listWipeDisposalEvents: async assetId => effectiveGateEvents(await tx.listWipeDisposalEvents(assetId))
          .filter(row => row.event_at.getTime() >= Date.parse(asset.evidence_epoch_at)),
      })) } };
    },
    async appendService(input) {
      const eventId = randomUUID();
      const description = JSON.stringify({ ...(input.event_type === 'inspection_completed'
        ? JSON.parse(input.description) : { observation: input.description }), evidence_ref: input.evidence_ref });
      await appendServiceEvent(createFinanceFactsTxAdapter(q), { event_id: eventId, asset_id: input.asset_id,
        actor: { actor_kind: 'human', actor_id: input.actor_id }, event_type_code: await code('service_event_type', input.event_type),
        event_at: new Date(input.event_at), recorded_at: new Date(), vendor_name: input.vendor_name,
        cost_paise: null, currency: 'INR', description, ticket_id: null,
        document_id: null, corrects_event_id: null });
      return eventId;
    },
    // rigor: small — root feedback #6: bind readPublishedPolicy(tx, decisionAt)
    // (root-owned, policy-publication.ts) at the observed decision instant; no
    // hardcoded 14, and never the substandard/purchase-trigger keys for the
    // general loan cap (astra-judgments.md "Loan caps" section).
    async readLoanerMaximumDays(decisionAt) { // rigor: small
      const policy = await readPublishedPolicy(q, decisionAt);
      const value = policy?.values['loaner.maximum_days'];
      if (!policy || typeof value !== 'number') throw new CustodyRefusedError('CustodyPolicyUnavailable', 503);
      return { version_id: policy.version_id, maximum_days: value };
    },
  };
}

/** security-console's own tx: shares the portal-custody lock key and asset read
 * with custody-portal.ts (advisor: a bar/loss write must serialize against a
 * concurrent custody safety() read/write for the same asset). Never touches
 * itam.movement — security-console.ts never imports applyMovement. */
export function createSecurityConsoleDb(db: DbHandle, loadVocabulary: CustodyVocabularyLoader = loadSecurityGateVocabulary): SecurityConsoleDb {
  return { transaction: work => db.transaction(tx => work(createSecurityTx(tx, loadVocabulary))) };
}
function createSecurityTx(q: Queryable, loadVocabulary: CustodyVocabularyLoader): SecurityTx {
  const gateDb = createSecurityGateDb(transactionHandle(q));
  const code = async (vocabulary: string, alias: string) => {
    const mapped = ALIASES[vocabulary]?.[alias];
    if (!mapped) throw new SecurityRefusedError('SecurityVocabularyUnavailable', 503);
    const rows = (await q.query('SELECT code FROM itam.code_alias WHERE vocabulary=$1 AND alias=$2 AND active', [vocabulary, mapped])).rows;
    if (rows.length !== 1) throw new SecurityRefusedError('SecurityVocabularyUnavailable', 503);
    return Number(rows[0].code);
  };
  const tx: SecurityTx = {
    audit: createAuditDb(q), code,
    // rigor: small — root feedback #2: own operation-key lock, distinct name
    // from custody-portal's 'custody-operation:' so the two idempotency spaces
    // never collide, taken before the shared asset lock below.
    async lockOperation(key) { await q.query("SELECT pg_advisory_xact_lock(hashtextextended('security-operation:' || $1::uuid::text,0))", [key]); },
    // Same lock key as custody-adapters.ts's lockAsset — the two writers serialize.
    async lockAsset(id) { await q.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:' || $1::uuid::text,0))", [id]); },
    // rigor: small — reuses custody-adapters.ts's own createCustodyTx().assertAccess
    // rather than a second copy of the HR-freshness SQL (one predicate, one place).
    async assertSecurityAccess(personId, readOnly = false) {
      try {
        const roles = await createCustodyTx(q, loadVocabulary).assertAccess(personId, readOnly ? 'read' : 'security');
        if (!roles.includes(50) && !(readOnly && roles.includes(70))) throw new SecurityRefusedError('SecurityAccessRefused', 403);
        return roles.includes(50);
      }
      catch { throw new SecurityRefusedError('SecurityAccessRefused', 403); }
    },
    async readAsset(id) {
      const row = (await q.query(`SELECT a.asset_id,a.serial_number,a.model,a.data_bearing,c.state_code,ca.alias AS state_alias,
        c.custodian_person_id,c.custodian_location_id,p.first_name || COALESCE(' ' || p.last_name,'') AS custodian_name,l.name AS location_name
        FROM itam.asset a JOIN itam.asset_current_state c USING(asset_id)
        JOIN itam.code_alias ca ON ca.vocabulary='custody_state' AND ca.code=c.state_code
        LEFT JOIN itam.people_employee p ON p.person_id=c.custodian_person_id LEFT JOIN itam.asset_location l ON l.location_id=c.custodian_location_id
        WHERE a.asset_id=$1 AND a.active AND a.merged_into_id IS NULL`, [id])).rows[0];
      return row ? row as SecurityAsset : null;
    },
    async listAssetIds(query) {
      const clauses: Record<string, string> = {
        barred: `EXISTS(SELECT 1 FROM itam.bar_event b WHERE b.asset_id=a.asset_id AND b.corrects_event_id IS NULL
          AND NOT EXISTS(SELECT 1 FROM itam.bar_event r WHERE r.corrects_event_id=b.event_id)
          AND b.event_kind_code=(SELECT code FROM itam.code_alias WHERE vocabulary='bar_event_kind' AND alias='Bar placed' AND active)
          AND b.event_at=(SELECT max(b2.event_at) FROM itam.bar_event b2 WHERE b2.asset_id=a.asset_id))`,
        // rigor: small — root feedback #1 + Astra review 2026-09-08: same
        // predicate as readUnresolvedLoss (RECOVERY_MOVEMENT); a bar lift alone
        // never clears this, and an unmapped loss_event_kind always blocks.
        loss_open: `EXISTS(SELECT 1 FROM itam.loss_event le
          LEFT JOIN itam.code_alias ca ON ca.vocabulary='loss_event_kind' AND ca.code=le.event_kind_code AND ca.active
          WHERE le.asset_id=a.asset_id AND le.corrects_event_id IS NULL
          AND NOT EXISTS(SELECT 1 FROM itam.loss_event r WHERE r.corrects_event_id=le.event_id)
          AND (NOT (${KNOWN_LOSS_ALIASES}) OR NOT EXISTS(SELECT 1 FROM itam.movement m WHERE m.asset_id=le.asset_id AND ${RECOVERY_MOVEMENT})))`,
        // rigor: small — Final Astra read corrections: SQL narrows to
        // state+data_bearing candidates only; the computed eligibility
        // (evidence-epoch-scoped, sequence-checked via safety()'s own
        // backup->attest->verify ordering) is filtered below, before pagination,
        // reusing wipePending() rather than re-deriving that sequencing here
        // as a second, divergent SQL copy. A completed wipe must leave this
        // queue, not just remain flagged by state.
        wipe_pending: `c.state_code IN (180,190) AND a.data_bearing`,
      };
      if (query.view === 'wipe_pending') {
        // rigor: small — filter computed eligibility BEFORE pagination: page
        // through candidate IDs, checking each against the real wipePending()
        // seam, until enough eligible rows are found or candidates run out.
        const eligible: string[] = [];
        let after = query.after ?? null;
        for (;;) {
          const page = await q.query(`SELECT a.asset_id FROM itam.asset a JOIN itam.asset_current_state c USING(asset_id)
            WHERE a.active AND a.merged_into_id IS NULL AND ${clauses.wipe_pending}
              AND ($1::uuid IS NULL OR a.asset_id > $1) ORDER BY a.asset_id LIMIT $2`, [after, query.limit + 1]);
          if (page.rows.length === 0) break;
          for (const row of page.rows) { // rigor: small
            const id = String(row.asset_id);
            const asset = (await tx.readAsset(id))!;
            if (await tx.wipePending(asset)) eligible.push(id);
            if (eligible.length > query.limit) return eligible;
          }
          after = String(page.rows.at(-1)!.asset_id);
          if (page.rows.length <= query.limit) break;
        }
        return eligible;
      }
      const result = await q.query(`SELECT a.asset_id FROM itam.asset a JOIN itam.asset_current_state c USING(asset_id)
        WHERE a.active AND a.merged_into_id IS NULL AND ${clauses[query.view]}
          AND ($1::uuid IS NULL OR a.asset_id > $1) ORDER BY a.asset_id LIMIT $2`, [query.after ?? null, query.limit + 1]);
      return result.rows.map(row => String(row.asset_id));
    },
    async gate() { return { vocabulary: await loadVocabulary(q), db: gateDb }; },
    async barState(asset) { return isBarred(gateDb, await loadVocabulary(q), asset.asset_id); },
    // rigor: small — root feedback #4: LEFT JOIN so an effective loss_event row
    // whose event_kind_code has no active loss_event_kind alias is still seen
    // (le.event_id IS NOT NULL), not silently dropped by an inner JOIN into
    // 'none'. Unmapped fails closed via SecurityLossState 'unmapped'.
    // rigor: small — Final Astra read corrections: readUnresolvedLoss's SQL
    // (KNOWN_LOSS_ALIASES) already collapses any non-null-but-unrecognized
    // alias to null, so row.alias is only ever null, 'Loss reported', 'Loss
    // investigated' or 'Loss closed unrecovered' here. This must not fall
    // through to 'closed' for an unknown value — the explicit equality checks
    // below, not an else-default, are what keeps that true.
    async lossState(assetId): Promise<SecurityLossState> {
      const row = await readUnresolvedLoss(q, assetId);
      if (!row) return 'none'; // includes: physically recovered (actual return to 0190 postdating the report).
      if (row.alias === null) return 'unmapped';
      if (row.alias === 'Loss reported') return 'reported';
      if (row.alias === 'Loss investigated') return 'investigated';
      if (row.alias === 'Loss closed unrecovered') return 'closed';
      return 'unmapped'; // defensive: any alias value this branch does not recognize fails closed, never 'closed'.
    },
    // rigor: small — gates-and-truth.md §1.2: return/retire state AND an incomplete
    // wipe chain, not state alone. Reuses readCustodySafety (custody-adapters.ts)
    // rather than a second copy of the evidence-gate SQL.
    async wipePending(asset) {
      if (!asset.data_bearing || ![180, 190].includes(asset.state_code)) return false;
      const safety = await readCustodySafety(q, asset.asset_id);
      return !safety.wipe_verified;
    },
    async listBarReasons() {
      const rows = (await q.query("SELECT code, alias FROM itam.code_alias WHERE vocabulary='bar_reason' AND active ORDER BY code")).rows;
      return rows.map(row => ({ code: Number(row.code), alias: String(row.alias) }));
    },
    async now() { return instant((await q.query('SELECT clock_timestamp() AS now')).rows[0].now); },
    async findReceipt(key) {
      const rows = (await q.query(`SELECT event_id,actor_person_id,delta->'after' AS data
        FROM itam.audit_event WHERE entity_type_code=30 AND delta->'after'->>'security_operation_key'=$1`, [key])).rows;
      if (rows.length > 1) throw new SecurityRefusedError('SecurityIdempotencyConflict');
      if (!rows[0]) return null;
      const { event_id, actor_person_id, data } = rows[0];
      return { actor_id: actor_person_id, input_hash: data.input_hash,
        receipt: { idempotency_key: key, asset_id: data.asset_id, operation: data.operation,
          gate_event_id: data.gate_event_id, audit_event_id: event_id, bar_state_alias: data.bar_state_alias } };
    },
  }; // rigor: small
  return tx;
}
