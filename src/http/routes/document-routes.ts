import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { DOCUMENT_BODY_LIMIT, DocumentRefusedError, type DocumentListQuery, type DocumentMetadata } from '../../services/document-portal.js';
import { GstComponentsRefusedError, ScopeRefusedError } from '../../services/finance-facts.js';

export type DocumentRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  upload(input: unknown, actor: string): Promise<DocumentMetadata>;
  list(query: DocumentListQuery, actor: string): Promise<{ rows: DocumentMetadata[]; next_cursor: string | null }>;
  download(id: string, actor: string): Promise<{ metadata: DocumentMetadata; bytes: Buffer }>;
}>;
function refusal(reply: FastifyReply, error: unknown) {
  if (error instanceof DocumentRefusedError) return reply.code(error.statusCode).send({ error: error.name });
  if (error instanceof ScopeRefusedError) return reply.code(403).send({ error: 'DocumentScopeRefused' });
  if (error instanceof GstComponentsRefusedError) return reply.code(422).send({ error: 'DocumentGstRefused' });
  return reply.code(503).send({ error: 'DocumentStorageOrDatabaseUnavailable' });
}
async function person(deps: DocumentRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}
export function registerDocumentRoutes(app: FastifyInstance, deps: DocumentRouteDeps): void {
  app.post('/api/documents/upload', { bodyLimit: DOCUMENT_BODY_LIMIT,
    // The service rejects unknown fields. Preserve them instead of letting AJV silently remove a forged actor/path.
    schema: { body: { type: 'object', additionalProperties: true } },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const actor = await person(deps, request, reply); if (actor === null) return;
    try { return reply.code(201).send(await deps.upload(request.body, actor)); }
    catch (error) { return refusal(reply, error); }
  });
  app.get<{ Querystring: Record<string, unknown> }>('/api/documents', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const actor = await person(deps, request, reply); if (actor === null) return;
    const q = request.query;
    if (Object.keys(q).some(key => !['entity_type_code', 'entity_id', 'limit', 'after'].includes(key)) ||
        typeof q.entity_type_code !== 'string' || !/^\d+$/.test(q.entity_type_code) || typeof q.entity_id !== 'string' ||
        (q.limit !== undefined && (typeof q.limit !== 'string' || !/^\d+$/.test(q.limit))) ||
        (q.after !== undefined && typeof q.after !== 'string')) return reply.code(400).send({ error: 'DocumentQueryRefused' });
    try { return await deps.list({ entity_type_code: Number(q.entity_type_code), entity_id: q.entity_id,
      ...(q.limit === undefined ? {} : { limit: Number(q.limit) }), ...(q.after === undefined ? {} : { after: q.after }) }, actor); }
    catch (error) { return refusal(reply, error); }
  });
  app.get<{ Params: { documentId: string } }>('/api/documents/:documentId/download', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const actor = await person(deps, request, reply); if (actor === null) return;
    try {
      const { metadata, bytes } = await deps.download(request.params.documentId, actor);
      const blob = metadata.blob;
      if (!blob || bytes.length !== blob.byte_length) throw new DocumentRefusedError('DocumentStorageIntegrityRefused', 503);
      const filename = encodeURIComponent(blob.file_name).replace(/['()*]/g, value => `%${value.charCodeAt(0).toString(16).toUpperCase()}`);
      return reply.type(blob.content_type).header('Content-Disposition', `attachment; filename="document"; filename*=UTF-8''${filename}`)
        .header('X-Content-Type-Options', 'nosniff').header('Content-Security-Policy', "sandbox; default-src 'none'")
        .header('Content-Length', bytes.length).send(bytes);
    } catch (error) { return refusal(reply, error); }
  });
}
