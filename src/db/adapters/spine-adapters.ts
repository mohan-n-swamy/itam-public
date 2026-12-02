// pg adapters for the spine services: AssetRegistryDb/Tx, MovementDb, AuditDb,
// PeopleReadDb. Dumb pipes over Queryable/DbHandle — parameterised SQL only,
// no error translation (services own refusals). search_path is pinned to itam.

import type { DbHandle, Queryable } from '../pool.js';
import {
  NeedsLiveWireError,
  type AssetMovementInput,
  type AssetMovementResult,
  type AssetRegistryDb,
  type AssetListDb,
  type AssetRegistryTx,
  type AssetRow,
  type AssetWithState,
  type InsertAssetInput,
  type MergeAssetsInput,
} from '../../services/asset-registry.js';
import type { AuditDb, AuditEventInsert } from '../../services/audit-log.js';
import type {
  ApplyMovementInput,
  MovementDb,
  MovementResultRow,
} from '../../services/movement.js';
import type {
  DepartmentChangeRow,
  DepartmentHistoryDb,
  DepartmentSyncImageRow,
  MovementEventRow,
  PeopleEmployeeRow,
  PeopleReadDb,
  PersonStatus,
  SyncStateRow,
} from '../../services/people-read.js';

/** Methods that have no applied table to stand on — throw, never invent DDL. */
export const open_markers = [
  'AssetRegistryTx.reassignDependentsForMerge: NEEDS_LIVE_WIRE — no applied merge-repoint surface; movement is append-only (REVOKE UPDATE)',
  'AssetRegistryTx.recordMergeEvent: NEEDS_LIVE_WIRE — no merge event table applied',
] as const;

const ASSET_COLUMNS = `
  asset_id, serial_number, asset_tag, asset_class_code, person_issuable,
  location_bound, data_bearing, vendor_or_seller, invoice_number, po_reference,
  purchase_date, warranty_until, applecare_until, insurance_until,
  cpu, ram, disk, os, model, config_source_code, config_captured_at,
  merged_into_id, active, created_at
` as const;
const operationalAsset = `a.active AND NOT EXISTS(SELECT 1 FROM itam.procurement_provisional pp
  JOIN itam.procurement_order_line pl USING(line_id) JOIN itam.procurement_cancellation pc USING(order_id)
  WHERE pp.asset_id=a.asset_id)`;

const ASSET_WITH_STATE_SELECT = `
  SELECT
    a.asset_id,
    a.serial_number,
    a.asset_tag,
    a.asset_class_code,
    ac.alias AS asset_class_alias,
    a.person_issuable,
    a.location_bound,
    a.data_bearing,
    a.vendor_or_seller,
    a.invoice_number,
    a.po_reference,
    a.purchase_date,
    a.warranty_until,
    a.applecare_until,
    a.insurance_until,
    a.cpu,
    a.ram,
    a.disk,
    a.os,
    a.model,
    a.config_source_code,
    a.config_captured_at,
    a.merged_into_id,
    a.active,
    a.created_at,
    s.state_code,
    ca.alias AS state_alias,
    s.as_of_movement_id,
    jsonb_build_object('holder',CASE WHEN s.custodian_person_id IS NOT NULL THEN concat_ws(' ',hp.first_name,NULLIF(hp.last_name,'')) ELSE hl.name END,
      'holder_kind',CASE WHEN s.custodian_person_id IS NOT NULL THEN 'person' WHEN s.custodian_location_id IS NOT NULL THEN 'location' ELSE NULL END,
      'movement_at',m.event_at,'movement_actor',NULLIF(concat_ws(' ',mp.first_name,mp.last_name),''),
      'verified_custody',COALESCE(m.event_at IS NOT NULL AND m.origin_system_code<>40,false),
      'inspection_at',inspection.event_at,'scan_at',scan.observed_at,
      'procurement_state',(SELECT CASE WHEN EXISTS(SELECT 1 FROM itam.procurement_cancellation c WHERE c.order_id=pl.order_id) THEN 'cancelled'
        WHEN EXISTS(SELECT 1 FROM itam.procurement_receipt r WHERE r.asset_id=pp.asset_id) THEN 'received' ELSE 'pending' END
        FROM itam.procurement_provisional pp JOIN itam.procurement_order_line pl USING(line_id) WHERE pp.asset_id=a.asset_id)) AS register_facts
  FROM asset a
  LEFT JOIN asset_current_state s ON s.asset_id = a.asset_id
  LEFT JOIN movement m ON m.movement_id=s.as_of_movement_id
  LEFT JOIN people_employee hp ON hp.person_id=s.custodian_person_id
  LEFT JOIN people_employee mp ON mp.person_id=m.actor_id AND m.actor_kind_code=10
  LEFT JOIN asset_location hl ON hl.location_id=s.custodian_location_id
  LEFT JOIN LATERAL (SELECT e.event_at FROM service_event e
    WHERE e.asset_id=a.asset_id AND e.event_type_code=10 AND e.corrects_event_id IS NULL
      AND NOT EXISTS(SELECT 1 FROM service_event correction WHERE correction.corrects_event_id=e.event_id)
    ORDER BY e.event_at DESC,e.recorded_at DESC,e.event_id DESC LIMIT 1) inspection ON true
  LEFT JOIN LATERAL (SELECT o.observed_at FROM reconciliation_observation o
    WHERE o.serial_normalised=normalise_serial(a.serial_number) AND o.observation_kind='scan'
    ORDER BY o.observed_at DESC,o.recorded_at DESC,o.observation_id DESC LIMIT 1) scan ON true
  LEFT JOIN code_alias ac ON ac.vocabulary = 'asset_class' AND ac.code = a.asset_class_code AND ac.active
  LEFT JOIN code_alias ca
    ON ca.vocabulary = 'custody_state'
   AND ca.code = s.state_code
   AND ca.active
` as const;

function asDateString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    // pg decodes DATE at local midnight; UTC conversion changes the calendar
    // day east of UTC. Timestamps use the separate instant mapper below.
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  }
  return String(value);
}

function asInstantString(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value);
}

function asInstantStringOrNull(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return asInstantString(value);
}

function asUuidString(value: unknown): string {
  return String(value);
}

function asUuidStringOrNull(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return String(value);
}

function mapAssetRow(row: Record<string, unknown>): AssetRow {
  return {
    asset_id: asUuidString(row.asset_id),
    serial_number: row.serial_number === null || row.serial_number === undefined ? null : String(row.serial_number),
    asset_tag: row.asset_tag === null || row.asset_tag === undefined ? null : String(row.asset_tag),
    asset_class_code: Number(row.asset_class_code),
    person_issuable: Boolean(row.person_issuable),
    location_bound: Boolean(row.location_bound),
    data_bearing: Boolean(row.data_bearing),
    vendor_or_seller: row.vendor_or_seller === null || row.vendor_or_seller === undefined ? null : String(row.vendor_or_seller),
    invoice_number: row.invoice_number === null || row.invoice_number === undefined ? null : String(row.invoice_number),
    po_reference: row.po_reference === null || row.po_reference === undefined ? null : String(row.po_reference),
    purchase_date: asDateString(row.purchase_date),
    warranty_until: asDateString(row.warranty_until),
    applecare_until: asDateString(row.applecare_until),
    insurance_until: asDateString(row.insurance_until),
    cpu: row.cpu === null || row.cpu === undefined ? null : String(row.cpu),
    ram: row.ram === null || row.ram === undefined ? null : String(row.ram),
    disk: row.disk === null || row.disk === undefined ? null : String(row.disk),
    os: row.os === null || row.os === undefined ? null : String(row.os),
    model: row.model === null || row.model === undefined ? null : String(row.model),
    config_source_code:
      row.config_source_code === null || row.config_source_code === undefined
        ? null
        : Number(row.config_source_code),
    config_captured_at: asInstantStringOrNull(row.config_captured_at),
    merged_into_id: asUuidStringOrNull(row.merged_into_id),
    active: Boolean(row.active),
    created_at: asInstantString(row.created_at),
  };
}

function mapAssetWithState(row: Record<string, unknown>): AssetWithState {
  return {
    ...mapAssetRow(row),
    ...(row.asset_class_alias === undefined ? {} : { asset_class_alias: row.asset_class_alias === null ? null : String(row.asset_class_alias) }),
    state_code: row.state_code === null || row.state_code === undefined ? null : Number(row.state_code),
    state_alias: row.state_alias === null || row.state_alias === undefined ? null : String(row.state_alias),
    as_of_movement_id: asUuidStringOrNull(row.as_of_movement_id),
    ...(row.register_facts === undefined ? {} : { register_facts: row.register_facts as NonNullable<AssetWithState['register_facts']> }),
  };
}

function mapMovementResult(row: Record<string, unknown>): MovementResultRow {
  return {
    movement_id: asUuidString(row.movement_id),
    state_code: Number(row.state_code),
    state_alias: row.state_alias === null || row.state_alias === undefined ? null : String(row.state_alias),
    as_of_movement_id: asUuidString(row.as_of_movement_id),
  };
}

const APPLY_MOVEMENT_SQL = `
  SELECT * FROM applyMovement(
    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
    $11, $12, $13, $14, $15, $16, $17, $18
  )
`;

function applyMovementValues(
  input: Readonly<{
    asset_id: string;
    from_state_code: number | null;
    to_state_code: number;
    action_code: number;
    custodian_kind_code: number;
    custodian_person_id: string | null;
    custodian_location_id: string | null;
    actor_kind_code: number;
    actor_id: string;
    origin_system_code: number;
    movement_kind_code: number;
    event_at: Date | string | null;
    attribute_delta: unknown;
    corrects_movement_id?: string | null;
    trigger_code?: number | null;
    loaner_return_by?: string | null;
    external_id?: string | null;
    record_hash?: string | null;
  }>,
): readonly unknown[] {
  return [
    input.asset_id,
    input.from_state_code,
    input.to_state_code,
    input.action_code,
    input.custodian_kind_code,
    input.custodian_person_id,
    input.custodian_location_id,
    input.actor_kind_code,
    input.actor_id,
    input.origin_system_code,
    input.movement_kind_code,
    input.event_at,
    input.attribute_delta,
    input.corrects_movement_id ?? null,
    input.trigger_code ?? null,
    input.loaner_return_by ?? null,
    input.external_id ?? null,
    input.record_hash ?? null,
  ];
}

async function runApplyMovement(
  q: Queryable,
  input: ApplyMovementInput | AssetMovementInput,
): Promise<MovementResultRow & AssetMovementResult> {
  const result = await q.query(APPLY_MOVEMENT_SQL, applyMovementValues(input));
  const row = result.rows[0] as Record<string, unknown> | undefined;
  if (row === undefined) {
    throw new Error('applyMovement returned no row');
  }
  return mapMovementResult(row);
}

function createAssetRegistryTx(q: Queryable): AssetRegistryTx {
  return {
    async insertAsset(input: InsertAssetInput): Promise<AssetRow> {
      // normalised_serial is not a column — uniqueness is via expression index on
      // normalise_serial(serial_number); the service checks before insert.
      const result = await q.query(
        `
        INSERT INTO asset (
          serial_number, asset_tag, asset_class_code, person_issuable,
          location_bound, data_bearing, vendor_or_seller, invoice_number,
          po_reference, purchase_date, warranty_until, applecare_until,
          insurance_until, cpu, ram, disk, os, model, config_source_code,
          config_captured_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16, $17, $18, $19, $20
        )
        RETURNING ${ASSET_COLUMNS}
        `,
        [
          input.serial_number,
          input.asset_tag,
          input.asset_class_code,
          input.person_issuable,
          input.location_bound,
          input.data_bearing,
          input.vendor_or_seller,
          input.invoice_number,
          input.po_reference,
          input.purchase_date,
          input.warranty_until,
          input.applecare_until,
          input.insurance_until,
          input.cpu,
          input.ram,
          input.disk,
          input.os,
          input.model,
          input.config_source_code,
          input.config_captured_at,
        ],
      );
      return mapAssetRow(result.rows[0] as Record<string, unknown>);
    },

    async findAssetById(assetId: string): Promise<AssetWithState | null> {
      const result = await q.query(`${ASSET_WITH_STATE_SELECT} WHERE a.asset_id = $1`, [assetId]);
      const row = result.rows[0] as Record<string, unknown> | undefined;
      return row === undefined ? null : mapAssetWithState(row);
    },

    async findAssetByNormalisedSerial(normalisedSerial: string): Promise<AssetWithState | null> {
      const result = await q.query(
        `${ASSET_WITH_STATE_SELECT} WHERE normalise_serial(a.serial_number) = $1`,
        [normalisedSerial],
      );
      const row = result.rows[0] as Record<string, unknown> | undefined;
      return row === undefined ? null : mapAssetWithState(row);
    },

    async findAssetByTag(assetTag: string): Promise<AssetWithState | null> {
      const result = await q.query(`${ASSET_WITH_STATE_SELECT} WHERE a.asset_tag = $1`, [assetTag]);
      const row = result.rows[0] as Record<string, unknown> | undefined;
      return row === undefined ? null : mapAssetWithState(row);
    },

    async updateAssetIdentity(
      input: Readonly<{ asset_id: string; serial_number: string | null; asset_tag: string | null }>,
    ): Promise<AssetRow> {
      const result = await q.query(
        `
        UPDATE asset
           SET serial_number = $2,
               asset_tag = $3
         WHERE asset_id = $1
        RETURNING ${ASSET_COLUMNS}
        `,
        [input.asset_id, input.serial_number, input.asset_tag],
      );
      return mapAssetRow(result.rows[0] as Record<string, unknown>);
    },

    async reassignDependentsForMerge(_input: MergeAssetsInput): Promise<void> {
      throw new NeedsLiveWireError(
        'merge dependents re-point surface unapplied — movement is append-only; no applied merge-repoint table',
      );
    },

    async markAssetMerged(
      input: Readonly<{ losing_asset_id: string; winning_asset_id: string }>,
    ): Promise<AssetRow> {
      const result = await q.query(
        `
        UPDATE asset
           SET active = false,
               merged_into_id = $2
         WHERE asset_id = $1
        RETURNING ${ASSET_COLUMNS}
        `,
        [input.losing_asset_id, input.winning_asset_id],
      );
      return mapAssetRow(result.rows[0] as Record<string, unknown>);
    },

    async recordMergeEvent(_input: MergeAssetsInput): Promise<void> {
      throw new NeedsLiveWireError('merge event table unapplied');
    },

    async applyMovement(input: AssetMovementInput): Promise<AssetMovementResult> {
      return runApplyMovement(q, input);
    },
  };
}

export function createAssetRegistryDb(db: DbHandle): AssetRegistryDb & AssetListDb {
  return {
    async readAssetPage(query) {
      const values = <T,>(value: T | readonly T[] | undefined): readonly T[] | null =>
        value === undefined ? null : Array.isArray(value) ? value : [value as T];
      const result = await db.query(`${ASSET_WITH_STATE_SELECT}
        WHERE ${operationalAsset}
          AND ($1::uuid IS NULL OR a.asset_id > $1::uuid)
          AND ($2::smallint[] IS NULL OR a.asset_class_code = ANY($2::smallint[]))
          AND ($3::smallint[] IS NULL OR s.state_code = ANY($3::smallint[]))
          AND ($5::text IS NULL OR position(lower($5) IN lower(concat_ws(' ',a.serial_number,a.asset_tag,a.model,a.po_reference,a.vendor_or_seller,hp.first_name,hp.last_name,hp.company_email,hl.name,hl.city))) > 0)
          AND ($6::text[] IS NULL OR COALESCE(extract(year FROM a.purchase_date)::text,'unknown')=ANY($6::text[]))
          AND ($7::text[] IS NULL OR (CASE WHEN a.config_captured_at IS NOT NULL THEN 'recorded' ELSE 'missing' END)=ANY($7::text[]))
          AND ($8::text[] IS NULL OR CASE WHEN s.custodian_person_id IS NOT NULL THEN 'person' WHEN s.custodian_location_id IS NOT NULL THEN 'location' ELSE 'unrecorded' END=ANY($8::text[]))
          AND ($9::text[] IS NULL OR (CASE WHEN inspection.event_at IS NOT NULL THEN 'recorded' ELSE 'missing' END)=ANY($9::text[]))
          AND ($10::text[] IS NULL OR (CASE WHEN scan.observed_at IS NOT NULL THEN 'recorded' ELSE 'missing' END)=ANY($10::text[]))
          AND ($11::boolean[] IS NULL OR COALESCE(m.event_at IS NOT NULL AND m.origin_system_code<>40,false)=ANY($11::boolean[]))
          AND ($12::uuid IS NULL OR s.custodian_location_id=$12)
          AND ($13::boolean[] IS NULL OR (s.state_code IS NULL)=ANY($13::boolean[]))
        ORDER BY a.asset_id ASC LIMIT $4`,
        [query.after ?? null, values(query.asset_class_code), values(query.state_code), query.limit + 1, query.q ?? null,
          values(query.purchase_year), values(query.configuration), values(query.holder_kind), values(query.inspection),
          values(query.scan), values(query.verified_custody), query.location_id ?? null, values(query.custody_state_missing)]);
      return result.rows.map(mapAssetWithState);
    },
    async readAssetFilters() {
      const result = await db.query(`WITH available AS (SELECT a.* FROM asset a WHERE ${operationalAsset}), choices AS (
        SELECT DISTINCT 'custody' AS id,'Custody state' AS label,'state_code:'||s.state_code::text AS value,
          COALESCE(ca.alias,lpad(s.state_code::text,4,'0')) AS option_label
          FROM available a JOIN asset_current_state s USING(asset_id)
          LEFT JOIN code_alias ca ON ca.vocabulary='custody_state' AND ca.code=s.state_code AND ca.active WHERE a.active
        UNION SELECT DISTINCT 'spec','Specification','asset_class_code:'||a.asset_class_code::text,
          COALESCE(ca.alias,'Class '||a.asset_class_code::text) FROM available a
          LEFT JOIN code_alias ca ON ca.vocabulary='asset_class' AND ca.code=a.asset_class_code AND ca.active WHERE a.active
        UNION SELECT DISTINCT 'age','Purchase year','purchase_year:'||COALESCE(extract(year FROM purchase_date)::text,'unknown'),
          COALESCE(extract(year FROM purchase_date)::text,'Purchase date unrecorded') FROM available)
        SELECT id,label,jsonb_agg(jsonb_build_object('value',value,'label',option_label) ORDER BY value) AS options
          FROM choices GROUP BY id,label ORDER BY id`);
      return result.rows;
    },
    transaction<T>(fn: (tx: AssetRegistryTx) => Promise<T>): Promise<T> {
      return db.transaction(async (q: Queryable) => fn(createAssetRegistryTx(q)));
    },
  };
}

export function createMovementDb(q: Queryable): MovementDb {
  return {
    async applyMovement(input: ApplyMovementInput): Promise<MovementResultRow> {
      return runApplyMovement(q, input);
    },
  };
}

export function createAuditDb(q: Queryable): AuditDb {
  return {
    async insertAuditEvent(row: AuditEventInsert): Promise<void> {
      // Service-supplied IDs let an operation retain its exact audit receipt.
      // Existing direct insert callers may still request a database-generated ID.
      //
      // The insert rides whatever transaction `q` already holds: recordAuditEvent
      // is called inside the caller's open domain-write transaction, and
      // "if the audit insert fails, the domain write does not commit"
      // (24-svc-watchers.md). Nothing here opens or commits one.
      await q.query(
        'INSERT INTO audit_event ' +
          '(event_id, actor_kind_code, actor_person_id, service_identity_code, ' +
          'action_code, entity_type_code, entity_id, event_at, recorded_at, request_id, delta, intake_confirmation_key) ' +
          'VALUES (COALESCE($11::uuid, gen_random_uuid()), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $12)',
        [
          row.actor_kind_code,
          row.actor_person_id,
          row.service_identity_code,
          row.action_code,
          row.entity_type_code,
          row.entity_id,
          row.event_at,
          row.recorded_at,
          row.request_id,
          row.delta,
          row.event_id ?? null,
          row.intake_confirmation_key ?? null,
        ],
      );
    },

    async lookupServiceIdentityCode(alias: string): Promise<number | null> {
      // Seeded by M02 as code_alias vocabulary 'service_identity' (alias → code).
      const result = await q.query(
        `
        SELECT code
          FROM code_alias
         WHERE vocabulary = 'service_identity'
           AND alias = $1
           AND active
        `,
        [alias],
      );
      const row = result.rows[0] as { code: number | string } | undefined;
      return row === undefined ? null : Number(row.code);
    },
  };
}

function mapPeopleEmployee(row: Record<string, unknown>): PeopleEmployeeRow {
  return {
    person_id: String(row.person_id),
    first_name: String(row.first_name),
    last_name: row.last_name == null ? null : String(row.last_name),
    company_email:
      row.company_email === null || row.company_email === undefined ? null : String(row.company_email),
    status: row.status as PersonStatus,
    date_of_joining: asDateString(row.date_of_joining),
    date_of_exit: asDateString(row.date_of_exit),
    departments_hierarchy:
      row.departments_hierarchy === null || row.departments_hierarchy === undefined
        ? null
        : String(row.departments_hierarchy),
    sub_function:
      row.sub_function === null || row.sub_function === undefined ? null : String(row.sub_function),
    designation:
      row.designation === null || row.designation === undefined ? null : String(row.designation),
    office_city:
      row.office_city === null || row.office_city === undefined ? null : String(row.office_city),
    office_state:
      row.office_state === null || row.office_state === undefined ? null : String(row.office_state),
  };
}

function mapSyncState(row: Record<string, unknown>): SyncStateRow {
  const last = row.last_synced_at;
  return {
    source: String(row.source),
    last_synced_at:
      last === null || last === undefined
        ? null
        : last instanceof Date
          ? last
          : new Date(String(last)),
    status: row.status === null || row.status === undefined ? null : String(row.status),
    error: row.error === null || row.error === undefined ? null : String(row.error),
    records_synced:
      row.records_synced === null || row.records_synced === undefined
        ? null
        : Number(row.records_synced),
  };
}

function mapMovementEvent(row: Record<string, unknown>): MovementEventRow {
  const detected = row.detected_at;
  const payload = row.payload;
  return {
    event_id: String(row.event_id),
    person_id: String(row.person_id),
    event_type: row.event_type as MovementEventRow['event_type'],
    payload:
      payload !== null && typeof payload === 'object' && !Array.isArray(payload)
        ? (payload as Readonly<Record<string, unknown>>)
        : {},
    detected_at:
      detected instanceof Date ? detected : new Date(String(detected)),
  };
}

export function createPeopleReadDb(q: Queryable): PeopleReadDb {
  return {
    async getPersonEmployee(person_id: string): Promise<PeopleEmployeeRow | null> {
      const result = await q.query(
        `
        SELECT
          person_id, first_name, last_name, company_email, status,
          date_of_joining, date_of_exit, departments_hierarchy, sub_function,
          designation, office_city, office_state
          FROM people_employee
         WHERE person_id = $1
        `,
        [person_id],
      );
      const row = result.rows[0] as Record<string, unknown> | undefined;
      return row === undefined ? null : mapPeopleEmployee(row);
    },

    async gethrmsSyncState(): Promise<SyncStateRow | null> {
      const result = await q.query(
        `
        SELECT source, last_synced_at, status, error, records_synced
          FROM sync_state
         WHERE source = $1
        `,
        ['hrms.employee_master'],
      );
      const row = result.rows[0] as Record<string, unknown> | undefined;
      return row === undefined ? null : mapSyncState(row);
    },

    async getMovementEvent(event_id: string): Promise<MovementEventRow | null> {
      const result = await q.query(
        `
        SELECT event_id, person_id, event_type, payload, detected_at
          FROM people_movement_event
         WHERE event_id = $1
        `,
        [event_id],
      );
      const row = result.rows[0] as Record<string, unknown> | undefined;
      return row === undefined ? null : mapMovementEvent(row);
    },
  };
}

/** Reads behind people-read.ts departmentAsAt. Day bucketing happens in SQL so no
 * instant passes through a JS Date on its way to a date comparison. */
export function createDepartmentHistoryDb(q: Queryable): DepartmentHistoryDb {
  const people = createPeopleReadDb(q);
  return {
    getPersonEmployee: people.getPersonEmployee,
    gethrmsSyncState: people.gethrmsSyncState,
    async getFirstSyncSnapshotIndiaDate(person_id: string): Promise<string | null> {
      const result = await q.query(
        `SELECT (min(event_at) AT TIME ZONE 'Asia/Kolkata')::date::text AS india_date
           FROM audit_event
          WHERE entity_type_code = 10 AND entity_id = $1 AND action_code = 100
            AND actor_kind_code = 20 AND service_identity_code = 10`,
        [person_id],
      );
      const value = (result.rows[0] as Record<string, unknown> | undefined)?.india_date;
      return value === null || value === undefined ? null : String(value);
    },
    async getLatestSyncImageAtOrBefore(person_id: string, india_date: string): Promise<DepartmentSyncImageRow | null> {
      const result = await q.query(
        `SELECT event_id::text AS audit_event_id, delta->'after' ? 'departments_hierarchy' AS has_department,
                delta->'after'->>'departments_hierarchy' AS department
           FROM audit_event
          WHERE entity_type_code = 10 AND entity_id = $1 AND action_code = 100
            AND actor_kind_code = 20 AND service_identity_code = 10
            AND (event_at AT TIME ZONE 'Asia/Kolkata')::date <= $2::date
          ORDER BY event_at DESC, recorded_at DESC, event_id DESC LIMIT 1`,
        [person_id, india_date],
      );
      const row = result.rows[0] as Record<string, unknown> | undefined;
      if (!row) return null;
      return { audit_event_id: String(row.audit_event_id), has_department: row.has_department === true,
        department: row.department === null || row.department === undefined ? null : String(row.department) };
    },
    async getDepartmentChanges(person_id: string): Promise<readonly DepartmentChangeRow[]> {
      const result = await q.query(
        `SELECT event_id::text AS event_id, payload,
                (detected_at AT TIME ZONE 'Asia/Kolkata')::date::text AS india_date
           FROM people_movement_event
          WHERE person_id = $1 AND event_type = 'dept_change'
          ORDER BY detected_at ASC, event_id ASC`,
        [person_id],
      );
      return result.rows.map((raw) => {
        const row = raw as Record<string, unknown>;
        const payload = row.payload;
        return {
          event_id: String(row.event_id),
          india_date: String(row.india_date),
          payload: payload !== null && typeof payload === 'object' && !Array.isArray(payload) ? payload as Readonly<Record<string, unknown>> : {},
        };
      });
    },
  };
}

/** Complete append-only history: corrections and unknown imported dates remain visible. */
export async function readAssetMovements(db: Queryable, assetId: string): Promise<readonly Record<string, unknown>[]> {
  const result = await db.query(`SELECT movement_id, asset_id, from_state_code, to_state_code,
    action_code, custodian_kind_code, custodian_person_id, custodian_location_id,
    actor_kind_code, actor_id, origin_system_code, movement_kind_code, event_at, recorded_at,
    corrects_movement_id, attribute_delta, loaner_return_by::text AS loaner_return_by, trigger_code
    FROM itam.movement WHERE asset_id = $1 ORDER BY event_at ASC NULLS LAST, movement_id ASC`, [assetId]);
  return result.rows;
}
