// asset-routes — thin HTTP surface over asset-registry.ts and movement.ts.
// Routes validate, call the injected service functions, and map result/refusal
// to an honest HTTP status. No route queries a database or an adapter.
//
// Money: bigint does not survive JSON. Any *_paise field in attribute_delta is
// accepted as an integer decimal string and parsed via BigInt (400 on
// non-integer). Asset/movement response rows carry no paise today; the rule is
// still enforced on the request side wherever a paise key appears.
//
// Auth: every route resolves the caller through deps.resolvePerson(request).
// Actor identity for every write is that resolved person_id — never a body field.

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type {
  AssetRef,
  AssetListQuery,
  AssetListPage,
  AssetRow,
  AssetWithState,
  MergeAssetsInput,
  RegisterAssetInput,
} from '../../services/asset-registry.js';
import type {
  ApplyMovementInput,
  BirthInput,
  IssueInput,
  LoanInput,
  MovementResultRow,
  ReturnInput,
} from '../../services/movement.js';

export type AssetRouteDeps = Readonly<{
  /** Resolves the authenticated caller's person_id. Actor for every write below. */
  resolvePerson(request: FastifyRequest): Promise<string>;
  registerAsset(input: RegisterAssetInput, actorPersonId: string): Promise<AssetRow>;
  getAsset(ref: AssetRef): Promise<AssetWithState | null>;
  listAssets(query: AssetListQuery): Promise<AssetListPage>;
  getAssetMovements?: (assetId: string) => Promise<readonly Record<string, unknown>[]>;
  getAssetSource?: (assetId: string) => Promise<unknown>;
  mergeAssets(input: MergeAssetsInput): Promise<AssetRow>;
  birth(input: BirthInput): Promise<MovementResultRow>;
  issue(input: IssueInput): Promise<MovementResultRow>;
  returnAsset(input: ReturnInput): Promise<MovementResultRow>;
  loan(input: LoanInput): Promise<MovementResultRow>;
  applyMovement(input: ApplyMovementInput): Promise<MovementResultRow>;
}>;

type RegisterBody = Readonly<{
  serial_number?: string | null;
  asset_tag?: string | null;
  asset_class_code: number;
  person_issuable: boolean;
  location_bound: boolean;
  data_bearing: boolean;
  vendor_or_seller?: string | null;
  invoice_number?: string | null;
  po_reference?: string | null;
  purchase_date?: string | null;
  warranty_until?: string | null;
  applecare_until?: string | null;
  insurance_until?: string | null;
  cpu?: string | null;
  ram?: string | null;
  disk?: string | null;
  os?: string | null;
  model?: string | null;
  config_source_code?: number | null;
  config_captured_at?: string | null;
}>;

type MergeBody = Readonly<{
  losing_asset_id: string;
  winning_asset_id: string;
  reason: string;
  merged_at: string;
}>;

type MovementKind = 'birth' | 'issue' | 'return' | 'loan' | 'apply';

type MovementBody = Readonly<{
  kind: MovementKind;
  from_state_code?: number | null;
  to_state_code?: number;
  action_code: number;
  custodian_kind_code?: 10 | 20;
  custodian_person_id?: string | null;
  custodian_location_id?: string | null;
  origin_system_code: number;
  movement_kind_code?: number;
  event_at?: string | null;
  attribute_delta?: unknown;
  corrects_movement_id?: string | null;
  trigger_code?: number | null;
  loaner_return_by?: string | null;
  external_id?: string | null;
  record_hash?: string | null;
}>;

export function registerAssetRoutes(app: FastifyInstance, deps: AssetRouteDeps): void {
  app.get<{ Params: { assetId: string } }>('/api/assets/:assetId/source', async (request, reply) => {
    if (await resolveActorOrReply(deps, request, reply) === null) return;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(request.params.assetId)) {
      return reply.code(400).send({ error: 'invalid_asset_id' });
    }
    if (!deps.getAssetSource) return reply.code(503).send({ error: 'source_unavailable' });
    try { return await deps.getAssetSource(request.params.assetId); }
    catch (err) { return sendMappedError(reply, err); }
  });
  // Parse explicitly: Fastify's default AJV removes additional properties, which
  // would silently ignore unsupported filters instead of refusing them.
  app.get<{ Querystring: Record<string, unknown> }>('/api/assets', async (request, reply) => {
    const personId = await resolveActorOrReply(deps, request, reply);
    if (personId === null) return;
    const q = request.query;
    const allowed = ['limit', 'after', 'asset_class_code', 'state_code', 'q', 'purchase_year', 'configuration', 'holder_kind', 'inspection', 'scan', 'verified_custody', 'custody_state_missing', 'location_id'];
    if (Object.keys(q).some((key) => !allowed.includes(key))) return reply.code(400).send({ error: 'unsupported_filter' });
    const integer = (value: unknown, min: number, max: number): number | null => {
      if (typeof value !== 'string' || !/^-?\d+$/.test(value)) return null;
      const n = Number(value); return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
    };
    const limit = q.limit === undefined ? 50 : integer(q.limit, 1, 100);
    const filter = <T,>(value: unknown, parse: (item: unknown) => T | null): T | readonly T[] | null | undefined => {
      if (value === undefined) return undefined;
      const items = Array.isArray(value) ? value : [value];
      if (items.length === 0 || items.length > 32) return null;
      const parsed = items.map(parse);
      if (parsed.some(item => item === null)) return null;
      const distinct = [...new Set(parsed as T[])];
      return Array.isArray(value) ? distinct : distinct[0];
    };
    const choice = <T extends string>(...values: T[]) => (value: unknown): T | null =>
      typeof value === 'string' && values.includes(value as T) ? value as T : null;
    const boolean = (value: unknown) => value === 'true' ? true : value === 'false' ? false : null;
    const filters = {
      asset_class_code: filter(q.asset_class_code, value => integer(value, -32768, 32767)),
      state_code: filter(q.state_code, value => integer(value, 101, 199)),
      purchase_year: filter(q.purchase_year, value => typeof value === 'string' && /^(unknown|[1-9][0-9]{3})$/.test(value) ? value : null),
      configuration: filter(q.configuration, choice('recorded', 'missing')),
      holder_kind: filter(q.holder_kind, choice('person', 'location', 'unrecorded')),
      inspection: filter(q.inspection, choice('recorded', 'missing')),
      scan: filter(q.scan, choice('recorded', 'missing')),
      verified_custody: filter(q.verified_custody, boolean),
      custody_state_missing: filter(q.custody_state_missing, boolean),
    };
    if (Object.values(filters).some(value => value === null) || limit === null ||
      (q.q !== undefined && (typeof q.q !== 'string' || !q.q.trim() || q.q.length > 200 || /[\u0000-\u001f]/.test(q.q))) ||
      [q.after, q.location_id].some(value => value !== undefined &&
        (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)))) {
      return reply.code(400).send({ error: 'invalid_query' });
    }
    try {
      const result = await deps.listAssets({ limit, ...(q.after === undefined ? {} : { after: q.after as string }),
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined)) as Omit<AssetListQuery, 'limit'>,
        ...(q.q === undefined ? {} : { q: (q.q as string).trim() }),
        ...(q.location_id === undefined ? {} : { location_id: q.location_id as string }) });
      return { rows: result.rows.map(serializeAssetWithState), next_cursor: result.next_cursor,
        ...(result.filter_groups === undefined ? {} : { filter_groups: result.filter_groups }) };
    } catch (err) { return sendMappedError(reply, err); }
  });
  app.post<{ Body: RegisterBody }>('/api/assets', { schema: registerSchema }, async (request, reply) => {
    const personId = await resolveActorOrReply(deps, request, reply);
    if (personId === null) return;
    try {
      const asset = await deps.registerAsset(request.body, personId);
      return reply.status(201).send(serializeAsset(asset));
    } catch (err) {
      return sendMappedError(reply, err);
    }
  });

  // Static segment before the :assetId param route so find-my-way never
  // confuses "by-serial" for an id (and so the path reads as named).
  app.get<{ Params: { serial: string } }>(
    '/api/assets/by-serial/:serial',
    { schema: getBySerialSchema },
    async (request, reply) => {
      const personId = await resolveActorOrReply(deps, request, reply);
      if (personId === null) return;
      try {
        const asset = await deps.getAsset({ raw_serial: request.params.serial });
        if (asset === null) return reply.status(404).send({ error: 'not_found' });
        return serializeAssetWithState(asset);
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  app.get<{ Params: { assetId: string } }>(
    '/api/assets/:assetId',
    { schema: getByIdSchema },
    async (request, reply) => {
      const personId = await resolveActorOrReply(deps, request, reply);
      if (personId === null) return;
      try {
        const asset = await deps.getAsset({ asset_id: request.params.assetId });
        if (asset === null) return reply.status(404).send({ error: 'not_found' });
        return serializeAssetWithState(asset);
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  app.get<{ Params: { assetId: string } }>('/api/assets/:assetId/movements', async (request, reply) => {
    if (await resolveActorOrReply(deps, request, reply) === null) return;
    const assetId = request.params.assetId;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assetId)) {
      return reply.code(400).send({ error: 'invalid_asset_id' });
    }
    try {
      if (await deps.getAsset({ asset_id: assetId }) === null) return reply.code(404).send({ error: 'not_found' });
      if (!deps.getAssetMovements) return reply.code(503).send({ error: 'movements_unavailable' });
      return { asset_id: assetId, movements: await deps.getAssetMovements(assetId) };
    } catch (err) { return sendMappedError(reply, err); }
  });

  app.post<{ Params: { assetId: string }; Body: MovementBody }>(
    '/api/assets/:assetId/movements',
    { schema: movementSchema },
    async (request, reply) => {
      const personId = await resolveActorOrReply(deps, request, reply);
      if (personId === null) return;
      try {
        const row = await dispatchMovement(deps, request.params.assetId, personId, request.body);
        return reply.status(201).send(serializeMovement(row));
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  app.post<{ Body: MergeBody }>('/api/assets/merge', { schema: mergeSchema }, async (request, reply) => {
    const personId = await resolveActorOrReply(deps, request, reply);
    if (personId === null) return;
    try {
      const losing = await deps.mergeAssets({
        losing_asset_id: request.body.losing_asset_id,
        winning_asset_id: request.body.winning_asset_id,
        actor_id: personId,
        reason: request.body.reason,
        merged_at: request.body.merged_at,
      });
      return serializeAsset(losing);
    } catch (err) {
      return sendMappedError(reply, err);
    }
  });
}

async function resolveActorOrReply(
  deps: AssetRouteDeps,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<string | null> {
  try {
    return await deps.resolvePerson(request);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('NEEDS_LIVE_WIRE')) {
      reply.status(501).send({ error: message });
    } else {
      reply.status(401).send({ error: 'unauthenticated' });
    }
    return null;
  }
}

async function dispatchMovement(
  deps: AssetRouteDeps,
  assetId: string,
  personId: string,
  body: MovementBody,
): Promise<MovementResultRow> {
  const event_at = parseEventAt(body.event_at);
  const attribute_delta = parsePaiseStrings(body.attribute_delta);
  // resolvePerson always identifies a human caller. The request body must not
  // be able to relabel that caller as a service identity.
  const actor_kind_code = 10 as const;
  const actor_id = personId;

  switch (body.kind) {
    case 'birth':
      return deps.birth({
        asset_id: assetId,
        action_code: body.action_code,
        custodian_kind_code: requireCustodianKind(body.custodian_kind_code),
        custodian_person_id: body.custodian_person_id ?? null,
        custodian_location_id: body.custodian_location_id ?? null,
        actor_kind_code,
        actor_id,
        origin_system_code: body.origin_system_code,
        movement_kind_code: requireMovementKind(body.movement_kind_code),
        event_at,
        attribute_delta,
        corrects_movement_id: body.corrects_movement_id ?? null,
        trigger_code: body.trigger_code ?? null,
        loaner_return_by: body.loaner_return_by ?? null,
        external_id: body.external_id ?? null,
        record_hash: body.record_hash ?? null,
      });
    case 'issue':
      return deps.issue({
        asset_id: assetId,
        from_state_code: body.from_state_code ?? null,
        action_code: body.action_code,
        custodian_kind_code: requireCustodianKind(body.custodian_kind_code),
        custodian_person_id: body.custodian_person_id ?? null,
        custodian_location_id: body.custodian_location_id ?? null,
        actor_kind_code,
        actor_id,
        origin_system_code: body.origin_system_code,
        movement_kind_code: requireMovementKind(body.movement_kind_code),
        event_at,
        attribute_delta,
        corrects_movement_id: body.corrects_movement_id ?? null,
        trigger_code: body.trigger_code ?? null,
        loaner_return_by: body.loaner_return_by ?? null,
        external_id: body.external_id ?? null,
        record_hash: body.record_hash ?? null,
      });
    case 'return':
      return deps.returnAsset({
        asset_id: assetId,
        from_state_code: body.from_state_code ?? null,
        action_code: body.action_code,
        custodian_kind_code: requireCustodianKind(body.custodian_kind_code),
        custodian_person_id: body.custodian_person_id ?? null,
        custodian_location_id: body.custodian_location_id ?? null,
        actor_kind_code,
        actor_id,
        origin_system_code: body.origin_system_code,
        movement_kind_code: requireMovementKind(body.movement_kind_code),
        event_at,
        attribute_delta,
        corrects_movement_id: body.corrects_movement_id ?? null,
        trigger_code: body.trigger_code ?? null,
        loaner_return_by: body.loaner_return_by ?? null,
        external_id: body.external_id ?? null,
        record_hash: body.record_hash ?? null,
      });
    case 'loan':
      return deps.loan({
        asset_id: assetId,
        from_state_code: body.from_state_code ?? null,
        action_code: body.action_code,
        custodian_person_id: body.custodian_person_id ?? null,
        custodian_location_id: body.custodian_location_id ?? null,
        actor_kind_code,
        actor_id,
        origin_system_code: body.origin_system_code,
        event_at,
        attribute_delta,
        corrects_movement_id: body.corrects_movement_id ?? null,
        trigger_code: body.trigger_code ?? null,
        loaner_return_by: body.loaner_return_by ?? null,
        external_id: body.external_id ?? null,
        record_hash: body.record_hash ?? null,
      });
    case 'apply':
      return deps.applyMovement({
        asset_id: assetId,
        from_state_code: body.from_state_code ?? null,
        to_state_code: requireToState(body.to_state_code),
        action_code: body.action_code,
        custodian_kind_code: requireCustodianKind(body.custodian_kind_code),
        custodian_person_id: body.custodian_person_id ?? null,
        custodian_location_id: body.custodian_location_id ?? null,
        actor_kind_code,
        actor_id,
        origin_system_code: body.origin_system_code,
        movement_kind_code: requireMovementKind(body.movement_kind_code),
        event_at,
        attribute_delta,
        corrects_movement_id: body.corrects_movement_id ?? null,
        trigger_code: body.trigger_code ?? null,
        loaner_return_by: body.loaner_return_by ?? null,
        external_id: body.external_id ?? null,
        record_hash: body.record_hash ?? null,
      });
    default: {
      const _exhaustive: never = body.kind;
      throw new ValidationError(`unsupported movement kind: ${String(_exhaustive)}`);
    }
  }
}

function requireCustodianKind(value: 10 | 20 | undefined): 10 | 20 {
  if (value !== 10 && value !== 20) {
    throw new ValidationError('custodian_kind_code must be 10 (Person) or 20 (Location)');
  }
  return value;
}

function requireMovementKind(value: number | undefined): number {
  if (value === undefined) {
    throw new ValidationError('movement_kind_code is required for this kind');
  }
  return value;
}

function requireToState(value: number | undefined): number {
  if (value === undefined) {
    throw new ValidationError('to_state_code is required for kind=apply');
  }
  return value;
}

function parseEventAt(value: string | null | undefined): Date | null {
  if (value === undefined || value === null) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError('event_at must be an ISO-8601 timestamp');
  }
  return parsed;
}

/** Walk a plain object and coerce any `*_paise` string to bigint; 400 on non-integer. */
function parsePaiseStrings(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (!isPlainObject(value)) return value;
  const parsed: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (key.endsWith('_paise')) {
      if (typeof entry !== 'string' || !/^-?\d+$/.test(entry)) {
        throw new ValidationError(`${key} must be an integer paise string`);
      }
      parsed[key] = BigInt(entry);
    } else {
      parsed[key] = entry;
    }
  }
  return parsed;
}

function serializeAsset(row: AssetRow): Readonly<Record<string, unknown>> {
  return {
    asset_id: row.asset_id,
    serial_number: row.serial_number,
    asset_tag: row.asset_tag,
    asset_class_code: row.asset_class_code,
    person_issuable: row.person_issuable,
    location_bound: row.location_bound,
    data_bearing: row.data_bearing,
    vendor_or_seller: row.vendor_or_seller,
    invoice_number: row.invoice_number,
    po_reference: row.po_reference,
    purchase_date: row.purchase_date,
    warranty_until: row.warranty_until,
    applecare_until: row.applecare_until,
    insurance_until: row.insurance_until,
    cpu: row.cpu,
    ram: row.ram,
    disk: row.disk,
    os: row.os,
    model: row.model,
    config_source_code: row.config_source_code,
    config_captured_at: row.config_captured_at,
    merged_into_id: row.merged_into_id,
    active: row.active,
    created_at: row.created_at,
  };
}

function serializeAssetWithState(row: AssetWithState): Readonly<Record<string, unknown>> {
  return {
    ...serializeAsset(row),
    ...(row.asset_class_alias === undefined ? {} : { asset_class_alias: row.asset_class_alias }),
    state_code: row.state_code,
    state_alias: row.state_alias,
    as_of_movement_id: row.as_of_movement_id,
    ...(row.register_facts === undefined ? {} : { register_facts: row.register_facts }),
  };
}

function serializeMovement(row: MovementResultRow): Readonly<Record<string, unknown>> {
  return {
    movement_id: row.movement_id,
    state_code: row.state_code,
    state_alias: row.state_alias,
    as_of_movement_id: row.as_of_movement_id,
  };
}

function sendMappedError(reply: FastifyReply, err: unknown): FastifyReply {
  if (err instanceof ValidationError) {
    return reply.status(400).send({ error: 'bad_request', message: err.message });
  }
  if (err instanceof Error && err.message.includes('NEEDS_LIVE_WIRE')) {
    return reply.status(501).send({ error: err.message });
  }
  if (err instanceof Error && err.name === 'CustodyAccessRefused') return reply.status(403).send({ error: err.name });
  if (err instanceof Error && isNamedRefusal(err)) {
    // Contract refusals: Missing/Invalid/NotFound → 422; everything else (incl.
    // IllegalTransitionRefusedError, DuplicateNormalisedSerialError, MergeSelf*) → 409.
    const status =
      err.name.includes('Invalid') || err.name.includes('Missing') || err.name.includes('NotFound')
        ? 422
        : 409;
    return reply.status(status).send({ error: err.name, message: err.message });
  }
  return reply.status(500).send({ error: 'internal_server_error' });
}

const NAMED_REFUSALS = new Set([
  'DuplicateNormalisedSerialError',
  'MergeSelfRefusedError',
  'IllegalTransitionRefusedError',
  'CustodySafetyRefused',
  'DeadCustodianRefusedError',
  'ActorMissingError',
  'ServiceActorOnWipeRefusedError',
  'EventAtMissingRefusedError',
  'ExternalIdMissingRefusedError',
  'ExternalCorrectionRequiredRefusedError',
]);

function isNamedRefusal(err: Error): boolean {
  return NAMED_REFUSALS.has(err.name);
}

function isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

// ---------------------------------------------------------------------------
// Schemas — declare-everything discipline (R35).
// ---------------------------------------------------------------------------

const errorResponseSchema = {
  type: 'object',
  required: ['error'],
  properties: {
    error: { type: 'string' },
    message: { type: 'string' },
  },
} as const;

const assetRowSchema = {
  type: 'object',
  required: [
    'asset_id',
    'serial_number',
    'asset_tag',
    'asset_class_code',
    'person_issuable',
    'location_bound',
    'data_bearing',
    'vendor_or_seller',
    'invoice_number',
    'po_reference',
    'purchase_date',
    'warranty_until',
    'applecare_until',
    'insurance_until',
    'cpu',
    'ram',
    'disk',
    'os',
    'model',
    'config_source_code',
    'config_captured_at',
    'merged_into_id',
    'active',
    'created_at',
  ],
  properties: {
    asset_id: { type: 'string' },
    serial_number: { type: ['string', 'null'] },
    asset_tag: { type: ['string', 'null'] },
    asset_class_code: { type: 'integer' },
    asset_class_alias: { type: ['string', 'null'] },
    person_issuable: { type: 'boolean' },
    location_bound: { type: 'boolean' },
    data_bearing: { type: 'boolean' },
    vendor_or_seller: { type: ['string', 'null'] },
    invoice_number: { type: ['string', 'null'] },
    po_reference: { type: ['string', 'null'] },
    purchase_date: { type: ['string', 'null'] },
    warranty_until: { type: ['string', 'null'] },
    applecare_until: { type: ['string', 'null'] },
    insurance_until: { type: ['string', 'null'] },
    cpu: { type: ['string', 'null'] },
    ram: { type: ['string', 'null'] },
    disk: { type: ['string', 'null'] },
    os: { type: ['string', 'null'] },
    model: { type: ['string', 'null'] },
    config_source_code: { type: ['integer', 'null'] },
    config_captured_at: { type: ['string', 'null'] },
    merged_into_id: { type: ['string', 'null'] },
    active: { type: 'boolean' },
    created_at: { type: 'string' },
  },
} as const;

const assetWithStateSchema = {
  type: 'object',
  required: [...assetRowSchema.required, 'state_code', 'state_alias', 'as_of_movement_id'],
  properties: {
    ...assetRowSchema.properties,
    state_code: { type: ['integer', 'null'] },
    state_alias: { type: ['string', 'null'] },
    as_of_movement_id: { type: ['string', 'null'] },
  },
} as const;

const movementResultSchema = {
  type: 'object',
  required: ['movement_id', 'state_code', 'state_alias', 'as_of_movement_id'],
  properties: {
    movement_id: { type: 'string' },
    state_code: { type: 'integer' },
    state_alias: { type: ['string', 'null'] },
    as_of_movement_id: { type: 'string' },
  },
} as const;

const registerSchema = {
  body: {
    type: 'object',
    required: ['asset_class_code', 'person_issuable', 'location_bound', 'data_bearing'],
    additionalProperties: false,
    description: 'Register an asset. Birth provenance (vendor/invoice/PO/purchase/warranty) lands in the body at PO time.',
    properties: {
      serial_number: { type: ['string', 'null'] },
      asset_tag: { type: ['string', 'null'] },
      asset_class_code: { type: 'integer' },
      person_issuable: { type: 'boolean' },
      location_bound: { type: 'boolean' },
      data_bearing: { type: 'boolean' },
      vendor_or_seller: { type: ['string', 'null'] },
      invoice_number: { type: ['string', 'null'] },
      po_reference: { type: ['string', 'null'] },
      purchase_date: { type: ['string', 'null'] },
      warranty_until: { type: ['string', 'null'] },
      applecare_until: { type: ['string', 'null'] },
      insurance_until: { type: ['string', 'null'] },
      cpu: { type: ['string', 'null'] },
      ram: { type: ['string', 'null'] },
      disk: { type: ['string', 'null'] },
      os: { type: ['string', 'null'] },
      model: { type: ['string', 'null'] },
      config_source_code: { type: ['integer', 'null'] },
      config_captured_at: { type: ['string', 'null'] },
    },
  },
  response: {
    201: assetRowSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    409: errorResponseSchema,
    501: errorResponseSchema,
    500: errorResponseSchema,
  },
} as const;

const getByIdSchema = {
  params: {
    type: 'object',
    required: ['assetId'],
    properties: { assetId: { type: 'string', minLength: 1 } },
  },
  response: {
    200: assetWithStateSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    501: errorResponseSchema,
    500: errorResponseSchema,
  },
} as const;

const getBySerialSchema = {
  params: {
    type: 'object',
    required: ['serial'],
    properties: { serial: { type: 'string', minLength: 1 } },
  },
  response: {
    200: assetWithStateSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    501: errorResponseSchema,
    500: errorResponseSchema,
  },
} as const;

const movementSchema = {
  params: {
    type: 'object',
    required: ['assetId'],
    properties: { assetId: { type: 'string', minLength: 1 } },
  },
  body: {
    type: 'object',
    required: ['kind', 'action_code', 'origin_system_code'],
    additionalProperties: false,
    properties: {
      kind: { type: 'string', enum: ['birth', 'issue', 'return', 'loan', 'apply'] },
      from_state_code: { type: ['integer', 'null'] },
      to_state_code: { type: 'integer' },
      action_code: { type: 'integer' },
      custodian_kind_code: { type: 'integer', enum: [10, 20] },
      custodian_person_id: { type: ['string', 'null'] },
      custodian_location_id: { type: ['string', 'null'] },
      origin_system_code: { type: 'integer' },
      movement_kind_code: { type: 'integer' },
      event_at: { type: ['string', 'null'], format: 'date-time' },
      attribute_delta: {
        type: ['object', 'null'],
        description:
          'Any *_paise entries must be integer paise strings; route parses them to bigint before the service call (bigint does not survive JSON).',
        additionalProperties: true,
      },
      corrects_movement_id: { type: ['string', 'null'] },
      trigger_code: { type: ['integer', 'null'] },
      loaner_return_by: { type: ['string', 'null'] },
      external_id: { type: ['string', 'null'] },
      record_hash: { type: ['string', 'null'] },
    },
  },
  response: {
    201: movementResultSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    409: errorResponseSchema,
    422: errorResponseSchema,
    501: errorResponseSchema,
    500: errorResponseSchema,
  },
} as const;

const mergeSchema = {
  body: {
    type: 'object',
    required: ['losing_asset_id', 'winning_asset_id', 'reason', 'merged_at'],
    additionalProperties: false,
    properties: {
      losing_asset_id: { type: 'string', minLength: 1 },
      winning_asset_id: { type: 'string', minLength: 1 },
      reason: { type: 'string', minLength: 1 },
      merged_at: { type: 'string', minLength: 1 },
    },
  },
  response: {
    200: assetRowSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    409: errorResponseSchema,
    501: errorResponseSchema,
    500: errorResponseSchema,
  },
} as const;
