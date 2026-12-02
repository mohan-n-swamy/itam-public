import { afterEach, describe, expect, it } from 'vitest';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DbHandle, Queryable } from '../../db/pool.js';
import { createDocumentPortal, createPrivateDocumentStore, DOCUMENT_MAX_BYTES, parseDocumentUpload, validateDocumentFile } from '../document-portal.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=', 'base64');
const locations: string[] = [];
afterEach(async () => { for (const location of locations.splice(0)) await rm(location, { recursive: true, force: true }); });
const payload = () => ({ idempotency_key: randomUUID(), file_name: 'receipt.png', content_type: 'image/png', content_base64: PNG.toString('base64'),
  document_type_code: 60, vendor_name: 'Actual issuing vendor', invoice_number: null, invoice_date: null, vendor_gstin: null,
  financial: null, tags: [{ entity_type_code: 20, entity_id: randomUUID() }] });
const financial = () => ({ total_paise: '9007199254740993', currency: 'INR', taxable_value_paise: null,
  cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null });
function pdf(): Buffer {
  const head = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n';
  return Buffer.from(`${head}xref\n0 3\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \ntrailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n${Buffer.byteLength(head)}\n%%EOF\n`);
}
describe('private document input and actual file validation', () => {
  it('accepts a real PNG and PDF and keeps BIGINT amounts exact', () => {
    expect(() => validateDocumentFile(PNG, 'image/png')).not.toThrow();
    expect(() => validateDocumentFile(pdf(), 'application/pdf')).not.toThrow();
    expect(parseDocumentUpload({ ...payload(), document_type_code: 10, financial: financial() }).financial?.total_paise).toBe('9007199254740993');
  });
  it('rejects nonfiles, wrong MIME, truncation, corrupted PNG data and active PDF names', () => {
    for (const bytes of [Buffer.from('<svg onload="alert(1)"></svg>'), Buffer.from('<html>test</html>'), PNG.subarray(0, 20)]) {
      expect(() => validateDocumentFile(bytes, 'image/png')).toThrow('DocumentBytesRefused');
    }
    const corrupted = Buffer.from(PNG); corrupted[40] ^= 1;
    expect(() => validateDocumentFile(corrupted, 'image/png')).toThrow('DocumentBytesRefused');
    expect(() => validateDocumentFile(PNG, 'application/pdf')).toThrow('DocumentBytesRefused');
    const active = pdf().toString().replace('/Type /Catalog', '/J#61vaScript /Catalog');
    expect(() => validateDocumentFile(Buffer.from(active), 'application/pdf')).toThrow('DocumentBytesRefused');
  });
  it('rejects caller paths, actors, empty/duplicate tags and noncanonical base64', () => {
    const command = payload();
    for (const change of [{ file_name: '../receipt.png' }, { file_name: 'receipt.svg' }, { actor_id: 'forged' },
      { storage_path: '/tmp/unsafe' }, { tags: [] }, { tags: [command.tags[0], command.tags[0]] },
      { content_base64: `data:image/png;base64,${command.content_base64}` }, { content_base64: `${command.content_base64}\n` }]) {
      expect(() => parseDocumentUpload({ ...command, ...change })).toThrow();
    }
  });
  it('cannot erase an invoice amount, add money to proof, or pass floating/overflowing money', () => {
    expect(() => parseDocumentUpload({ ...payload(), document_type_code: 10 })).toThrow();
    expect(() => parseDocumentUpload({ ...payload(), financial: financial() })).toThrow();
    for (const total of [123, '1.2', '-1', '9223372036854775808']) {
      expect(() => parseDocumentUpload({ ...payload(), document_type_code: 10, financial: { ...financial(), total_paise: total } })).toThrow();
    }
  });
  it('checks one-paise GST tolerance and requires supplied FX pairs', () => {
    const f = { ...financial(), total_paise: '119', taxable_value_paise: '100', cgst_paise: '9', sgst_paise: '9', igst_paise: '0', other_tax_paise: '0' };
    expect(() => parseDocumentUpload({ ...payload(), document_type_code: 10, financial: f })).not.toThrow();
    expect(() => parseDocumentUpload({ ...payload(), document_type_code: 10, financial: { ...f, total_paise: '121' } })).toThrow('DocumentGstRefused');
    expect(() => parseDocumentUpload({ ...payload(), document_type_code: 10, financial: { ...f, fx_rate: '83.2' } })).toThrow();
  });
  it('bounds decoded bytes and base64 before attempting a document parse', () => {
    expect(() => validateDocumentFile(Buffer.alloc(DOCUMENT_MAX_BYTES + 1), 'image/png')).toThrow('DocumentSizeRefused');
    expect(() => parseDocumentUpload({ ...payload(), content_base64: 'A'.repeat(Math.ceil(DOCUMENT_MAX_BYTES / 3) * 4 + 4) })).toThrow('DocumentSizeRefused');
    expect(() => parseDocumentUpload({ ...payload(), content_base64: 'A'.repeat(1024 * 1024) })).toThrow('DocumentBytesRefused');
  });
});
describe('private immutable file storage', () => {
  async function directory() { const value = await mkdtemp(join(tmpdir(), 'itam-document-unit-')); locations.push(value); return value; }
  it('writes one content-addressed file and verifies it on identical retries', async () => {
    const root = await directory(), store = createPrivateDocumentStore(root);
    const sha = await store.put(PNG);
    expect(sha).toBe(createHash('sha256').update(PNG).digest('hex'));
    expect(await store.put(PNG)).toBe(sha);
    expect(await store.read(sha, PNG.length)).toEqual(PNG);
    expect(await readFile(join(root, 'sha256', sha.slice(0, 2), sha))).toEqual(PNG);
  });
  it('refuses replaced bytes and never overwrites a corrupted existing hash path', async () => {
    const root = await directory(), store = createPrivateDocumentStore(root), sha = await store.put(PNG);
    const path = join(root, 'sha256', sha.slice(0, 2), sha), corruption = Buffer.alloc(PNG.length, 0);
    await writeFile(path, corruption);
    await expect(store.read(sha, PNG.length)).rejects.toThrow('DocumentStorageIntegrityRefused');
    await expect(store.put(PNG)).rejects.toThrow('DocumentStorageIntegrityRefused');
    expect(await readFile(path)).toEqual(corruption);
  });
  it('refuses webroot storage, traversal hashes and symlink objects', async () => {
    const root = await directory();
    await expect(createPrivateDocumentStore(join(root, 'public', 'uploads'), join(root, 'public')).put(PNG)).rejects.toThrow('DocumentStorageConfigRefused');
    await mkdir(join(root, 'private'));
    const store = createPrivateDocumentStore(join(root, 'private')), sha = await store.put(PNG);
    await expect(store.read('../escape', 1)).rejects.toThrow('DocumentStorageIntegrityRefused');
    const path = join(root, 'private', 'sha256', sha.slice(0, 2), sha);
    await rm(path); await symlink(join(root, 'outside'), path);
    await writeFile(join(root, 'outside'), PNG);
    await expect(store.read(sha, PNG.length)).rejects.toThrow();
  });
});

describe('admin document read boundary', () => {
  it('permits tagged admin listing, preserves entity validation, and refuses upload', async () => {
    let entityExists = true;
    const tx: Queryable = { query: async (sql, params) => {
      if (sql.includes('auth_role_member')) return { rows: params?.[1] ? [{ role_code: 70 }] : [], rowCount: 0 };
      if (sql.includes('FROM itam.request')) return { rows: entityExists ? [{ request_id: 'existing' }] : [], rowCount: 0 };
      if (sql.includes('document_tag') || sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 0 };
      throw new Error(`Unexpected SQL: ${sql}`);
    } };
    const db: DbHandle = { query: tx.query, transaction: async work => work(tx), end: async () => {} };
    const portal = createDocumentPortal(db, { storageRoot: join(tmpdir(), 'itam-admin-document-test') });
    const query = { entity_type_code: 30, entity_id: randomUUID() };
    await expect(portal.list(query, 'admin')).resolves.toEqual({ rows: [], next_cursor: null });
    entityExists = false;
    await expect(portal.list(query, 'admin')).rejects.toThrow('DocumentEntityUnavailable');
    await expect(portal.upload(payload(), 'admin')).rejects.toThrow('DocumentScopeRefused');
  });
});
