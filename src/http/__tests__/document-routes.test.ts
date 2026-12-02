import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { DOCUMENT_BODY_LIMIT, DocumentRefusedError, type DocumentMetadata } from '../../services/document-portal.js';
import { registerDocumentRoutes, type DocumentRouteDeps } from '../routes/document-routes.js';

const bytes = Buffer.from('test bytes'), documentId = '00000000-0000-0000-0000-000000000001';
const metadata: DocumentMetadata = { document_id: documentId, document_type_code: 60, document_type_alias: 'Receipt proof',
  is_financial: false, vendor_name: 'Actual issuer', invoice_number: null, invoice_date: null, vendor_gstin: null,
  financial: null, uploaded_by_person_id: 'actual-person', recorded_at: '2026-09-07T00:00:00.000Z', tags: [],
  blob: { sha256: createHash('sha256').update(bytes).digest('hex'), byte_length: bytes.length, content_type: 'application/pdf',
    file_name: 'Receipt (signed).pdf', audit_event_id: documentId } };
function setup(overrides: Partial<DocumentRouteDeps> = {}) {
  const deps: DocumentRouteDeps = { resolvePerson: async request => {
    if (request.headers['x-test-person'] !== 'actual-person') throw new Error('No synthetic authenticated test session');
    return 'actual-person';
  }, upload: vi.fn(async () => metadata), list: vi.fn(async () => ({ rows: [metadata], next_cursor: null })),
    download: vi.fn(async () => ({ metadata, bytes })), ...overrides };
  const app = Fastify(); registerDocumentRoutes(app, deps); return { app, deps };
}
const auth = { 'x-test-person': 'actual-person' };
describe('authenticated document HTTP boundary', () => {
  it('requires an authenticated actor on upload, list and download', async () => {
    const { app, deps } = setup();
    for (const url of [`/api/documents/${documentId}/download`, '/api/documents?entity_type_code=10&entity_id=x']) {
      expect((await app.inject({ url })).statusCode).toBe(401);
    }
    expect((await app.inject({ method: 'POST', url: '/api/documents/upload', payload: {} })).statusCode).toBe(401);
    expect(deps.download).not.toHaveBeenCalled(); expect(deps.upload).not.toHaveBeenCalled(); await app.close();
  });
  it('passes the actual session actor and preserves forged fields for service rejection', async () => {
    const { app, deps } = setup();
    const input = { actor_person_id: 'forged', storage_path: '/private/path' };
    const result = await app.inject({ method: 'POST', url: '/api/documents/upload', headers: auth, payload: input });
    expect(result.statusCode).toBe(201); expect(deps.upload).toHaveBeenCalledWith(input, 'actual-person');
    expect(result.headers['cache-control']).toBe('no-store'); await app.close();
  });
  it('downloads private bytes as an attachment with nosniff and sandbox headers', async () => {
    const { app } = setup();
    const result = await app.inject({ url: `/api/documents/${documentId}/download`, headers: auth });
    expect(result.statusCode).toBe(200); expect(result.rawPayload).toEqual(bytes);
    expect(result.headers['content-disposition']).toContain("attachment; filename=\"document\"; filename*=UTF-8''Receipt%20%28signed%29.pdf");
    expect(result.headers['content-type']).toBe('application/pdf'); expect(result.headers['x-content-type-options']).toBe('nosniff');
    expect(result.headers['content-security-policy']).toContain('sandbox'); expect(result.headers['cache-control']).toBe('no-store');
    await app.close();
  });
  it('propagates scope refusals and never exposes a storage error/path', async () => {
    const { app } = setup({ download: async () => { throw new DocumentRefusedError('DocumentScopeRefused', 403); },
      upload: async () => { throw new Error('EIO /private/evidence/secret-path'); } });
    const denied = await app.inject({ url: `/api/documents/${documentId}/download`, headers: auth });
    expect(denied.statusCode).toBe(403); expect(denied.json()).toEqual({ error: 'DocumentScopeRefused' });
    const failed = await app.inject({ method: 'POST', url: '/api/documents/upload', headers: auth, payload: {} });
    expect(failed.statusCode).toBe(503); expect(failed.body).not.toContain('secret-path'); await app.close();
  });
  it('enforces the bounded upload body before dispatch', async () => {
    const { app, deps } = setup();
    const result = await app.inject({ method: 'POST', url: '/api/documents/upload', headers: auth,
      payload: { content_base64: 'A'.repeat(DOCUMENT_BODY_LIMIT) } });
    expect(result.statusCode).toBe(413); expect(deps.upload).not.toHaveBeenCalled(); await app.close();
  });
  it('rejects unscoped/arbitrary query inputs and serializes typed tag scope', async () => {
    const { app, deps } = setup();
    for (const query of ['', '?path=/tmp/file', '?entity_type_code=no&entity_id=x']) {
      expect((await app.inject({ url: `/api/documents${query}`, headers: auth })).statusCode).toBe(400);
    }
    expect((await app.inject({ url: `/api/documents?entity_type_code=20&entity_id=${documentId}&limit=5`, headers: auth })).statusCode).toBe(200);
    expect(deps.list).toHaveBeenCalledWith({ entity_type_code: 20, entity_id: documentId, limit: 5 }, 'actual-person'); await app.close();
  });
});
