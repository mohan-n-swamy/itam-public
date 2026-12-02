import { describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { AssetTagReprintRefused, createAssetTagReprints, parseReprintRequest } from '../asset-tag-reprint.js';

vi.mock('../../http/google-auth.js', () => ({ activeEmployee: vi.fn(async () => ({ roles: [10] })) }));
vi.mock('../audit-log.js', () => ({ recordAuditEvent: vi.fn(async () => '00000000-0000-4000-8000-000000000009') }));

describe('asset tag reprint request contract', () => {
  it('accepts only a UUID retry key and canonicalises its case', () => {
    const key = randomUUID(); expect(parseReprintRequest({ idempotency_key: key.toUpperCase() })).toEqual({ idempotency_key: key });
  });
  it('refuses a caller-supplied tag, format, actor, print claim or QR payload', () => {
    for (const extra of [{ asset_tag: 'NSO-000123' }, { prefix: 'NSO' }, { actor: 'other' }, { printed: true }, { applied_at: '2026-09-21' }, { qr_payload: 'x' }])
      expect(() => parseReprintRequest({ idempotency_key: randomUUID(), ...extra })).toThrow('InvalidReprintInput');
  });
  it('refuses a missing or malformed key and a non-object body', () => {
    for (const input of [{}, { idempotency_key: 'retry-1' }, { idempotency_key: 7 }, [], null, 'key']) expect(() => parseReprintRequest(input)).toThrow(AssetTagReprintRefused);
  });
  it('refuses a malformed asset identifier or body before opening a transaction', async () => {
    const transaction = vi.fn(), reprints = createAssetTagReprints({ transaction } as never);
    await expect(reprints.request('NSO-000123', { idempotency_key: randomUUID() }, 'ORG-IT')).rejects.toThrow('InvalidReprintIdentifier');
    await expect(reprints.request(randomUUID(), { idempotency_key: randomUUID(), asset_tag: 'x' }, 'ORG-IT')).rejects.toThrow('InvalidReprintInput');
    await expect(reprints.list('NSO-000123', 'ORG-IT')).rejects.toThrow('InvalidReprintIdentifier');
    expect(transaction).not.toHaveBeenCalled();
  });
  it('refuses an actor with no employee record as 403 before any read of the asset or a receipt', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] }), reprints = createAssetTagReprints({ transaction: (work: (q: unknown) => unknown) => work({ query }) } as never);
    await expect(reprints.request(randomUUID(), { idempotency_key: randomUUID() }, 'ORG-GONE')).rejects.toMatchObject({ message: 'ReprintAccessRefused', status: 403 });
    await expect(reprints.list(randomUUID(), 'ORG-GONE')).rejects.toMatchObject({ message: 'ReprintAccessRefused', status: 403 });
    expect(query.mock.calls.some(([sql]) => /itam\.asset\b|asset_tag_reprint/.test(String(sql)) && !/pg_advisory/.test(String(sql)))).toBe(false);
  });
  it('names a tag or active change raced past the read as a retryable 409, and leaves every other database error untouched', async () => {
    const raised = (message: string) => Object.assign(Error(message), { code: 'P0001' });
    const service = (failure: Error) => createAssetTagReprints({ transaction: (work: (q: unknown) => unknown) => work({ query: vi.fn(async (sql: string) =>
      /INSERT INTO itam\.asset_tag_reprint/.test(sql) ? Promise.reject(failure) : { rows: /FROM itam\.asset_tag_reprint/.test(sql) ? [] : [{ company_email: 'it@ops.example.org', asset_tag: 'SYNTHETIC-TAG-1', now: new Date() }] }) }) } as never);
    const attempt = (failure: Error) => service(failure).request(randomUUID(), { idempotency_key: randomUUID() }, 'ORG-IT');
    await expect(attempt(raised('AssetTagReprintTagBindingRequired'))).rejects.toMatchObject({ message: 'ReprintAssetChanged', status: 409 });
    const bug = raised('AssetTagReprintAuditBindingRequired'), other = Object.assign(Error('AssetTagReprintTagBindingRequired'), { code: '23514' });
    await expect(attempt(bug)).rejects.toBe(bug); await expect(attempt(other)).rejects.toBe(other);
  });
});
