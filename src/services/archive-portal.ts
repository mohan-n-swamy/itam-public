// archive-portal — the S31 read-only surface: historical inactive, disposed
// and merged domain records with their immutable evidence. Strictly zero-write
// (SCREEN-LIST.md § 3b row S31: "nothing. Strictly zero-write"). It never
// deletes, never mutates source history, and never marks an unobserved record
// disposed — it reports the archive signals the applied schema actually
// carries and states the rest as omissions.
//
// Applied archive signals (verified against migrations/):
//   - itam.asset.merged_into_id IS NOT NULL  — a merged duplicate (M04; the
//     merge write is asset-registry's mergeAssets, audited).
//   - itam.asset.active = false              — retired/inactive asset rows
//     (M04 default true; the retirement writers are the owning services').
//   - itam.people_employee.status = 'exited' — HR-feed-driven leaver rows
//     (S28: HR-origin archive is feed-driven).
// The universal record_status_code 50/60/70 archive model (SCREEN-LIST.md
// pass 2) has NO applied column in this build; every response carries
// coverage.omitted_entity_kinds naming what that leaves out (requests, seats,
// contracts, vendors, SKUs, locations) rather than implying full coverage.
//
// Evidence is immutable by construction: movement history reads the
// append-only itam.movement table (M04 movement_no_update trigger) and import
// provenance reads legacy staging rows; this service issues no INSERT/UPDATE/
// DELETE at all.

import type { DbHandle, Queryable } from '../db/pool.js';
import { ACCESS_ROLE } from './access-policy.js';

export class ArchiveRefusedError extends Error {
  constructor(name: string, readonly statusCode: 400 | 403 | 404) {
    super(name);
    this.name = name;
  }
}

function refuse(name = 'ArchiveInputRefusedError', status: 400 | 403 | 404 = 400): never {
  throw new ArchiveRefusedError(name, status);
}
function text(value: unknown, maximum = 200): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum || /[\u0000-\u001f\u007f]/.test(value)) refuse();
  return value.trim();
}
function optionalDate(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const date = text(value, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) refuse();
  return date;
}

const OMITTED_ENTITY_KINDS: readonly string[] = [
  'request (terminal-to-archived cadence is S36/NEEDS_LIVE_WIRE; no applied archive column)',
  'licence seat (no applied archive signal)',
  'contract and entitlement (no applied archive column)',
  'vendor (no applied archive column)',
  'catalog SKU (retirement is active=false on catalog_sku; read via the catalogue surface, not archived here)',
  'location (closure archival is S30/S36; no applied archive column read here)',
  'purged records (record_status_code 70 has no applied column; no tombstone table exists in this build)',
];

const ARCHIVE_READERS: readonly number[] = [
  ACCESS_ROLE.it,
  ACCESS_ROLE.finance,
  ACCESS_ROLE.security,
  ACCESS_ROLE.leadership,
  ACCESS_ROLE.sysadmin,
];

const utc = (column: string) => `to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

type Context = Readonly<{ tx: Queryable; computed_at: string; people_feed_as_of: string }>;

async function read<T>(db: DbHandle, actor: string, work: (ctx: Context) => Promise<T>): Promise<T> {
  text(actor);
  return db.transaction(async (tx: Queryable) => {
    await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const result = await tx.query(
      `SELECT p.status, (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date) AS not_exited,
        (s.status='ok' AND s.last_synced_at <= clock_timestamp()
          AND s.last_synced_at >= clock_timestamp()-interval '24 hours') AS feed_fresh,
        to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS computed_at,
        to_char(s.last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS people_feed_as_of,
        COALESCE((SELECT array_agg(r.role_code) FROM itam.auth_role_member r
          WHERE r.person_id=p.person_id AND r.revoked_at IS NULL),'{}'::smallint[]) AS roles
      FROM itam.people_employee p LEFT JOIN itam.sync_state s ON s.source='hrms.employee_master'
      WHERE p.person_id=$1`,
      [actor],
    );
    const row = result.rows[0];
    if (!row || row.status !== 'active' || !row.not_exited) refuse('ArchiveAccessRefusedError', 403);
    if (!row.feed_fresh) refuse('ArchivePeopleFeedRefusedError', 403);
    if (!(row.roles as number[]).some((role) => ARCHIVE_READERS.includes(Number(role)))) {
      refuse('ArchiveAccessRefusedError', 403);
    }
    return work({ tx, computed_at: row.computed_at, people_feed_as_of: row.people_feed_as_of });
  });
}

export type ArchiveEntry = Readonly<Record<string, unknown>>;
export type ArchivePage = Readonly<{
  items: readonly ArchiveEntry[];
  total: number;
  next_cursor: string | null;
  computed_at: string;
  people_feed_as_of: string;
  coverage: Readonly<{ basis: string; omitted_entity_kinds: readonly string[] }>;
}>;

const COVERAGE = {
  basis: 'applied schema archive signals only: asset merged_into_id, asset active=false, people_employee exited. ' +
    'Archive TIME is sourced only where the schema carries it: people report date_of_exit; assets have no applied ' +
    'archive timestamp (the merge event table is unapplied — NEEDS_LIVE_WIRE), so asset signal times are null and ' +
    'date filters match only sourced signals.',
  omitted_entity_kinds: OMITTED_ENTITY_KINDS,
} as const;

function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const guarded = /^[=+\-@]/.test(raw) || /[\u0000-\u001f]/.test(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

export function renderArchiveCsv(entries: readonly ArchiveEntry[]): string {
  const lines = [
    '# basis=' + COVERAGE.basis,
    'kind,id,reference,disposition,model_or_title,location_or_city,archived_signal_at',
  ];
  for (const entry of entries) {
    lines.push(
      [
        csvCell(entry.kind),
        csvCell(entry.id),
        csvCell(entry.reference),
        csvCell(entry.disposition),
        csvCell(entry.model_or_title),
        csvCell(entry.location_or_city),
        csvCell(entry.archived_signal_at),
      ].join(','),
    );
  }
  return lines.join('\n') + '\n';
}

const LIST_SQL = `
  SELECT * FROM (
    SELECT 'asset' AS kind, a.asset_id::text AS id,
      COALESCE(a.asset_tag, a.serial_number, a.asset_id::text) AS reference,
      CASE WHEN a.merged_into_id IS NOT NULL THEN 'merged' ELSE 'inactive' END AS disposition,
      a.model AS model_or_title, l.city AS location_or_city, NULL::timestamptz AS signal_at,
      a.merged_into_id::text AS merged_into_id, a.active AS active,
      (SELECT alias FROM itam.code_alias WHERE vocabulary='asset_class' AND code=a.asset_class_code) AS asset_class_alias
    FROM itam.asset a
      LEFT JOIN itam.asset_current_state c USING(asset_id)
      LEFT JOIN itam.asset_location l ON l.location_id = c.custodian_location_id
    WHERE a.merged_into_id IS NOT NULL OR NOT a.active
    UNION ALL
    SELECT 'person', p.person_id, COALESCE(p.company_email, p.person_id),
      'exited', concat_ws(' ', p.first_name, NULLIF(p.last_name,'')), p.office_city,
      p.date_of_exit::text::timestamptz, NULL, NULL, NULL
    FROM itam.people_employee p
    WHERE p.status = 'exited'
  ) entries
  WHERE ($1::text IS NULL OR kind = $1)
    AND ($2::text IS NULL OR disposition = $2)
    AND ($3::date IS NULL OR (signal_at IS NOT NULL AND signal_at >= $3))
    AND ($4::date IS NULL OR (signal_at IS NOT NULL AND signal_at < $4 + 1))
    AND ($5::text IS NULL OR location_or_city = $5)
    AND ($6::text IS NULL OR concat_ws(' ', reference, model_or_title) ILIKE $6)
    AND ($7::text IS NULL OR id < $7)
  ORDER BY id DESC
  LIMIT $8`;

function parseListInput(input: unknown) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) refuse();
  const q = input as Record<string, unknown>;
  for (const key of Object.keys(q)) {
    if (!['kind', 'disposition', 'from', 'to', 'city', 'q', 'limit', 'after'].includes(key)) refuse();
  }
  const kind = q.kind === undefined ? null : text(q.kind, 10);
  if (kind !== null && !['asset', 'person'].includes(kind)) refuse();
  const disposition = q.disposition === undefined ? null : text(q.disposition, 20);
  if (disposition !== null && !['merged', 'inactive', 'exited'].includes(disposition)) refuse();
  const from = optionalDate(q.from);
  const to = optionalDate(q.to);
  if (from && to && from > to) refuse();
  const city = q.city === undefined ? null : text(q.city, 120);
  const needle = q.q === undefined ? null : `%${text(q.q, 100).replace(/[\\%_]/g, '\\$&')}%`;
  let limit = 25;
  if (q.limit !== undefined) {
    const raw = text(q.limit, 3);
    if (!/^[1-9][0-9]{0,2}$/.test(raw) || Number(raw) > 100) refuse();
    limit = Number(raw);
  }
  let after: { id: string } | null = null;
  if (q.after !== undefined) {
    try {
      const decoded: unknown = JSON.parse(Buffer.from(text(q.after, 2048), 'base64url').toString('utf8'));
      if (!Array.isArray(decoded) || decoded.length !== 2 || decoded[0] !== 'archive') refuse();
      after = { id: text(decoded[1], 64) };
    } catch (error) {
      if (error instanceof ArchiveRefusedError) throw error;
      refuse();
    }
  }
  return { kind, disposition, from, to, city, needle, limit, after };
}

function mapEntry(r: Record<string, unknown>): ArchiveEntry {
  return {
    kind: r.kind,
    id: r.id,
    reference: r.reference,
    disposition: r.disposition,
    model_or_title: r.model_or_title,
    location_or_city: r.location_or_city,
    archived_signal_at:
      r.signal_at === null || r.signal_at === undefined
        ? null
        : r.signal_at instanceof Date
          ? r.signal_at.toISOString()
          : String(r.signal_at),
    merged_into_id: r.merged_into_id ?? null,
    asset_class_alias: r.asset_class_alias ?? null,
  };
}

const EXPORT_CAP = 5000;

export function createArchivePortal(db: DbHandle) {
  type ParsedList = ReturnType<typeof parseListInput>;

  async function listPageTx(ctx: Context, q: ParsedList, cap?: number): Promise<ArchivePage> {
    const limit = cap === undefined ? q.limit : Math.min(q.limit, cap);
    const res = await ctx.tx.query(LIST_SQL, [
      q.kind, q.disposition, q.from, q.to, q.city, q.needle,
      q.after?.id ?? null, limit + 1,
    ]);
    const visible = res.rows.slice(0, limit);
    const last = visible.at(-1);
    return {
      items: visible.map(mapEntry),
      total: visible.length,
      next_cursor:
        res.rows.length > limit && last
          ? Buffer.from(JSON.stringify(['archive', last.id])).toString('base64url')
          : null,
      computed_at: ctx.computed_at,
      people_feed_as_of: ctx.people_feed_as_of,
      coverage: COVERAGE,
    };
  }

  return {
    list: (input: unknown, actor: string, cap?: number) => {
      const q = parseListInput(input);
      return read(db, actor, (ctx) => listPageTx(ctx, q, cap));
    },

    async detail(kind: unknown, id: unknown, actor: string) {
      const k = text(kind, 10);
      if (!['asset', 'person'].includes(k)) refuse();
      const recordId = text(id, 64);
      return read(db, actor, async (ctx) => {
        if (k === 'asset') {
          const found = await ctx.tx.query(
            `SELECT a.asset_id::text, a.asset_tag, a.serial_number, a.model, a.active, a.merged_into_id::text,
              ${utc('a.created_at')} AS created_at,
              (SELECT alias FROM itam.code_alias WHERE vocabulary='asset_class' AND code=a.asset_class_code) AS asset_class_alias
             FROM itam.asset a WHERE a.asset_id::text = $1`,
            [recordId],
          );
          if (found.rows.length !== 1) refuse('ArchiveNotFoundError', 404);
          const asset = found.rows[0];
          if (asset.merged_into_id === null && asset.active !== false) {
            refuse('ArchiveNotFoundError', 404); // a live record is not an archive entry
          }
          // Immutable evidence: the append-only movement history and the
          // legacy import provenance rows, exactly as recorded.
          const movements = await ctx.tx.query(
            `SELECT m.movement_id::text, m.from_state_code, m.to_state_code, m.action_code, m.movement_kind_code,
              m.actor_kind_code, m.actor_id, m.origin_system_code, ${utc('m.event_at')} AS event_at,
              ${utc('m.recorded_at')} AS recorded_at, m.corrects_movement_id::text
             FROM itam.movement m WHERE m.asset_id = $1
             ORDER BY COALESCE(m.event_at, m.recorded_at) ASC, m.recorded_at ASC, m.movement_id ASC`,
            [recordId],
          );
          const sources = await ctx.tx.query(
            `SELECT s.file_digest, s.sheet_tab, s.sheet_row_number, s.status_raw, s.site_raw, ${utc('i.imported_at')} AS imported_at
             FROM itam.asset_import_row i JOIN itam.legacy_import_staging s USING(staging_row_id)
             WHERE i.asset_id = $1 ORDER BY s.file_digest, s.sheet_tab, s.sheet_row_number`,
            [recordId],
          );
          return {
            entry: { ...asset, kind: 'asset', disposition: asset.merged_into_id !== null ? 'merged' : 'inactive' },
            history: movements.rows,
            source_links: sources.rows,
            history_basis: 'append-only itam.movement (M04 movement_no_update); rows are never edited or deleted',
            computed_at: ctx.computed_at,
            people_feed_as_of: ctx.people_feed_as_of,
            coverage: COVERAGE,
          };
        }
        const person = await ctx.tx.query(
          `SELECT p.person_id, p.hrms_employee_id, concat_ws(' ', p.first_name, NULLIF(p.last_name,'')) AS name,
            p.company_email, p.status, p.departments_hierarchy, p.designation, p.office_city,
            p.date_of_joining::text, p.date_of_exit::text
           FROM itam.people_employee p WHERE p.person_id = $1 AND p.status = 'exited'`,
          [recordId],
        );
        if (person.rows.length !== 1) refuse('ArchiveNotFoundError', 404);
        const events = await ctx.tx.query(
          `SELECT event_id::text, event_type, ${utc('detected_at')} AS detected_at
           FROM itam.people_movement_event WHERE person_id = $1 ORDER BY detected_at ASC, event_id ASC`,
          [recordId],
        );
        return {
          entry: { ...person.rows[0], kind: 'person', disposition: 'exited' },
          history: events.rows,
          source_links: [],
          history_basis: 'hrms feed events (people_movement_event), append-only',
          computed_at: ctx.computed_at,
          people_feed_as_of: ctx.people_feed_as_of,
          coverage: COVERAGE,
        };
      });
    },

    /** Cohort export for audit (S31: "cohort export as CSV for audit").
     * One snapshot: the whole export pages inside a single REPEATABLE READ
     * transaction, so no two pages can disagree. Over 5000 rows the export
     * refuses — it is never silently truncated; narrow the filters. */
    async exportCsv(input: unknown, actor: string): Promise<string> {
      const q = parseListInput(input);
      return read(db, actor, async (ctx) => {
        const items: ArchiveEntry[] = [];
        let after: string | null = null;
        for (let guard = 0; guard < 50; guard += 1) {
          const page = await listPageTx(ctx, { ...q, limit: 100, after: after === null ? null : { id: after } }, 100);
          items.push(...page.items);
          if (page.next_cursor === null) return renderArchiveCsv(items);
          if (items.length >= EXPORT_CAP) break;
          const decoded: unknown = JSON.parse(Buffer.from(page.next_cursor, 'base64url').toString('utf8'));
          after = (decoded as [string, string])[1];
        }
        return refuse(
          'ArchiveExportOversizeError',
          400,
        );
      });
    },
  };
}

export type ArchivePortal = ReturnType<typeof createArchivePortal>;
