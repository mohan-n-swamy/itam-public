import type { DbHandle, Queryable } from '../db/pool.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { createCatalogWriteAdapter } from '../db/adapters/catalog-adapters.js';
import { recordAuditEvent } from './audit-log.js';
import { parseIndiaDate, indiaDateFromInstant } from '../shared/india-time.js';

export class CatalogRefusedError extends Error {
  constructor(name: string, readonly statusCode = 409) { super(name); this.name = name; }
}
type Row = Record<string, any>;
type Command = { operation: string; idempotency_key: string; [key: string]: any };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function refuse(name = 'CatalogInputRefused', status = 400): never { throw new CatalogRefusedError(name, status); }
function object(value: unknown, keys: readonly string[]): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) refuse();
  const r = value as Row;
  if (Object.keys(r).length !== keys.length || keys.some(k => !Object.hasOwn(r, k))) refuse();
  return r;
}
function text(value: unknown, max = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) refuse();
  return value.trim();
}
function uuid(value: unknown): string { const v = text(value, 36); if (!UUID.test(v)) refuse(); return v.toLowerCase(); }
function integer(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) refuse(); return value;
}
function skuCode(value: unknown): number {
  const n = integer(value, 1, 4); if (![1, 2, 3, 4].includes(n)) refuse(); return n;
}
function boolOrNull(value: unknown): boolean | null {
  if (value === null) return null; if (typeof value !== 'boolean') refuse(); return value;
}
function gbOrNull(value: unknown): number | null {
  if (value === null) return null; return integer(value, 1, 32767);
}
function day(value: unknown): string { const v = text(value, 10); try { parseIndiaDate(v); } catch { refuse(); } return v; }
const instant = (v: Date | string): string => new Date(v).toISOString();
function grant(error: unknown): never {
  const pg = error as { code?: string };
  if (pg.code === '42501') refuse('CatalogGrantUnavailable', 503);
  throw error;
}

/** Exact payloads. Published unit prices stay null (N37). Role class stays null (N5). Proposed→Current is refused (N101). */
export function parseCatalogCommand(input: unknown): Command {
  const op = input && typeof input === 'object' ? (input as Row).operation : null;
  const extra: Record<string, readonly string[]> = {
    sku_retire: ['sku_code', 'reason'],
    sku_version: ['sku_code', 'sku_alias', 'effective_from', 'unit_price_paise'],
    sku_upgradeability: ['sku_code', 'effective_from', 'memory_upgradeable', 'max_memory_gb', 'storage_upgradeable', 'max_storage_gb'],
    grade_rule: ['resolved_sku_code', 'grade_code', 'role_class', 'resolution_reason_code', 'effective_from'],
    sku_authorise: ['sku_code'],
  };
  if (typeof op !== 'string' || !Object.hasOwn(extra, op)) refuse();
  const r = object(input, ['operation', 'idempotency_key', ...extra[op]!]);
  const c: Command = { operation: op, idempotency_key: uuid(r.idempotency_key) };
  if (op === 'sku_authorise') { c.sku_code = skuCode(r.sku_code); refuse('CatalogAuthorisationUnavailable', 422); }
  if (op === 'sku_retire') { c.sku_code = skuCode(r.sku_code); c.reason = text(r.reason, 2000); }
  else if (op === 'sku_version') {
    c.sku_code = skuCode(r.sku_code); c.sku_alias = text(r.sku_alias, 200); c.effective_from = day(r.effective_from);
    if (r.unit_price_paise !== null) refuse('CatalogPriceSourceUnavailable', 422); c.unit_price_paise = null;
  } else if (op === 'sku_upgradeability') {
    c.sku_code = skuCode(r.sku_code); c.effective_from = day(r.effective_from);
    c.memory_upgradeable = boolOrNull(r.memory_upgradeable); c.max_memory_gb = gbOrNull(r.max_memory_gb);
    c.storage_upgradeable = boolOrNull(r.storage_upgradeable); c.max_storage_gb = gbOrNull(r.max_storage_gb);
  } else {
    c.resolved_sku_code = skuCode(r.resolved_sku_code); c.grade_code = text(r.grade_code, 32);
    if (r.role_class !== null) refuse('CatalogRoleClassUnavailable', 422); c.role_class = null;
    if (c.grade_code === 'NA') refuse('CatalogGradeNaUnmapped', 422);
    c.resolution_reason_code = integer(r.resolution_reason_code, 1, 32767); c.effective_from = day(r.effective_from);
    const mapping = catalogGradeWriteRefusal({ grade_code: c.grade_code, resolved_sku_code: c.resolved_sku_code, openRules: [] });
    if (mapping) refuse(mapping, 422);
  }
  return c;
}

/** M07 GiST exclusion is nondeferrable: close the open interval, then insert. */
export const CATALOG_INTERVAL_WRITE_ORDER = ['supersede_open_interval', 'insert_new_interval'] as const;

export function catalogCurrentAsOf<T extends { effective_from: string; superseded_on: string | null }>(
  rows: readonly T[], asOf: string,
): T | null {
  return [...rows]
    .filter(row => row.effective_from <= asOf && (row.superseded_on === null || row.superseded_on > asOf))
    .sort((left, right) => right.effective_from.localeCompare(left.effective_from))[0] ?? null;
}
export function catalogScheduledAsOf<T extends { effective_from: string; superseded_on: string | null }>(
  rows: readonly T[], asOf: string,
): T[] {
  return [...rows]
    .filter(row => row.effective_from > asOf && row.superseded_on === null)
    .sort((left, right) => left.effective_from.localeCompare(right.effective_from));
}

const MAC_CHOICE = new Set(['3A', '3B', '3C', '4A', '4B', '5A', '5B']);
/** Grade mapping writes stay refused until overlap identity and N5/N53 are published. NA never maps to SKU 2 (R27). */
export function catalogGradeWriteRefusal(input: {
  grade_code: string; resolved_sku_code: number;
  openRules: readonly { grade_code: string; resolved_sku_code: number }[];
}): string | null {
  if (input.grade_code === 'NA') return 'CatalogGradeNaUnmapped';
  if (input.resolved_sku_code === 2 && !MAC_CHOICE.has(input.grade_code)) return 'CatalogGradeMacGateRefused';
  if (input.openRules.some(rule => rule.grade_code === input.grade_code)) return 'CatalogGradeOverlapUnresolved';
  return 'CatalogGradeMappingUnavailable';
}

export function catalogAuditDelta(before: Row | null, after: Row, reason: string): { before: Row | null; after: Row } {
  return { before, after: { ...after, reason } };
}

export function catalogIdempotencyReplay(prior: { actor_person_id: string; matches: boolean; receipt: Row } | undefined, actor: string): Row | null {
  if (!prior) return null;
  if (prior.actor_person_id !== actor || !prior.matches) refuse('CatalogIdempotencyConflict', 409);
  return prior.receipt;
}

const HARDWARE_WRITE_UNAVAILABLE =
  'ACCESS-POLICY named SKU owner (role 100) authorises software SKUs, not hardware catalogue G. N101 does not name a hardware authoriser.';

async function access(tx: Queryable, actor: string, allowed: readonly number[]): Promise<void> {
  text(actor, 128);
  const r = await tx.query(`SELECT p.person_id FROM itam.people_employee p WHERE p.person_id=$1 AND p.status='active'
    AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
    AND EXISTS(SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.revoked_at IS NULL AND r.role_code=ANY($2::smallint[]))
    AND EXISTS(SELECT 1 FROM itam.sync_state s WHERE s.source='hrms.employee_master' AND s.status='ok'
      AND s.last_synced_at<=clock_timestamp() AND s.last_synced_at>=clock_timestamp()-interval '24 hours')`, [actor, allowed]);
  if (r.rows.length !== 1) refuse('CatalogAccessRefused', 403);
}
async function lock(tx: Queryable, kind: string, id: string): Promise<void> {
  await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`${kind}:${id}`]);
}
function sameUpgrade(a: Row, b: Command): boolean {
  return a.memory_upgradeable === b.memory_upgradeable && a.max_memory_gb === b.max_memory_gb
    && a.storage_upgradeable === b.storage_upgradeable && a.max_storage_gb === b.max_storage_gb;
}

export function createCatalogPortal(db: DbHandle) {
  return {
    async execute(input: unknown, actor: string): Promise<Row> {
      const c = parseCatalogCommand(input);
      return db.transaction(async tx => {
        await tx.query("SET LOCAL statement_timeout='30s'");
        await lock(tx, 'catalog-operation', c.idempotency_key);
        await access(tx, actor, [10, 40, 100]);
        const ledger = (await tx.query("SELECT to_regclass('itam.catalog_operation') AS n")).rows[0]?.n;
        if (ledger) {
          const prior = (await tx.query(
            `SELECT actor_person_id, request_payload=$2::jsonb AS matches, receipt
             FROM itam.catalog_operation WHERE operation_id=$1`,
            [c.idempotency_key, JSON.stringify(c)],
          )).rows[0] as { actor_person_id: string; matches: boolean; receipt: Row } | undefined;
          const replay = catalogIdempotencyReplay(prior, actor);
          if (replay) return replay;
        }
        await access(tx, actor, [10, 40, 100]);
        refuse('CatalogHardwareWriteUnavailable', 422);
      });
    },
    async list(input: unknown, actor: string): Promise<Row> {
      if (!input || typeof input !== 'object' || Array.isArray(input)) refuse();
      const q = input as Row; if (Object.keys(q).some(k => !['after', 'limit'].includes(k))) refuse();
      const limit = q.limit === undefined ? 4 : typeof q.limit === 'string' && /^[1-4]$/.test(q.limit) ? Number(q.limit) : refuse();
      const after = q.after === undefined ? null : typeof q.after === 'string' && /^[1-4]$/.test(q.after) ? Number(q.after) : refuse();
      return db.transaction(async tx => {
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        await access(tx, actor, [10, 40, 70, 100]);
        const catalog = createCatalogWriteAdapter(tx);
        const today = indiaDateFromInstant(instant((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now));
        const skus = (await catalog.listSkus()).filter(s => after === null || s.sku_code > after);
        const items = [];
        for (const sku of skus.slice(0, limit)) {
          const version = await catalog.currentVersion(sku.sku_code, today);
          const scheduled = await catalog.scheduledVersions(sku.sku_code, today);
          items.push({
            sku_code: sku.sku_code, active: sku.active, spec_text: sku.spec_text,
            platform_choice_allowed: sku.platform_choice_allowed,
            sku_alias: version?.sku_alias ?? null, unit_price_paise: version?.unit_price_paise ?? null,
            effective_from: version?.effective_from ?? null,
            published_price: version?.unit_price_paise === null || version === null ? 'NEEDS_LIVE_WIRE' : version.unit_price_paise,
            scheduled_versions: scheduled,
            authorisation: HARDWARE_WRITE_UNAVAILABLE,
          });
        }
        return {
          items, next_cursor: skus.length > limit ? String(skus[limit - 1]!.sku_code) : null,
          computed_at: instant((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now),
        };
      });
    },
    async readSku(id: unknown, actor: string): Promise<Row> {
      const sku = typeof id === 'string' && /^[1-4]$/.test(id) ? Number(id) : refuse();
      return db.transaction(async tx => {
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        await access(tx, actor, [10, 40, 70, 100]);
        const catalog = createCatalogWriteAdapter(tx);
        const now = instant((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now);
        const today = indiaDateFromInstant(now);
        const row = await catalog.findSku(sku);
        if (!row) refuse('CatalogSkuNotFound', 404);
        const versions = await catalog.listVersions(sku);
        const upgradeability = await catalog.listUpgradeability(sku);
        const grade_rules = await catalog.listGradeRules(sku);
        const current = catalogCurrentAsOf(versions, today);
        return {
          ...row, sku_alias: current?.sku_alias ?? null, unit_price_paise: current?.unit_price_paise ?? null,
          effective_from: current?.effective_from ?? null,
          published_price: current?.unit_price_paise === null || current === null ? 'NEEDS_LIVE_WIRE' : current.unit_price_paise,
          authorisation: HARDWARE_WRITE_UNAVAILABLE,
          versions, upgradeability, grade_rules,
          scheduled_versions: catalogScheduledAsOf(versions, today),
          scheduled_upgradeability: catalogScheduledAsOf(upgradeability, today),
          computed_at: now,
        };
      });
    },
  };
}
export type CatalogPortal = ReturnType<typeof createCatalogPortal>;
