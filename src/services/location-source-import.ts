// C70 — the watched location sources' own ingestion path (R7, prd.md:170-171). File-fed only: a person exports
// the ServiceHub tab and names the file; the loader stamps provenance, stages the rows and records what differs from the
// location master as proposals. It never creates, renames, moves or closes a location (C70 § STOP).
import { createHash, randomUUID } from 'node:crypto';
import { open, stat } from 'node:fs/promises';
import type { DbHandle, Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { recordAuditEvent } from './audit-log.js';

export const LOCATION_SOURCES = ['occ_master_sheet', 'facilities_register'] as const;
export type LocationSource = typeof LOCATION_SOURCES[number];
export const PROPOSAL_KIND = { new_site: 6910, renamed: 6920, city_changed: 6930, not_live: 6940, absent: 6950, live_but_inactive: 6960 } as const;
export const OCC_REQUIRED_COLUMNS = ['occ_id', 'name', 'city', 'status'] as const;
export const MAX_BYTES = 5_000_000;
const MAX_ROWS = 5000, MAX_HEADER = 64, MAX_ERROR = 500;
const LIMITS = { occ_id: 128, name: 300, city: 120, status: 120 } as const;

export class LocationSourceRefused extends Error {
  constructor(message: string, readonly status = 422) { super(message); }
}
function refuse(message: string, status = 422): never { throw new LocationSourceRefused(message, status); }
/** A file defect: the only refusal that marks the source red, and the only text stored in sync_state.error.
 * Messages carry row numbers, column positions and this loader's own column names: never a cell value or a header the file supplied. */
export class LocationSourceFileRefused extends LocationSourceRefused {}
function bad(message: string): never { throw new LocationSourceFileRefused(`LocationSourceFileRefused: ${message}`); }

export type OccRow = Readonly<{ natural_id: string; name: string; city: string; status: string; raw: Readonly<Record<string, string>> }>;
export type ParsedExport = Readonly<{ content_sha256: string; rows: readonly OccRow[] }>;

/** RFC 4180: quoted fields, doubled quotes, CR/LF inside quotes. */
function csv(text: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === '"') bad(`a quote appears inside an unquoted cell on line ${out.length + 1}`);
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i += 1; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (quoted) bad('a quoted cell is never closed');
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  return out;
}
const _rawHeader = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const header = (value: string) => { const h = _rawHeader(value); return h === 'servicehub_id' ? 'occ_id' : h; };

function records(bytes: Uint8Array, fileName: string): Record<string, string>[] {
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, ''); } catch { return bad('the file is not UTF-8 text'); }
  if (fileName.toLowerCase().endsWith('.json')) {
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { return bad('the file is not valid JSON'); }
    if (!Array.isArray(parsed)) return bad('a JSON export must be an array of row objects');
    return parsed.map((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return bad(`row ${index + 1} is not an object`);
      const row: Record<string, string> = {};
      Object.entries(item).forEach(([key, value], at) => {
        const name = header(key);
        if (name.length > MAX_HEADER) return bad(`row ${index + 1} column ${at + 1} has a name longer than ${MAX_HEADER} characters`);
        if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) return bad(`row ${index + 1} column ${at + 1} is not a flat value`);
        if (Object.hasOwn(row, name)) return bad(`row ${index + 1} column ${at + 1} repeats an earlier column`);
        row[name] = value === null ? '' : String(value).trim();
      });
      return row;
    });
  }
  const [head, ...lines] = csv(text);
  if (!head) return bad('the file is empty');
  const names = head.map(header);
  if (new Set(names).size !== names.length || names.includes('')) return bad('the header row has a blank or repeated column');
  const long = names.findIndex(name => name.length > MAX_HEADER);
  if (long >= 0) return bad(`header column ${long + 1} has a name longer than ${MAX_HEADER} characters`);
  return lines.map((cells, index) => {
    if (cells.length > names.length) return bad(`row ${index + 1} has more cells than the header`);
    return Object.fromEntries(names.map((name, i) => [name, (cells[i] ?? '').trim()]));
  });
}

/** Pure: bytes in, validated ServiceHub rows and the digest of the exact bytes out. */
export function parseOccExport(bytes: Uint8Array, fileName: string): ParsedExport {
  if (!bytes.length) return bad('the file is empty');
  if (bytes.length > MAX_BYTES) return bad(`the file is larger than ${MAX_BYTES} bytes`);
  const all = records(bytes, fileName), rows: OccRow[] = [], ids = new Set<string>(), names = new Set<string>();
  if (!all.length) return bad('the file has no data rows');
  const present = new Set(all.flatMap(row => Object.keys(row)));
  const missing = OCC_REQUIRED_COLUMNS.filter(column => !present.has(column));
  if (missing.length) return bad(`required column missing: ${missing.join(', ')}`);
  all.forEach((row, index) => {
    if (Object.values(row).every(value => value === '')) return; // sheet exports carry trailing blank lines
    if (Object.values(row).some(value => value.includes('\u0000'))) return bad(`row ${index + 1} has a NUL character`);
    for (const column of OCC_REQUIRED_COLUMNS) {
      const value = row[column] ?? '';
      if (!value) return bad(`row ${index + 1} has no ${column}`);
      if (value.length > LIMITS[column] || /[\u0000-\u001f]/.test(value)) return bad(`row ${index + 1} ${column} is too long or has a control character`);
    }
    const id = row.occ_id!, name = row.name!;
    if (ids.has(id)) return bad(`row ${index + 1} repeats an occ_id`);
    if (names.has(name)) return bad(`row ${index + 1} repeats a name`);
    ids.add(id); names.add(name);
    rows.push({ natural_id: id, name, city: row.city!, status: row.status!, raw: row });
  });
  if (!rows.length) return bad('the file has no data rows');
  if (rows.length > MAX_ROWS) return bad(`the file has more than ${MAX_ROWS} rows`);
  return { content_sha256: createHash('sha256').update(bytes).digest('hex'), rows };
}

// prd.md:171 states only the site_type vocabulary (Lab, ServiceHub, Office, Hub, Unassigned). No source states the register's columns.
export const FACILITIES_MISSING_FIELDS = ['site id column', 'site name column', 'city column', 'existence or status column and its values',
  'the key that joins a facilities ServiceHub to its ServiceHub ID'] as const;
export function refuseFacilitiesRegister(): never {
  return refuse(`FacilitiesRegisterContractMissing: the facilities / cpo-db site register cannot be loaded or reconciled until its field list is supplied — ${FACILITIES_MISSING_FIELDS.join('; ')}`, 501);
}
/** The live poll is gated off by default and, when switched on, still has nothing to run: no credential or reader contract exists. */
export function refuseLiveRead(env: Readonly<Record<string, string | undefined>>): never {
  if (env.ITAM_LOCATION_SOURCE_LIVE_ENABLED !== 'true') return refuse('LocationSourceLiveReadDisabled: set ITAM_LOCATION_SOURCE_LIVE_ENABLED=true to ask for a live read', 503);
  return refuse('NEEDS_LIVE_WIRE: no Google Sheets credential or cpo-db reader contract exists; export the ServiceHub tab and load it with --file', 501);
}

/** Reads at most MAX_BYTES + 1, so an oversized file reaches the loader's own refusal instead of filling memory. */
export async function readExportFile(path: string): Promise<Uint8Array> {
  if (!(await stat(path)).isFile()) return bad('--file is not a regular file');
  const handle = await open(path, 'r');
  try {
    const buffer = Buffer.alloc(MAX_BYTES + 1); let filled = 0;
    while (filled < buffer.length) { const { bytesRead } = await handle.read(buffer, filled, buffer.length - filled, null); if (!bytesRead) break; filled += bytesRead; }
    return buffer.subarray(0, filled);
  } finally { await handle.close(); }
}

export type ImportInput = Readonly<{ source: unknown; file_name: unknown; bytes: Uint8Array }>;
export type Proposal = { kind_code: number; natural_id: string; row_id: string | null; location_id: string | null; from_value: string | null; to_value: string | null };
export type MasterLocation = Readonly<{ location_id: string; name: string; city: string; active: boolean }>;
/** The latest linked row of one ServiceHub ID anywhere on the chain before the rows being diffed. */
export type ChainLink = Readonly<{ natural_id: string; name: string; status: string; location_id: string }>;
type DiffRow = Readonly<{ row_id: string; natural_id: string; name: string; city: string; status: string; location_id?: string | null }>;

/** Pure, and the only diff: the load stores its result as of the load, every read runs it again against the master as it is now.
 * A row's stored link wins, then the chain's link for its ServiceHub ID, then an exact name no ServiceHub ID holds. */
export function diffAgainstMaster<R extends DiffRow>(rows: readonly R[], master: readonly MasterLocation[], chain: readonly ChainLink[]) {
  const byId = new Map(master.map(row => [row.location_id, row])), byName = new Map(master.map(row => [row.name.trim(), row]));
  const prior = new Map(chain.map(row => [row.natural_id, row]));
  const taken = new Set([...chain.map(row => row.location_id), ...rows.flatMap(row => row.location_id ? [row.location_id] : [])]);
  const staged: (R & { location_id: string | null })[] = [], proposals: Proposal[] = [];
  for (const row of rows) {
    const live = row.status.toLowerCase() === 'live';
    let linked = row.location_id ?? prior.get(row.natural_id)?.location_id ?? null;
    if (!linked) { const match = byName.get(row.name); if (match && !taken.has(match.location_id)) { linked = match.location_id; taken.add(linked); } }
    staged.push({ ...row, location_id: linked });
    const propose = (kind_code: number, from_value: string | null, to_value: string | null) =>
      proposals.push({ kind_code, natural_id: row.natural_id, row_id: row.row_id, location_id: linked, from_value, to_value });
    if (!linked) { if (live) propose(PROPOSAL_KIND.new_site, null, row.name); continue; } // a never-seen site that is not Live is not a location
    const held = byId.get(linked)!;
    if (held.name.trim() !== row.name) propose(PROPOSAL_KIND.renamed, held.name, row.name);
    if (held.city.trim() !== row.city) propose(PROPOSAL_KIND.city_changed, held.city, row.city);
    if (!live && held.active) propose(PROPOSAL_KIND.not_live, prior.get(row.natural_id)?.status ?? null, row.status);
    if (live && !held.active) propose(PROPOSAL_KIND.live_but_inactive, null, row.status); // the kind states the master side; no word is minted for it
  }
  const seen = new Set(rows.map(row => row.natural_id));
  for (const row of chain) if (!seen.has(row.natural_id) && byId.get(row.location_id)?.active)
    proposals.push({ kind_code: PROPOSAL_KIND.absent, natural_id: row.natural_id, row_id: null, location_id: row.location_id, from_value: row.name, to_value: null });
  proposals.sort((a, b) => a.kind_code - b.kind_code || (a.natural_id < b.natural_id ? -1 : 1));
  return { staged, proposals };
}

async function operator(q: Queryable, actor: string): Promise<void> {
  const row = (await q.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1', [actor])).rows[0];
  if (!row?.company_email) return refuse('LocationSourceAccessRefused', 403);
  let person;
  try { person = await activeEmployee(q, String(row.company_email).toLowerCase(), actor); } catch { return refuse('LocationSourceIdentityUnavailable', 403); }
  if (!person.roles.includes(10)) return refuse('LocationSourceOperatorRequired', 403);
}
const master = async (q: Queryable) => (await q.query('SELECT location_id,name,city,active FROM itam.asset_location')).rows as MasterLocation[];
const headOf = async (q: Queryable, source: string) => (await q.query(`SELECT snapshot_id,previous_snapshot_id,content_sha256 FROM itam.location_source_snapshot s WHERE source=$1
  AND NOT EXISTS(SELECT 1 FROM itam.location_source_snapshot c WHERE c.previous_snapshot_id=s.snapshot_id)`, [source])).rows[0] as
  { snapshot_id: string; previous_snapshot_id: string | null; content_sha256: string } | undefined;
// ponytail: walks the whole chain on every load and read; one file a week. Keep a per-ServiceHub-ID link table if the chain grows long.
async function chainLinks(q: Queryable, from: string | null): Promise<ChainLink[]> {
  if (!from) return [];
  return (await q.query(`WITH RECURSIVE chain AS (SELECT snapshot_id,previous_snapshot_id,0 AS depth FROM itam.location_source_snapshot WHERE snapshot_id=$1
    UNION ALL SELECT s.snapshot_id,s.previous_snapshot_id,c.depth+1 FROM itam.location_source_snapshot s JOIN chain c ON s.snapshot_id=c.previous_snapshot_id)
    SELECT DISTINCT ON (r.natural_id) r.natural_id,r.name,r.status,r.location_id FROM itam.location_source_row r JOIN chain c USING(snapshot_id)
    WHERE r.location_id IS NOT NULL ORDER BY r.natural_id,c.depth`, [from])).rows as ChainLink[];
}
/** The open set, derived now: the head snapshot's rows and the chain's links against the current location master. Nothing is written. */
async function openSet(q: Queryable, source: string) {
  const head = await headOf(q, source);
  if (!head) return [];
  const rows = (await q.query('SELECT row_id,natural_id,name,city,status,location_id FROM itam.location_source_row WHERE snapshot_id=$1', [head.snapshot_id])).rows as DiffRow[];
  return diffAgainstMaster(rows, await master(q), await chainLinks(q, head.previous_snapshot_id)).proposals
    .map(({ row_id: _row, ...proposal }) => ({ snapshot_id: head.snapshot_id, ...proposal }));
}
async function summary(q: Queryable, source: string, snapshotId: string, replay: boolean) {
  const snapshot = (await q.query(`SELECT snapshot_id,source,previous_snapshot_id,content_sha256,row_count,
    (SELECT count(*)::int FROM itam.location_source_row r WHERE r.snapshot_id=s.snapshot_id AND r.location_id IS NOT NULL) AS linked
    FROM itam.location_source_snapshot s WHERE snapshot_id=$1`, [snapshotId])).rows[0];
  const open = await openSet(q, source);
  return { ...snapshot, replay, proposals: Object.fromEntries(Object.values(PROPOSAL_KIND).map(code =>
    [code, open.filter(row => row.kind_code === code).length])) as Record<number, number> };
}

export function createLocationSourceImport(db: DbHandle) {
  return {
    async importFile(input: ImportInput, actor: string) {
      if (typeof actor !== 'string' || !actor.trim() || actor.length > 128) return refuse('LocationSourceHumanActorRequired', 403);
      const source = input.source as LocationSource;
      if (!LOCATION_SOURCES.includes(source)) return refuse('LocationSourceUnknown', 400);
      if (typeof input.file_name !== 'string' || !input.file_name.trim() || input.file_name.length > 255 || /[\u0000-\u001f/\\]/.test(input.file_name)) return refuse('LocationSourceFileNameRefused', 400);
      const fileName = input.file_name.trim();
      if (source === 'facilities_register') return refuseFacilitiesRegister();
      let parsed: ParsedExport;
      try { parsed = parseOccExport(input.bytes, fileName); } catch (error) {
        if (!(error instanceof LocationSourceFileRefused)) throw error;
        // Only an authorised operator's bad file turns the source red; the last good stamp is kept.
        // Same source lock as a good load, so a red mark never lands across one; an unregistered source refuses as the good path does.
        await db.transaction(async q => {
          await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`location-source:${source}`]);
          await operator(q, actor);
          if ((await q.query("UPDATE itam.sync_state SET status='error',error=$2 WHERE source=$1", [source, error.message.slice(0, MAX_ERROR)])).rowCount !== 1)
            return refuse('LocationSourceNotRegistered', 503);
        });
        throw error;
      }
      return db.transaction(async q => {
        await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`location-source:${source}`]);
        await operator(q, actor);
        const head = await headOf(q, source);
        const stamp = (rows: number) => q.query(`UPDATE itam.sync_state SET last_synced_at=clock_timestamp(),status='ok',error=NULL,records_synced=$2 WHERE source=$1`, [source, rows]);
        if (head?.content_sha256 === parsed.content_sha256) {
          if ((await stamp(parsed.rows.length)).rowCount !== 1) return refuse('LocationSourceNotRegistered', 503);
          return summary(q, source, head.snapshot_id, true);
        }
        const snapshotId = randomUUID();
        const { staged, proposals } = diffAgainstMaster(parsed.rows.map(row => ({ ...row, row_id: randomUUID() })), await master(q), await chainLinks(q, head?.snapshot_id ?? null));
        const at = new Date((await q.query('SELECT clock_timestamp() AS now')).rows[0].now);
        const audit = await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: actor }, 690, 690, snapshotId,
          { after: { source, content_sha256: parsed.content_sha256, file_name: fileName, row_count: staged.length,
            previous_snapshot_id: head?.snapshot_id ?? null, proposal_count: proposals.length } }, undefined, at.toISOString(), at);
        await q.query(`INSERT INTO itam.location_source_snapshot(snapshot_id,source,previous_snapshot_id,content_sha256,file_name,row_count,actor_person_id,audit_event_id,loaded_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [snapshotId, source, head?.snapshot_id ?? null, parsed.content_sha256, fileName, staged.length, actor, audit, at]);
        await q.query(`INSERT INTO itam.location_source_row(row_id,snapshot_id,natural_id,name,city,status,raw,location_id)
          SELECT row_id,$1,natural_id,name,city,status,raw,location_id FROM jsonb_to_recordset($2::jsonb)
          AS r(row_id uuid,natural_id text,name text,city text,status text,raw jsonb,location_id uuid)`, [snapshotId, JSON.stringify(staged)]);
        await q.query(`INSERT INTO itam.location_source_proposal(proposal_id,snapshot_id,row_id,kind_code,natural_id,location_id,from_value,to_value)
          SELECT gen_random_uuid(),$1,row_id,kind_code,natural_id,location_id,from_value,to_value FROM jsonb_to_recordset($2::jsonb)
          AS p(row_id uuid,kind_code smallint,natural_id text,location_id uuid,from_value text,to_value text)`, [snapshotId, JSON.stringify(proposals)]);
        if ((await stamp(staged.length)).rowCount !== 1) return refuse('LocationSourceNotRegistered', 503);
        return summary(q, source, snapshotId, false);
      });
    },
    /** The open set is derived at read time, so a master rename, closure or reopening shows at once, even when the same bytes replay. */
    async openProposals(source: unknown, actor: string) {
      if (!LOCATION_SOURCES.includes(source as LocationSource)) return refuse('LocationSourceUnknown', 400);
      return db.transaction(async q => { await operator(q, actor); return { proposals: await openSet(q, source as string) }; });
    },
  };
}
