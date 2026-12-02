import { describe, it, expect } from 'vitest';
import { parseFinanceSkuCategoryCommand, resolveSkuCategory, createFinanceSkuCategory, FinanceSkuCategoryRefusedError, FINANCE_SKU_CATEGORY_MAX_ROWS,
  SKU_CATEGORY_MAPPING_GAP, SKU_CATEGORY_STALE_GAP, skuCategoryRowGap } from '../finance-sku-category.js';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const command = { idempotency_key: id(1).toUpperCase(), reason: ' Synthetic approval\nsecond line ', source_id: id(2), document_id: id(3), publication_id: id(4), expected_mapping_id: null,
  mappings: [{ sku_code: 3, category_code: 7 }, { sku_code: 1, category_code: 7 }] };
describe('Finance SKU-to-category command', () => {
  it('normalises identifiers, keeps prose line breaks and orders rows by SKU', () => {
    expect(parseFinanceSkuCategoryCommand(command)).toEqual({ ...command, idempotency_key: id(1), reason: 'Synthetic approval\nsecond line',
      mappings: [{ sku_code: 1, category_code: 7 }, { sku_code: 3, category_code: 7 }] });
    expect(parseFinanceSkuCategoryCommand({ ...command, expected_mapping_id: id(5) }).expected_mapping_id).toBe(id(5));
  });
  it.each([null, [], {}, { ...command, mappings: [] }, { ...command, mappings: 'x' }, { ...command, mappings: [{ sku_code: 3, category_code: 7 }, { sku_code: 3, category_code: 8 }] },
    { ...command, mappings: [{ sku_code: '3', category_code: 7 }] }, { ...command, mappings: [{ sku_code: 3.5, category_code: 7 }] }, { ...command, mappings: [{ sku_code: 3, category_code: 40000 }] },
    { ...command, mappings: [{ sku_code: 3, category_code: 7, label: 'guessed' }] }, { ...command, mappings: [{ sku_code: 3 }] }, { ...command, mappings: [null] },
    { ...command, mappings: Array.from({ length: FINANCE_SKU_CATEGORY_MAX_ROWS + 1 }, (_, i) => ({ sku_code: i, category_code: 7 })) },
    { ...command, actor_person_id: 'forged' }, { ...command, reason: '' }, { ...command, reason: 'bad\u0000' }, { ...command, publication_id: 'not-a-uuid' }, { ...command, expected_mapping_id: undefined },
    { ...command, source_id: null }])('refuses malformed, duplicate, oversized or caller-extended input as 400 %#', input => {
    const error = (() => { try { parseFinanceSkuCategoryCommand(input); } catch (e) { return e; } })();
    expect(error).toBeInstanceOf(FinanceSkuCategoryRefusedError); expect((error as FinanceSkuCategoryRefusedError).statusCode).toBe(400);
  });
});
describe('the one SKU category reader', () => {
  const q = (head: Record<string, unknown> | null) => ({ query: async (sql: string) => {
    if (!/FROM itam\.finance_sku_category_publication m ORDER BY m\.mapping_number DESC LIMIT 1/.test(sql)) throw Error(`unexpected query: ${sql}`);
    return { rows: head ? [head] : [] }; } });
  const head = { mapping_id: 'mapping-1', publication_id: 'pub-1', mappings: [{ sku_code: 3, category_code: 7 }] };
  it('serves the mapped category and names the mapping that sourced it', async () => {
    expect(await resolveSkuCategory(q(head) as never, 3, 'pub-1')).toEqual({ category_code: 7, mapping_id: 'mapping-1', missing: null });
  });
  it('no mapping, a mapping bound to another publication, and an unmapped SKU are three named gaps, never a category', async () => {
    expect(await resolveSkuCategory(q(null) as never, 3, 'pub-1')).toEqual({ category_code: null, mapping_id: null, missing: SKU_CATEGORY_MAPPING_GAP });
    expect(await resolveSkuCategory(q(head) as never, 3, 'pub-2')).toEqual({ category_code: null, mapping_id: null, missing: SKU_CATEGORY_STALE_GAP });
    expect(await resolveSkuCategory(q(head) as never, 3, null)).toEqual({ category_code: null, mapping_id: null, missing: SKU_CATEGORY_STALE_GAP });
    expect(await resolveSkuCategory(q(head) as never, 2, 'pub-1')).toEqual({ category_code: null, mapping_id: null, missing: skuCategoryRowGap(2) });
    expect(SKU_CATEGORY_MAPPING_GAP).toBe('Finance-published SKU-to-category mapping'); // recorded C60 evaluations carry this exact text
  });
});
describe('authority is decided before any recorded attempt is read', () => {
  const service = (prior: Record<string, unknown>) => { const seen: string[] = []; const tx = { query: async (sql: string) => { seen.push(sql);
    if (/pg_advisory_xact_lock/.test(sql)) return { rows: [] };
    if (/FROM itam\.people_employee|auth_role_member|sync_state/.test(sql)) throw Error('identity'); // the named publisher is unresolved in this fake
    if (/WHERE idempotency_key/.test(sql)) return { rows: [prior] }; throw Error(`unexpected query: ${sql}`); } };
    return { seen, mapping: createFinanceSkuCategory({ transaction: (work: (q: typeof tx) => unknown) => work(tx) } as never) }; };
  it('an unresolved identity is refused 403 before the prior attempt is even looked up', async () => {
    const { mapping, seen } = service({ actor_person_id: 'author', matches: true, receipt: { mapping_id: id(9) } });
    const error = await mapping.publish(command, 'author').catch(e => e);
    expect(error).toBeInstanceOf(FinanceSkuCategoryRefusedError); expect(error.statusCode).toBe(403); expect(seen.some(sql => /WHERE idempotency_key/.test(sql))).toBe(false);
  });
});
