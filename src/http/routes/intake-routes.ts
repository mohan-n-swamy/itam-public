import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { IntakeRefusedError, type BaselineCustodyReceipt, type EnrichmentPrefill, type IntakeContext, type IntakeLocation, type IntakeReceipt } from '../../services/intake.js';

export type IntakeRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  confirmIntake(input: unknown, actorPersonId: string): Promise<IntakeReceipt>;
  getIntakeContext(assetId: string, actorPersonId: string): Promise<IntakeContext>;
  confirmBaselineCustody(input: unknown, actorPersonId: string): Promise<BaselineCustodyReceipt>;
  getIntakeLocations(actorPersonId: string): Promise<{ locations: readonly IntakeLocation[] }>;
  enrichSerial(input: Readonly<{ serial: unknown; vendor_system_code: unknown }>, actorPersonId: string): Promise<EnrichmentPrefill>;
}>;

const errorSchema = { type: 'object', required: ['error'], properties: { error: { type: 'string' } } } as const;
const strings = { type: 'array', items: { type: 'string' } } as const;
const nullableString = { type: ['string', 'null'] } as const;
const receiptSchema = {
  type: 'object', additionalProperties: false,
  required: ['idempotency_key', 'asset_id', 'capture_id', 'reversal_capture_id', 'movement_ids', 'coverage_ids', 'document_links', 'audit_event_ids'],
  properties: {
    idempotency_key: { type: 'string' }, asset_id: { type: 'string' }, capture_id: { type: 'string' }, reversal_capture_id: nullableString,
    movement_ids: strings, coverage_ids: strings, audit_event_ids: strings,
    document_links: { type: 'array', items: { type: 'object', additionalProperties: false,
      required: ['document_id', 'entity_type_code', 'entity_id', 'tag_role_code', 'recorded_at'],
      properties: { document_id: { type: 'string' }, entity_type_code: { type: 'integer' }, entity_id: { type: 'string' },
        tag_role_code: { type: 'integer' }, recorded_at: { type: 'string' } } } },
  },
} as const;
const fieldsSchema = { additionalProperties: false,
  required: ['cpu', 'ram', 'disk', 'os', 'model', 'os_name', 'os_version', 'cpu_family', 'is_intel_mac'],
  properties: { cpu: nullableString, ram: nullableString, disk: nullableString, os: nullableString, model: nullableString,
    os_name: nullableString, os_version: nullableString, cpu_family: nullableString, is_intel_mac: { type: ['boolean', 'null'] } } } as const;
const contextSchema = {
  type: 'object', additionalProperties: false,
  required: ['asset_id', 'serial_number', 'expected_serial', 'expected_capture_id', 'expected_movement_id', 'confirmed_fields', 'captured_on', 'observed_at', 'baseline_custody_eligible'],
  properties: {
    asset_id: { type: 'string' }, serial_number: { type: 'string' }, expected_serial: { type: 'string' },
    expected_capture_id: nullableString, expected_movement_id: nullableString, captured_on: nullableString, observed_at: nullableString,
    baseline_custody_eligible: { type: 'boolean' },
    confirmed_fields: { type: 'object', ...fieldsSchema },
  },
} as const;
// C73: every field declared and nullable where a gap leaves it null; the raw vendor body is opaque (N10), so its keys pass through.
const enrichmentSchema = {
  type: 'object', additionalProperties: false,
  required: ['serial_number', 'vendor_system_code', 'available', 'missing_input', 'raw_vendor_response', 'prefill'],
  properties: { serial_number: { type: 'string' }, vendor_system_code: { type: 'integer' }, available: { type: 'boolean' },
    missing_input: nullableString, raw_vendor_response: { type: ['object', 'null'], additionalProperties: true },
    prefill: { type: ['object', 'null'], ...fieldsSchema } },
} as const;
const errors = { 400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema,
  422: errorSchema, 500: errorSchema, 501: errorSchema } as const;
const baselineReceiptSchema = { type: 'object', additionalProperties: false,
  required: ['idempotency_key', 'asset_id', 'movement_id', 'audit_event_id', 'state_code'],
  properties: { idempotency_key: { type: 'string' }, asset_id: { type: 'string' }, movement_id: { type: 'string' },
    audit_event_id: { type: 'string' }, state_code: { type: 'integer', enum: [110] } } } as const;
const locationsSchema = { type: 'object', required: ['locations'], properties: {
  locations: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['location_id', 'name', 'city'],
    properties: { location_id: { type: 'string' }, name: { type: 'string' }, city: { type: 'string' } } } },
} } as const;

function refusal(reply: FastifyReply, error: unknown) {
  return error instanceof IntakeRefusedError
    ? reply.code(error.statusCode).send({ error: error.name })
    : reply.code(500).send({ error: 'internal_server_error' });
}
async function actor(deps: IntakeRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}

/** Google auth supplies Origin/CSRF and the exact route policy before either handler. */
export function registerIntakeRoutes(app: FastifyInstance, deps: IntakeRouteDeps): void {
  app.post('/api/intake/baseline-custody', {
    schema: { body: { type: 'object', additionalProperties: true }, response: { 200: baselineReceiptSchema, ...errors } },
  }, async (request, reply) => {
    const personId = await actor(deps, request, reply);
    if (personId === null) return;
    try { return await deps.confirmBaselineCustody(request.body, personId); }
    catch (error) { return refusal(reply, error); }
  });
  app.get('/api/intake/locations', { schema: { response: { 200: locationsSchema, ...errors } } }, async (request, reply) => {
    const personId = await actor(deps, request, reply);
    if (personId === null) return;
    try { return await deps.getIntakeLocations(personId); }
    catch (error) { return refusal(reply, error); }
  });
  app.get<{ Querystring: { serial?: string; vendor_system_code?: number } }>('/api/intake/enrichment', {
    // Set before validation, so a schema 400 is no-store too.
    onRequest: (_request, reply, done) => { reply.header('Cache-Control', 'no-store'); done(); },
    schema: { querystring: { type: 'object', properties: { serial: { type: 'string' }, vendor_system_code: { type: 'integer' } } },
      response: { 200: enrichmentSchema, ...errors } },
  }, async (request, reply) => {
    const personId = await actor(deps, request, reply);
    if (personId === null) return;
    // A misspelt or missing key is refused, never read as a lookup that found nothing.
    if (Object.keys(request.query).some((key) => key !== 'serial' && key !== 'vendor_system_code')) return reply.code(400).send({ error: 'IntakeInputRefusedError' });
    try { return await deps.enrichSerial({ serial: request.query.serial, vendor_system_code: request.query.vendor_system_code }, personId); }
    catch (error) { return refusal(reply, error); }
  });
  app.post('/api/intake/confirm', {
    // Keep unknown body keys intact: the service rejects them instead of AJV dropping them.
    schema: { body: { type: 'object', additionalProperties: true }, response: { 200: receiptSchema, ...errors } },
  }, async (request, reply) => {
    const personId = await actor(deps, request, reply);
    if (personId === null) return;
    try { return await deps.confirmIntake(request.body, personId); }
    catch (error) { return refusal(reply, error); }
  });
  app.get<{ Params: { assetId: string } }>('/api/assets/:assetId/intake-context', {
    schema: { params: { type: 'object', required: ['assetId'], properties: { assetId: { type: 'string' } } },
      response: { 200: contextSchema, ...errors } },
  }, async (request, reply) => {
    const personId = await actor(deps, request, reply);
    if (personId === null) return;
    try { return await deps.getIntakeContext(request.params.assetId, personId); }
    catch (error) { return refusal(reply, error); }
  });
}
