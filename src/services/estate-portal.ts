import { requestAssetOwnership } from './request-asset-ownership.js';
import type { DbHandle, Queryable } from '../db/pool.js';
import { ACCESS_ROLE } from './access-policy.js';

export class EstateRefusedError extends Error {
  constructor(name: string, readonly statusCode: 400 | 403 | 404) { super(name); this.name = name; }
}
export type EstateRecord = Readonly<Record<string, unknown>>;
export type EstatePage = Readonly<{
  items: readonly EstateRecord[]; total: number; next_cursor: string | null;
  computed_at: string; people_feed_as_of: string;
}>;
type Context = { tx: Queryable; roles: number[]; computed_at: string; people_feed_as_of: string };
type PageQuery = { limit: number; after: string | null };
type Scope = 'directory' | 'person' | 'locations' | 'summary' | 'audit' | 'sync' | 'reconciliation';
const ROLE = ACCESS_ROLE;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const utc = (column: string) => `to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
const verified = `(m.event_at IS NOT NULL AND m.origin_system_code <> 40)`;
const reportedEmployee = `(CASE WHEN s.sheet_tab = 'Printer Asset Register' THEN NULL ELSE NULLIF(btrim(s.row_payload->>16),'') END)`;

function refuse(name = 'EstateInputRefusedError', status: 400 | 403 | 404 = 400): never {
  throw new EstateRefusedError(name, status);
}
function text(value: unknown, maximum = 128): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum || /[\u0000-\u001f\u007f]/.test(value)) refuse();
  return value.trim();
}
function personId(value: unknown): string {
  const id = text(value);
  if (!/^[A-Za-z0-9][A-Za-z0-9._:@-]*$/.test(id)) refuse();
  return id;
}
function uuid(value: unknown): string { const id = text(value, 36); if (!UUID.test(id)) refuse(); return id.toLowerCase(); }
function query(input: unknown, keys: readonly string[]): Record<string, string> {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) refuse();
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!keys.includes(key) || typeof value !== 'string') refuse();
    result[key] = value;
  }
  return result;
}
function pageQuery(input: Record<string, string>, scope: string): PageQuery {
  if (input.limit !== undefined && !/^[1-9][0-9]?$|^100$/.test(input.limit)) refuse();
  let after: string | null = null;
  if (input.after !== undefined) {
    if (!/^[A-Za-z0-9_-]{1,2048}$/.test(input.after)) refuse();
    try {
      const decoded: unknown = JSON.parse(Buffer.from(input.after, 'base64url').toString('utf8'));
      if (!Array.isArray(decoded) || decoded.length !== 2 || decoded[0] !== scope || typeof decoded[1] !== 'string' || decoded[1].length > 1024) refuse();
      after = decoded[1];
    } catch { refuse(); }
  }
  return { limit: input.limit === undefined ? 25 : Number(input.limit), after };
}
function search(value: string | undefined): string | null {
  return value === undefined ? null : `%${text(value, 100).replace(/[\\%_]/g, '\\$&')}%`;
}
function optionalText(value: string | undefined, maximum = 128): string | null { return value === undefined ? null : text(value, maximum); }
function code(value: string | undefined): number | null {
  if (value === undefined) return null;
  if (!/^[1-9][0-9]{0,4}$/.test(value) || Number(value) > 32767) refuse();
  return Number(value);
}

// These predicates use the live authorization copy, never client-supplied roles.
async function read<T>(db: DbHandle, actor: string, scope: Scope, target: string | null, work: (ctx: Context) => Promise<T>): Promise<T> {
  personId(actor);
  return db.transaction(async (tx) => {
    await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const result = await tx.query(`SELECT p.status, p.date_of_exit::text,
      ${utc('clock_timestamp()')} AS computed_at, ${utc('s.last_synced_at')} AS people_feed_as_of,
      (s.status='ok' AND s.last_synced_at <= clock_timestamp()
        AND s.last_synced_at >= clock_timestamp()-interval '24 hours') AS feed_fresh,
      COALESCE((SELECT array_agg(r.role_code) FROM itam.auth_role_member r
        WHERE r.person_id=p.person_id AND r.revoked_at IS NULL),'{}'::smallint[]) AS roles,
      (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date) AS not_exited
      FROM itam.people_employee p LEFT JOIN itam.sync_state s ON s.source='hrms.employee_master'
      WHERE p.person_id=$1`, [actor]);
    const row = result.rows[0];
    if (!row || row.status !== 'active' || !row.not_exited) refuse('EstateAccessRefusedError', 403);
    if (!row.feed_fresh) refuse('EstatePeopleFeedRefusedError', 403);
    const roles = (row.roles as number[]).map(Number);
    const has = (...allowed: number[]) => allowed.some((role) => roles.includes(role));
    const org = has(ROLE.it, ROLE.security, ROLE.sysadmin);
    const allowed = scope === 'person' ? target === actor || org
      : scope === 'summary' ? org || has(ROLE.finance, ROLE.leadership)
      : scope === 'audit' ? org || has(ROLE.sysadmin)
      : scope === 'sync' ? has(ROLE.it, ROLE.sysadmin) : org;
    if (!allowed) refuse('EstateAccessRefusedError', 403);
    return work({ tx, roles, computed_at: row.computed_at, people_feed_as_of: row.people_feed_as_of });
  });
}

async function page(ctx: Context, entries: string, values: readonly unknown[], input: PageQuery, scope: string, descending = false): Promise<EstatePage> {
  const cursor = values.length + 1, limit = cursor + 1;
  const direction = descending ? 'DESC' : 'ASC', comparison = descending ? '<' : '>';
  const { rows } = await ctx.tx.query(`WITH entries AS (${entries}), page AS (
      SELECT page_key,item FROM entries WHERE ($${cursor}::text IS NULL OR page_key ${comparison} $${cursor})
      ORDER BY page_key ${direction} LIMIT $${limit})
    SELECT (SELECT count(*)::int FROM entries) AS total,
      COALESCE(jsonb_agg(jsonb_build_object('key',page_key,'item',item) ORDER BY page_key ${direction}), '[]'::jsonb) AS results FROM page`,
  [...values, input.after, input.limit + 1]);
  const result = rows[0] as { total: number; results: { key: string; item: EstateRecord }[] };
  const visible = result.results.slice(0, input.limit);
  return { items: visible.map((row) => row.item), total: result.total,
    next_cursor: result.results.length > input.limit ? Buffer.from(JSON.stringify([scope, visible.at(-1)!.key])).toString('base64url') : null,
    computed_at: ctx.computed_at, people_feed_as_of: ctx.people_feed_as_of };
}

// All supplied row links remain visible, including conflicting/repeated reports.
// Personal labels and arbitrary row_payload never enter these summaries.
function sourceLinks(asset = 'a.asset_id'): string {
  return `(SELECT COALESCE(jsonb_agg(jsonb_build_object('staging_row_id',i.staging_row_id,
    'file_digest',s.file_digest,'sheet_tab',s.sheet_tab,'sheet_row_number',s.sheet_row_number,
    'status_reported',s.status_raw,'location_reported',s.site_raw,'issue_count',jsonb_array_length(i.issues),'imported_at',${utc('i.imported_at')})
    ORDER BY s.file_digest,s.sheet_tab,s.sheet_row_number),'[]'::jsonb)
    FROM itam.asset_import_row i JOIN itam.legacy_import_staging s USING(staging_row_id) WHERE i.asset_id=${asset})`;
}
const assetFields = `'asset_id',a.asset_id,'asset_tag',a.asset_tag,'serial_number',a.serial_number,
  'asset_class_code',a.asset_class_code,'asset_class_alias',(SELECT alias FROM itam.code_alias WHERE vocabulary='asset_class' AND code=a.asset_class_code),
  'model',a.model,'active',a.active,'state_code',c.state_code,'custody_movement_id',c.as_of_movement_id,
  'custody_observed_at',${utc('m.event_at')},'custody_recorded_at',${utc('m.recorded_at')},
  'verified_custody',COALESCE(${verified},false),'source_links',${sourceLinks()}`;

export function createEstatePortal(db: DbHandle) {
  return {
    async people(input: unknown, actor: string): Promise<EstatePage> {
      const q = query(input, ['limit','after','q','status','city']);
      if (q.status !== undefined && !['active','pending','missing','exited'].includes(q.status)) refuse();
      const scope = JSON.stringify(['people',q.q ?? null,q.status ?? null,q.city ?? null]);
      const paging = pageQuery(q, scope), needle = search(q.q), city = optionalText(q.city, 120);
      return read(db, actor, 'directory', null, (ctx) => page(ctx, `SELECT p.person_id AS page_key,
        jsonb_build_object('person_id',p.person_id,'employee_id',p.hrms_employee_id,
          'name',concat_ws(' ',p.first_name,NULLIF(p.last_name,'')),'company_email',p.company_email,'status',p.status,
          'department',p.departments_hierarchy,'designation',p.designation,'city',p.office_city,
          'date_of_joining',p.date_of_joining::text,'date_of_exit',p.date_of_exit::text) AS item
        FROM itam.people_employee p WHERE ($1::text IS NULL OR concat_ws(' ',p.first_name,p.last_name,p.company_email,p.hrms_employee_id) ILIKE $1)
          AND ($2::text IS NULL OR p.status=$2) AND ($3::text IS NULL OR p.office_city=$3)`,
      [needle,q.status ?? null,city], paging, scope));
    },

    async holdings(id: unknown, input: unknown, actor: string): Promise<EstatePage & { source_assignment_match: string; software_basis: string }> {
      const person = personId(id), q = query(input, ['limit','after']);
      const scope = `holdings:${person}`, paging = pageQuery(q, scope);
      return read(db, actor, 'person', person, async (ctx) => {
        const result = await ctx.tx.query(`SELECT p.hrms_employee_id,
          (SELECT count(*) FROM itam.people_employee other WHERE other.hrms_employee_id=p.hrms_employee_id)=1 AS unique_id
          FROM itam.people_employee p WHERE p.person_id=$1`, [person]);
        const target = result.rows[0];
        if (!target) refuse('EstateNotFoundError', 404);
        const employee = target.unique_id ? target.hrms_employee_id : null;
        const reported = `EXISTS (SELECT 1 FROM itam.asset_import_row i JOIN itam.legacy_import_staging s USING(staging_row_id)
          WHERE i.asset_id=a.asset_id AND ${reportedEmployee}=$2)`;
        const response = await page(ctx, `SELECT 'asset:'||a.asset_id::text AS page_key,
          jsonb_build_object('kind','asset',${assetFields},'held_by_person',COALESCE(c.custodian_person_id=$1,false),
            'verified_custody',COALESCE(${verified} AND c.custodian_person_id=$1,false),
            'workbook_reported_assignment',${reported},'loaner_return_by',m.loaner_return_by::text) AS item
          FROM itam.asset a LEFT JOIN itam.asset_current_state c USING(asset_id)
          LEFT JOIN itam.movement m ON m.movement_id=c.as_of_movement_id
          WHERE ${requestAssetOwnership('a.asset_id', '$1')}
          UNION ALL SELECT 'seat:'||jsonb_build_array(product_id,vendor_seat_external_id)::text AS page_key,
          jsonb_build_object('kind','licence','product_id',product_id,'vendor_seat_external_id',vendor_seat_external_id,
            'assigned_at',${utc('assigned_at')},'seat_state_code',seat_state_code,
            'assignment_source_code',assignment_source_code,'last_event_id',last_event_id,'basis','licence_seat_ledger') AS item
          FROM itam.licence_seat_current WHERE person_id=$1`, [person,employee], paging, scope);
        return { ...response, source_assignment_match: target.unique_id ? 'exact_employee_id' : 'ambiguous_employee_id', software_basis: 'recorded_seats_only' };
      });
    },

    async history(id: unknown, input: unknown, actor: string): Promise<EstatePage> {
      const person = personId(id), q = query(input, ['limit','after']);
      const scope = `history:${person}`, paging = pageQuery(q, scope);
      return read(db, actor, 'person', person, async (ctx) => {
        if (!(await ctx.tx.query('SELECT person_id FROM itam.people_employee WHERE person_id=$1', [person])).rows.length) refuse('EstateNotFoundError', 404);
        return page(ctx, `SELECT ${utc('COALESCE(m.event_at,m.recorded_at)')}||'|custody|'||m.movement_id::text AS page_key,
          jsonb_build_object('kind','custody','event_id',m.movement_id,'asset_id',m.asset_id,'asset_tag',a.asset_tag,
            'event_at',${utc('m.event_at')},'recorded_at',${utc('m.recorded_at')},'action_code',m.action_code,
            'from_state_code',m.from_state_code,'to_state_code',m.to_state_code,'actor_kind_code',m.actor_kind_code,
            'actor_id',m.actor_id,'origin_system_code',m.origin_system_code,'corrects_event_id',m.corrects_movement_id) AS item
          FROM (SELECT x.*,lag(custodian_person_id) OVER (PARTITION BY asset_id ORDER BY COALESCE(event_at,recorded_at),recorded_at,movement_id) AS prior_person
            FROM itam.movement x) m JOIN itam.asset a USING(asset_id)
          WHERE m.custodian_person_id=$1 OR m.prior_person=$1
          UNION ALL SELECT ${utc('detected_at')}||'|people|'||event_id::text AS page_key,
          jsonb_build_object('kind','people','event_id',event_id,'event_type',event_type,'event_at',${utc('detected_at')}) AS item
          FROM itam.people_movement_event WHERE person_id=$1
          UNION ALL SELECT ${utc('event_at')}||'|licence|'||event_id::text AS page_key,
          jsonb_build_object('kind','licence','event_id',event_id,'product_id',product_id,'event_kind_code',event_kind_code,
            'event_at',${utc('event_at')},'recorded_at',${utc('recorded_at')},'request_id',request_id,
            'actor_kind_code',actor_kind_code,'actor_id',actor_id,'corrects_event_id',corrects_event_id) AS item
          FROM itam.licence_seat_event WHERE person_id=$1`, [person], paging, scope, true);
      });
    },

    async locations(input: unknown, actor: string): Promise<EstatePage> {
      const q = query(input, ['limit','after','q','city','active']);
      if (q.active !== undefined && !['true','false','all'].includes(q.active)) refuse();
      const scope = JSON.stringify(['locations',q.q ?? null,q.city ?? null,q.active ?? 'all']);
      const paging = pageQuery(q, scope), needle = search(q.q), city = optionalText(q.city, 120);
      const active = q.active === undefined || q.active === 'all' ? null : q.active === 'true';
      return read(db, actor, 'locations', null, (ctx) => page(ctx, `SELECT l.location_id::text AS page_key,
        jsonb_build_object('location_id',l.location_id,'name',l.name,'city',l.city,'active',l.active,
          'verified_asset_count',(SELECT count(*) FROM itam.asset_current_state c JOIN itam.asset a USING(asset_id)
            JOIN itam.movement m ON m.movement_id=c.as_of_movement_id WHERE a.active AND c.custodian_location_id=l.location_id AND ${verified}),
          'workbook_reported_rows',(SELECT count(*) FROM itam.asset_import_row i JOIN itam.legacy_import_staging s USING(staging_row_id)
            WHERE i.asset_id IS NOT NULL AND btrim(s.site_raw)=l.name)) AS item
        FROM itam.asset_location l WHERE ($1::text IS NULL OR concat_ws(' ',l.name,l.city) ILIKE $1)
          AND ($2::text IS NULL OR l.city=$2) AND ($3::boolean IS NULL OR l.active=$3)`, [needle,city,active], paging, scope));
    },

    async location(id: unknown, input: unknown, actor: string): Promise<EstateRecord> {
      const location = uuid(id); query(input, []);
      return read(db, actor, 'locations', null, async (ctx) => {
        const found = await ctx.tx.query(`SELECT location_id,name,city,active FROM itam.asset_location WHERE location_id=$1`, [location]);
        if (!found.rows.length) refuse('EstateNotFoundError', 404);
        const counts = await ctx.tx.query(`SELECT c.state_code,
          count(*) FILTER (WHERE ${verified})::int AS verified_asset_count,
          count(*) FILTER (WHERE NOT ${verified})::int AS unverified_ledger_count
          FROM itam.asset_current_state c JOIN itam.asset a USING(asset_id) JOIN itam.movement m ON m.movement_id=c.as_of_movement_id
          WHERE a.active AND c.custodian_location_id=$1 GROUP BY c.state_code ORDER BY c.state_code`, [location]);
        const reported = await ctx.tx.query(`SELECT count(*)::int AS rows,count(DISTINCT i.asset_id)::int AS assets
          FROM itam.asset_import_row i JOIN itam.legacy_import_staging s USING(staging_row_id)
          WHERE i.asset_id IS NOT NULL AND btrim(s.site_raw)=$1`, [found.rows[0].name]);
        return { ...found.rows[0], state_counts: counts.rows, workbook_reported_rows: reported.rows[0].rows,
          workbook_reported_assets: reported.rows[0].assets, computed_at: ctx.computed_at, people_feed_as_of: ctx.people_feed_as_of };
      });
    },

    async stock(id: unknown, input: unknown, actor: string): Promise<EstatePage> {
      const location = uuid(id), q = query(input, ['limit','after']);
      const scope = `stock:${location}`, paging = pageQuery(q, scope);
      return read(db, actor, 'locations', null, async (ctx) => {
        const found = await ctx.tx.query('SELECT name FROM itam.asset_location WHERE location_id=$1', [location]);
        if (!found.rows.length) refuse('EstateNotFoundError', 404);
        const reported = `EXISTS (SELECT 1 FROM itam.asset_import_row i JOIN itam.legacy_import_staging s USING(staging_row_id)
          WHERE i.asset_id=a.asset_id AND btrim(s.site_raw)=$2)`;
        return page(ctx, `SELECT a.asset_id::text AS page_key,jsonb_build_object(${assetFields},
          'recorded_at_location',COALESCE(c.custodian_location_id=$1,false),
          'verified_custody',COALESCE(${verified} AND c.custodian_location_id=$1,false),'workbook_reported_at_location',${reported}) AS item
          FROM itam.asset a LEFT JOIN itam.asset_current_state c USING(asset_id) LEFT JOIN itam.movement m ON m.movement_id=c.as_of_movement_id
          WHERE c.custodian_location_id=$1 OR ${reported}`, [location,found.rows[0].name], paging, scope);
      });
    },

    async summary(input: unknown, actor: string): Promise<EstateRecord> {
      query(input, []);
      return read(db, actor, 'summary', null, async (ctx) => {
        const assets = await ctx.tx.query(`SELECT a.asset_class_code,c.state_code,COALESCE(${verified},false) AS verified_custody,count(*)::int AS count
          FROM itam.asset a LEFT JOIN itam.asset_current_state c USING(asset_id) LEFT JOIN itam.movement m ON m.movement_id=c.as_of_movement_id
          WHERE a.active AND a.merged_into_id IS NULL AND NOT EXISTS(SELECT 1 FROM itam.procurement_provisional pp
            JOIN itam.procurement_order_line pl USING(line_id) JOIN itam.procurement_cancellation pc USING(order_id) WHERE pp.asset_id=a.asset_id)
          GROUP BY a.asset_class_code,c.state_code,COALESCE(${verified},false)
          ORDER BY a.asset_class_code,c.state_code NULLS FIRST,verified_custody`);
        const people = await ctx.tx.query('SELECT status,count(*)::int AS count FROM itam.people_employee GROUP BY status ORDER BY status');
        const requests = await ctx.tx.query(`SELECT c.request_state_code,count(*)::int AS count FROM itam.request r
          LEFT JOIN itam.request_current c USING(request_id) GROUP BY c.request_state_code ORDER BY c.request_state_code NULLS FIRST`);
        const imports = await ctx.tx.query(`SELECT count(*)::int AS source_rows,count(*) FILTER(WHERE i.asset_id IS NOT NULL)::int AS linked_rows,
          count(DISTINCT i.asset_id)::int AS linked_assets,count(*) FILTER(WHERE jsonb_array_length(i.issues)>0)::int AS flagged_rows
          FROM itam.asset_import_row i`);
        const configurations = await ctx.tx.query(`SELECT a.asset_class_code,
          COALESCE(NULLIF(btrim(a.cpu),''),'Not recorded') AS cpu,
          COALESCE(NULLIF(btrim(a.ram),''),'Not recorded') AS ram,
          COALESCE(NULLIF(btrim(a.disk),''),'Not recorded') AS disk,
          COALESCE(NULLIF(btrim(a.os),''),'Not recorded') AS os,
          count(*)::int AS count
          FROM itam.asset a
          WHERE a.active AND a.merged_into_id IS NULL
          GROUP BY a.asset_class_code,a.cpu,a.ram,a.disk,a.os
          ORDER BY a.asset_class_code,a.cpu,a.ram,a.disk,a.os`);
        const custody = await ctx.tx.query(`SELECT
          CASE WHEN c.custodian_person_id IS NOT NULL THEN 'person'
            WHEN c.custodian_location_id IS NOT NULL THEN 'location'
            ELSE 'unassigned' END AS custody_kind,
          l.name AS location_name, l.city,
          count(*)::int AS count
          FROM itam.asset a LEFT JOIN itam.asset_current_state c USING(asset_id)
          LEFT JOIN itam.asset_location l ON l.location_id=c.custodian_location_id
          WHERE a.active AND a.merged_into_id IS NULL
          GROUP BY custody_kind,l.name,l.city
          ORDER BY custody_kind,l.city,l.name`);
        const total = assets.rows.reduce((sum, row) => sum + row.count, 0);
        const observed = assets.rows.filter((row) => row.verified_custody).reduce((sum, row) => sum + row.count, 0);
        return { register_basis: 'active_registered_assets', active_registered_assets: total, verified_custody_assets: observed,
          unverified_custody_assets: total-observed, asset_breakdown: assets.rows, people_by_status: people.rows,
          requests_by_state: requests.rows, workbook_evidence: imports.rows[0],
          configuration_breakdown: configurations.rows, custody_breakdown: custody.rows,
          computed_at: ctx.computed_at, people_feed_as_of: ctx.people_feed_as_of };
      });
    },

    async audit(input: unknown, actor: string): Promise<EstatePage> {
      const q = query(input, ['limit','after','actor_person_id','action_code','entity_type_code','entity_id']);
      const filters = [q.actor_person_id === undefined ? null : personId(q.actor_person_id),code(q.action_code),code(q.entity_type_code),optionalText(q.entity_id,200)];
      const scope = JSON.stringify(['audit',...filters]), paging = pageQuery(q, scope);
      return read(db, actor, 'audit', null, (ctx) => {
        // Admin read scope includes operational audit (2026-09-09 decision).
        const adminOnly = !ctx.roles.some((role) => role === ROLE.it || role === ROLE.security || role === ROLE.sysadmin);
        return page(ctx, `SELECT ${utc('e.recorded_at')}||'|'||e.event_id::text AS page_key,
          jsonb_build_object('event_id',e.event_id,'actor_kind_code',e.actor_kind_code,'actor_person_id',e.actor_person_id,
            'actor_name',CASE WHEN p.person_id IS NULL THEN NULL ELSE concat_ws(' ',p.first_name,NULLIF(p.last_name,'')) END,
            'service_identity_code',e.service_identity_code,'service_identity_alias',si.alias,'action_code',e.action_code,'action_alias',ac.alias,
            'entity_type_code',e.entity_type_code,'entity_type_alias',et.alias,'entity_id',e.entity_id,'request_id',e.request_id,
            'event_at',${utc('e.event_at')},'recorded_at',${utc('e.recorded_at')},
            'changed_fields',(SELECT COALESCE(jsonb_agg(k ORDER BY k),'[]'::jsonb) FROM jsonb_object_keys(
              CASE WHEN jsonb_typeof(e.delta->'after')='object' THEN e.delta->'after' ELSE '{}'::jsonb END) k)) AS item
          FROM itam.audit_event e LEFT JOIN itam.people_employee p ON p.person_id=e.actor_person_id
          LEFT JOIN itam.code_alias si ON si.vocabulary='service_identity' AND si.code=e.service_identity_code
          LEFT JOIN itam.code_alias ac ON ac.vocabulary='action' AND ac.code=e.action_code
          LEFT JOIN itam.code_alias et ON et.vocabulary='entity_type' AND et.code=e.entity_type_code
          WHERE ($1::text IS NULL OR e.actor_person_id=$1) AND ($2::smallint IS NULL OR e.action_code=$2)
            AND ($3::smallint IS NULL OR e.entity_type_code=$3) AND ($4::text IS NULL OR e.entity_id=$4)
            AND (NOT $5::boolean OR (e.action_code=110 AND e.entity_type_code=20) OR (e.action_code=400 AND e.entity_type_code=400))`, [...filters,adminOnly], paging, scope, true);
      });
    },

    async sync(input: unknown, actor: string): Promise<EstatePage> {
      const q = query(input, ['limit','after']);
      const scope = 'sync', paging = pageQuery(q, scope);
      return read(db, actor, 'sync', null, (ctx) => page(ctx, `SELECT source AS page_key,
        jsonb_build_object('source',source,'last_synced_at',${utc('last_synced_at')},'status',status,
          'has_error',error IS NOT NULL,'records_synced',records_synced,
          'age_seconds',CASE WHEN last_synced_at IS NULL THEN NULL ELSE floor(extract(epoch FROM (clock_timestamp()-last_synced_at))) END,
          'maximum_age_seconds',CASE WHEN source='hrms.employee_master' THEN 86400 ELSE NULL END,
          'freshness',CASE WHEN source<>'hrms.employee_master' THEN 'unknown'
            WHEN last_synced_at IS NULL THEN 'unknown' WHEN status='ok' AND last_synced_at<=clock_timestamp()
              AND last_synced_at>=clock_timestamp()-interval '24 hours' THEN 'fresh' ELSE 'stale' END) AS item
        FROM itam.sync_state`, [], paging, scope));
    },

    async reconciliation(input: unknown, actor: string): Promise<EstatePage> {
      const q = query(input, ['limit', 'after']);
      const scope = 'reconciliation', paging = pageQuery(q, scope);
      return read(db, actor, 'reconciliation', null, (ctx) => page(ctx, `SELECT
        s.sheet_tab || ':' || lpad(s.sheet_row_number::text, 10, '0') AS page_key,
        jsonb_build_object(
          'staging_row_id', s.staging_row_id,
          'sheet_tab', s.sheet_tab,
          'sheet_row_number', s.sheet_row_number,
          'asset_id', i.asset_id,
          'asset_tag', a.asset_tag,
          'serial_number', a.serial_number,
          'vendor', CASE WHEN s.sheet_tab = 'Printer Asset Register' THEN s.row_payload->>12 ELSE s.row_payload->>11 END,
          'assigned_to', CASE WHEN s.sheet_tab = 'Printer Asset Register' THEN NULL ELSE s.row_payload->>15 END,
          'employee_id', CASE WHEN s.sheet_tab = 'Printer Asset Register' THEN NULL ELSE s.row_payload->>16 END,
          'location', s.site_raw,
          'asset_status', s.status_raw,
          'issues', i.issues,
          'source_file_digest', s.file_digest
        ) AS item
        FROM itam.legacy_import_staging s
        JOIN itam.asset_import_row i USING (staging_row_id)
        LEFT JOIN itam.asset a USING (asset_id)`, [], paging, scope));
    },
  };
}

export type EstatePortal = ReturnType<typeof createEstatePortal>;
