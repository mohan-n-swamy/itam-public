// Software-lane persistence over M11 licence tables plus the proposed H register.
// Event-kind / seat-state / acquisition-lane integers are PROPOSED encodings
// (schema-proposal.sql), not seeded N53 values. Root assembles the seed.

import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../pool.js';
import {
  needsLiveWireLicenceCodeTable,
  type FreePool,
  type LicenceCodeTable,
  type LicenceEngineDb,
  type LicenceSeatCurrentRow,
  type OrphanSeat,
  type ReclaimReadiness,
  type ReclaimStateAlias,
  type SeatEventCarries,
  type SeatEventKindAlias,
  type SeatEventRow,
  type SeatsByPersonRow,
  type VendorDrift,
} from '../../services/licence-engine.js';

export const SOFTWARE_H_STATE = {
  proposed: 1210,
  under_review: 1220,
  approved: 1230,
  active: 1240,
  deprecated: 1250,
  retired: 1260,
} as const;

export const SOFTWARE_H_ALIAS: Record<number, string> = {
  1210: 'proposed',
  1220: 'under_review',
  1230: 'approved',
  1240: 'active',
  1250: 'deprecated',
  1260: 'retired',
};

export const SOFTWARE_SEAT_STATE = {
  free: 1310,
  assigned: 1320,
  inactive: 1330,
  suspended: 1340,
  reclaimed: 1350,
  dead: 1360,
} as const;

export const SOFTWARE_EVENT_KIND: Record<SeatEventKindAlias, number> = {
  seat_assigned: 10,
  assignment_blocked: 20,
  reclaim_proposed: 30,
  reclaim_confirmed: 40,
  suspend_executed: 50,
  token_revocation_executed: 60,
  seat_reclaimed: 70,
  reversal: 80,
};

export const SOFTWARE_ACQUISITION = { bought_outright: 10, subscription: 20 } as const;
export const SOFTWARE_RECLAIM = { pending: 10, incomplete: 20, complete: 30 } as const;
export const SOFTWARE_ASSIGNMENT_SOURCE = { approved_request: 10, manual_no_admin_api: 20 } as const;
/** Root allocation 2026-09-08: product 470, seat 480. Do not use 410–460
 * (GLM places reservation) or 380/390 (M27/M28). Root seeds before production. */
export const SOFTWARE_AUDIT = {
  product_action: 470, product_entity: 470,
  seat_action: 480, seat_entity: 480,
} as const;

export function proposedSoftwareLicenceCodes(): LicenceCodeTable {
  const eventByAlias = new Map<string, number>(Object.entries(SOFTWARE_EVENT_KIND));
  const eventByCode = new Map<number, string>([...eventByAlias].map(([alias, code]) => [code, alias]));
  const reclaimByAlias = new Map<string, number>(Object.entries(SOFTWARE_RECLAIM));
  const reclaimByCode = new Map<number, string>([...reclaimByAlias].map(([alias, code]) => [code, alias]));
  const laneByAlias = new Map<string, number>(Object.entries(SOFTWARE_ACQUISITION));
  const laneByCode = new Map<number, string>([...laneByAlias].map(([alias, code]) => [code, alias]));
  return {
    codeFor(vocabulary, alias) {
      const code =
        vocabulary === 'seat_event_kind' ? eventByAlias.get(alias)
        : vocabulary === 'reclaim_state' ? reclaimByAlias.get(alias)
        : vocabulary === 'acquisition_lane' ? laneByAlias.get(alias)
        : undefined;
      if (code === undefined) {
        throw new Error(`NEEDS_LIVE_WIRE / N53: no proposed encoding for ${vocabulary}/${alias}`);
      }
      return code;
    },
    aliasFor(vocabulary, code) {
      const alias =
        vocabulary === 'seat_event_kind' ? eventByCode.get(code)
        : vocabulary === 'reclaim_state' ? reclaimByCode.get(code)
        : vocabulary === 'acquisition_lane' ? laneByCode.get(code)
        : undefined;
      if (alias === undefined) {
        throw new Error(`NEEDS_LIVE_WIRE / N53: no proposed alias for ${vocabulary}/${code}`);
      }
      return alias;
    },
  };
}

export type AssignedSeatRow = LicenceSeatCurrentRow &
  Readonly<{
    person_id: string;
    seat_state_code: number;
    last_event_id: string;
    reclaim_state_code: number | null;
    outstanding_steps: readonly string[] | null;
  }>;

export type SoftwareLicenceDb = LicenceEngineDb &
  Readonly<{
    lockPool(product_id: string): Promise<void>;
    upsertAssignedSeat(row: AssignedSeatRow): Promise<void>;
    listCurrentSeats(product_id?: string): Promise<readonly AssignedSeatRow[]>;
    listSeatEventsForReplay(product_id?: string, person_id?: string): Promise<readonly SeatEventRow[]>;
  }>;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

function mapSeatEventRow(row: Record<string, unknown>, codes: LicenceCodeTable): SeatEventRow {
  const event_kind = codes.aliasFor('seat_event_kind', Number(row.event_kind_code)) as SeatEventCarries['event_kind'];
  const event_at = new Date(row.event_at as Date | string).toISOString();
  const recorded_at = new Date(row.recorded_at as Date | string).toISOString();
  const base = { event_id: String(row.event_id), event_at, recorded_at };
  const vendor_response = row.vendor_response ? JSON.parse(String(row.vendor_response)) : undefined;
  switch (event_kind) {
    case 'seat_assigned':
      return {
        ...base, event_kind,
        request_id: String(row.request_id),
        actor: { actor_employee_id: (row.actor_id as string | null) ?? null, actor_role_code: 0, origin_system_code: Number(row.origin_system_code) },
        origin_system_code: Number(row.origin_system_code),
        product_id: String(row.product_id),
        person_id: String(row.person_id),
        vendor_call_outcome: (row.vendor_call_outcome as 'verified' | 'pending') ?? 'pending',
        ...(row.vendor_seat_external_id ? { vendor_seat_external_id: String(row.vendor_seat_external_id) } : {}),
        ...(row.assignment_source_code !== null && row.assignment_source_code !== undefined
          ? { assignment_source_code: Number(row.assignment_source_code) } : {}),
      };
    case 'assignment_blocked':
      return { ...base, event_kind, request_id: String(row.request_id), product_id: String(row.product_id), pool_position_at_refusal: Number(row.pool_position_at_refusal) };
    case 'reclaim_proposed':
      return {
        ...base, event_kind, person_id: String(row.person_id), leaver_signal_id: String(row.leaver_signal_id),
        snapshot_id: String(row.snapshot_id), proposal_expires_at: new Date(row.proposal_expires_at as Date | string).toISOString(),
      };
    case 'reclaim_confirmed':
      return { ...base, event_kind, person_id: String(row.person_id), confirmed_by: row.confirmed_by as 'next_snapshot' | 'human_acknowledgement' };
    case 'suspend_executed':
      return { ...base, event_kind, person_id: String(row.person_id), vendor_response };
    case 'token_revocation_executed':
      return { ...base, event_kind, person_id: String(row.person_id), revoked: 'third_party_oauth_grants_and_sso_sessions', vendor_response };
    case 'seat_reclaimed':
      return { ...base, event_kind, person_id: String(row.person_id), product_id: String(row.product_id), resulting_pool_position: Number(row.resulting_pool_position) };
    default:
      return {
        ...base, event_kind: 'reversal', corrects_event_id: String(row.corrects_event_id),
        product_id: String(row.product_id), person_id: row.person_id === null || row.person_id === undefined ? null : String(row.person_id),
      };
  }
}

// rigor: small — corrected per root feedback ("Exact remaining semantics"):
// event-kind inference is factually wrong (a verified Google token with a
// failed read-back still derives [] from event_kind alone; a Microsoft
// receipt's real outstanding step is verify_read_back, not "suspend" —
// inferring from event_kind mislabels a reclaim attempt as a suspend
// action). licence_seat_current carries no outstanding_steps column and
// none is added; the adapter returns null here. The one honest source is
// the immutable software_operation.receipt this lane already writes per
// command — read at the session layer (software-portal.ts), which owns
// software_operation, not this file.
function mapCurrent(row: Record<string, unknown>): AssignedSeatRow {
  return {
    product_id: String(row.product_id),
    person_id: String(row.person_id),
    vendor_seat_external_id: String(row.vendor_seat_external_id),
    assigned_at: new Date(row.assigned_at as Date | string).toISOString(),
    assignment_source_code: Number(row.assignment_source_code),
    seat_state_code: Number(row.seat_state_code),
    last_event_id: String(row.last_event_id),
    reclaim_state_code: row.reclaim_state_code === null || row.reclaim_state_code === undefined ? null : Number(row.reclaim_state_code),
    outstanding_steps: null,
  };
}

function build(q: Queryable, runner: DbHandle['transaction'] | null, codes: LicenceCodeTable): SoftwareLicenceDb {
  const inner = (tx: Queryable): SoftwareLicenceDb => build(tx, null, codes);
  return {
    transaction: async (fn) => runner ? runner((tx) => fn(inner(tx))) : fn(inner(q)),
    lockPool: async (product_id) => {
      await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`software-pool:${product_id}`]);
      await q.query('SELECT product_id FROM licence_product_pool WHERE product_id=$1 FOR UPDATE', [product_id]);
    },
    insertSeatEvent: async (row: DistributiveOmit<SeatEventRow, 'event_id'>): Promise<SeatEventRow> => {
      const event_id = randomUUID();
      const carries = row as SeatEventCarries;
      const actor_id = 'actor' in carries ? carries.actor.actor_employee_id : null;
      const request_id = 'request_id' in carries ? carries.request_id : null;
      const recordedVendor = 'vendor_seat_external_id' in carries && typeof carries.vendor_seat_external_id === 'string'
        ? carries.vendor_seat_external_id : null;
      const vendor_id = recordedVendor ?? (request_id && row.event_kind === 'seat_assigned' ? `pending:${request_id}` : null);
      const { rows } = await q.query(
        `INSERT INTO licence_seat_event (
            event_id, event_kind_code, request_id, product_id, person_id, vendor_seat_external_id,
            actor_kind_code, actor_id, origin_system_code, vendor_call_outcome, pool_position_at_refusal,
            leaver_signal_id, snapshot_id, proposal_expires_at, confirmed_by, vendor_response, revoked,
            resulting_pool_position, reclaim_state_code, outstanding_steps, idempotency_key,
            event_at, recorded_at, corrects_event_id, assignment_source_code
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25)
          RETURNING *`,
        [
          event_id, codes.codeFor('seat_event_kind', row.event_kind), request_id,
          'product_id' in carries ? carries.product_id : null,
          'person_id' in carries ? carries.person_id : null,
          vendor_id, 10, actor_id,
          'origin_system_code' in carries ? carries.origin_system_code : null,
          'vendor_call_outcome' in carries ? carries.vendor_call_outcome : null,
          'pool_position_at_refusal' in carries ? carries.pool_position_at_refusal : null,
          'leaver_signal_id' in carries ? carries.leaver_signal_id : null,
          'snapshot_id' in carries ? carries.snapshot_id : null,
          'proposal_expires_at' in carries ? carries.proposal_expires_at : null,
          'confirmed_by' in carries ? carries.confirmed_by : null,
          'vendor_response' in carries ? JSON.stringify(carries.vendor_response) : null,
          'revoked' in carries ? carries.revoked : null,
          'resulting_pool_position' in carries ? carries.resulting_pool_position : null,
          null, null, request_id,
          row.event_at, row.recorded_at,
          'corrects_event_id' in carries ? carries.corrects_event_id : null,
          'assignment_source_code' in carries ? carries.assignment_source_code ?? null : null,
        ],
      );
      return mapSeatEventRow(rows[0] as Record<string, unknown>, codes);
    },
    listSeatEvents: async (product_id, person_id) => {
      const { rows } = person_id
        ? await q.query(
            `SELECT * FROM licence_seat_event WHERE product_id=$1 AND (person_id=$2 OR person_id IS NULL)
             ORDER BY event_at, recorded_at, event_id`,
            [product_id, person_id],
          )
        : await q.query(
            'SELECT * FROM licence_seat_event WHERE product_id=$1 ORDER BY event_at, recorded_at, event_id',
            [product_id],
          );
      return rows.map((row: Record<string, unknown>) => mapSeatEventRow(row, codes));
    },
    listSeatEventsForReplay: async (product_id, person_id) => {
      const { rows } = product_id && person_id
        ? await q.query('SELECT * FROM licence_seat_event WHERE product_id=$1 AND person_id=$2 ORDER BY event_at, event_id', [product_id, person_id])
        : product_id
          ? await q.query('SELECT * FROM licence_seat_event WHERE product_id=$1 ORDER BY event_at, event_id', [product_id])
          : person_id
            ? await q.query('SELECT * FROM licence_seat_event WHERE person_id=$1 ORDER BY event_at, event_id', [person_id])
            : await q.query('SELECT * FROM licence_seat_event ORDER BY event_at, event_id');
      return rows.map((row: Record<string, unknown>) => mapSeatEventRow(row, codes));
    },
    upsertSeatCurrent: async (_row: LicenceSeatCurrentRow): Promise<void> => {
      throw new Error(
        'NEEDS_LIVE_WIRE: LicenceSeatCurrentRow has no person_id; use upsertAssignedSeat on the software adapter (M11 PK is product_id, person_id, vendor_seat_external_id).',
      );
    },
    upsertAssignedSeat: async (row) => {
      await q.query(
        `INSERT INTO licence_seat_current (
            product_id, person_id, vendor_seat_external_id, assigned_at, assignment_source_code,
            seat_state_code, reclaim_state_code, last_event_id
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
          ON CONFLICT (product_id, person_id, vendor_seat_external_id) DO UPDATE SET
            assigned_at=EXCLUDED.assigned_at, assignment_source_code=EXCLUDED.assignment_source_code,
            seat_state_code=EXCLUDED.seat_state_code, reclaim_state_code=EXCLUDED.reclaim_state_code,
            last_event_id=EXCLUDED.last_event_id`,
        [
          row.product_id, row.person_id, row.vendor_seat_external_id, row.assigned_at,
          row.assignment_source_code, row.seat_state_code, row.reclaim_state_code, row.last_event_id,
        ],
      );
    },
    removeSeatCurrent: async (product_id, vendor_seat_external_id) => {
      await q.query('DELETE FROM licence_seat_current WHERE product_id=$1 AND vendor_seat_external_id=$2', [
        product_id, vendor_seat_external_id,
      ]);
    },
    getFreePool: async (product_id) => {
      const { rows } = await q.query(
        `SELECT p.seats_owned, p.computed_at,
                (SELECT count(*)::int FROM licence_seat_current c WHERE c.product_id=p.product_id) AS seats_assigned,
                (SELECT count(*)::int FROM provider_assignment o WHERE o.product_id=p.product_id AND o.state_code<1550) AS seats_reserved
           FROM licence_product_pool p WHERE p.product_id=$1`,
        [product_id],
      );
      const row = rows[0];
      if (!row) throw new Error(`licence-engine adapter: no licence_product_pool row for product '${product_id}'`);
      const seats_owned = Number(row.seats_owned);
      const seats_assigned = Number(row.seats_assigned);
      const seats_reserved = Number(row.seats_reserved);
      if(!Number.isSafeInteger(seats_reserved)||seats_reserved<0)throw new Error('Provider reservation read unavailable');
      return {
        product_id, seats_owned, seats_assigned, seats_reserved, seats_free: seats_owned - seats_assigned - seats_reserved,
        computed_at: new Date(row.computed_at as Date | string).toISOString(),
      };
    },
    getSeatsByPerson: async (person_id) => {
      const { rows } = await q.query(
        'SELECT product_id, vendor_seat_external_id, assigned_at, assignment_source_code FROM licence_seat_current WHERE person_id=$1',
        [person_id],
      );
      return rows.map((row: Record<string, unknown>): SeatsByPersonRow => ({
        product_id: String(row.product_id),
        vendor_seat_external_id: String(row.vendor_seat_external_id),
        assigned_at: new Date(row.assigned_at as Date | string).toISOString(),
        assignment_source_code: Number(row.assignment_source_code),
      }));
    },
    // rigor: small — reverted the join/derivation added in Unit 19; outstanding_steps now reads from software_operation at the session layer.
    listCurrentSeats: async (product_id) => {
      const { rows } = product_id
        ? await q.query('SELECT * FROM licence_seat_current WHERE product_id=$1', [product_id])
        : await q.query('SELECT * FROM licence_seat_current');
      return rows.map((row: Record<string, unknown>) => mapCurrent(row));
    },
    getOrphanSeats: async () => {
      const { rows } = await q.query(
        `SELECT c.product_id, c.person_id, c.vendor_seat_external_id,
                CASE WHEN p.status <> 'active' THEN 'holder_inactive' ELSE 'date_of_exit_passed' END AS orphan_reason
           FROM licence_seat_current c
           JOIN people_employee p ON p.person_id=c.person_id
          WHERE p.status <> 'active'
             OR (p.date_of_exit IS NOT NULL AND p.date_of_exit < (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)`,
      );
      return rows.map((row: Record<string, unknown>): OrphanSeat => ({
        product_id: String(row.product_id),
        person_id: String(row.person_id),
        vendor_seat_external_id: String(row.vendor_seat_external_id),
        orphan_reason: row.orphan_reason as OrphanSeat['orphan_reason'],
      }));
    },
    getVendorDrift: async (vendor_code) => {
      const { rows } = await q.query(
        'SELECT * FROM licence_vendor_drift_event WHERE vendor_code=$1 ORDER BY detected_at DESC',
        [vendor_code],
      );
      return rows.map((row: Record<string, unknown>): VendorDrift => ({
        vendor_code: row.vendor_code as VendorDrift['vendor_code'],
        product_id: (row.product_id as string | null) ?? '',
        diff_description: String(row.diff_description),
        detected_at: new Date(row.detected_at as Date | string).toISOString(),
      }));
    },
    getReclaimReadiness: async (person_id) => {
      const { rows } = await q.query(
        'SELECT product_id, reclaim_state_code FROM licence_seat_current WHERE person_id=$1',
        [person_id],
      );
      return rows.map((row: Record<string, unknown>): ReclaimReadiness => {
        const code = row.reclaim_state_code === null ? SOFTWARE_RECLAIM.pending : Number(row.reclaim_state_code);
        return {
          person_id, product_id: String(row.product_id),
          reclaim_state_code: code,
          reclaim_state_alias: codes.aliasFor('reclaim_state', code) as ReclaimStateAlias,
          outstanding_steps: [],
        };
      });
    },
  };
}

export function createSoftwareLicenceDb(db: DbHandle | Queryable, codes: LicenceCodeTable = proposedSoftwareLicenceCodes()): SoftwareLicenceDb {
  const handle = db as DbHandle;
  const runner = 'transaction' in handle && typeof handle.transaction === 'function' ? handle.transaction.bind(handle) : null;
  return build(db, runner, codes);
}

export { needsLiveWireLicenceCodeTable };
export type { FreePool };
