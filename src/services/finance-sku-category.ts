// C72 — Finance-published SKU-to-category mapping. A category reaches a budget evaluation only from the head
// mapping, and only while that mapping is bound to the head C53 category publication. Nothing is seeded or inferred.
import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { recordAuditEvent } from './audit-log.js';

export class FinanceSkuCategoryRefusedError extends Error {
  constructor(message: string, readonly statusCode = 422) { super(message); this.name = 'FinanceSkuCategoryRefusedError'; }
}
export const FINANCE_SKU_CATEGORY_MAX_ROWS = 1000;
/** The gap C60 has always named while no mapping exists; kept byte-identical so recorded evaluations read the same. */
export const SKU_CATEGORY_MAPPING_GAP = 'Finance-published SKU-to-category mapping';
export const SKU_CATEGORY_STALE_GAP = 'Finance SKU-to-category mapping bound to the publication this evaluation read';
export const skuCategoryRowGap = (sku_code: number) => `SKU ${sku_code} in the Finance-published SKU-to-category mapping`;

type MappingRow = { sku_code: number; category_code: number };
export type FinanceSkuCategoryCommand = Readonly<{ idempotency_key: string; reason: string; source_id: string; document_id: string; publication_id: string;
  expected_mapping_id: string | null; mappings: MappingRow[] }>;

const refuse = (message: string, status = 422): never => { throw new FinanceSkuCategoryRefusedError(message, status); };
function text(value: unknown, max = 2000, prose = false): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /\p{Cs}/u.test(value)
    || (prose ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/).test(value)) return refuse('Invalid Finance mapping text', 400);
  return value.trim();
}
function uuid(value: unknown): string { const id = text(value, 36); if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return refuse('Invalid Finance mapping identifier', 400); return id.toLowerCase(); }
function smallint(value: unknown): number { if (typeof value !== 'number' || !Number.isInteger(value) || value < -32768 || value > 32767) return refuse('Invalid Finance mapping integer', 400); return value; }
function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return refuse('Invalid Finance SKU-to-category mapping', 400);
  const r = value as Record<string, unknown>;
  if (Object.keys(r).sort().join(',') !== [...keys].sort().join(',')) return refuse('Unexpected or missing Finance mapping fields', 400);
  return r;
}
export function parseFinanceSkuCategoryCommand(input: unknown): FinanceSkuCategoryCommand {
  const r = object(input, ['idempotency_key', 'reason', 'source_id', 'document_id', 'publication_id', 'expected_mapping_id', 'mappings']);
  if (!Array.isArray(r.mappings) || !r.mappings.length || r.mappings.length > FINANCE_SKU_CATEGORY_MAX_ROWS) return refuse(`A mapping restates 1 to ${FINANCE_SKU_CATEGORY_MAX_ROWS} SKU rows`, 400);
  const mappings = r.mappings.map(value => { const m = object(value, ['sku_code', 'category_code']); return { sku_code: smallint(m.sku_code), category_code: smallint(m.category_code) }; })
    .sort((a, b) => a.sku_code - b.sku_code);
  if (new Set(mappings.map(m => m.sku_code)).size !== mappings.length) return refuse('A SKU appears more than once in the Finance mapping', 400);
  return { idempotency_key: uuid(r.idempotency_key), reason: text(r.reason, 2000, true), source_id: uuid(r.source_id), document_id: uuid(r.document_id), publication_id: uuid(r.publication_id),
    expected_mapping_id: r.expected_mapping_id === null ? null : uuid(r.expected_mapping_id), mappings };
}
async function authorize(tx: Queryable, actor: string): Promise<void> {
  try { if ((await activeEmployee(tx, 'staff1@ops.example.org', actor)).roles.includes(40)) return; } catch { /* Refuse ambiguous, stale or inactive identity. */ }
  return refuse('Only active FinanceLead with current Finance authority may publish the SKU-to-category mapping', 403);
}
async function lock(tx: Queryable, key: string) { await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [key]); }
async function proof(tx: Queryable, sourceId: string, documentId: string): Promise<string> {
  const row = (await tx.query(`SELECT b.sha256 FROM itam.document_blob b JOIN itam.document d USING(document_id)
    WHERE b.document_id=$1 AND d.document_type_code=40 AND NOT d.is_financial
      AND EXISTS(SELECT 1 FROM itam.finance_source s WHERE s.source_id=$2)
      AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=b.document_id AND t.entity_type_code=70 AND t.entity_id=$2)`, [documentId, sourceId])).rows[0];
  if (!row) return refuse('The Finance mapping requires an uploaded nonfinancial Approval document tagged to its actual Finance source');
  return String(row.sha256);
}

/** Head mapping with its rows, or null. Addressed by mapping_number only. */
async function mappingHead(tx: Queryable) {
  return (await tx.query(`SELECT m.mapping_id::text,m.mapping_number::text,m.previous_mapping_id::text,m.publication_id::text,m.source_id::text,m.document_id::text,m.source_sha256,
      m.actor_person_id,m.audit_event_id::text,to_char(m.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS recorded_at,
      (SELECT coalesce(jsonb_agg(jsonb_build_object('sku_code',r.sku_code,'category_code',r.category_code) ORDER BY r.sku_code),'[]'::jsonb) FROM itam.finance_sku_category_row r WHERE r.mapping_id=m.mapping_id) AS mappings
    FROM itam.finance_sku_category_publication m ORDER BY m.mapping_number DESC LIMIT 1`)).rows[0] as
    { mapping_id: string; mapping_number: string; previous_mapping_id: string | null; publication_id: string; source_id: string; document_id: string; source_sha256: string;
      actor_person_id: string; audit_event_id: string; recorded_at: string; mappings: MappingRow[] } | undefined ?? null;
}
export type SkuCategoryResolution = Readonly<{ category_code: number; mapping_id: string; missing: null } | { category_code: null; mapping_id: null; missing: string }>;
/** The one reader. `publication_id` is the category publication the caller already resolved against: a mapping bound to any other
 *  publication, older or newer, is the stale gap and never a category. Takes the caller's Queryable and opens no transaction. */
export async function resolveSkuCategory(q: Queryable, sku_code: number, publication_id: string | null): Promise<SkuCategoryResolution> {
  const gap = (missing: string) => ({ category_code: null, mapping_id: null, missing });
  const head = await mappingHead(q);
  if (!head) return gap(SKU_CATEGORY_MAPPING_GAP);
  if (head.publication_id !== publication_id) return gap(SKU_CATEGORY_STALE_GAP);
  const row = head.mappings.find(m => m.sku_code === sku_code);
  return row ? { category_code: row.category_code, mapping_id: head.mapping_id, missing: null } : gap(skuCategoryRowGap(sku_code));
}

export function createFinanceSkuCategory(db: DbHandle) {
  return {
    async read(actor: string) {
      return db.transaction(async tx => {
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        const identity = (await tx.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1', [actor])).rows[0];
        let person;
        try { person = await activeEmployee(tx, String(identity?.company_email ?? '').toLowerCase(), actor); } catch { return refuse('Finance mapping read access unavailable', 403); }
        if (!person.roles.some(role => [40, 60, 70].includes(role))) return refuse('Finance mapping read access unavailable', 403);
        const canPublish = person.roles.includes(40) && person.company_email?.toLowerCase() === 'staff1@ops.example.org';
        const publication = (await tx.query('SELECT publication_id::text,categories FROM itam.finance_source_publication ORDER BY publication_number DESC LIMIT 1')).rows[0] ?? null;
        const mapping = await mappingHead(tx);
        const skus = (await tx.query('SELECT sku_code::int,active,spec_text FROM itam.catalog_sku ORDER BY sku_code')).rows as { sku_code: number; active: boolean; spec_text: string }[];
        // A missing or stale mapping is a designed gap: its rows stay readable as history, and no category is served from them.
        const refusal: string | null = !mapping ? 'NEEDS_LIVE_WIRE: no Finance SKU-to-category mapping has been published. Budget evaluations record the category as unavailable.'
          : mapping.publication_id !== publication?.publication_id ? 'The Finance category publication changed after this mapping. No category is served until Finance publishes the mapping again.' : null;
        return { mapping, refusal, publication: publication && { publication_id: String(publication.publication_id),
            categories: (publication.categories as { category_code: number; source_account_code: string; label: string }[]).map(c => ({ category_code: c.category_code, source_account_code: c.source_account_code, label: c.label })) },
          skus, unmapped_sku_codes: refusal ? [] : skus.filter(s => !mapping!.mappings.some(m => m.sku_code === s.sku_code)).map(s => s.sku_code),
          actor_person_id: actor, allowed_operations: canPublish ? ['publish_sku_category_mapping'] : [], max_rows: FINANCE_SKU_CATEGORY_MAX_ROWS };
      });
    },
    async publish(input: unknown, actor: string): Promise<Record<string, unknown>> {
      const command = parseFinanceSkuCategoryCommand(input);
      return db.transaction(async tx => {
        await lock(tx, `finance-sku-category:${command.idempotency_key}`);
        await lock(tx, 'itam.rbac.authority'); await authorize(tx, actor);
        const prior = (await tx.query('SELECT actor_person_id,request_payload=$2::jsonb AS matches,receipt FROM itam.finance_sku_category_publication WHERE idempotency_key=$1', [command.idempotency_key, JSON.stringify(command)])).rows[0];
        if (prior) { if (prior.actor_person_id !== actor || !prior.matches) return refuse('Finance mapping idempotency conflict', 409); return prior.receipt; }
        await lock(tx, 'finance-source-publication'); await lock(tx, 'finance-sku-category');
        // Reauthorize after waiting; no stale role or feed grant survives a lock wait.
        await authorize(tx, actor);
        const head = (await tx.query('SELECT mapping_id::text FROM itam.finance_sku_category_publication ORDER BY mapping_number DESC LIMIT 1')).rows[0];
        if ((head?.mapping_id ?? null) !== command.expected_mapping_id) return refuse('Finance SKU-to-category mapping changed; reload before publishing', 409);
        const publication = (await tx.query('SELECT publication_id::text,categories FROM itam.finance_source_publication ORDER BY publication_number DESC LIMIT 1')).rows[0];
        if (!publication || publication.publication_id !== command.publication_id) return refuse('Finance publication changed or unavailable', 409);
        const digest = await proof(tx, command.source_id, command.document_id);
        const known = new Set((await tx.query('SELECT sku_code::int FROM itam.catalog_sku WHERE sku_code=ANY($1::smallint[])', [command.mappings.map(m => m.sku_code)])).rows.map(r => Number(r.sku_code)));
        for (const m of command.mappings) {
          if (!known.has(m.sku_code)) return refuse(`SKU ${m.sku_code} is absent from the catalogue`);
          if (!(publication.categories as { category_code: number }[]).some(c => c.category_code === m.category_code)) return refuse(`Category ${m.category_code} is absent from the published Finance mapping`);
        }
        const now = new Date((await tx.query('SELECT clock_timestamp() AS now')).rows[0].now), mappingId = randomUUID();
        let receipt: Record<string, unknown> = { operation: 'publish_sku_category_mapping', mapping_id: mappingId, previous_mapping_id: command.expected_mapping_id, publication_id: command.publication_id,
          source_id: command.source_id, document_id: command.document_id, source_sha256: digest, mapping_count: command.mappings.length, mappings: command.mappings, recorded_at: now.toISOString() };
        const audit = await recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: actor }, 660, 660, mappingId, { after: { ...receipt, operation_id: command.idempotency_key, command } }, undefined, now.toISOString(), now);
        receipt = { ...receipt, audit_event_id: audit };
        await tx.query(`INSERT INTO itam.finance_sku_category_publication(mapping_id,idempotency_key,previous_mapping_id,publication_id,source_id,document_id,source_sha256,actor_person_id,recorded_at,audit_event_id,request_payload,receipt)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb)`,
          [mappingId, command.idempotency_key, command.expected_mapping_id, command.publication_id, command.source_id, command.document_id, digest, actor, now, audit, JSON.stringify(command), JSON.stringify(receipt)]);
        await tx.query(`INSERT INTO itam.finance_sku_category_row(mapping_id,sku_code,category_code)
          SELECT $1,x.sku_code,x.category_code FROM jsonb_to_recordset($2::jsonb) AS x(sku_code smallint,category_code smallint)`, [mappingId, JSON.stringify(command.mappings)]);
        return receipt;
      });
    },
  };
}
