// C75: the first writer of itam.licence_vendor_drift_event. Drift is an exception for a human, never a pool change:
// nothing here writes a seat event, the pool, a reclaim operation or a vendor. No environment lookup or credential lives here.
import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { head, mapping } from '../db/adapters/provider-assignment-sql.js';
import { recordAuditEvent } from './audit-log.js';
import { proposeActivityReclaim } from './licence-engine.js';
import { ProviderAssignmentRefused, type AssignmentMapping } from './provider-assignment-execution.js';
import { createSqlSoftwareSession, reclaimHolderGate } from './software-portal.js';

export const DRIFT_KIND = { holderActiveVendorAbsent: 7310, poolDiffers: 7320, consoleDiffers: 7330, agreesAgain: 7340 } as const;
export const RECONCILED_PROVIDERS = ['microsoft_365', 'google_workspace'] as const;
export type ReconciledProvider = typeof RECONCILED_PROVIDERS[number];
export const CONSOLE_VENDOR = 'vendor_console';
/** What every reader says beside a drift row: the vendor said it, the pool did not move. */
export const DRIFT_BASIS = 'vendor_reported_not_pool_truth';
export type ReconcileSeat = Readonly<{ product_id: string; person_id: string; vendor_seat_external_id: string; last_event_id: string;
  provider: ReconciledProvider; mapping: AssignmentMapping | null }>;
export type SeatFiling = 'filed' | 'already_open' | 'already_filed_today' | 'corrected' | 'agrees' | 'holder_exited' | 'feed_unusable' | 'seat_moved';
export type PoolFiling = 'filed' | 'already_open' | 'already_filed_today' | 'corrected' | 'agrees' | 'pool_missing';
export type VendorReconcileStore = ReturnType<typeof createVendorReconcileStore>;

export class VendorReconcileRefused extends Error {
  constructor(message: string, readonly status = 422) { super(message); }
}
function refuse(message: string, status = 422): never { throw new VendorReconcileRefused(message, status); }
const serviceActor = { kind: 'service', service_identity: 'license-engine' } as const;
const utc = (column: string) => `to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
const lock = async (q: Queryable, key: string) => { await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [key]); };
const clock = async (q: Queryable): Promise<Date> => new Date((await q.query('SELECT clock_timestamp() AS now')).rows[0].now);
const UNCORRECTED = `d.corrects_event_id IS NULL AND NOT EXISTS(SELECT 1 FROM itam.licence_vendor_drift_event c WHERE c.corrects_event_id=d.event_id)`;
/** Open binds to the seat instance: a row filed before the present assignment says nothing about it, even though a
 * re-assigned Microsoft seat carries the same deterministic vendor identity. A pool row names no seat. */
const LIVE_SEAT = `(d.person_id IS NULL OR EXISTS(SELECT 1 FROM itam.licence_seat_current s WHERE s.product_id=d.product_id AND s.person_id=d.person_id
  AND s.vendor_seat_external_id=d.vendor_seat_external_id AND s.assigned_at<=d.detected_at))`;
const HEAD = `NOT EXISTS(SELECT 1 FROM itam.provider_mapping n WHERE n.previous_mapping_id=m.mapping_id)`;
const SAME_SUBJECT = `d.vendor_code=$1 AND d.product_id=$2 AND d.person_id IS NOT DISTINCT FROM $3 AND d.vendor_seat_external_id IS NOT DISTINCT FROM $4`;

type Subject = readonly [vendor: string, product: string, person: string | null, seat: string | null];
type Actor = typeof serviceActor | { kind: 'human'; person_id: string };
/** The audit event first: the M68 insert guard refuses a drift row without it. Every instant of the row is the database clock. */
async function file(q: Queryable, subject: Subject, kind: number, facts: Record<string, unknown>, corrects: string | null = null, actor: Actor = serviceActor): Promise<string> {
  const id = randomUUID(), now = await clock(q), description = { kind_code: kind, basis: DRIFT_BASIS, ...facts };
  await recordAuditEvent(createAuditDb(q), actor, actor.kind === 'human' ? 731 : 730, 730, id,
    { after: { vendor_code: subject[0], product_id: subject[1], person_id: subject[2], corrects_event_id: corrects, ...description } }, undefined, now, now);
  await q.query(`INSERT INTO itam.licence_vendor_drift_event(event_id,vendor_code,product_id,person_id,vendor_seat_external_id,diff_description,detected_at,event_at,recorded_at,corrects_event_id)
    SELECT $1,$2,$3,$4,$5,$6,t,t,t,$7 FROM (SELECT clock_timestamp() AS t) c`, [id, ...subject, JSON.stringify(description), corrects]);
  return id;
}
const openDrift = async (q: Queryable, subject: Subject): Promise<string | null> =>
  (await q.query(`SELECT d.event_id FROM itam.licence_vendor_drift_event d WHERE ${SAME_SUBJECT} AND ${UNCORRECTED} AND ${LIVE_SEAT}
    ORDER BY d.detected_at DESC,d.event_id LIMIT 1`, [...subject])).rows[0]?.event_id ?? null;
/** M68's unique index, asked first: a second filing on one India day (after a same-day correction) waits for tomorrow.
 * Both sides are database values compared in SQL. */
const filedToday = async (q: Queryable, subject: Subject): Promise<boolean> =>
  (await q.query(`SELECT 1 FROM itam.licence_vendor_drift_event d WHERE ${SAME_SUBJECT} AND d.corrects_event_id IS NULL
    AND (d.detected_at AT TIME ZONE 'Asia/Kolkata')::date=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date`, [...subject])).rows.length > 0;
async function settle(q: Queryable, subject: Subject, differs: boolean, kind: number, facts: Record<string, unknown>) {
  const open = await openDrift(q, subject);
  if (!differs) {
    if (!open) return 'agrees' as const;
    await file(q, subject, DRIFT_KIND.agreesAgain, facts, open);
    return 'corrected' as const;
  }
  if (open) return 'already_open' as const;
  if (await filedToday(q, subject)) return 'already_filed_today' as const;
  await file(q, subject, kind, facts);
  return 'filed' as const;
}

export function createVendorReconcileStore(db: DbHandle) {
  return {
    /** Recorded seats of API products for the credentialed providers. A seat with a live reclaim operation is left to it.
     * `mapping` is null when no head exists or its identity is not the recorded seat's: no vendor user id is invented.
     * A head the mapping reader refuses (forked history, unparsable target) is that one seat's fault: it is counted in
     * `mapping_inconsistent`, which fails the pass, and every other seat is still read. PostgreSQL errors propagate.
     * ponytail: one unpaged read and two mapping reads per seat; page it when the estate outgrows a single pass. */
    async seats(providers: readonly string[]): Promise<{ seats: ReconcileSeat[]; in_reclaim: number; mapping_inconsistent: number }> {
      return db.transaction(async q => {
        const rows = (await q.query(`SELECT c.product_id,c.person_id,c.vendor_seat_external_id,c.last_event_id,p.admin_api_capability AS provider,
            EXISTS(SELECT 1 FROM itam.provider_reclaim r WHERE r.product_id=c.product_id AND r.person_id=c.person_id AND r.state_code<1550) AS in_reclaim
          FROM itam.licence_seat_current c JOIN itam.software_product_current p USING(product_id)
          WHERE p.admin_api_capability=ANY($1::text[]) ORDER BY c.product_id,c.person_id,c.vendor_seat_external_id`,
          [providers.filter(provider => (RECONCILED_PROVIDERS as readonly string[]).includes(provider))])).rows;
        const seats: ReconcileSeat[] = []; let mapping_inconsistent = 0;
        for (const row of rows.filter(row => !row.in_reclaim)) {
          let found: AssignmentMapping | null = null;
          try { const id = await head(q, row.product_id, row.person_id); found = id ? await mapping(q, id) : null; }
          catch (error) { if (!(error instanceof ProviderAssignmentRefused)) throw error; mapping_inconsistent += 1; }
          const usable = found && found.target.provider === row.provider && found.expected_identity === row.vendor_seat_external_id ? found : null;
          seats.push({ product_id: row.product_id, person_id: row.person_id, vendor_seat_external_id: row.vendor_seat_external_id,
            last_event_id: row.last_event_id, provider: row.provider, mapping: usable });
        }
        return { seats, in_reclaim: rows.length - seats.length, mapping_inconsistent };
      });
    },
    /** The pool read set is not derived from today's seats: every pooled Microsoft product with a Microsoft mapping head,
     * and every product with an open pool drift row, so a product whose last seat left can still be read and corrected.
     * `targets` are the distinct (tenant, SKU) pairs its heads name, read as text: nothing here parses or invents one. */
    async pools(): Promise<{ product_id: string; open_pool: boolean; targets: { tenant_id: string | null; sku_id: string | null }[] }[]> {
      return db.transaction(async q => (await q.query(`SELECT * FROM (SELECT p.product_id,
          EXISTS(SELECT 1 FROM itam.licence_vendor_drift_event d WHERE d.vendor_code='microsoft_365' AND d.product_id=p.product_id AND d.person_id IS NULL AND ${UNCORRECTED}) AS open_pool,
          COALESCE((SELECT jsonb_agg(DISTINCT jsonb_build_object('tenant_id',m.target->>'tenant_id','sku_id',m.target->>'sku_id')) FROM itam.provider_mapping m
            WHERE m.product_id=p.product_id AND m.target->>'provider'='microsoft_365' AND ${HEAD}
              AND p.admin_api_capability='microsoft_365' AND EXISTS(SELECT 1 FROM itam.licence_product_pool l WHERE l.product_id=p.product_id)),'[]'::jsonb) AS targets
          FROM itam.software_product_current p) r WHERE r.open_pool OR r.targets<>'[]'::jsonb ORDER BY r.product_id`)).rows);
    },
    /** One transaction under the portal's product-then-person lock order. Absent files only for a holder a fresh feed reports
     * active; an exited holder is the orphan read's, and an unusable feed proves nothing. */
    async seatObserved(seat: ReconcileSeat, observed: 'present' | 'absent'): Promise<SeatFiling> {
      return db.transaction(async q => {
        await lock(q, `software-product:${seat.product_id}`);
        await lock(q, `software-person:${seat.person_id}`);
        if (!(await q.query(`SELECT 1 FROM itam.licence_seat_current WHERE product_id=$1 AND person_id=$2 AND vendor_seat_external_id=$3 AND last_event_id=$4`,
          [seat.product_id, seat.person_id, seat.vendor_seat_external_id, seat.last_event_id])).rows.length) return 'seat_moved';
        const subject: Subject = [seat.provider, seat.product_id, seat.person_id, seat.vendor_seat_external_id];
        if (observed === 'present') return settle(q, subject, false, DRIFT_KIND.holderActiveVendorAbsent, { observed: 'present' });
        const gate = await reclaimHolderGate(createSqlSoftwareSession(q), seat.person_id);
        if (gate === 'feed_unusable') return 'feed_unusable';
        if (gate === 'clear') return 'holder_exited';
        // G-6b: the Microsoft signal is proposed, never executed. Google has no activity reclaim to propose; it is drift only.
        const proposal = seat.provider === 'microsoft_365'
          ? proposeActivityReclaim({ product_id: seat.product_id, person_id: seat.person_id, detected_at: await clock(q) }) : null;
        return settle(q, subject, true, DRIFT_KIND.holderActiveVendorAbsent, { observed: 'absent', holder: 'active', seat_event_id: seat.last_event_id, proposal });
      });
    },
    /** Reservations are left out of the local side: a vendor cannot see them. The pool row is read and never written. */
    async poolObserved(product: string, provider: ReconciledProvider, vendorFree: number): Promise<PoolFiling> {
      if (!Number.isSafeInteger(vendorFree) || vendorFree < 0) throw new Error('vendor free count is not a count');
      return db.transaction(async q => {
        await lock(q, `software-product:${product}`);
        const local = (await q.query(`SELECT p.seats_owned,(SELECT count(*)::int FROM itam.licence_seat_current c WHERE c.product_id=p.product_id) AS seats_assigned,
            (SELECT count(*)::int FROM itam.provider_assignment o WHERE o.product_id=p.product_id AND o.state_code<1550) AS seats_reserved
          FROM itam.licence_product_pool p WHERE p.product_id=$1`, [product])).rows[0];
        if (!local) return 'pool_missing';
        const owned = Number(local.seats_owned), assigned = Number(local.seats_assigned), localFree = owned - assigned;
        return settle(q, [provider, product, null, null], vendorFree !== localFree, DRIFT_KIND.poolDiffers, { vendor_reported_free: vendorFree,
          local_free_before_reservations: localFree, seats_owned: owned, seats_assigned: assigned, seats_reserved: Number(local.seats_reserved) });
      });
    },
  };
}

type DriftRow = { event_id: string; vendor_code: string; person_id: string | null; vendor_seat_external_id: string | null; diff_description: string; detected_at: string };
const parsed = (row: DriftRow) => {
  let detail: Record<string, unknown> = {};
  try { const value = JSON.parse(row.diff_description) as unknown; if (value && typeof value === 'object' && !Array.isArray(value)) detail = value as Record<string, unknown>; } catch { /* a row this component did not write */ }
  return { event_id: row.event_id, vendor_code: row.vendor_code, person_id: row.person_id, vendor_seat_external_id: row.vendor_seat_external_id,
    kind_code: Number.isSafeInteger(detail.kind_code) ? Number(detail.kind_code) : null, detail, detected_at: row.detected_at };
};
/** Open is derived: the newest uncorrected pass row per seat or pool whose seat (when it names one) is still the recorded assignment,
 * and the drift row of the newest console count. */
const OPEN_PASS_ROWS = `SELECT DISTINCT ON (d.product_id,d.vendor_code,COALESCE(d.person_id,''),COALESCE(d.vendor_seat_external_id,''))
    d.event_id,d.product_id,d.vendor_code,d.person_id,d.vendor_seat_external_id,d.diff_description,${utc('d.detected_at')} AS detected_at
  FROM itam.licence_vendor_drift_event d WHERE d.vendor_code=ANY($1::text[]) AND ${UNCORRECTED} AND ${LIVE_SEAT}`;
const PASS_ORDER = `ORDER BY d.product_id,d.vendor_code,COALESCE(d.person_id,''),COALESCE(d.vendor_seat_external_id,''),d.detected_at DESC,d.event_id`;

export async function readVendorReconcile(q: Queryable, productId: string) {
  const pass = (await q.query(`${OPEN_PASS_ROWS} AND d.product_id=$2 ${PASS_ORDER}`, [RECONCILED_PROVIDERS, productId])).rows as DriftRow[];
  const count = (await q.query(`SELECT n.count_id,n.observed_assigned_count,n.local_assigned_count,n.evidence_document_id,n.evidence_sha256,n.drift_event_id,
      n.actor_person_id,${utc('n.recorded_at')} AS recorded_at FROM itam.licence_console_count n WHERE n.product_id=$1
    ORDER BY n.recorded_at DESC,n.count_id DESC LIMIT 1`, [productId])).rows[0] ?? null;
  const consoleRow = count?.drift_event_id ? (await q.query(`SELECT d.event_id,d.vendor_code,d.person_id,d.vendor_seat_external_id,d.diff_description,
    ${utc('d.detected_at')} AS detected_at FROM itam.licence_vendor_drift_event d WHERE d.event_id=$1`, [count.drift_event_id])).rows as DriftRow[] : [];
  return { basis: DRIFT_BASIS, open_drift: [...pass, ...consoleRow].map(parsed),
    last_console_count: count ? { ...count, observed_assigned_count: Number(count.observed_assigned_count), local_assigned_count: Number(count.local_assigned_count) } : null };
}
/** S8 seats queue (810): open seat-level rows only. Pool and console rows name no holder and stay on the product detail. */
export async function readSeatDriftFacts(q: Queryable) {
  const rows = (await q.query(`${OPEN_PASS_ROWS} AND d.person_id IS NOT NULL ${PASS_ORDER}`, [RECONCILED_PROVIDERS])).rows as (DriftRow & { product_id: string })[];
  return rows.map(row => ({ product_id: row.product_id, person_id: String(row.person_id), vendor_seat_external_id: String(row.vendor_seat_external_id),
    orphan_reason: 'vendor_reported_absent_not_pool_truth' as const }));
}
type SeatKey = { product_id: string; person_id: string; vendor_seat_external_id: string };
/** A seat that is also an orphan appears once, as the orphan: both facts would mint the same queue row id. */
export function withSeatDrift<O extends SeatKey, D extends SeatKey>(orphans: readonly O[], drift: readonly D[]): (O | D)[] {
  const key = (seat: SeatKey) => `${seat.product_id}:${seat.person_id}:${seat.vendor_seat_external_id}`, taken = new Set(orphans.map(key));
  return [...orphans, ...drift.filter(seat => !taken.has(key(seat)))];
}

function fields(input: unknown, allowed: string[]): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !allowed.includes(key))) return refuse('InvalidConsoleCountInput', 400);
  return input as Record<string, unknown>;
}
function uuid(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) return refuse('InvalidConsoleCountInput', 400);
  return value.toLowerCase();
}
export function parseConsoleCount(input: unknown) {
  const row = fields(input, ['idempotency_key', 'observed_assigned_count', 'evidence_document_id']), count = row.observed_assigned_count;
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0 || count > 1_000_000) return refuse('InvalidConsoleCountInput', 400);
  return { idempotency_key: uuid(row.idempotency_key), observed_assigned_count: count, evidence_document_id: uuid(row.evidence_document_id) };
}
function productKey(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() || value.length > 64 || /[\u0000-\u001f]/.test(value)) return refuse('InvalidConsoleCountInput', 400);
  return value;
}
/** The software portal's own actor rule in one read: live, role 10 unrevoked, under a fresh people feed. */
async function requireIt(q: Queryable, actor: string): Promise<void> {
  const row = (await q.query(`SELECT (p.status='active' AND (p.date_of_exit IS NULL OR p.date_of_exit>=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
      AND COALESCE(s.status='ok' AND s.last_synced_at<=clock_timestamp() AND s.last_synced_at>=clock_timestamp()-interval '24 hours',false)
      AND EXISTS(SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.role_code=10 AND r.revoked_at IS NULL)) AS allowed
    FROM itam.people_employee p LEFT JOIN itam.sync_state s ON s.source='hrms.employee_master' WHERE p.person_id=$1`, [actor])).rows[0];
  if (!row?.allowed) refuse('ConsoleCountAccessRefused', 403);
}
const countColumns = `count_id,product_id,observed_assigned_count,local_assigned_count,evidence_document_id,evidence_sha256,drift_event_id,actor_person_id,audit_event_id`;
const countView = (row: Record<string, unknown>) => ({ ...row, observed_assigned_count: Number(row.observed_assigned_count), local_assigned_count: Number(row.local_assigned_count),
  differs: row.drift_event_id !== null, basis: DRIFT_BASIS });

/** PRD 322 for a product with no admin API: a named IT human records the assigned-seat count read off the vendor console,
 * backed by a stored document. A difference from the local count files a console drift row; the pool never moves. */
export function createVendorReconcile(db: DbHandle) {
  return {
    async recordConsoleCount(productId: unknown, input: unknown, actor: string) {
      const product = productKey(productId), command = parseConsoleCount(input);
      return db.transaction(async q => {
        await lock(q, 'itam.rbac.authority');
        await lock(q, `console-count:${command.idempotency_key}`);
        await requireIt(q, actor);
        const prior = (await q.query(`SELECT ${countColumns},request_payload,${utc('recorded_at')} AS recorded_at FROM itam.licence_console_count WHERE idempotency_key=$1`, [command.idempotency_key])).rows[0];
        if (prior) {
          const { request_payload, ...row } = prior;
          if (row.actor_person_id !== actor || row.product_id !== product || JSON.stringify(parseConsoleCount(request_payload)) !== JSON.stringify(command)) return refuse('ConsoleCountIdempotencyConflict', 409);
          return countView(row);
        }
        await lock(q, `software-product:${product}`);
        await requireIt(q, actor);
        const found = (await q.query(`SELECT p.admin_api_capability,p.vendor_id,(SELECT count(*)::int FROM itam.licence_seat_current c WHERE c.product_id=p.product_id) AS seats_assigned,
          EXISTS(SELECT 1 FROM itam.licence_product_pool l WHERE l.product_id=p.product_id) AS pooled FROM itam.software_product_current p WHERE p.product_id=$1`, [product])).rows[0];
        if (!found) return refuse('ConsoleCountProductUnavailable', 404);
        // An API product is the pass's; an unprobed one has no recorded capability to call console-only.
        if (found.admin_api_capability !== 'none') return refuse('CONSOLE_COUNT_API_PRODUCT');
        if (!found.pooled) return refuse('POOL_REQUIRED');
        const proof = (await q.query(`SELECT b.sha256 FROM itam.document_blob b JOIN itam.document d USING(document_id)
          WHERE b.document_id=$1 AND d.document_type_code=40 AND NOT d.is_financial
          AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=b.document_id AND t.entity_type_code=40 AND t.entity_id::text=$2)`, // vendor_id is TEXT, the tag a UUID: compared as text, a non-UUID vendor is no match, never a 22P02
          [command.evidence_document_id, String(found.vendor_id)])).rows[0];
        if (!proof) return refuse('CONSOLE_EVIDENCE_REQUIRED');
        const id = randomUUID(), now = await clock(q), local = Number(found.seats_assigned), human = { kind: 'human', person_id: actor } as const;
        const facts = { count_id: id, observed_assigned_count: command.observed_assigned_count, local_assigned_count: local,
          evidence_document_id: command.evidence_document_id, evidence_sha256: proof.sha256 };
        const drift = command.observed_assigned_count === local ? null : await file(q, [CONSOLE_VENDOR, product, null, null], DRIFT_KIND.consoleDiffers, facts, null, human);
        const audit = await recordAuditEvent(createAuditDb(q), human, 731, 731, id, { after: { product_id: product, drift_event_id: drift, ...facts } }, undefined, now, now);
        const row = (await q.query(`INSERT INTO itam.licence_console_count(count_id,idempotency_key,product_id,observed_assigned_count,local_assigned_count,evidence_document_id,
            evidence_sha256,drift_event_id,actor_person_id,request_payload,audit_event_id,recorded_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,clock_timestamp())
          RETURNING ${countColumns},${utc('recorded_at')} AS recorded_at`, [id, command.idempotency_key, product, command.observed_assigned_count, local,
          command.evidence_document_id, proof.sha256, drift, actor, command, audit])).rows[0];
        return countView(row);
      });
    },
  };
}
