import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { FINANCE_SPEND_MAX_ROWS, FinanceSpendRefusedError, parseFinanceSpendCommand } from '../finance-spend-publication.js';

const invoice = () => ({ external_record_id: `INV-${randomUUID()}`, invoice_document_id: randomUUID(), category_code: 7, location: 'Finance supplied location' });
const commitment = () => ({ external_record_id: `PO-${randomUUID()}`, order_id: randomUUID(), category_code: 7, location: 'Finance supplied location', fy: 2026, quarter: 2 });
const manifest = (extra: Record<string, unknown> = {}) => ({ idempotency_key: randomUUID(), reason: 'Approved Finance artifact', source_id: randomUUID(), document_id: randomUUID(), publication_id: randomUUID(),
  expected_manifest_id: null, external_manifest_reference: 'Synthetic ledger extract', completeness_statement: 'Synthetic statement only', invoices: [], commitments: [], settlements: [], exclusions: [], ...extra });
const status = (input: unknown) => { try { parseFinanceSpendCommand(input); return 200; } catch (error) { return error instanceof FinanceSpendRefusedError ? error.statusCode : 500; } };

describe('Finance spend manifest boundary', () => {
  it('accepts an explicit empty manifest and never a typed amount', () => {
    expect(parseFinanceSpendCommand(manifest())).toMatchObject({ invoices: [], commitments: [], expected_manifest_id: null });
    expect(status(manifest({ invoices: [{ ...invoice(), amount_paise: '100' }] }))).toBe(400);
    expect(status(manifest({ commitments: [{ ...commitment(), amount_paise: '100' }] }))).toBe(400);
  });
  it('orders source rows canonically so one attempt has one payload', () => {
    const a = invoice(), b = invoice(), input = manifest({ invoices: [a, b] });
    expect(parseFinanceSpendCommand(input)).toEqual(parseFinanceSpendCommand({ ...input, invoices: [b, a] }));
  });
  it('requires an explicit commitment period and refuses an invoice period', () => {
    expect(status(manifest({ commitments: [commitment()] }))).toBe(200);
    for (const extra of [{ fy: undefined }, { quarter: 0 }, { quarter: 5 }, { fy: 1999 }, { fy: 2026.5 }, { fy: '2026' }]) expect(status(manifest({ commitments: [{ ...commitment(), ...extra }] }))).toBe(400);
    expect(status(manifest({ invoices: [{ ...invoice(), fy: 2026, quarter: 1 }] }))).toBe(400);
  });
  it('refuses one source record counted twice', () => {
    const i = invoice(), c = commitment();
    expect(status(manifest({ invoices: [i, { ...invoice(), invoice_document_id: i.invoice_document_id }] }))).toBe(400);
    expect(status(manifest({ invoices: [i, { ...invoice(), external_record_id: i.external_record_id }] }))).toBe(400);
    expect(status(manifest({ invoices: [i], exclusions: [{ invoice_document_id: i.invoice_document_id, order_id: null, reason: 'Duplicate' }] }))).toBe(400);
    expect(status(manifest({ invoices: [i], commitments: [c], settlements: [{ invoice_document_id: i.invoice_document_id, order_id: c.order_id }] }))).toBe(400);
    expect(status(manifest({ invoices: [i], settlements: [{ invoice_document_id: i.invoice_document_id, order_id: c.order_id }] }))).toBe(200);
  });
  it('refuses a settlement without its attributed invoice and an exclusion without exactly one record and a reason', () => {
    expect(status(manifest({ settlements: [{ invoice_document_id: randomUUID(), order_id: randomUUID() }] }))).toBe(400);
    expect(status(manifest({ exclusions: [{ invoice_document_id: null, order_id: randomUUID(), reason: 'Finance states out of budget scope' }] }))).toBe(200);
    for (const exclusion of [{ invoice_document_id: null, order_id: null, reason: 'x' }, { invoice_document_id: randomUUID(), order_id: randomUUID(), reason: 'x' }, { invoice_document_id: randomUUID(), order_id: null, reason: ' ' }])
      expect(status(manifest({ exclusions: [exclusion] }))).toBe(400);
  });
  it('keeps line breaks in prose only and refuses a lone surrogate before it can reach a jsonb cast', () => {
    expect(parseFinanceSpendCommand(manifest({ completeness_statement: 'Line one\r\nLine two', reason: 'First\nSecond' }))).toMatchObject({ completeness_statement: 'Line one\r\nLine two', reason: 'First\nSecond' });
    expect(status(manifest({ reason: 'Paired \ud83d\ude00 is text' }))).toBe(200);
    for (const extra of [{ reason: '\ud800' }, { completeness_statement: 'x\udc00' }, { external_manifest_reference: 'a\ud800' }, { external_manifest_reference: 'a\nb' }, { reason: 'a\u0000b' },
      { invoices: [{ ...invoice(), location: 'a\nb' }] }, { invoices: [{ ...invoice(), external_record_id: '\ud800' }] }, { exclusions: [{ invoice_document_id: randomUUID(), order_id: null, reason: 'a\nb' }] }])
      expect(status(manifest(extra))).toBe(400);
  });
  it.each([{ actor_person_id: 'forged' }, { reason: '' }, { expected_manifest_id: undefined }, { publication_id: 'wrong' }, { completeness_statement: '' }, { invoices: null },
    { invoices: Array.from({ length: FINANCE_SPEND_MAX_ROWS + 1 }, invoice) }])('rejects malformed manifest %#', extra => expect(status(manifest(extra))).toBe(400));
});
