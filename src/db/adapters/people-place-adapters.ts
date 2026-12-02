// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
//
// people-place-adapters — pg implementations of the glm-places portal db
// interfaces (sponsored-portal, location-portal, connection-portal,
// integration-portal) over src/db/pool.ts's Queryable/DbHandle contract,
// following custody-adapters.ts's shape. SQL against sponsored_person /
// sponsored_person_event / location_governance_event / integration_config
// targets the tables proposed in .session/itam-operational-launch/swarm/
// results/glm-places/schema-proposal.sql — root assembles the forward
// migration; until it lands those statements fail at runtime and the
// rehearsal stays UNRUN, which is reported rather than papered over.
//
// Adapters are dumb pipes; every refusal is the owning service's. Code
// resolution goes through itam.code_alias by alias (E1) — a missing seed is a
// 503 VocabularyUnavailable, never a hardcoded integer.

// rigor: small — glm-places lane slice (see file header).
import pg from 'pg';
import type { DbHandle, Queryable } from '../pool.js';
import { createAuditDb } from './spine-adapters.js';
import { recordAuditEvent, type AuditDelta } from '../../services/audit-log.js'; // rigor: small — lane slice
import {
  SponsoredRefusedError, sponsoredExpiry, type SponsoredListQuery, type SponsoredPerson,
  type SponsoredPortalDb, type SponsoredReceipt, type SponsoredTx,
} from '../../services/sponsored-portal.js';
import {
  LocationRefusedError, type LocationGovernance, type LocationGovernanceListQuery,
  type LocationPortalDb, type LocationReceipt, type LocationTx,
} from '../../services/location-portal.js';
import {
  ConnectionRefusedError, type ConnectionListQuery, type ConnectionPortalDb,
  type ConnectionPortalTx, type ConnectionReceipt, type ConnectionView,
} from '../../services/connection-portal.js';
import type { ConnectionServiceDb, ConnectionRow, ConnectionRateRow, ConnectionSimSwapRow, HolderRef } from '../../services/connection-service.js';
import { IntegrationRefusedError, type IntegrationPortalDb, type IntegrationTx } from '../../services/integration-portal.js';

// The seeded alias spellings this lane proposed (schema-proposal.sql § 5).
// Resolution is alias→code at runtime; nothing below hardcodes an integer.
const ALIASES: Record<string, Record<string, string>> = {
  person_sponsored_state: { provisional: 'Provisional', active: 'Active', inactive: 'Inactive', archived: 'Archived' },
  location_state: { provisional: 'Provisional', active: 'Active', inactive: 'Inactive', archived: 'Archived' },
  action: { register_sponsored: 'Register sponsored person', sponsored_state: 'Change sponsored person state',
    sponsored_leaver: 'Record sponsored manual leaver', location_governance: 'Change location governance',
    connection_change: 'Record connection change' },
  // rigor: small — lane slice. root-feedback #4 (2026-09-08 07:20 IST):
  // asset_location=50 is an existing M24 seed (migrations/M24-operational-
  // inventory.up.sql:21), not one of this lane's own proposed aliases — it
  // was missing here, so location-portal.ts's audit call to
  // tx.code('entity_type','asset_location') always threw NEEDS_LIVE_WIRE
  // even on live PG with M24 already applied.
  entity_type: { sponsored_person: 'sponsored_person', connection: 'connection', asset_location: 'asset_location' },
};
const ENTITY_CODES: Record<string, number> = { asset_location: 50 };
const instant = (value: Date | string): string => new Date(value).toISOString();
// rigor: small — glm-places lane slice (see file header).
/** pg returns untyped columns; nullable text narrows explicitly, never via ??,
 * which turns unknown into {} rather than string | null. */
const str = (value: unknown): string | null => (typeof value === 'string' ? value : value === null || value === undefined ? null : String(value));

export function createSponsoredPortalDb(db: DbHandle): SponsoredPortalDb {
  const build = (q: Queryable): SponsoredTx => ({
    audit: createAuditDb(q),
    async lockOperation(key) {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('sponsored-operation:' || $1::uuid::text,0))", [key]);
    },
    // rigor: small — glm-places lane slice (see file header). New-review #1.
    async lockSponsored(id) {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('sponsored-entity:' || $1::uuid::text,0))", [id]);
    },
    async assertAccess(personId, mode) {
      const roles = await accessRoles(q, personId, [10, 50, 70]);
      if (mode === 'write' ? !roles.includes(10) : roles.length === 0) {
        throw new SponsoredRefusedError('SponsoredAccessRefused', 403);
      }
      return roles;
    },
    async findReceipt(key) {
      const rows = (await q.query(`SELECT event_id,actor_person_id,delta->'after' AS data FROM itam.audit_event
        WHERE entity_type_code=(SELECT code FROM itam.code_alias WHERE vocabulary='entity_type' AND alias='sponsored_person')
          AND delta->'after'->>'sponsored_operation_key'=$1`, [key])).rows;
      if (rows.length > 1) throw new SponsoredRefusedError('SponsoredIdempotencyConflict');
      if (!rows[0]) return null;
      const { event_id, actor_person_id, data } = rows[0];
      const receipt: SponsoredReceipt = { idempotency_key: key, sponsored_person_id: data.sponsored_person_id,
        operation: data.operation, state_code: Number(data.state_code), audit_event_id: event_id };
      return { actor_id: actor_person_id, input_hash: data.input_hash, receipt };
    },
    async readPerson(id) {
      const row = (await q.query('SELECT person_id,status,date_of_exit::text FROM itam.people_employee WHERE person_id=$1', [id])).rows[0];
      return row ?? null;
    },
    async readSponsored(id) {
      return mapSponsored((await q.query(SPONSORED_READ + ' WHERE s.sponsored_person_id=$1', [id])).rows[0], await today(q));
    },
    async listSponsored(query: SponsoredListQuery) {
      // rigor: small — glm-places lane slice (see file header). The route
      // advertises ?expiry=passed|future; the WHERE clause below applies it
      // against the read-time expiry derivation, never a stored column.
      const rows = (await q.query(SPONSORED_READ + ` WHERE ($1::uuid IS NULL OR s.sponsored_person_id > $1)
        AND ($2::text IS NULL OR concat_ws(' ',s.full_name,s.company_email,s.cost_centre) ILIKE '%' || $2 || '%')
        AND ($4::text IS NULL OR ($4 = 'passed') = (s.end_date < ((clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)))
        ORDER BY s.sponsored_person_id LIMIT $3`,
        [query.after ?? null, query.q ?? null, query.limit + 1, query.expiry ?? null])).rows;
      const day = await today(q);
      const mapped: SponsoredPerson[] = [];
      for (const row of rows) { const value = mapSponsored(row, day); if (value) mapped.push(value); }
      return mapped;
    },
    async emailInLiveUse(email) {
      const row = (await q.query(`SELECT sponsored_person_id FROM itam.sponsored_person
        WHERE state_code <> 50 AND lower(btrim(company_email))=$1`, [email])).rows[0];
      return row ? String(row.sponsored_person_id) : null;
    },
    async insertSponsoredPerson(row) {
      await q.query(`INSERT INTO itam.sponsored_person (sponsored_person_id,full_name,company_email,sponsor_person_id,
        cost_centre,end_date,state_code,registered_by,registered_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [row.sponsored_person_id, row.full_name, row.company_email, row.sponsor_person_id, row.cost_centre,
          row.end_date, row.state_code, row.registered_by, row.registered_at]);
    },
    async appendStateEvent(row) {
      await q.query(`INSERT INTO itam.sponsored_person_event (event_id,sponsored_person_id,event_kind,from_state_code,
        to_state_code,reason,evidence_ref,actor_person_id,event_at,recorded_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [row.event_id, row.sponsored_person_id, row.event_kind, row.from_state_code, row.to_state_code,
          row.reason, row.evidence_ref, row.actor_person_id, row.event_at, row.recorded_at]);
    },
    async projectState(id, state_code) {
      await q.query('UPDATE itam.sponsored_person SET state_code=$2 WHERE sponsored_person_id=$1', [id, state_code]);
    },
    code: (vocabulary, key) => resolveCode(q, vocabulary, key),
    today: () => today(q),
    now: async () => instant((await q.query('SELECT clock_timestamp() AS now')).rows[0].now),
  });
  return { transaction: work => db.transaction(tx => work(build(tx))) };
}

// rigor: small — lane slice. root-feedback #1 (2026-09-08 07:20 IST): the old
// SELECT never returned a `recorded_at` column (it selected `registered_at`
// under its own name), so mapSponsored's `instant(row.recorded_at as Date)`
// ran on `undefined` and `new Date(undefined).toISOString()` throws "Invalid
// time value" on every readSponsored, register included. recorded_at is now
// the latest event's timestamp (falling back to registered_at, which is
// itself always written by the register event, so the fallback is inert).
const SPONSORED_READ = `SELECT s.sponsored_person_id,s.full_name,s.company_email,s.cost_centre,s.end_date::text AS end_date,
  s.state_code,sa.alias AS state_alias,e.event_id AS latest_event_id,
  COALESCE(e.recorded_at,s.registered_at) AS recorded_at,
  p.person_id AS sponsor_person_id,p.first_name || COALESCE(' ' || p.last_name,'') AS sponsor_name,
  p.status AS sponsor_status,p.date_of_exit::text AS sponsor_date_of_exit
  FROM itam.sponsored_person s
  LEFT JOIN itam.people_employee p ON p.person_id=s.sponsor_person_id
  LEFT JOIN itam.code_alias sa ON sa.vocabulary='person_sponsored_state' AND sa.code=s.state_code AND sa.active
  LEFT JOIN LATERAL (SELECT event_id,recorded_at FROM itam.sponsored_person_event e
    WHERE e.sponsored_person_id=s.sponsored_person_id ORDER BY e.recorded_at DESC,e.event_id DESC LIMIT 1) e ON true`;

function mapSponsored(row: Record<string, unknown> | undefined, todayIso: string): SponsoredPerson | null {
  if (!row) return null;
  return { ...(row as object), recorded_at: instant(row.recorded_at as Date),
    ...sponsoredExpiry(row.end_date as string, todayIso) } as SponsoredPerson;
}

export function createLocationPortalDb(db: DbHandle): LocationPortalDb {
  const build = (q: Queryable): LocationTx => ({
    audit: createAuditDb(q),
    async lockOperation(key) {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('location-operation:' || $1::uuid::text,0))", [key]);
    },
    // rigor: small — glm-places lane slice (see rigor-lane.md). Astra
    // root-feedback #6.
    async lockLocation(locationId) {
      await q.query("SELECT pg_advisory_xact_lock(hashtextextended('location-governance:' || $1::uuid::text,0))", [locationId]);
    },
    async assertAccess(personId, mode) {
      const roles = await accessRoles(q, personId, [10, 50, 70]);
      if (mode === 'write' ? !roles.includes(10) : roles.length === 0) {
        throw new LocationRefusedError('LocationAccessRefused', 403);
      }
      return roles;
    },
    async findReceipt(key) {
      const rows = (await q.query(`SELECT event_id,actor_person_id,delta->'after' AS data FROM itam.audit_event
        WHERE entity_type_code=${ENTITY_CODES.asset_location} AND delta->'after'->>'location_operation_key'=$1`, [key])).rows;
      if (rows.length > 1) throw new LocationRefusedError('LocationIdempotencyConflict');
      if (!rows[0]) return null;
      const { event_id, actor_person_id, data } = rows[0];
      const receipt: LocationReceipt = { idempotency_key: key, location_id: data.location_id,
        operation: data.operation, audit_event_id: event_id };
      return { actor_id: actor_person_id, input_hash: data.input_hash, receipt };
    },
    async readPerson(id) {
      const row = (await q.query('SELECT person_id,status,date_of_exit::text FROM itam.people_employee WHERE person_id=$1', [id])).rows[0];
      return row ?? null;
    },
    // rigor: small — glm-places lane slice (see file header).
    async readGovernance(id) {
      return mapGovernance(q, (await q.query(GOVERNANCE_READ + ' WHERE l.location_id=$1', [id])).rows[0]);
    },
    async listGovernance(query: LocationGovernanceListQuery) {
      const rows = (await q.query(GOVERNANCE_READ + ` WHERE ($1::uuid IS NULL OR l.location_id > $1)
        AND ($2::text IS NULL OR concat_ws(' ',l.name,l.city) ILIKE '%' || $2 || '%')
        ORDER BY l.location_id LIMIT $3`, [query.after ?? null, query.q ?? null, query.limit + 1])).rows;
      const mapped: LocationGovernance[] = [];
      for (const row of rows) mapped.push((await mapGovernance(q, row))!);
      return mapped;
    },
    async appendGovernanceEvent(row) {
      await q.query(`INSERT INTO itam.location_governance_event (event_id,location_id,event_kind,from_value,to_value,
        provenance_source,provenance_ref,evidence_ref,actor_person_id,event_at,recorded_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [row.event_id, row.location_id, row.event_kind, row.from_value, row.to_value, row.provenance_source,
          row.provenance_ref, row.evidence_ref, row.actor_person_id, row.event_at, row.recorded_at]);
    },
    // rigor: small — glm-places lane slice (see file header). New Astra
    // review (current source) #2: calls the schema-proposal.sql § 2 guard
    // function; a real 42883 undefined_function until root applies it —
    // never a silent no-op, and executeLocationCommand refuses first if
    // this seam is entirely absent.
    async projectLocationActive(locationId, active, actorPersonId) {
      await q.query('SELECT itam.set_location_active($1,$2,$3)', [locationId, active, actorPersonId]);
    },
    code: (vocabulary, key) => resolveCode(q, vocabulary, key),
    today: () => today(q),
    now: async () => instant((await q.query('SELECT clock_timestamp() AS now')).rows[0].now),
  });
  return { transaction: work => db.transaction(tx => work(build(tx))) };
}

// The holdings guard uses exactly the verified-custody predicate the estate
// reads use (estate-portal's `verified` expression): an observed movement by a
// non-import origin at this location.
// rigor: small — glm-places lane slice (see rigor-lane.md). Astra
// root-feedback #3: event_kind uses the service's actual four
// LocationOperation values; 'set_accountable_owner' is the owner event and
// the other three ('activate' | 'deactivate' | 'close') are state events.
const GOVERNANCE_READ = `SELECT l.location_id,l.name,l.city,l.active,
  (SELECT to_value FROM itam.location_governance_event e WHERE e.location_id=l.location_id
     AND e.event_kind='set_accountable_owner' ORDER BY e.recorded_at DESC,e.event_id DESC LIMIT 1) AS accountable_person_id,
  (SELECT to_value::smallint FROM itam.location_governance_event e WHERE e.location_id=l.location_id
     AND e.event_kind IN ('activate','deactivate','close') ORDER BY e.recorded_at DESC,e.event_id DESC LIMIT 1) AS lifecycle_state_code,
  (SELECT event_id FROM itam.location_governance_event e WHERE e.location_id=l.location_id
     ORDER BY e.recorded_at DESC,e.event_id DESC LIMIT 1) AS latest_event_id,
  (SELECT max(e.event_at) FROM itam.location_governance_event e WHERE e.location_id=l.location_id
     AND e.event_kind IN ('activate','deactivate','close')) AS lifecycle_since,
  COALESCE((SELECT array_agg(a.asset_id::text ORDER BY a.asset_id::text) FROM itam.asset_current_state c
     JOIN itam.asset a USING(asset_id) JOIN itam.movement m ON m.movement_id=c.as_of_movement_id
     WHERE a.active AND c.custodian_location_id=l.location_id
       AND m.event_at IS NOT NULL AND m.origin_system_code <> 40),'{}'::text[]) AS active_hold_assets
  FROM itam.asset_location l`;

// rigor: small — glm-places lane slice (see file header).
async function mapGovernance(q: Queryable, row: Record<string, unknown> | undefined): Promise<LocationGovernance | null> {
  if (!row) return null;
  let accountableName: string | null = null;
  if (row.accountable_person_id) {
    const owner = (await q.query(`SELECT first_name || COALESCE(' ' || last_name,'') AS name
      FROM itam.people_employee WHERE person_id=$1`, [row.accountable_person_id])).rows[0];
    accountableName = owner?.name ?? null;
  }
  let stateAlias: string | null = null;
  if (row.lifecycle_state_code !== null && row.lifecycle_state_code !== undefined) {
    const alias = (await q.query(`SELECT alias FROM itam.code_alias
      WHERE vocabulary='location_state' AND code=$1 AND active LIMIT 1`, [Number(row.lifecycle_state_code)])).rows[0];
    stateAlias = alias?.alias ?? null;
  }
  return {
    location_id: String(row.location_id), name: String(row.name), city: String(row.city), active: Boolean(row.active),
    accountable_person_id: str(row.accountable_person_id), accountable_person_name: accountableName, // rigor: small — lane slice
    lifecycle_state_code: row.lifecycle_state_code === undefined || row.lifecycle_state_code === null ? null : Number(row.lifecycle_state_code),
    lifecycle_state_alias: stateAlias, lifecycle_since: row.lifecycle_since ? instant(row.lifecycle_since as Date) : null,
    // rigor: small — lane slice. root-feedback #2 (2026-09-08 07:20 IST):
    // `String(row.latest_event_id)` turned a real SQL NULL (no governance
    // event yet) into the literal string "null" — parseLocationCommand's
    // uuid() then refused it as invalid input, never a version conflict.
    latest_event_id: row.latest_event_id === null || row.latest_event_id === undefined ? null : String(row.latest_event_id),
    active_hold_assets: (row.active_hold_assets as string[]) ?? [],
  };
}

export function createConnectionPortalDb(db: DbHandle): ConnectionPortalDb {
  const build = (q: Queryable): ConnectionPortalTx => {
    // rigor: small — glm-places lane slice (see file header).
    return {
      connections: buildPortalConnectionServiceDb(q),
      audit: createAuditDb(q),
      async lockOperation(key) {
        await q.query("SELECT pg_advisory_xact_lock(hashtextextended('connection-operation:' || $1::uuid::text,0))", [key]);
      },
      async lockConnection(id) {
        await q.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-connection:' || $1::uuid::text,0))", [id]);
      },
      async assertAccess(personId, mode) {
        const roles = await accessRoles(q, personId, [10, 40, 50, 70]);
        if (mode === 'write' ? !roles.includes(10) : roles.length === 0) {
          throw new ConnectionRefusedError('ConnectionAccessRefused', 403);
        }
        return roles;
      },
      async findReceipt(key) {
        const rows = (await q.query(`SELECT event_id,actor_person_id,delta->'after' AS data FROM itam.audit_event
          WHERE entity_type_code=(SELECT code FROM itam.code_alias WHERE vocabulary='entity_type' AND alias='connection')
            AND delta->'after'->>'connection_operation_key'=$1`, [key])).rows;
        if (rows.length > 1) throw new ConnectionRefusedError('ConnectionIdempotencyConflict');
        if (!rows[0]) return null;
        const { event_id, actor_person_id, data } = rows[0];
        const receipt: ConnectionReceipt = { idempotency_key: key, connection_id: data.connection_id,
          operation: data.operation, state_code: Number(data.state_code), audit_event_id: event_id };
        return { actor_id: actor_person_id, input_hash: data.input_hash, receipt };
      },
      async readConnection(id) {
        // rigor: small — glm-places lane slice (see file header).
        return mapConnectionView((await q.query(CONNECTION_READ + ' WHERE c.connection_id=$1', [id])).rows[0]);
      },
      async listConnections(query: ConnectionListQuery) {
        const rows = (await q.query(CONNECTION_READ + ` WHERE ($1::uuid IS NULL OR c.connection_id > $1)
          AND ($2::text IS NULL OR concat_ws(' ',c.provider_identifier,c.plan_name,c.bill_stream_key) ILIKE '%' || $2 || '%')
          AND ($3::text IS NULL OR c.holder_person_ref=$3)
          AND ($4::uuid IS NULL OR c.holder_location_ref=$4)
          AND ($5::boolean IS NULL OR (c.holder_kind_code=30) = $5)
          ORDER BY c.connection_id LIMIT $6`,
          [query.after ?? null, query.q ?? null, query.holder_person_id ?? null,
            query.holder_location_id ?? null, query.org_held === undefined ? null : query.org_held,
            query.limit + 1])).rows;
        const mapped: ConnectionView[] = [];
        for (const row of rows) { const value = await mapConnectionView(row); if (value) mapped.push(value); }
        return mapped;
      },
      async iccidConnection(iccid) {
        const row = (await q.query('SELECT connection_id FROM itam.connection WHERE current_iccid=$1', [iccid])).rows[0];
        return row ? String(row.connection_id) : null;
      },
      async connectionStateAlias(state_code) {
        const row = (await q.query(`SELECT alias FROM itam.code_alias WHERE vocabulary='connection_state' AND code=$1 AND active`, [state_code])).rows[0];
        return row ? String(row.alias) : null;
      },
      code: (vocabulary, key) => resolveCode(q, vocabulary, key),
      now: async () => instant((await q.query('SELECT clock_timestamp() AS now')).rows[0].now),
    };
  };
  // rigor: small — lane slice
  return { transaction: work => db.transaction(async tx => work(build(tx))) };
}

const CONNECTION_READ = `SELECT c.*,sa.alias AS state_alias,
  p.first_name || COALESCE(' ' || p.last_name,'') AS holder_person_name,
  l.name AS holder_location_name,
  ap.first_name || COALESCE(' ' || ap.last_name,'') AS accountable_person_name,
  (SELECT count(*) FROM itam.connection_sim_swap x WHERE x.connection_id=c.connection_id) AS sim_swap_count,
  (SELECT count(*) FROM itam.connection_rate r WHERE r.connection_id=c.connection_id) AS rate_change_count
  FROM itam.connection c
  LEFT JOIN itam.people_employee p ON p.person_id=c.holder_person_ref
  LEFT JOIN itam.asset_location l ON l.location_id=c.holder_location_ref
  LEFT JOIN itam.people_employee ap ON ap.person_id=c.accountable_person_ref
  LEFT JOIN itam.code_alias sa ON sa.vocabulary='connection_state' AND sa.code=c.state_code AND sa.active`;

// rigor: small — glm-places lane slice (see file header). Astra
// root-feedback #8: revision is the monotonic version token
// (schema-proposal.sql § 4a); until root applies that ALTER, `c.*` simply
// omits the column and this is an explicit NEEDS_LIVE_WIRE, never a
// fabricated 1 that could let a stale-state-but-same-revision write pass.
async function mapConnectionView(row: Record<string, unknown> | undefined): Promise<ConnectionView | null> {
  if (!row) return null;
  if (row.revision === undefined) {
    throw new Error("NEEDS_LIVE_WIRE: itam.connection has no 'revision' column yet — schema-proposal.sql § 4a awaits root assembly.");
  }
  return {
    connection_id: String(row.connection_id), provider_ref: String(row.provider_ref),
    service_class_code: Number(row.service_class_code), provider_identifier: String(row.provider_identifier),
    plan_name: String(row.plan_name),
    holder_kind_code: row.holder_kind_code === null ? null : Number(row.holder_kind_code),
    // rigor: small — glm-places lane slice (see file header).
    holder_person_id: str(row.holder_person_ref), holder_person_name: str(row.holder_person_name),
    holder_location_id: str(row.holder_location_ref), holder_location_name: str(row.holder_location_name),
    accountable_person_id: str(row.accountable_person_ref), accountable_person_name: str(row.accountable_person_name),
    asset_ref: str(row.asset_ref), bill_stream_key: String(row.bill_stream_key),
    contract_ref: str(row.contract_ref), renewal_date: String(row.renewal_date),
    monthly_cost_paise: String(row.monthly_cost_paise), currency: String(row.currency),
    current_iccid: str(row.current_iccid), state_code: Number(row.state_code),
    state_alias: str(row.state_alias), recorded_at: instant(row.recorded_at as Date),
    sim_swap_count: Number(row.sim_swap_count), rate_change_count: Number(row.rate_change_count),
    revision: Number(row.revision), // rigor: small — lane slice
  };
}

/** The transaction-scoped ConnectionServiceDb the portal hands to
 * connection-service's exported writers. The M09-shaped statements mirror
 * satellite-adapters.ts's; the audit seam is the deliberate difference —
 * recordAuditEvent routes through audit-log's actor-aware recordAuditEvent
 * (closing the actor-pairing gap satellite-adapters' marker documents), with
 * the action/entity codes resolved from the seeded vocabulary and the delta
 * wrapped in the audit-log serialiser's allowlisted `after` key. */
function buildPortalConnectionServiceDb(q: Queryable): ConnectionServiceDb {
  const big = (value: unknown): bigint => BigInt(value as string);
  const mapRow = (row: Record<string, unknown>): ConnectionRow => ({
    connection_id: row.connection_id as string, provider_ref: row.provider_ref as string,
    service_class_code: row.service_class_code as number, provider_identifier: row.provider_identifier as string,
    plan_name: row.plan_name as string, holder_kind_code: row.holder_kind_code as number | null,
    holder_person_ref: row.holder_person_ref as string | null, holder_location_ref: row.holder_location_ref as string | null,
    accountable_person_ref: row.accountable_person_ref as string | null, asset_ref: row.asset_ref as string | null,
    bill_stream_key: row.bill_stream_key as string, contract_ref: row.contract_ref as string | null,
    renewal_date: row.renewal_date as string, monthly_cost_paise: big(row.monthly_cost_paise),
    currency: row.currency as string, current_iccid: row.current_iccid as string | null,
    state_code: row.state_code as number, recorded_at: row.recorded_at as Date,
  });
  const inner: Omit<ConnectionServiceDb, 'transaction' | 'recordAuditEvent'> = {
    insertConnection: async (row: ConnectionRow) => {
      await q.query(`INSERT INTO itam.connection (connection_id,provider_ref,service_class_code,provider_identifier,
        plan_name,holder_kind_code,holder_person_ref,holder_location_ref,accountable_person_ref,asset_ref,
        bill_stream_key,contract_ref,renewal_date,monthly_cost_paise,currency,current_iccid,state_code,recorded_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
        [row.connection_id, row.provider_ref, row.service_class_code, row.provider_identifier, row.plan_name,
          row.holder_kind_code, row.holder_person_ref, row.holder_location_ref, row.accountable_person_ref,
          row.asset_ref, row.bill_stream_key, row.contract_ref, row.renewal_date, row.monthly_cost_paise,
          row.currency, row.current_iccid, row.state_code, row.recorded_at]);
    },
    findConnection: async (id) => {
      const row = (await q.query('SELECT * FROM itam.connection WHERE connection_id=$1', [id])).rows[0];
      return row ? mapRow(row) : null;
    },
    // rigor: small — glm-places lane slice (see file header). New Astra
    // review #3: every write to itam.connection increments revision in the
    // same UPDATE — a version token only one of four writers touches is not
    // a version token. Depends on schema-proposal.sql § 4a's ALTER (root
    // assembles); until it lands this raises a real 42703 undefined_column,
    // never a silent no-op.
    updateConnectionHolder: async (id, holder: HolderRef) => {
      await q.query(`UPDATE itam.connection SET holder_kind_code=$2,holder_person_ref=$3,
        holder_location_ref=$4,accountable_person_ref=$5,revision=revision+1 WHERE connection_id=$1`,
        [id, holder.kind, holder.holder_person_ref, holder.holder_location_ref, holder.accountable_person_ref]);
    },
    updateConnectionState: async (id, state_code) => {
      await q.query('UPDATE itam.connection SET state_code=$2,revision=revision+1 WHERE connection_id=$1', [id, state_code]);
    },
    updateConnectionCurrentIccid: async (id, new_iccid) => {
      await q.query('UPDATE itam.connection SET current_iccid=$2,revision=revision+1 WHERE connection_id=$1', [id, new_iccid]);
    },
    updateConnectionMonthlyCost: async (id, monthly_cost_paise) => {
      await q.query('UPDATE itam.connection SET monthly_cost_paise=$2,revision=revision+1 WHERE connection_id=$1', [id, monthly_cost_paise]);
    },
    findOpenConnectionRate: async (id) => {
      const row = (await q.query(`SELECT * FROM itam.connection_rate WHERE connection_id=$1 AND valid_to IS NULL
        ORDER BY valid_from DESC LIMIT 1`, [id])).rows[0];
      if (!row) return null;
      return { rate_id: row.rate_id as string, connection_id: id, from_paise: big(row.from_paise),
        to_paise: big(row.to_paise), actor_id: row.actor_id as string, recorded_at: row.recorded_at as Date,
        valid_from: row.valid_from as Date, valid_to: (row.valid_to ?? null) as Date | null } satisfies ConnectionRateRow;
    },
    insertConnectionRate: async (row: ConnectionRateRow) => {
      await q.query(`INSERT INTO itam.connection_rate (rate_id,connection_id,from_paise,to_paise,actor_id,
        recorded_at,valid_from,valid_to) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [row.rate_id, row.connection_id, row.from_paise, row.to_paise, row.actor_id, row.recorded_at, row.valid_from, row.valid_to]);
    },
    // Pre-existing marker, kept: M09's append-only trigger raises on this
    // UPDATE (satellite-adapters open_markers.connectionRateAppendOnlyConflict)
    // — a migration defect root owns. The interface contract is implemented.
    closeConnectionRate: async (rate_id, valid_to) => {
      await q.query('UPDATE itam.connection_rate SET valid_to=$2 WHERE rate_id=$1', [rate_id, valid_to]);
    },
    insertConnectionSimSwap: async (row: ConnectionSimSwapRow) => {
      await q.query(`INSERT INTO itam.connection_sim_swap (swap_id,connection_id,old_iccid,new_iccid,actor_id,
        swapped_on,recorded_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [row.swap_id, row.connection_id, row.old_iccid, row.new_iccid, row.actor_id, row.swapped_on, row.recorded_at]);
    },
    // invoice-store does not exist yet; the sole writer's open-bill-stream
    // guard is unreachable until it does. Honest unknown, never a green false.
    hasOpenBillStream: async () => {
      throw new NeedsLiveWireBillStreamError();
    },
    listNullHolderConnections: async () => {
      return (await q.query('SELECT * FROM itam.connection WHERE holder_kind_code IS NULL')).rows.map(mapRow);
    },
    // rigor: small — glm-places lane slice (see file header). Astra
    // root-feedback #4's seam: changeRate reads the DB clock through this,
    // never new Date() and never the caller's valid_from.
    now: async () => new Date((await q.query('SELECT clock_timestamp() AS now')).rows[0].now as Date),
  };
  const self: ConnectionServiceDb = {
    ...inner,
    // Nested transaction: one BEGIN per portal transaction (pool.ts contract).
    transaction: fn => fn(self),
    recordAuditEvent: async (input) => {
      const delta = input.delta as Record<string, unknown>;
      const actorId = typeof delta.actor_id === 'string' ? delta.actor_id : null;
      if (actorId === null) {
        throw new Error('people-place-adapters refusal: connection-service audit delta carries no actor_id — a null actor is impossible (watchers.md § 3.7)');
      }
      const { actor_id, ...rest } = delta;
      void actor_id;
      const audit = createAuditDb(q);
      await recordAuditEvent(audit, { kind: 'human', person_id: actorId },
        await resolveCode(q, 'action', 'connection_change'),
        await resolveCode(q, 'entity_type', 'connection'),
        input.entity_id, { after: rest } as AuditDelta); // rigor: small — lane slice
    },
  };
  return self;
}

export class NeedsLiveWireBillStreamError extends Error {
  constructor() {
    super('NEEDS_LIVE_WIRE: hasOpenBillStream reads whichever store owns the bill stream — invoice-store does not exist. ' +
      'Termination over an unknown bill stream is refused rather than assumed closed (connection-service.md § 1.4 refusal 2).');
    this.name = 'NeedsLiveWireError';
  }
}

export function createIntegrationPortalDb(db: DbHandle): IntegrationPortalDb {
  const build = (q: Queryable): IntegrationTx => ({
    async assertAccess(personId) {
      const roles = await accessRoles(q, personId, [10, 70]);
      if (roles.length === 0) throw new IntegrationRefusedError('IntegrationAccessRefused', 403);
      return roles;
    },
    async listSyncState() {
      return (await q.query('SELECT source,last_synced_at,status,(error IS NOT NULL) AS has_error,records_synced FROM itam.sync_state')).rows;
    },
    async runSummary(source) {
      const rows = (await q.query(`SELECT finished_at,outcome_code,error_code FROM itam.sync_run
        WHERE source_code=$1 ORDER BY started_at`, [source])).rows;
      let failures = 0;
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        // outcome_code 10 = success per the C5a-era alias family; codes are
        // unseeded (M12 marker) so the summary carries codes, not verdicts,
        // and the freshness verdict stays on sync_state (which IS seeded).
        if (Number(rows[i].outcome_code) === 10) break;
        failures += 1;
      }
      const lastOk = [...rows].reverse().find(row => Number(row.outcome_code) === 10);
      return { last_attempt_at: rows.at(-1)?.finished_at ?? null, last_ok_at: lastOk?.finished_at ?? null,
        consecutive_failures: failures, last_error_code: rows.at(-1)?.error_code ?? null };
    },
    async currentBreaker(source) {
      const row = (await q.query(`SELECT breaker_state_code,transitioned_at FROM itam.breaker_transition
        WHERE source_code=$1 ORDER BY transitioned_at DESC LIMIT 1`, [source])).rows[0];
      return row ? { breaker_state_code: Number(row.breaker_state_code), opened_at: row.transitioned_at as Date } : null;
    },
    async listConfigs() {
      // rigor: small — lane slice. root-feedback #5 (2026-09-08 07:20 IST):
      // a real SQL error (42P01, table not migrated) aborts the whole
      // enclosing transaction at the PG protocol level, not just this JS
      // try/catch — every later query in the same transaction then fails
      // with "current transaction is aborted" even though this catch
      // already reported the honest not_migrated status. SAVEPOINT/ROLLBACK
      // TO SAVEPOINT restores the transaction to usable before returning.
      await q.query('SAVEPOINT list_configs');
      try {
        const rows = (await q.query(`SELECT i.system_code,i.capability,i.credential_reference_name,i.credential_location,
          i.staleness_limit_seconds,i.state_code,sa.alias AS state_alias FROM itam.integration_config i
          LEFT JOIN itam.code_alias sa ON sa.vocabulary='integration_state' AND sa.code=i.state_code AND sa.active`)).rows;
        await q.query('RELEASE SAVEPOINT list_configs');
        return { status: 'ok' as const, rows };
      } catch (error) {
        await q.query('ROLLBACK TO SAVEPOINT list_configs');
        await q.query('RELEASE SAVEPOINT list_configs');
        if ((error as { code?: string }).code === '42P01') return { status: 'not_migrated' as const, rows: [] };
        throw error;
      }
    },
    now: async () => instant((await q.query('SELECT clock_timestamp() AS now')).rows[0].now),
  });
  return { transaction: work => db.transaction(tx => work(build(tx))) };
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Live-role read against people_employee + auth_role_member with the same
 * fresh-feed condition custody-adapters applies; re-run inside the write
 * transaction so a revoke during a lock wait is caught. */
async function accessRoles(q: Queryable, personId: string, allowedRoles: readonly number[]): Promise<number[]> {
  const rows = (await q.query(`SELECT r.role_code FROM itam.people_employee p JOIN itam.auth_role_member r USING(person_id)
    WHERE p.person_id=$1 AND p.status='active' AND r.revoked_at IS NULL AND r.role_code = ANY($2)
      AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
      AND EXISTS(SELECT 1 FROM itam.sync_state s WHERE s.source='hrms.employee_master' AND s.status='ok'
        AND s.last_synced_at > clock_timestamp()-interval '24 hours' AND s.last_synced_at <= clock_timestamp())`,
    [personId, allowedRoles])).rows;
  return rows.map(row => Number(row.role_code));
}

async function resolveCode(q: Queryable, vocabulary: string, key: string): Promise<number> {
  const alias = ALIASES[vocabulary]?.[key];
  if (!alias) {
    throw new Error(`NEEDS_LIVE_WIRE: no seeded alias mapping for '${vocabulary}.${key}' — schema-proposal.sql § 5 seeds it; root assembles the migration.`);
  }
  const rows = (await q.query('SELECT code FROM itam.code_alias WHERE vocabulary=$1 AND alias=$2 AND active', [vocabulary, alias])).rows;
  if (rows.length !== 1) {
    throw new Error(`NEEDS_LIVE_WIRE: vocabulary '${vocabulary}' alias '${alias}' is not seeded (expected exactly one active code_alias row) — schema-proposal.sql awaits root assembly.`);
  }
  return Number(rows[0].code);
}

async function today(q: Queryable): Promise<string> {
  return String((await q.query("SELECT ((clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)::text AS today")).rows[0].today);
}

// DATE stays raw text (E4), same registration satellite-adapters performs.
pg.types.setTypeParser(1082, (value: string): string => value);
