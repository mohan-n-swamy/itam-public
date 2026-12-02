// rigor: small — bounded loan-extension slice under root-ratified
// root-feedback.md; own exclusive allowlist, no new architectural surface.
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type {
  ActorRef,
  ItamRequestRow,
  RequestStamp,
  SubmitRequestInput,
  TransitionInput,
  PortalRequestRead,
  decidePortalRequest,
  verifyPortalRequest,
  fulfilPortalRequest,
  executePortalRequest,
  completePortalComponentUpgrade,
  LoanExtensionRead,
  requestLoanExtension,
  decideLoanExtension,
  executeLoanExtension,
  readPortalLoanExtension,
  listPortalLoanExtensions,
  // rigor: small — Astra corrective pass, same bounded loan-extension slice.
} from '../../services/request-workflow.js';
import type { FulfilmentQuery, FulfilmentVerdict } from '../../services/fulfilment-resolver.js';
import type { CatalogSkuDetail, CatalogSkuDetailUnpriced, SkuCode } from '../../services/catalog.js';

export type RequestListFilters = Readonly<{
  requester_person_id?: string;
  request_state_code?: number;
  sku_code?: number;
  trigger_code?: number;
  beneficiary_id?: string;
  beneficiary_kind?: 'provisional' | 'reconciled';
}>;

export type RequestRead = Readonly<{
  request: ItamRequestRow;
  stamp: RequestStamp;
}> & Partial<Pick<PortalRequestRead, 'requester' | 'beneficiary' | 'approvers' | 'allowed_actions' | 'events' | 'pending_reason'>>;

export type RequestRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  submitRequest(input: SubmitRequestInput): Promise<Readonly<{ request: ItamRequestRow; stamp: RequestStamp }>>;
  getRequest(requestId: string, personId: string): Promise<RequestRead | null>;
  listRequests(filters: RequestListFilters, personId: string): Promise<readonly RequestRead[]>;
  transition(input: TransitionInput): Promise<RequestStamp>;
  resolveFulfilment(input: FulfilmentQuery): Promise<FulfilmentVerdict>;
  getCurrentSku(skuId: SkuCode): Promise<CatalogSkuDetail | CatalogSkuDetailUnpriced>;
  // rigor: small — same bounded loan-extension slice as above.
  decideRequest?: (input: Parameters<typeof decidePortalRequest>[1]) => Promise<PortalRequestRead>;
  verifyRequest?: (input: Parameters<typeof verifyPortalRequest>[1]) => Promise<PortalRequestRead>;
  fulfilRequest?: (input: Parameters<typeof fulfilPortalRequest>[1]) => Promise<PortalRequestRead>;
  executeRequest?: (input: Parameters<typeof executePortalRequest>[1]) => Promise<PortalRequestRead>;
  completeComponentUpgrade?: (input: Parameters<typeof completePortalComponentUpgrade>[1]) => Promise<PortalRequestRead>;
  // rigor: small — Astra corrective pass, same bounded loan-extension slice.
  requestLoanExtension?: (input: Parameters<typeof requestLoanExtension>[1]) => Promise<LoanExtensionRead>;
  decideLoanExtension?: (input: Parameters<typeof decideLoanExtension>[1]) => Promise<LoanExtensionRead>;
  executeLoanExtension?: (input: Parameters<typeof executeLoanExtension>[1]) => Promise<LoanExtensionRead>;
  getLoanExtension?: (extensionId: string, personId: string) => Promise<LoanExtensionRead | null>;
  listLoanExtensions?: (personId: string) => Promise<readonly LoanExtensionRead[]>;
}>;

type SubmitBody = Readonly<{
  idempotency_key: string;
  requester_employee_id?: string;
  existing_asset_id?: string;
  request_reason?: string;
  trigger_code: number;
  sku_code?: number | null;
  platform_choice?: boolean | null;
  beneficiary?: Readonly<{ full_name: string; start_date: string; role_text?: string | null; level_text?: string | null;
    location_text?: string | null; hiring_manager_person_id: string }>;
  beneficiary_provisional_id?: string;
}>;

type TransitionBody = Readonly<{
  to_state: number;
  delta?: Readonly<Record<string, unknown>>;
}>;

type FulfilmentQuerystring = Readonly<{
  requester_person_id?: string;
  sku_code: number;
  office_city: string;
  trigger_code: number;
  hardware_constraint_shown?: boolean;
}>;

type RequestListQuerystring = Readonly<{
  requester_person_id?: string;
  request_state_code?: number;
  sku_code?: number;
  trigger_code?: number;
  beneficiary_id?: string;
  beneficiary_kind?: 'provisional' | 'reconciled';
}>;

export function registerRequestRoutes(app: FastifyInstance, deps: RequestRouteDeps): void {
  app.post<{ Body: SubmitBody }>('/api/requests', { schema: submitSchema }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    try {
      const personId = await deps.resolvePerson(request);
      const body = parseSubmitBody(request.body, personId);
      const result = await deps.submitRequest({
        ...body,
        actor: actorFromPerson(personId),
      });
      return reply.status(201).send(serializeRequestRead(result));
    } catch (err) {
      return sendMappedError(reply, err);
    }
  });

  app.get<{ Params: { requestId: string } }>('/api/requests/:requestId', { schema: getRequestSchema }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    try {
      const personId = await deps.resolvePerson(request);
      const read = await deps.getRequest(request.params.requestId, personId);
      if (!read) return reply.status(404).send({ error: 'not_found' });
      return serializeRequestRead(read);
    } catch (err) {
      return sendMappedError(reply, err);
    }
  });

  app.get<{ Querystring: RequestListQuerystring }>('/api/requests', { schema: listRequestsSchema }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    try {
      const personId = await deps.resolvePerson(request);
      const reads = await deps.listRequests(request.query, personId);
      return { requests: reads.map(serializeRequestRead) };
    } catch (err) {
      return sendMappedError(reply, err);
    }
  });

  app.post<{ Params: { requestId: string }; Body: TransitionBody }>(
    '/api/requests/:requestId/transition',
    { schema: transitionSchema },
    async (request, reply) => {
      try {
        const personId = await deps.resolvePerson(request);
        const stamp = await deps.transition({
          request_id: request.params.requestId,
          to_state_code: request.body.to_state,
          actor: actorFromPerson(personId),
          delta: parsePaiseStrings(request.body.delta ?? {}),
        });
        return serializeStamp(stamp);
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  app.get<{ Params: { requestId: string }; Querystring: FulfilmentQuerystring }>(
    '/api/requests/:requestId/fulfilment',
    { schema: fulfilmentSchema },
    async (request, reply) => {
      try {
        const personId = await deps.resolvePerson(request);
        const read = await deps.getRequest(request.params.requestId, personId);
        if (!read) return reply.status(404).send({ error: 'not_found' });
        if (!read.requester || read.request.sku_code === null) throw new ValidationError('The stored request is not ready for fulfilment');
        const beneficiary = read.beneficiary ?? null;
        const verdict = await deps.resolveFulfilment({
          request_id: request.params.requestId,
          requester_person_id: beneficiary ? beneficiary.reconciled_person_id : read.requester.person_id,
          sku_code: read.request.sku_code,
          office_city: beneficiary ? beneficiary.office_city : read.requester.office_city,
          beneficiary_unreconciled: beneficiary !== null && beneficiary.reconciled_person_id === null,
          trigger_code: read.request.trigger_code as FulfilmentQuery['trigger_code'],
          diagnosis:
            request.query.hardware_constraint_shown === undefined
              ? undefined
              : { hardware_constraint_shown: request.query.hardware_constraint_shown },
        });
        return verdict;
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  app.get<{ Params: { skuId: string } }>('/api/catalog/skus/:skuId/current', { schema: currentSkuSchema }, async (request, reply) => {
    try {
      await deps.resolvePerson(request);
      const skuId = parseSkuId(request.params.skuId);
      const detail = await deps.getCurrentSku(skuId);
      return serializeSkuDetail(detail);
    } catch (err) {
      return sendMappedError(reply, err);
    }
  });
  registerPortalOperation(app, deps, 'decision', decisionBodySchema, deps.decideRequest);
  registerPortalOperation(app, deps, 'evidence', evidenceBodySchema, deps.verifyRequest);
  registerPortalOperation(app, deps, 'fulfilment', fulfilmentBodySchema, deps.fulfilRequest);
  registerPortalOperation(app, deps, 'execute', executeBodySchema, deps.executeRequest);
  registerPortalOperation(app, deps, 'complete-component', completeComponentBodySchema, deps.completeComponentUpgrade);
  registerLoanExtensionRoutes(app, deps);
}

// rigor: small — Astra corrective pass. Bounded loan-extension slice; own
// request-shaped resource, distinct from /api/requests (§0.2's closed
// five-trigger acquisition vocabulary is untouched). authorizeRoute
// (src/services/access-policy.ts, root-owned) has no case for these five
// paths yet — see integration.md for the exact cases root needs to add;
// until then these 404 in the router unless mounted, and are refused 403 by
// the shared authorizer once mounted without a matching case.
function registerLoanExtensionRoutes(app: FastifyInstance, deps: RequestRouteDeps): void {
  if (deps.requestLoanExtension) {
    app.post<{ Body: LoanExtensionRequestBody }>('/api/loan-extensions', { schema: loanExtensionRequestSchema }, async (request, reply) => {
      try {
        const personId = await deps.resolvePerson(request);
        const body = request.body;
        const result = await deps.requestLoanExtension!({
          idempotency_key: body.idempotency_key,
          requester_employee_id: body.requester_employee_id ?? personId,
          asset_id: body.asset_id,
          requested_return_by: body.requested_return_by,
          reason: body.reason,
          actor: { actor_employee_id: personId, actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 },
        });
        reply.header('Cache-Control', 'no-store');
        return reply.status(201).send(serializeLoanExtensionRead(result));
      } catch (err) { return sendMappedError(reply, err); }
    });
  }
  if (deps.decideLoanExtension) {
    app.post<{ Params: { extensionId: string }; Body: LoanExtensionDecisionBody }>(
      '/api/loan-extensions/:extensionId/decision', { schema: loanExtensionDecisionSchema },
      async (request, reply) => {
        try {
          const person_id = await deps.resolvePerson(request);
          const result = await deps.decideLoanExtension!({
            idempotency_key: request.body.idempotency_key, extension_id: request.params.extensionId, person_id,
            expected_state_code: request.body.expected_state_code, action: request.body.action, reason: request.body.reason,
          });
          reply.header('Cache-Control', 'no-store');
          return serializeLoanExtensionRead(result);
        } catch (err) { return sendMappedError(reply, err); }
      },
    );
  }
  if (deps.executeLoanExtension) {
    app.post<{ Params: { extensionId: string }; Body: LoanExtensionExecuteBody }>(
      '/api/loan-extensions/:extensionId/execute', { schema: loanExtensionExecuteSchema },
      async (request, reply) => {
        try {
          const person_id = await deps.resolvePerson(request);
          const result = await deps.executeLoanExtension!({
            idempotency_key: request.body.idempotency_key, extension_id: request.params.extensionId, person_id,
            expected_state_code: request.body.expected_state_code,
          });
          reply.header('Cache-Control', 'no-store');
          return serializeLoanExtensionRead(result);
        } catch (err) { return sendMappedError(reply, err); }
      },
    );
  }
  if (deps.getLoanExtension) {
    app.get<{ Params: { extensionId: string } }>('/api/loan-extensions/:extensionId', { schema: getLoanExtensionSchema }, async (request, reply) => {
      reply.header('Cache-Control', 'no-store');
      try {
        const personId = await deps.resolvePerson(request);
        const read = await deps.getLoanExtension!(request.params.extensionId, personId);
        if (!read) return reply.status(404).send({ error: 'not_found' });
        return serializeLoanExtensionRead(read);
      } catch (err) { return sendMappedError(reply, err); }
    });
  }
  if (deps.listLoanExtensions) {
    app.get('/api/loan-extensions', { schema: listLoanExtensionsSchema }, async (request, reply) => {
      reply.header('Cache-Control', 'no-store');
      try {
        const personId = await deps.resolvePerson(request);
        const reads = await deps.listLoanExtensions!(personId);
        return { extensions: reads.map(serializeLoanExtensionRead) };
      } catch (err) { return sendMappedError(reply, err); }
    });
  }
}

type LoanExtensionRequestBody = Readonly<{
  idempotency_key: string; requester_employee_id?: string; asset_id: string; requested_return_by: string; reason: string;
}>;
type LoanExtensionDecisionBody = Readonly<{ idempotency_key: string; expected_state_code: number; action: 'approve' | 'reject'; reason?: string }>;
type LoanExtensionExecuteBody = Readonly<{ idempotency_key: string; expected_state_code: number }>;

function serializeLoanExtensionRead(read: LoanExtensionRead): Readonly<Record<string, unknown>> {
  return {
    extension: { ...read.extension, created_at: read.extension.created_at.toISOString() },
    extension_state_code: read.extension_state_code,
    last_transition_at: read.last_transition_at.toISOString(),
    allowed_actions: read.allowed_actions,
    events: read.events.map(event => ({ ...event, event_id: event.event_id.toString(), event_at: event.event_at.toISOString() })),
  };
}

const loanExtensionReadSchema = {
  type: 'object', required: ['extension', 'extension_state_code', 'last_transition_at', 'allowed_actions', 'events'],
  properties: {
    extension: { type: 'object', additionalProperties: true },
    extension_state_code: { type: 'integer' },
    last_transition_at: { type: 'string', format: 'date-time' },
    allowed_actions: { type: 'array', items: { type: 'string', enum: ['approve', 'reject', 'execute'] } },
    events: { type: 'array', items: { type: 'object', additionalProperties: true } },
  },
} as const;

// rigor: small — bounded loan-extension slice; local error-response literal
// avoids a forward reference to the shared const declared later in this file.
const loanExtensionErrorResponse = { type: 'object', required: ['error'],
  properties: { error: { type: 'string' }, message: { type: 'string' } } } as const;

// rigor: small — Astra corrective pass: flow 14 (1410-1440), idempotency_key
// required on decide/execute (custody-portal.ts's own idempotency posture).
const loanExtensionRequestSchema = {
  body: { type: 'object', additionalProperties: false, required: ['idempotency_key', 'asset_id', 'requested_return_by', 'reason'],
    properties: {
      idempotency_key: { type: 'string', minLength: 1 },
      requester_employee_id: { type: 'string', minLength: 1 },
      asset_id: { type: 'string', format: 'uuid' },
      requested_return_by: { type: 'string', format: 'date' },
      reason: { type: 'string', minLength: 1, maxLength: 2000 },
    } },
  response: { 201: loanExtensionReadSchema, 400: loanExtensionErrorResponse, 403: loanExtensionErrorResponse,
    409: loanExtensionErrorResponse, 422: loanExtensionErrorResponse },
} as const;

const loanExtensionDecisionSchema = {
  params: { type: 'object', required: ['extensionId'], properties: { extensionId: { type: 'string', format: 'uuid' } } },
  body: { type: 'object', additionalProperties: false, required: ['idempotency_key', 'expected_state_code', 'action'],
    properties: { idempotency_key: { type: 'string', minLength: 1 }, expected_state_code: { type: 'integer', minimum: 1410, maximum: 1440 },
      action: { type: 'string', enum: ['approve', 'reject'] }, reason: { type: 'string', maxLength: 1000 } } },
  response: { 200: loanExtensionReadSchema, 400: loanExtensionErrorResponse, 403: loanExtensionErrorResponse, 409: loanExtensionErrorResponse },
} as const;

const loanExtensionExecuteSchema = {
  params: { type: 'object', required: ['extensionId'], properties: { extensionId: { type: 'string', format: 'uuid' } } },
  body: { type: 'object', additionalProperties: false, required: ['idempotency_key', 'expected_state_code'],
    properties: { idempotency_key: { type: 'string', minLength: 1 }, expected_state_code: { type: 'integer', minimum: 1410, maximum: 1440 } } },
  response: { 200: loanExtensionReadSchema, 400: loanExtensionErrorResponse, 403: loanExtensionErrorResponse, 409: loanExtensionErrorResponse },
} as const;

const getLoanExtensionSchema = {
  params: { type: 'object', required: ['extensionId'], properties: { extensionId: { type: 'string', format: 'uuid' } } },
  response: { 200: loanExtensionReadSchema, 403: loanExtensionErrorResponse, 404: loanExtensionErrorResponse },
} as const;

const listLoanExtensionsSchema = {
  response: { 200: { type: 'object', required: ['extensions'], properties: { extensions: { type: 'array', items: loanExtensionReadSchema } } } },
} as const;

function registerPortalOperation<T extends { request_id: string; person_id: string }>(
  app: FastifyInstance, deps: RequestRouteDeps, path: string, bodySchema: object,
  operation: ((input: T) => Promise<PortalRequestRead>) | undefined,
): void {
  if (!operation) return;
  app.post<{ Params: { requestId: string }; Body: Omit<T, 'request_id' | 'person_id'> }>(
    `/api/requests/:requestId/${path}`, { schema: { body: bodySchema,
      params: { type: 'object', required: ['requestId'], properties: { requestId: { type: 'string', format: 'uuid' } } },
      response: { 200: requestReadSchema, 400: errorResponseSchema, 403: errorResponseSchema, 409: errorResponseSchema } } },
    async (request, reply) => {
      try {
        const person_id = await deps.resolvePerson(request);
        const result = await operation({ ...(request.body as object), request_id: request.params.requestId, person_id } as T);
        reply.header('Cache-Control', 'no-store');
        return serializeRequestRead(result);
      } catch (err) { return sendMappedError(reply, err); }
    });
}

function actorFromPerson(personId: string): ActorRef {
  return {
    actor_employee_id: personId,
    actor_role: 'requester',
    actor_role_code: 20, // C35 request_actor_role: Employee; portal service re-resolves authority.
    origin_system_code: 10, // M02 Portal.
  };
}

function parseSubmitBody(body: SubmitBody, personId: string): Omit<SubmitRequestInput, 'actor'> {
  return {
    idempotency_key: body.idempotency_key,
    requester_employee_id: body.requester_employee_id ?? personId,
    trigger_code: body.trigger_code,
    ...(body.existing_asset_id !== undefined ? { existing_asset_id: body.existing_asset_id } : {}),
    ...(body.request_reason !== undefined ? { request_reason: body.request_reason } : {}),
    sku_code: body.sku_code ?? null,
    platform_choice: body.platform_choice ?? null,
    ...(body.beneficiary ? { beneficiary: { full_name: body.beneficiary.full_name, start_date: body.beneficiary.start_date,
      role_text: body.beneficiary.role_text ?? null, level_text: body.beneficiary.level_text ?? null,
      location_text: body.beneficiary.location_text ?? null, hiring_manager_person_id: body.beneficiary.hiring_manager_person_id } } : {}),
    ...(body.beneficiary_provisional_id ? { beneficiary_provisional_id: body.beneficiary_provisional_id } : {}),
  };
}

function parseSkuId(value: string): SkuCode {
  const parsed = Number(value);
  if (![1, 2, 3, 4].includes(parsed)) {
    throw new ValidationError('skuId must be one of 1, 2, 3, 4');
  }
  return parsed as SkuCode;
}

function parsePaiseStrings(value: unknown): Readonly<Record<string, unknown>> {
  if (!isPlainObject(value)) return {};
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

export function serializeRequestRead(read: RequestRead): Readonly<Record<string, unknown>> {
  return {
    request: serializeRequest(read.request),
    stamp: serializeStamp(read.stamp),
    ...(read.allowed_actions === undefined ? {} : {
      requester: read.requester, beneficiary: read.beneficiary, approvers: read.approvers, allowed_actions: read.allowed_actions,
      pending_reason: read.pending_reason,
      events: read.events?.map(event => ({ ...event, event_id: event.event_id.toString(),
        corrects_event_id: event.corrects_event_id?.toString() ?? null, event_at: event.event_at.toISOString() })),
    }),
  };
}

function serializeRequest(row: ItamRequestRow): Readonly<Record<string, unknown>> {
  return {
    request_id: row.request_id,
    idempotency_key: row.idempotency_key,
    request_ref: row.request_ref,
    requester_employee_id: row.requester_employee_id,
    beneficiary_provisional_id: row.beneficiary_provisional_id ?? null,
    trigger_code: row.trigger_code,
    software_product_id: row.software_product_id ?? null,
    sku_code: row.sku_code,
    platform_choice: row.platform_choice,
    created_at: row.created_at.toISOString(),
  };
}

function serializeStamp(stamp: RequestStamp): Readonly<Record<string, unknown>> {
  return {
    request_id: stamp.request_id,
    request_ref: stamp.request_ref,
    request_state_code: stamp.request_state_code,
    submitted_at: stamp.submitted_at?.toISOString() ?? null,
    last_transition_at: stamp.last_transition_at.toISOString(),
    terminal_outcome: stamp.terminal_outcome,
  };
}

function serializeSkuDetail(detail: CatalogSkuDetail | CatalogSkuDetailUnpriced): Readonly<Record<string, unknown>> {
  const price = detail.unit_price === 'NEEDS_LIVE_WIRE' ? null : detail.unit_price;
  return {
    sku_code: detail.sku_code,
    sku_alias: detail.sku_alias,
    spec_text: detail.spec_text,
    unit_price_paise: price?.amount_paise.toString() ?? null,
    currency: price?.currency ?? null,
    price_status: price === null ? 'NEEDS_LIVE_WIRE' : 'resolved',
    active: detail.active,
    platform_choice_allowed: detail.platform_choice_allowed,
  };
}

// rigor: small — same bounded loan-extension slice; mirrors the acquisition
// Access/Input/Conflict mapping exactly for the three loan-extension error classes.
function sendMappedError(reply: FastifyReply, err: unknown): FastifyReply {
  if (err instanceof Error && ['RequestAccessError', 'RequestInputError', 'RequestConflictError',
      'LoanExtensionAccessError', 'LoanExtensionRefusedError', 'LoanExtensionConflictError'].includes(err.constructor.name)) {
    const status = ['RequestAccessError', 'LoanExtensionAccessError'].includes(err.constructor.name) ? 403
      : err.constructor.name === 'RequestInputError' ? 400
      : ['RequestConflictError', 'LoanExtensionConflictError'].includes(err.constructor.name) ? 409
      : 400; // LoanExtensionRefusedError: bad input/business-rule refusal, same class as RequestInputError
    return reply.status(status).send({ error: err.constructor.name, message: err.message });
  }
  if (err instanceof ValidationError) {
    return reply.status(400).send({ error: 'bad_request', message: err.message });
  }
  if (err instanceof Error && err.message.includes('NEEDS_LIVE_WIRE')) {
    return reply.status(501).send({ error: err.message });
  }
  if (err instanceof Error && isNamedRefusal(err)) {
    const className = err.constructor.name;
    const status = className.includes('Invalid') || className.includes('Missing') || className.includes('NotFound') ? 422 : 409;
    return reply.status(status).send({ error: className, message: err.message });
  }
  return reply.status(500).send({ error: 'internal_server_error' });
}

function isNamedRefusal(err: Error): boolean {
  return err.constructor.name !== 'Error' && err.constructor.name.endsWith('Error');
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

const stampSchema = {
  type: 'object',
  required: ['request_id', 'request_ref', 'request_state_code', 'submitted_at', 'last_transition_at', 'terminal_outcome'],
  properties: {
    request_id: { type: 'string' },
    request_ref: { type: ['string', 'null'] },
    request_state_code: { type: 'integer' },
    submitted_at: { type: ['string', 'null'], format: 'date-time' },
    last_transition_at: { type: 'string', format: 'date-time' },
    terminal_outcome: { type: ['string', 'null'], enum: ['issued', 'component_upgraded', 'rejected', 'cancelled', 'expired', null] },
  },
} as const;

const requestReadSchema = {
  type: 'object',
  required: ['request', 'stamp'],
  properties: {
    request: {
      type: 'object',
      required: [
        'request_id',
        'idempotency_key',
        'request_ref',
        'requester_employee_id',
        'beneficiary_provisional_id',
        'trigger_code',
        'sku_code',
        'platform_choice',
        'created_at',
      ],
      properties: {
        request_id: { type: 'string' },
        idempotency_key: { type: 'string' },
        request_ref: { type: ['string', 'null'] },
        requester_employee_id: { type: 'string' },
        beneficiary_provisional_id: { type: ['string', 'null'] },
        trigger_code: { type: ['integer', 'null'] },
        software_product_id: { type: ['string', 'null'] },
        sku_code: { type: ['integer', 'null'] },
        platform_choice: { type: ['boolean', 'null'] },
        created_at: { type: 'string', format: 'date-time' },
      },
    },
    stamp: stampSchema,
    requester: { type: 'object', additionalProperties: true },
    beneficiary: { type: ['object', 'null'], additionalProperties: true },
    approvers: { type: 'array', items: { type: 'object', additionalProperties: true } },
    allowed_actions: { type: 'array', items: { type: 'string' } },
    events: { type: 'array', items: { type: 'object', additionalProperties: true } },
    pending_reason: { type: ['string', 'null'] },
  },
} as const;

const expectedState = { type: 'integer', minimum: 205, maximum: 290 } as const;
const reference = { type: 'string', minLength: 1, maxLength: 2000 } as const;
const executeBodySchema = { type: 'object', additionalProperties: false, required: ['expected_state_code'],
  properties: { expected_state_code: expectedState } } as const;
const completeComponentBodySchema = { type: 'object', additionalProperties: false,
  required: ['expected_state_code', 'idempotency_key', 'serial_number', 'observed_at', 'evidence_ref', 'installed_ram_gb', 'functional_check_passed', 'actual_cost_paise'],
  properties: { expected_state_code: { const: 250 }, idempotency_key: { type: 'string', format: 'uuid' },
    serial_number: { type: 'string', minLength: 1, maxLength: 100 }, observed_at: { type: 'string', format: 'date-time' },
    evidence_ref: reference, installed_ram_gb: { type: 'integer', minimum: 16, maximum: 1024 },
    functional_check_passed: { const: true }, actual_cost_paise: { type: 'integer', minimum: 0, maximum: 2147483647 } } } as const;
const decisionBodySchema = { type: 'object', additionalProperties: false, required: ['expected_state_code', 'action'],
  properties: { expected_state_code: expectedState, action: { type: 'string', enum: ['approve', 'reject', 'cancel'] },
    reason: { type: 'string', maxLength: 1000 } } } as const;
const evidenceBodySchema = { type: 'object', additionalProperties: false, required: ['expected_state_code', 'evidence'],
  properties: { expected_state_code: expectedState, evidence: { type: 'object', additionalProperties: false,
    required: ['evidence_ref', 'facts', 'sku_code'], properties: { evidence_ref: reference,
      asset_id: { type: 'string', format: 'uuid' }, sku_code: { type: 'integer', enum: [1, 2, 3, 4] },
      facts: { type: 'object', maxProperties: 20, additionalProperties: { type: ['string', 'boolean', 'integer'], maxLength: 2000 } } } } } } as const;
const fulfilmentBodySchema = { type: 'object', additionalProperties: false, required: ['expected_state_code', 'fulfilment'],
  properties: { expected_state_code: expectedState, fulfilment: { type: 'object', additionalProperties: false,
    required: ['evidence_ref', 'verdict'], properties: { evidence_ref: reference, asset_id: { type: 'string', format: 'uuid' },
      component_upgrade: { type: 'object', additionalProperties: false,
        required: ['target_ram_gb', 'quoted_cost_paise', 'remaining_life_until', 'eligibility_ref', 'memory_upgradeable', 'max_memory_gb', 'compatibility_ref'],
        properties: { target_ram_gb: { type: 'integer', minimum: 16, maximum: 1024 },
          quoted_cost_paise: { type: 'integer', minimum: 0, maximum: 2147483647 },
          remaining_life_until: { type: 'string', format: 'date' }, eligibility_ref: { type: 'string', minLength: 1, maxLength: 500 },
          memory_upgradeable: { const: true }, max_memory_gb: { type: 'integer', minimum: 16, maximum: 1024 },
          compatibility_ref: { type: 'string', minLength: 1, maxLength: 500 } } },
      city_confirmed: { type: 'boolean' }, verdict: { type: 'object', additionalProperties: false,
        required: ['selected_rung', 'rungs'], properties: { selected_rung: { type: 'integer', enum: [2, 4, 9] },
          rungs: { type: 'array', minItems: 1, maxItems: 10, items: { type: 'object', additionalProperties: false,
            required: ['rung', 'outcome', 'reason_code', 'reason_detail'], properties: {
              rung: { type: 'integer', minimum: 0, maximum: 9 }, outcome: { type: 'string', enum: ['passed', 'refused', 'unevaluable'] },
              reason_code: { type: 'string', minLength: 1, maxLength: 100 }, reason_detail: reference } } } } } } } } } as const;

const errorResponseSchema = {
  type: 'object',
  required: ['error'],
  properties: {
    error: { type: 'string' },
    message: { type: 'string' },
  },
} as const;

const submitSchema = {
  body: {
    type: 'object',
    required: ['idempotency_key', 'trigger_code'],
    additionalProperties: false,
    properties: {
      existing_asset_id: { type: 'string', format: 'uuid' }, request_reason: { type: 'string', minLength: 1, maxLength: 2000 },
      idempotency_key: { type: 'string', minLength: 1 },
      requester_employee_id: { type: 'string', minLength: 1 },
      trigger_code: { type: 'integer' },
      sku_code: { type: ['integer', 'null'] },
      platform_choice: { type: ['boolean', 'null'] },
      beneficiary_provisional_id: { type: 'string', format: 'uuid' },
      beneficiary: { type: 'object', additionalProperties: false,
        required: ['full_name', 'start_date', 'hiring_manager_person_id'], properties: {
          full_name: { type: 'string', minLength: 1, maxLength: 200 }, start_date: { type: 'string', format: 'date' },
          role_text: { type: ['string', 'null'], maxLength: 200 }, level_text: { type: ['string', 'null'], maxLength: 100 },
          location_text: { type: ['string', 'null'], maxLength: 200 }, hiring_manager_person_id: { type: 'string', minLength: 1 } } },
    },
  },
  response: { 201: requestReadSchema, 400: errorResponseSchema, 409: errorResponseSchema, 422: errorResponseSchema, 500: errorResponseSchema },
} as const;

const getRequestSchema = {
  params: { type: 'object', required: ['requestId'], properties: { requestId: { type: 'string' } } },
  response: { 200: requestReadSchema, 404: errorResponseSchema, 500: errorResponseSchema },
} as const;

const listRequestsSchema = {
  querystring: {
    type: 'object',
    additionalProperties: false,
    properties: {
      requester_person_id: { type: 'string' },
      request_state_code: { type: 'integer' },
      sku_code: { type: 'integer' },
      trigger_code: { type: 'integer' },
      beneficiary_id: { type: 'string' },
      beneficiary_kind: { type: 'string', enum: ['provisional', 'reconciled'] },
    },
  },
  response: {
    200: { type: 'object', required: ['requests'], properties: { requests: { type: 'array', items: requestReadSchema } } },
    500: errorResponseSchema,
  },
} as const;

const transitionSchema = {
  params: { type: 'object', required: ['requestId'], properties: { requestId: { type: 'string' } } },
  body: {
    type: 'object',
    required: ['to_state'],
    additionalProperties: false,
    properties: {
      to_state: { type: 'integer' },
      delta: {
        type: 'object',
        description: 'Any *_paise entries must be integer paise strings; route parses them to bigint before service call.',
        additionalProperties: true,
      },
    },
  },
  response: { 200: stampSchema, 400: errorResponseSchema, 409: errorResponseSchema, 422: errorResponseSchema, 500: errorResponseSchema },
} as const;

const fulfilmentSchema = {
  params: { type: 'object', required: ['requestId'], properties: { requestId: { type: 'string' } } },
  querystring: {
    type: 'object',
    additionalProperties: false,
    properties: {
      // Accepted for old clients, intentionally ignored: the stored request owns the subject.
      requester_person_id: { type: 'string' }, sku_code: { type: 'integer' }, office_city: { type: 'string' }, trigger_code: { type: 'integer' },
      hardware_constraint_shown: { type: 'boolean' },
    },
  },
  response: {
    200: {
      type: 'object',
      required: ['selected_rung', 'rungs'],
      properties: {
        selected_rung: { type: ['integer', 'null'] },
        rungs: {
          type: 'array',
          items: {
            type: 'object',
            required: ['rung', 'outcome', 'reason_code', 'reason_detail'],
            properties: {
              rung: { type: 'integer' },
              outcome: { type: 'string', enum: ['passed', 'refused', 'unevaluable'] },
              reason_code: { type: 'string' },
              reason_detail: { type: 'string' },
            },
          },
        },
      },
    },
    501: errorResponseSchema,
    500: errorResponseSchema,
  },
} as const;

const currentSkuSchema = {
  params: { type: 'object', required: ['skuId'], properties: { skuId: { type: 'string' } } },
  response: {
    200: {
      type: 'object',
      required: ['sku_code', 'sku_alias', 'spec_text', 'unit_price_paise', 'currency', 'active', 'platform_choice_allowed'],
      properties: {
        sku_code: { type: 'integer' },
        sku_alias: { type: 'string' },
        spec_text: { type: 'string' },
        unit_price_paise: {
          type: ['string', 'null'],
          pattern: '^-?\\d+$',
          description: 'Integer paise serialized as a string because bigint does not survive JSON.',
        },
        currency: { type: ['string', 'null'] },
        price_status: { type: 'string', enum: ['resolved', 'NEEDS_LIVE_WIRE'] },
        active: { type: 'boolean' },
        platform_choice_allowed: { type: 'boolean' },
      },
    },
    400: errorResponseSchema,
    501: errorResponseSchema,
    422: errorResponseSchema,
    500: errorResponseSchema,
  },
} as const;
