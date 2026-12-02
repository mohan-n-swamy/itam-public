import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { deriveVerdict, parseRepairCost, parseWarrantyCheck } from '../warranty-repair.js';
import { WARRANTY_VERDICT_CODE } from '../../db/adapters/money-adapters.js';
import { authorizeRepairAfterWarrantyCheck, UnknownCoverageRefusedError, type FinanceFactsDb, type WarrantyCheckRow } from '../finance-facts.js';
const check = () => ({ idempotency_key: randomUUID(), asset_id: randomUUID(), repair_event_id: randomUUID(), override_reason: null });
const cost = () => ({ idempotency_key: randomUUID(), vendor_name: 'Synthetic Repairs', cost_paise: 125000, evidence_document_id: randomUUID() });
describe('C67 warranty check and repair cost contract', () => {
  it('derives the verdict from the clocks only: unknown is never not-covered', () => {
    expect(deriveVerdict(1, 1)).toBe('covered'); expect(deriveVerdict(0, 2)).toBe('not_covered'); expect(deriveVerdict(0, 0)).toBe('unknown');
    expect(WARRANTY_VERDICT_CODE).toEqual({ covered: 5910, not_covered: 5920, unknown: 5930 });
  });
  it('keeps one canonical retry identity: an absent event or reason is null, a reason is trimmed', () => {
    const input = check(); expect(parseWarrantyCheck(input)).toEqual(input);
    expect(parseWarrantyCheck({ idempotency_key: input.idempotency_key, asset_id: input.asset_id })).toEqual({ ...input, repair_event_id: null });
    expect(parseWarrantyCheck({ ...input, override_reason: ' Vendor declined: liquid damage ' }).override_reason).toBe('Vendor declined: liquid damage');
  });
  it('refuses a typed verdict, a caller actor or override actor, and a blank or oversized reason', () => {
    for (const extra of [{ verdict_code: 5920 }, { verdict: 'not_covered' }, { actor: 'other' }, { override_actor_id: 'other' }, { coverage_until: '2030-01-01' }])
      expect(() => parseWarrantyCheck({ ...check(), ...extra })).toThrow('InvalidRepairInput');
    for (const override_reason of ['', ' ', 'a'.repeat(2001), 'bad\0text', 7]) expect(() => parseWarrantyCheck({ ...check(), override_reason })).toThrow();
    expect(() => parseWarrantyCheck({ ...check(), asset_id: 'LAPTOP-7' })).toThrow('InvalidRepairIdentifier');
  });
  it('takes cost as integer paise within the stored INTEGER range; zero is a free repair', () => {
    const input = cost(); expect(parseRepairCost(input)).toEqual(input); expect(parseRepairCost({ ...input, cost_paise: 0 }).cost_paise).toBe(0);
    for (const cost_paise of [-1, 1.5, '1250', null, 2147483648, Number.NaN]) expect(() => parseRepairCost({ ...input, cost_paise })).toThrow('InvalidRepairCost');
    for (const extra of [{ currency: 'USD' }, { check_id: randomUUID() }, { verdict_code: 5920 }, { asset_id: randomUUID() }]) expect(() => parseRepairCost({ ...input, ...extra })).toThrow('InvalidRepairInput');
    expect(() => parseRepairCost({ ...input, evidence_document_id: 'emailed invoice' })).toThrow();
  });
  it('an unknown verdict stays refused until a named human overrides it on the check row', async () => {
    const row = (override: string | null): WarrantyCheckRow => ({ check_id: 'c', asset_id: 'a', checked_at: new Date(0), checked_for_event_id: 'e', coverage_in_force_codes: [],
      verdict_code: 5930, verdict_alias: 'unknown', actor_id: 'ORG-IT', override_reason: override && 'No coverage evidence exists', override_actor_id: override });
    const db = (found: WarrantyCheckRow) => ({ findLatestWarrantyCheck: async () => found }) as unknown as FinanceFactsDb;
    await expect(authorizeRepairAfterWarrantyCheck(db(row(null)), { asset_id: 'a', checked_for_event_id: 'e' })).rejects.toThrow(UnknownCoverageRefusedError);
    expect((await authorizeRepairAfterWarrantyCheck(db(row('ORG-IT')), { asset_id: 'a', checked_for_event_id: 'e' })).override_actor_id).toBe('ORG-IT');
  });
});
