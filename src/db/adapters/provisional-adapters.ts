// provisional-adapters — SQL for the R24/R26 provisional-person service over
// the house pool. Narrow interface implementation only; all rules live in
// src/services/provisional-person.ts. Contract: r24-contract.md (session
// folder). The active/fresh posture below mirrors door-adapters.ts getPerson
// (:345-357): active status, no past India exit date, hrms feed synced
// within 24 hours.
import type { DbHandle, Queryable } from '../pool.js';
import type {
  ActorEligibility,
  EligibleEmployeeRow,
  ProvisionalDb,
  ProvisionalPersonInput,
  ProvisionalPersonRow,
  ProvisionalTx,
} from '../../services/provisional-person.js';
import { createAuditDb } from './spine-adapters.js';

type PgRow = Record<string, unknown>;

const COLUMNS = `provisional_id, full_name, start_date::text AS start_date, role_text, level_text,
  location_text, hiring_manager_person_id, created_by_person_id, reconciled_person_id,
  confirmed_by_person_id, confirmed_at, confirmation_key, confirmed_hrms_employee_id,
  confirm_audit_event_id, created_at`;

function mapRow(row: PgRow): ProvisionalPersonRow {
  return {
    provisional_id: String(row.provisional_id),
    full_name: String(row.full_name),
    start_date: String(row.start_date),
    role_text: row.role_text === null ? null : String(row.role_text),
    level_text: row.level_text === null ? null : String(row.level_text),
    location_text: row.location_text === null ? null : String(row.location_text),
    hiring_manager_person_id: String(row.hiring_manager_person_id),
    created_by_person_id: String(row.created_by_person_id),
    reconciled_person_id: row.reconciled_person_id === null ? null : String(row.reconciled_person_id),
    confirmed_by_person_id: row.confirmed_by_person_id === null ? null : String(row.confirmed_by_person_id),
    confirmed_at: row.confirmed_at === null ? null : new Date(String(row.confirmed_at)),
    confirmation_key: row.confirmation_key === null ? null : String(row.confirmation_key),
    confirmed_hrms_employee_id:
      row.confirmed_hrms_employee_id === null ? null : String(row.confirmed_hrms_employee_id),
    confirm_audit_event_id: row.confirm_audit_event_id === null ? null : String(row.confirm_audit_event_id),
    created_at: new Date(String(row.created_at)),
  };
}

// Same freshness predicate as door-adapters getPerson: an eligible actor or a
// linkable employee is read against a hrms feed that synced successfully
// within the last 24 hours.
const FEED_FRESH = `EXISTS (SELECT 1 FROM sync_state
  WHERE source = 'hrms.employee_master' AND status = 'ok'
    AND last_synced_at > now() - interval '24 hours' AND last_synced_at <= now())`;

function provisionalTx(q: Queryable, txSource: Pick<DbHandle, 'transaction'>): ProvisionalTx {
  return {
    lockConfirmation: async (key) => {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('provisional-confirm:' || $1, 0))", [key]);
    },
    lockProvisionalRow: async (provisional_id) => {
      const result = await q.query(
        `SELECT ${COLUMNS} FROM provisional_person WHERE provisional_id = $1 FOR UPDATE`,
        [provisional_id],
      );
      return result.rows[0] ? mapRow(result.rows[0]) : null;
    },
    findByConfirmationKey: async (key) => {
      const result = await q.query(
        `SELECT ${COLUMNS} FROM provisional_person WHERE confirmation_key = $1`,
        [key],
      );
      return result.rows[0] ? mapRow(result.rows[0]) : null;
    },
    lockConfirmationParties: async ({ actor_person_id, hrms_employee_id }) => {
      // Core-feedback §8: one statement locks the actor row AND every exact-id
      // target row FOR UPDATE in ascending person_id order (LockRows applies
      // above the sort), so actor==target and cross-confirm pairs take the
      // same locks in the same order and cannot deadlock; a concurrent status
      // or exit-date write on any party serializes with this transaction.
      const locked = await q.query(
        `SELECT p.person_id, p.status, p.date_of_exit::text AS date_of_exit,
                (p.person_id = $1) AS is_actor,
                (p.hrms_employee_id = $2) AS is_target,
                (${FEED_FRESH}) AS feed_fresh
           FROM people_employee p
          WHERE p.person_id = $1 OR p.hrms_employee_id = $2
          ORDER BY p.person_id
          FOR UPDATE OF p`,
        [actor_person_id, hrms_employee_id],
      );
      // Unrevoked grant rows are locked through the M26-pattern SECURITY
      // DEFINER helper (C46 §5): itam_app holds SELECT ONLY on
      // auth_role_member (M20:48) and FOR UPDATE needs UPDATE privilege, so
      // the helper locks under owner privilege — an IT-role revocation
      // mid-confirmation serializes instead of racing. Never a direct
      // FOR UPDATE here; never a new UPDATE grant (core-feedback §12).
      const grants = await q.query(
        'SELECT role_code FROM provisional_actor_roles_locked($1) AS roles(role_code)',
        [actor_person_id],
      );
      const rows = locked.rows as PgRow[];
      const mapPerson = (row: PgRow): EligibleEmployeeRow => ({
        person_id: String(row.person_id),
        status: String(row.status),
        date_of_exit: row.date_of_exit === null ? null : String(row.date_of_exit),
      });
      const actorRow = rows.find(row => row.is_actor === true);
      return {
        actor: actorRow ? mapPerson(actorRow) : null,
        targets: rows.filter(row => row.is_target === true).map(mapPerson),
        actor_roles: grants.rows.map((row: PgRow) => Number(row.role_code)),
        feed_fresh: rows.length > 0 ? rows[0]!.feed_fresh === true : false,
      };
    },
    readEligibleActor: async (person_id) => {
      const result = await q.query(
        `SELECT p.person_id,
           ARRAY(SELECT role_code FROM auth_role_member WHERE person_id = p.person_id AND revoked_at IS NULL) AS roles
           FROM people_employee p
          WHERE p.person_id = $1 AND p.status = 'active'
            AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
            AND ${FEED_FRESH}`,
        [person_id],
      );
      if (result.rows.length !== 1) return null;
      const row = result.rows[0];
      const eligibility: ActorEligibility = {
        person_id: String(row.person_id),
        roles: (row.roles as unknown[]).map(Number),
      };
      return eligibility;
    },
    applyConfirmation: async (row) => {
      await q.query(
        `UPDATE provisional_person SET reconciled_person_id = $2, confirmed_by_person_id = $3,
           confirmed_at = $4, confirmation_key = $5, confirmed_hrms_employee_id = $6,
           confirm_audit_event_id = $7
         WHERE provisional_id = $1 AND reconciled_person_id IS NULL`,
        [row.provisional_id, row.reconciled_person_id, row.confirmed_by_person_id, row.confirmed_at,
          row.confirmation_key, row.confirmed_hrms_employee_id, row.confirm_audit_event_id],
      );
    },
    listPending: async (scope) => {
      const result = scope.it
        ? await q.query(
          `SELECT ${COLUMNS} FROM provisional_person WHERE reconciled_person_id IS NULL
             ORDER BY start_date ASC, provisional_id ASC`, [])
        : await q.query(
          `SELECT ${COLUMNS} FROM provisional_person WHERE reconciled_person_id IS NULL
             AND hiring_manager_person_id = $1 ORDER BY start_date ASC, provisional_id ASC`,
          [scope.person_id]);
      return result.rows.map(mapRow);
    },
    insertProvisional: async (row: { provisional_id: string; input: ProvisionalPersonInput;
      created_by_person_id: string; created_at: Date }) => {
      await q.query(
        `INSERT INTO provisional_person (provisional_id, full_name, start_date, role_text, level_text,
           location_text, hiring_manager_person_id, created_by_person_id, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [row.provisional_id, row.input.full_name.trim(), row.input.start_date, row.input.role_text,
          row.input.level_text, row.input.location_text, row.input.hiring_manager_person_id,
          row.created_by_person_id, row.created_at],
      );
    },
    audit: createAuditDb(q),
  };
}

export function createProvisionalDb(db: DbHandle): ProvisionalDb {
  return {
    transaction: <T>(fn: (tx: ProvisionalTx) => Promise<T>): Promise<T> =>
      db.transaction((tx: Queryable) => fn(provisionalTx(tx, db))),
  };
}

/** Transaction-scoped variant for services that already hold an open tx
 * (request-workflow's submission path inserts the provisional row inside the
 * request transaction). */
export function createProvisionalTx(q: Queryable): ProvisionalTx {
  return provisionalTx(q, { transaction: async (inner) => inner(q) });
}
