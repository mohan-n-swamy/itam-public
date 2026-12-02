// admin-routes — the thin HTTP surface over four service modules: the C14b
// security gate, the C30 bulk runner, the C27a connection service, and the
// C21a licence engine's seat lifecycle (plus a read over notification's
// SCHEMA-PENDING delivery log). Every handler here does exactly three
// things: validate, call the named service function, map the result or the
// refusal to an HTTP status. No route queries a table directly.
//
// Money crosses this boundary as a STRING of integer paise (bigint does not
// survive JSON — see each schema's description). A request paise string is
// parsed with BigInt() and refused with 400 if it is not a bare integer.
//
// Auth: every handler resolves the caller through deps.resolvePerson(request)
// — never OAuth here. The resolved person_id is the actor identity for every
// write in this module; a body-supplied person_id is only ever the seat's
// or asset's SUBJECT, never the actor performing the write.

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import {
  isBarred,
  recordGateEvent,
  ACTOR_KIND_HUMAN,
  type SecurityGateDb,
  type SecurityGateVocabulary,
  type GateEvent,
  type AuditSink as GateAuditSink,
} from '../../services/security-gate.js';

import {
  uploadJob,
  dryRunJob,
  confirmJob,
  executeJob,
  type BulkRunnerDeps,
  type BulkInputRow,
  type BulkOperationType,
  type BulkDriveClass,
} from '../../services/bulk-runner.js';

import {
  insertConnection,
  listNullHolderConnections,
  type ConnectionServiceDb,
  type ConnectionRow,
} from '../../services/connection-service.js';

import {
  assignSeat,
  reclaimSeat,
  type AssignSeatDeps,
  type ReclaimSeatDeps,
  type LicenceActorRef,
} from '../../services/licence-engine.js';

import { type DeliveryDb } from '../../services/notification.js';

// ---------------------------------------------------------------------------
// Deps — service-level functions/objects only. No adapter, no db handle
// beyond the narrow db seams the services themselves declare.
// ---------------------------------------------------------------------------

export type AdminRouteDeps = Readonly<{
  /** Resolves the authenticated caller's person_id from the request, or
   * throws — the src/http/server.ts /api/whoami pattern (NEEDS_LIVE_WIRE
   * while SSO OAuth is unwired maps to 501; any other throw maps to 401). */
  resolvePerson(request: FastifyRequest): Promise<string>;

  gateDb: SecurityGateDb;
  gateVocabulary: SecurityGateVocabulary;
  gateAuditSink?: GateAuditSink;

  bulkRunner: BulkRunnerDeps;

  connectionDb: ConnectionServiceDb;

  licenceAssign: AssignSeatDeps;
  licenceReclaim: ReclaimSeatDeps;

  deliveryDb: DeliveryDb;
}>;

// ---------------------------------------------------------------------------
// Shared helpers — auth resolution, paise parsing, and one error map every
// handler below funnels through.
// ---------------------------------------------------------------------------

async function resolveActor(
  deps: Pick<AdminRouteDeps, 'resolvePerson'>,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<string | null> {
  try {
    return await deps.resolvePerson(request);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('NEEDS_LIVE_WIRE')) {
      await reply.status(501).send({ error: err.message });
      return null;
    }
    await reply.status(401).send({ error: 'unauthenticated' });
    return null;
  }
}

const PAISE_RE = /^-?\d+$/;

class InvalidPaiseError extends Error {}

/** Money crosses the wire as a decimal-free integer string (E3/E4). */
function parsePaise(value: unknown, field: string): bigint {
  if (typeof value !== 'string' || !PAISE_RE.test(value)) {
    throw new InvalidPaiseError(`'${field}' must be a string of integer paise (no decimal point)`);
  }
  return BigInt(value);
}

/** Every named refusal this module's services can throw, mapped to the HTTP
 * status the contract wording earns it. Anything not named here — including
 * a bare Error — is an unknown error: 500, no message leakage. */
const REFUSAL_409 = new Set<string>([
  'BarredAssetReissueRefusedError',
  'BackupRequiredBeforeWipeError',
  'WipeRequiredBeforeReissueError',
  'WipeRequiredBeforeEwasteError',
  'DisposalCertificateRequiredError',
  'AttesterVerifierMatchError',
  'MissingCloseRefusedError',
  'BulkStageRefusedError',
  'BulkExecutionUnconfirmedError',
  'BulkDirectWriteRefusedError',
  'BlastRadiusBarRefusedError',
  'NoApprovedRequestError',
  'PoolEmptyError',
  'ActiveHolderRefusedError',
  'StaleFeedRefusedError',
  'OpenBillStreamError',
]);

const REFUSAL_422 = new Set<string>([
  'HolderConstraintViolationError',
  'BulkNaturalKeyRefusedError',
  'RefusedOperationError',
  'InvalidPaiseError',
]);

async function mapError(reply: FastifyReply, err: unknown): Promise<void> {
  if (err instanceof Error) {
    if (err.message.startsWith('NEEDS_LIVE_WIRE')) {
      await reply.status(501).send({ error: err.message });
      return;
    }
    const name = err.constructor.name;
    if (REFUSAL_422.has(name)) {
      await reply.status(422).send({ error: name, message: err.message });
      return;
    }
    if (REFUSAL_409.has(name)) {
      await reply.status(409).send({ error: name, message: err.message });
      return;
    }
  }
  await reply.status(500).send({ error: 'internal_error' });
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

// ---------------------------------------------------------------------------
// register — one function, every route mounted the same way server.ts's
// own /healthz, /readyz, /api/whoami are: app.get/app.post with a schema.
// ---------------------------------------------------------------------------

export function registerAdminRoutes(app: FastifyInstance, deps: AdminRouteDeps): void {
  // -- gate --------------------------------------------------------------

  app.get(
    '/api/gate/barred/:assetId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['assetId'],
          properties: { assetId: { type: 'string', minLength: 1 } },
        },
        response: {
          200: {
            type: 'object',
            required: ['bar_state_code', 'bar_state_alias', 'reason_code', 'event_at'],
            properties: {
              bar_state_code: { type: 'number' },
              bar_state_alias: { type: 'string' },
              reason_code: { type: ['number', 'null'] },
              event_at: { type: 'string', description: 'ISO 8601 instant' },
            },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Params: { assetId: string } }>, reply: FastifyReply) => {
      const actor = await resolveActor(deps, request, reply);
      if (actor === null) return;
      try {
        const state = await isBarred(deps.gateDb, deps.gateVocabulary, request.params.assetId);
        return reply.status(200).send({ ...state, event_at: toIso(state.event_at) });
      } catch (err) {
        return mapError(reply, err);
      }
    },
  );

  app.post(
    '/api/gate/events',
    {
      schema: {
        body: {
          type: 'object',
          required: ['family', 'asset_id'],
          properties: {
            family: { type: 'string', enum: ['bar', 'compat_verdict', 'wipe_disposal', 'loss'] },
            asset_id: { type: 'string', minLength: 1 },
            event_kind_code: { type: 'number' },
            reason_code: { type: ['number', 'null'] },
            compat_verdict_code: { type: 'number' },
            verdict_source_code: { type: 'number' },
            captured_on: { type: 'string' },
            method: { type: ['string', 'null'] },
            document_id: { type: ['string', 'null'] },
            circumstances: { type: ['string', 'null'] },
            findings: { type: ['string', 'null'] },
            external_reference: { type: ['string', 'null'] },
            event_at: { type: 'string', description: 'ISO 8601 instant; defaults to now' },
            recorded_at: { type: 'string', description: 'ISO 8601 instant; defaults to now' },
            corrects_event_id: { type: ['string', 'null'] },
          },
        },
        response: {
          201: { type: 'object', required: ['event_id'], properties: { event_id: { type: 'string' } } },
        },
      },
    },
    async (request: FastifyRequest<{ Body: Record<string, unknown> }>, reply: FastifyReply) => {
      const actor_id = await resolveActor(deps, request, reply);
      if (actor_id === null) return;
      const body = request.body;
      const actor = { actor_kind_code: ACTOR_KIND_HUMAN, actor_id } as const;
      const common = {
        asset_id: String(body.asset_id),
        actor,
        event_at: typeof body.event_at === 'string' ? new Date(body.event_at) : undefined,
        recorded_at: typeof body.recorded_at === 'string' ? new Date(body.recorded_at) : undefined,
        corrects_event_id: (body.corrects_event_id as string | null | undefined) ?? undefined,
      };
      let event: GateEvent;
      switch (body.family) {
        case 'bar':
          event = {
            family: 'bar',
            ...common,
            event_kind_code: Number(body.event_kind_code),
            reason_code: (body.reason_code as number | null | undefined) ?? null,
          };
          break;
        case 'compat_verdict':
          event = {
            family: 'compat_verdict',
            ...common,
            compat_verdict_code: Number(body.compat_verdict_code),
            verdict_source_code: Number(body.verdict_source_code),
            captured_on: String(body.captured_on),
          };
          break;
        case 'wipe_disposal':
          event = {
            family: 'wipe_disposal',
            ...common,
            event_kind_code: Number(body.event_kind_code),
            method: (body.method as string | null | undefined) ?? null,
            document_id: (body.document_id as string | null | undefined) ?? null,
          };
          break;
        case 'loss':
          event = {
            family: 'loss',
            ...common,
            event_kind_code: Number(body.event_kind_code),
            circumstances: (body.circumstances as string | null | undefined) ?? null,
            findings: (body.findings as string | null | undefined) ?? null,
            external_reference: (body.external_reference as string | null | undefined) ?? null,
          };
          break;
        default:
          return reply.status(400).send({ error: 'unrecognised family' });
      }
      try {
        const event_id = await recordGateEvent(deps.gateDb, deps.gateVocabulary, event, deps.gateAuditSink);
        return reply.status(201).send({ event_id });
      } catch (err) {
        return mapError(reply, err);
      }
    },
  );

  // -- bulk ----------------------------------------------------------------

  app.post(
    '/api/bulk/jobs',
    {
      schema: {
        body: {
          type: 'object',
          required: ['job_id', 'file_digest', 'operation_type', 'declared_scope', 'natural_key_column', 'idempotency_key'],
          properties: {
            job_id: { type: 'string' },
            file_digest: { type: 'string' },
            operation_type: { type: 'string' },
            declared_scope: { type: 'string' },
            natural_key_column: { type: 'string' },
            idempotency_key: { type: 'string' },
            drive_class: { type: ['string', 'null'] },
          },
        },
        response: { 201: { type: 'object', additionalProperties: true } },
      },
    },
    async (
      request: FastifyRequest<{
        Body: {
          job_id: string;
          file_digest: string;
          operation_type: BulkOperationType;
          declared_scope: string;
          natural_key_column: string;
          idempotency_key: string;
          drive_class?: BulkDriveClass | null;
        };
      }>,
      reply: FastifyReply,
    ) => {
      const actor = await resolveActor(deps, request, reply);
      if (actor === null) return;
      try {
        const job = await uploadJob(deps.bulkRunner, { ...request.body, actor });
        return reply.status(201).send({
          ...job,
          created_at: toIso(job.created_at),
          recorded_at: toIso(job.recorded_at),
        });
      } catch (err) {
        return mapError(reply, err);
      }
    },
  );

  app.post(
    '/api/bulk/jobs/:jobId/dry-run',
    {
      schema: {
        params: { type: 'object', required: ['jobId'], properties: { jobId: { type: 'string' } } },
        body: {
          type: 'object',
          required: ['rows'],
          properties: {
            rows: { type: 'array', items: { type: 'object', additionalProperties: true } },
            addressed_scope_count: { type: 'number' },
            scope_as_at: { type: 'string', description: 'ISO 8601 instant' },
          },
        },
        response: { 200: { type: 'object', additionalProperties: true } },
      },
    },
    async (
      request: FastifyRequest<{
        Params: { jobId: string };
        Body: { rows: readonly BulkInputRow[]; addressed_scope_count?: number; scope_as_at?: string };
      }>,
      reply: FastifyReply,
    ) => {
      const actor = await resolveActor(deps, request, reply);
      if (actor === null) return;
      try {
        const dryRun = await dryRunJob(deps.bulkRunner, {
          job_id: request.params.jobId,
          rows: request.body.rows,
          actor,
          addressed_scope_count: request.body.addressed_scope_count ?? 0,
          scope_as_at: request.body.scope_as_at ? new Date(request.body.scope_as_at) : new Date(),
        });
        return reply.status(200).send({
          ...dryRun,
          scope_as_at: toIso(dryRun.scope_as_at),
          computed_at: toIso(dryRun.computed_at),
          recorded_at: toIso(dryRun.recorded_at),
        });
      } catch (err) {
        return mapError(reply, err);
      }
    },
  );

  app.post(
    '/api/bulk/jobs/:jobId/confirm',
    {
      schema: {
        params: { type: 'object', required: ['jobId'], properties: { jobId: { type: 'string' } } },
        body: {
          type: 'object',
          required: ['dry_run_id', 'written_reason'],
          properties: { dry_run_id: { type: 'string' }, written_reason: { type: 'string', minLength: 1 } },
        },
        response: { 200: { type: 'object', additionalProperties: true } },
      },
    },
    async (
      request: FastifyRequest<{ Params: { jobId: string }; Body: { dry_run_id: string; written_reason: string } }>,
      reply: FastifyReply,
    ) => {
      const actor = await resolveActor(deps, request, reply);
      if (actor === null) return;
      try {
        const confirm = await confirmJob(deps.bulkRunner, {
          job_id: request.params.jobId,
          dry_run_id: request.body.dry_run_id,
          confirmer: actor,
          written_reason: request.body.written_reason,
        });
        return reply.status(200).send({ ...confirm, recorded_at: toIso(confirm.recorded_at) });
      } catch (err) {
        return mapError(reply, err);
      }
    },
  );

  app.post(
    '/api/bulk/jobs/:jobId/execute',
    {
      schema: {
        params: { type: 'object', required: ['jobId'], properties: { jobId: { type: 'string' } } },
        body: {
          type: 'object',
          required: ['rows'],
          properties: { rows: { type: 'array', items: { type: 'object', additionalProperties: true } } },
        },
        response: { 200: { type: 'array', items: { type: 'object', additionalProperties: true } } },
      },
    },
    async (
      request: FastifyRequest<{ Params: { jobId: string }; Body: { rows: readonly BulkInputRow[] } }>,
      reply: FastifyReply,
    ) => {
      const actor = await resolveActor(deps, request, reply);
      if (actor === null) return;
      try {
        const outcomes = await executeJob(deps.bulkRunner, {
          job_id: request.params.jobId,
          rows: request.body.rows,
          actor,
        });
        return reply.status(200).send(outcomes.map((row) => ({ ...row, recorded_at: toIso(row.recorded_at) })));
      } catch (err) {
        // BulkExecutionUnconfirmedError is in REFUSAL_409 — the unconfirmed
        // -> 409 case the task names explicitly falls out of the same map.
        return mapError(reply, err);
      }
    },
  );

  // -- connections -----------------------------------------------------------

  app.get(
    '/api/connections',
    {
      schema: {
        description:
          'Lists the connection service\'s only exported list read — the null-holder exception ' +
          'queue (holder_kind_code IS NULL). No general "list all connections" read exists on the ' +
          'service; this is it (connection-service.ts § 1.2/§ 1.8).',
        response: { 200: { type: 'array', items: { type: 'object', additionalProperties: true } } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const actor = await resolveActor(deps, request, reply);
      if (actor === null) return;
      try {
        const rows = await listNullHolderConnections(deps.connectionDb);
        return reply.status(200).send(rows.map(serializeConnection));
      } catch (err) {
        return mapError(reply, err);
      }
    },
  );

  app.post(
    '/api/connections',
    {
      schema: {
        body: {
          type: 'object',
          required: [
            'connection_id',
            'provider_ref',
            'service_class_code',
            'provider_identifier',
            'plan_name',
            'holder_kind_code',
            'bill_stream_key',
            'renewal_date',
            'monthly_cost_paise',
            'currency',
            'state_code',
          ],
          properties: {
            connection_id: { type: 'string' },
            provider_ref: { type: 'string' },
            service_class_code: { type: 'number' },
            provider_identifier: { type: 'string' },
            plan_name: { type: 'string' },
            holder_kind_code: { type: ['number', 'null'] },
            holder_person_ref: { type: ['string', 'null'] },
            holder_location_ref: { type: ['string', 'null'] },
            accountable_person_ref: { type: ['string', 'null'] },
            asset_ref: { type: ['string', 'null'] },
            bill_stream_key: { type: 'string' },
            contract_ref: { type: ['string', 'null'] },
            renewal_date: { type: 'string' },
            monthly_cost_paise: { type: 'string', description: 'integer paise, as a string (E3)' },
            currency: { type: 'string' },
            current_iccid: { type: ['string', 'null'] },
            state_code: { type: 'number' },
          },
        },
        response: {
          201: { type: 'object', required: ['connection_id'], properties: { connection_id: { type: 'string' } } },
        },
      },
    },
    async (request: FastifyRequest<{ Body: Record<string, unknown> }>, reply: FastifyReply) => {
      const actor_id = await resolveActor(deps, request, reply);
      if (actor_id === null) return;
      const body = request.body;
      let monthly_cost_paise: bigint;
      try {
        monthly_cost_paise = parsePaise(body.monthly_cost_paise, 'monthly_cost_paise');
      } catch (err) {
        return mapError(reply, err);
      }
      const row: ConnectionRow = {
        connection_id: String(body.connection_id),
        provider_ref: String(body.provider_ref),
        service_class_code: Number(body.service_class_code),
        provider_identifier: String(body.provider_identifier),
        plan_name: String(body.plan_name),
        holder_kind_code: (body.holder_kind_code as number | null) ?? null,
        holder_person_ref: (body.holder_person_ref as string | null) ?? null,
        holder_location_ref: (body.holder_location_ref as string | null) ?? null,
        accountable_person_ref: (body.accountable_person_ref as string | null) ?? null,
        asset_ref: (body.asset_ref as string | null) ?? null,
        bill_stream_key: String(body.bill_stream_key),
        contract_ref: (body.contract_ref as string | null) ?? null,
        renewal_date: String(body.renewal_date),
        monthly_cost_paise,
        currency: String(body.currency),
        current_iccid: (body.current_iccid as string | null) ?? null,
        state_code: Number(body.state_code),
        recorded_at: new Date(),
      };
      try {
        await insertConnection(deps.connectionDb, row, actor_id);
        return reply.status(201).send({ connection_id: row.connection_id });
      } catch (err) {
        return mapError(reply, err);
      }
    },
  );

  // -- licences --------------------------------------------------------------

  app.post(
    '/api/licences/seats/assign',
    {
      schema: {
        body: {
          type: 'object',
          required: ['request_id', 'product_id', 'person_id', 'actor_role_code', 'origin_system_code'],
          properties: {
            request_id: {
              type: 'string',
              description: 'no side-channel issuance; empty is a NoApprovedRequestError refusal (409), not a 400',
            },
            product_id: { type: 'string' },
            person_id: { type: 'string', description: 'the seat subject — not the actor' },
            actor_role_code: { type: 'number' },
            origin_system_code: { type: 'number' },
          },
        },
        response: { 200: { type: 'object', additionalProperties: true } },
      },
    },
    async (
      request: FastifyRequest<{
        Body: { request_id: string; product_id: string; person_id: string; actor_role_code: number; origin_system_code: number };
      }>,
      reply: FastifyReply,
    ) => {
      const person_id = await resolveActor(deps, request, reply);
      if (person_id === null) return;
      const actor: LicenceActorRef = {
        actor_employee_id: person_id,
        actor_role_code: request.body.actor_role_code,
        origin_system_code: request.body.origin_system_code,
      };
      try {
        const result = await assignSeat(deps.licenceAssign, {
          request_id: request.body.request_id,
          product_id: request.body.product_id,
          person_id: request.body.person_id,
          actor,
        });
        return reply.status(200).send(result);
      } catch (err) {
        return mapError(reply, err);
      }
    },
  );

  app.post(
    '/api/licences/seats/:seatId/reclaim',
    {
      schema: {
        description:
          'seatId is "<product_id>:<person_id>" — the licence engine keys a seat by that pair; no ' +
          'stored seat_id column exists to key on instead (licence-engine.ts LicenceEngineDb).',
        params: { type: 'object', required: ['seatId'], properties: { seatId: { type: 'string', minLength: 1 } } },
        response: { 200: { type: 'object', additionalProperties: true } },
      },
    },
    async (request: FastifyRequest<{ Params: { seatId: string } }>, reply: FastifyReply) => {
      const person_id_actor = await resolveActor(deps, request, reply);
      if (person_id_actor === null) return;
      const [product_id, person_id] = request.params.seatId.split(':');
      if (!product_id || !person_id) {
        return reply.status(400).send({ error: 'seatId must be "<product_id>:<person_id>"' });
      }
      const actor: LicenceActorRef = { actor_employee_id: person_id_actor, actor_role_code: 0, origin_system_code: 0 };
      try {
        const result = await reclaimSeat(deps.licenceReclaim, { product_id, person_id, actor });
        return reply.status(200).send(result);
      } catch (err) {
        return mapError(reply, err);
      }
    },
  );

  // -- notifications -----------------------------------------------------------

  app.get(
    '/api/notifications/:notificationId/deliveries',
    {
      schema: {
        params: {
          type: 'object',
          required: ['notificationId'],
          properties: { notificationId: { type: 'string', format: 'uuid' } },
        },
        response: { 200: { type: 'array', items: { type: 'object', additionalProperties: true } } },
      },
    },
    async (request: FastifyRequest<{ Params: { notificationId: string } }>, reply: FastifyReply) => {
      const actor = await resolveActor(deps, request, reply);
      if (actor === null) return;
      try {
        const rows = await deps.deliveryDb.listDeliveryEvents(request.params.notificationId);
        return reply.status(200).send(rows);
      } catch (err) {
        return mapError(reply, err);
      }
    },
  );
}

function serializeConnection(row: ConnectionRow): Record<string, unknown> {
  return { ...row, monthly_cost_paise: row.monthly_cost_paise.toString(), recorded_at: toIso(row.recorded_at) };
}
