import { createHash, randomUUID } from 'node:crypto';
import { normaliseSerial } from './asset-registry.js';
import { recordAuditEvent, type ActorRef, type AuditDb } from './audit-log.js';
import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';
import { birth, type MovementDb } from './movement.js';
import { ProviderFailure } from './providers/provider-http.js';
import { VENDOR_SYSTEM_CODES, type EnrichmentLookup, type EnrichmentSeam, type VendorSystemCode } from './serial-enrichment.js';

export type IntakeConfirmedFields = Readonly<{
  cpu: string | null; ram: string | null; disk: string | null; os: string | null;
  model: string | null; os_name: string | null; os_version: string | null;
  cpu_family: string | null; is_intel_mac: boolean | null;
}>;
export type IntakeExpectedVersion = Readonly<{
  expected_serial: string; expected_capture_id: string | null; expected_movement_id: string | null;
}>;
type ConfirmationFields = IntakeExpectedVersion & Readonly<{
  idempotency_key: string; asset_id: string; serial_number: string;
  captured_on: string; observed_at: string | null; confirmed_fields: IntakeConfirmedFields;
  source_code: 10;
}> & (
  | Readonly<{ config_source_code: 10; enrichment_status_code: 10; vendor_system_code: null }>
  // C73: a vendor tuple exists only with the vendor's raw response; the manual request keeps its exact key set.
  // No spec names the vendor-obtained outcome, so its integer is not fixed here: assertCaptureAuthority requires an established alias.
  | Readonly<{ config_source_code: 30; enrichment_status_code: number; vendor_system_code: VendorSystemCode;
      raw_vendor_response: Readonly<Record<string, unknown>> }>
);
export type IntakeConfirmation = ConfirmationFields & (
  | Readonly<{ operation: 'recapture' }>
  | Readonly<{ operation: 'correct_capture'; corrects_capture_id: string; correction_reason: string }>
);
export type IntakeReceipt = Readonly<{
  idempotency_key: string; asset_id: string; capture_id: string; reversal_capture_id: string | null;
  movement_ids: readonly string[]; coverage_ids: readonly string[]; audit_event_ids: readonly string[];
  document_links: readonly Readonly<{
    document_id: string; entity_type_code: number; entity_id: string; tag_role_code: number; recorded_at: string;
  }>[];
}>;
type CaptureIdentity = Readonly<{
  capture_id: string; confirmation_key: string; asset_id: string; confirmed_by_actor_id: string;
}>;
export type IntakeCaptureInsert = CaptureIdentity & (
  | Readonly<{
    is_reversal: false; corrects_capture_id: null; serial_number: string;
    source_code: number; config_source_code: number; vendor_system_code: number | null;
    enrichment_status_code: number; raw_vendor_response: Readonly<Record<string, unknown>> | null;
    confirmed_fields: IntakeConfirmedFields; captured_on: string; event_at: string; event_time_is_date_only: boolean;
  }>
  | Readonly<{
    is_reversal: true; corrects_capture_id: string; serial_number: null; source_code: null;
    config_source_code: null; vendor_system_code: null; enrichment_status_code: null;
    raw_vendor_response: null; confirmed_fields: null; captured_on: null;
    event_at: string; event_time_is_date_only: false;
  }>
);
export type IntakeProjectionResult = Readonly<{
  capture_id: string; current_capture_id: string; movement_id: string | null;
}>;
export type IntakeContext = IntakeExpectedVersion & Readonly<{
  asset_id: string; serial_number: string; confirmed_fields: IntakeConfirmedFields;
  captured_on: string | null; observed_at: string | null; baseline_custody_eligible: boolean;
}>;
export type BaselineCustodyConfirmation = Readonly<{
  idempotency_key: string; asset_id: string; expected_movement_id: null;
  observed_at: string; location_id: string; available_for_issue: true;
}>;
export type BaselineCustodyReceipt = Readonly<{
  idempotency_key: string; asset_id: string; movement_id: string; audit_event_id: string; state_code: 110;
}>;
export type IntakeLocation = Readonly<{ location_id: string; name: string; city: string }>;
export type IntakeTx = Readonly<{
  audit: AuditDb;
  movement: MovementDb;
  lockConfirmation(key: string): Promise<void>;
  findConfirmation(key: string, request: IntakeConfirmation): Promise<null | Readonly<{
    actor_person_id: string; payload_matches: boolean; receipt: IntakeReceipt | null;
  }>>;
  assertHumanAccess(personId: string, readOnly?: boolean): Promise<void>;
  assertCaptureAuthority(assetId: string, vendorSystemCode?: VendorSystemCode | null, enrichmentStatusCode?: number): Promise<void>;
  findCapture(id: string): Promise<null | Readonly<{ asset_id: string; serial_number: string | null; is_reversal: boolean }>>;
  lockAsset(input: IntakeExpectedVersion & Readonly<{ asset_id: string; proposed_serial: string }>): Promise<void>;
  insertCapture(row: IntakeCaptureInsert): Promise<void>;
  projectCapture(input: IntakeExpectedVersion & Readonly<{ confirmation_key: string }>): Promise<IntakeProjectionResult>;
  insertConfirmation(request: IntakeConfirmation, actorPersonId: string, receipt: IntakeReceipt): Promise<void>;
  transactionTime(): Promise<string>;
  readContext(assetId: string): Promise<IntakeContext | null>;
  listLocations(): Promise<readonly IntakeLocation[]>;
  findBaselineConfirmation(request: BaselineCustodyConfirmation): Promise<null | Readonly<{
    actor_person_id: string; payload_matches: boolean; receipt: BaselineCustodyReceipt | null;
  }>>;
  lockUnheldBaseline(assetId: string, locationId: string): Promise<void>;
}>;
export type IntakeDb = Readonly<{ transaction<T>(fn: (tx: IntakeTx) => Promise<T>): Promise<T> }>;

export class IntakeRefusedError extends Error {
  constructor(code: string, readonly statusCode = 409) { super(code); this.name = code; }
}

const FIELD_KEYS = ['cpu', 'ram', 'disk', 'os', 'model', 'os_name', 'os_version', 'cpu_family', 'is_intel_mac'] as const;
const INPUT_KEYS = ['idempotency_key', 'operation', 'asset_id', 'serial_number', 'captured_on', 'observed_at',
  'confirmed_fields', 'expected_serial', 'expected_capture_id', 'expected_movement_id',
  'source_code', 'config_source_code', 'enrichment_status_code', 'vendor_system_code'] as const;
// ponytail: a transport bound on the stored vendor body, not a vendor fact; raise it if a real response (N10) is larger.
const RAW_VENDOR_RESPONSE_MAX = 65_536;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function invalid(): never { throw new IntakeRefusedError('IntakeInputRefusedError', 400); }
function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const row = value as Record<string, unknown>;
  if (Object.keys(row).length !== keys.length || keys.some((key) => !Object.hasOwn(row, key))) return invalid();
  return row;
}
function uuid(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value)) return invalid();
  return value.toLowerCase();
}
function serial(value: unknown): string {
  if (typeof value !== 'string') return invalid();
  const result = normaliseSerial(value);
  if (!result || result.length > 100) return invalid();
  return result;
}
function confirmedFields(value: unknown): IntakeConfirmedFields {
  const fields = object(value, FIELD_KEYS);
  for (const key of FIELD_KEYS) {
    const field = fields[key];
    if (field !== null && (key === 'is_intel_mac' ? typeof field !== 'boolean' : typeof field !== 'string' || !field.trim())) return invalid();
  }
  return Object.fromEntries(FIELD_KEYS.map((key) => [key, fields[key]])) as IntakeConfirmedFields;
}
function vendorResponse(raw: unknown): Readonly<Record<string, unknown>> {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw) || !Object.keys(raw).length
    || JSON.stringify(raw).length > RAW_VENDOR_RESPONSE_MAX) return invalid();
  return raw as Readonly<Record<string, unknown>>;
}

/** Canonical UTC spelling retains PostgreSQL's microseconds; Date alone truncates them. */
function observedInstant(value: unknown, capturedOn?: string): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') return invalid();
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match || Number(match[2]) > 23 || Number(match[3]) > 59 || Number(match[4]) > 59) return invalid();
  try { parseIndiaDate(match[1]); } catch { return invalid(); }
  const base = new Date(`${match[1]}T${match[2]}:${match[3]}:${match[4]}${match[6]}`);
  if (!Number.isFinite(base.getTime()) || (capturedOn !== undefined && indiaDateFromInstant(base) !== capturedOn)) return invalid();
  const fraction = (match[5] ?? '').replace(/0+$/, '');
  return base.toISOString().slice(0, 19) + (fraction ? `.${fraction}` : '') + 'Z';
}

/** Reject unknown and omitted keys before canonical request equality; actors never come from this object. */
export function parseIntakeConfirmation(value: unknown): IntakeConfirmation {
  const operation = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>).operation : null;
  if (operation !== 'recapture' && operation !== 'correct_capture') return invalid();
  const vendor = Object.hasOwn(value as object, 'raw_vendor_response');
  const row = object(value, [...INPUT_KEYS, ...(vendor ? ['raw_vendor_response'] : []),
    ...(operation === 'correct_capture' ? ['corrects_capture_id', 'correction_reason'] : [])]);
  const confirmed_fields = confirmedFields(row.confirmed_fields);
  if (typeof row.captured_on !== 'string') return invalid();
  try { parseIndiaDate(row.captured_on); } catch { return invalid(); }
  // C35/M24 manual tuple, or C73's vendor tuple carried whole with its raw response. Nothing in between.
  if (row.source_code !== 10) return invalid();
  let provenance: Pick<ConfirmationFields, 'config_source_code' | 'enrichment_status_code' | 'vendor_system_code'> & { raw_vendor_response?: Readonly<Record<string, unknown>> };
  if (vendor) {
    const status = row.enrichment_status_code;
    // 10 is M24's 'without vendor data'; any other outcome is a smallint the database must already map (NEEDS_LIVE_WIRE today).
    if (row.config_source_code !== 30 || !Number.isInteger(status) || (status as number) < 1 || (status as number) > 32767 || status === 10
      || !VENDOR_SYSTEM_CODES.includes(row.vendor_system_code as VendorSystemCode)) return invalid();
    provenance = { config_source_code: 30, enrichment_status_code: status as number, vendor_system_code: row.vendor_system_code as VendorSystemCode,
      raw_vendor_response: vendorResponse(row.raw_vendor_response) };
  } else {
    if (row.config_source_code !== 10 || row.enrichment_status_code !== 10 || row.vendor_system_code !== null) return invalid();
    provenance = { config_source_code: 10, enrichment_status_code: 10, vendor_system_code: null };
  }
  const common = {
    idempotency_key: uuid(row.idempotency_key), asset_id: uuid(row.asset_id), serial_number: serial(row.serial_number),
    expected_serial: serial(row.expected_serial),
    expected_capture_id: row.expected_capture_id === null ? null : uuid(row.expected_capture_id),
    expected_movement_id: row.expected_movement_id === null ? null : uuid(row.expected_movement_id),
    captured_on: row.captured_on, observed_at: observedInstant(row.observed_at, row.captured_on),
    confirmed_fields, source_code: 10, ...provenance,
  } as ConfirmationFields;
  if (operation === 'recapture') {
    if (common.serial_number !== common.expected_serial) return invalid();
    return { ...common, operation };
  }
  if (typeof row.correction_reason !== 'string') return invalid();
  const reason = row.correction_reason.trim();
  if (!reason || reason.length > 240 || /@|https?:\/\/|-----BEGIN|\b(?:password|secret|token|credential|authorization)\b|\b\d{10,}\b/i.test(reason)) return invalid();
  return { ...common, operation, corrects_capture_id: uuid(row.corrects_capture_id), correction_reason: reason };
}

function human(actor: ActorRef): string {
  if (!actor || actor.kind !== 'human' || typeof actor.person_id !== 'string' || !actor.person_id.trim()) {
    throw new IntakeRefusedError('ServiceIdentityConfirmRefusedError', 403);
  }
  return actor.person_id;
}

function mapConflict(error: unknown): never {
  const pg = error as { code?: string; constraint?: string; message?: string } | null;
  if (pg?.code === '23505' && pg.constraint === 'asset_serial_uq') throw new IntakeRefusedError('DuplicateSerialRefusedError');
  if (pg?.constraint === 'intake_expected_version') throw new IntakeRefusedError('StaleIntakeRefusedError');
  if ((pg?.code === '23505' || pg?.code === '23514') && pg.constraint?.startsWith('intake_')) {
    throw new IntakeRefusedError('IntakeConflictRefusedError');
  }
  if (pg?.message === 'AssetMissingRefusedError') throw new IntakeRefusedError('AssetMissingRefusedError', 404);
  throw error;
}

export async function getIntakeContext(db: IntakeDb, actor: ActorRef, assetId: unknown): Promise<IntakeContext> {
  const personId = human(actor), id = uuid(assetId);
  return db.transaction(async (tx) => {
    await tx.assertHumanAccess(personId, true);
    const context = await tx.readContext(id);
    if (!context) throw new IntakeRefusedError('AssetMissingRefusedError', 404);
    if (!context.serial_number) throw new IntakeRefusedError('IntakeSerialMissingRefusedError', 422);
    return context;
  });
}

export type EnrichmentPrefill = Readonly<{
  serial_number: string; vendor_system_code: VendorSystemCode; available: boolean;
  /** The stated gap: the exact input whose absence left the prefill empty. Null only when available. */
  missing_input: string | null;
  raw_vendor_response: Readonly<Record<string, unknown>> | null; prefill: IntakeConfirmedFields | null;
}>;

/** The prefill is never a write, and no vendor outcome blocks the manual capture. The lookup runs with no transaction open. */
export async function enrichSerial(db: IntakeDb, actor: ActorRef, input: Readonly<{ serial: unknown; vendor_system_code: unknown }>,
  enrichment?: EnrichmentSeam): Promise<EnrichmentPrefill> {
  const personId = human(actor), serial_number = serial(input.serial);
  if (!VENDOR_SYSTEM_CODES.includes(input.vendor_system_code as VendorSystemCode)) return invalid();
  const vendor_system_code = input.vendor_system_code as VendorSystemCode;
  await db.transaction((tx) => tx.assertHumanAccess(personId));
  const gap = (missing_input: string): EnrichmentPrefill =>
    ({ serial_number, vendor_system_code, available: false, missing_input, raw_vendor_response: null, prefill: null });
  if (!enrichment) return gap('ITAM_SERIAL_ENRICHMENT_ENABLED');
  const adapter = enrichment[vendor_system_code];
  if (!adapter) return gap('CREDENTIAL_UNAVAILABLE');
  let found: EnrichmentLookup;
  // Only the failure code leaves the adapter: never a vendor body, token error or URL.
  try { found = await adapter.lookup(serial_number); }
  catch (error) { return gap(error instanceof ProviderFailure ? error.code : 'VENDOR_LOOKUP_FAILED'); }
  if (!found.found) return gap('VENDOR_RECORD_NOT_FOUND');
  try {
    return { serial_number, vendor_system_code, available: true, missing_input: null,
      raw_vendor_response: vendorResponse(found.raw_vendor_response), prefill: confirmedFields(found.prefill) };
  } catch { return gap('INVALID_VENDOR_RESPONSE'); }
}

/** Existing-asset observations only. New purchase receipt/ownership is a separate authoritative operation. */
export async function confirmIntake(db: IntakeDb, actor: ActorRef, input: unknown, enrichment?: EnrichmentSeam): Promise<IntakeReceipt> {
  const personId = human(actor), request = parseIntakeConfirmation(input);
  try {
    return await db.transaction(async (tx) => {
      // Common order: operation key -> existing M23 asset/serial/custody locks.
      await tx.lockConfirmation(request.idempotency_key);
      const existing = await tx.findConfirmation(request.idempotency_key, request);
      if (existing) {
        if (existing.actor_person_id !== personId || !existing.payload_matches || !existing.receipt) throw new IntakeRefusedError('IdempotencyConflictError');
        await tx.assertHumanAccess(personId);
        return existing.receipt;
      }
      let proposedSerial = request.expected_serial;
      if (request.operation === 'correct_capture') {
        const target = await tx.findCapture(request.corrects_capture_id);
        if (!target || target.is_reversal || target.asset_id !== request.asset_id) throw new IntakeRefusedError('CaptureCorrectionTargetRefusedError');
        if (request.serial_number !== target.serial_number) proposedSerial = request.serial_number;
      }
      await tx.lockAsset({ ...request, proposed_serial: proposedSerial });
      await tx.assertHumanAccess(personId);
      // Never label a fact vendor-confirmed where no credentialed vendor lookup can have produced it (N10/N11). This sits after
      // the replay branch and before any write: a committed confirmation still replays once its adapter is withdrawn.
      if (request.vendor_system_code !== null && !enrichment?.[request.vendor_system_code]?.credentialed) {
        throw new IntakeRefusedError(`NEEDS_LIVE_WIRE: serial enrichment adapter ${request.vendor_system_code}`, 501);
      }
      await tx.assertCaptureAuthority(request.asset_id, request.vendor_system_code, request.enrichment_status_code);
      const now = await tx.transactionTime();
      const identity = { confirmation_key: request.idempotency_key, asset_id: request.asset_id, confirmed_by_actor_id: personId };
      const reversalId = request.operation === 'correct_capture' ? randomUUID() : null;
      if (request.operation === 'correct_capture' && reversalId) await tx.insertCapture({
        ...identity, capture_id: reversalId, is_reversal: true, corrects_capture_id: request.corrects_capture_id,
        serial_number: null, source_code: null, config_source_code: null, vendor_system_code: null,
        enrichment_status_code: null, raw_vendor_response: null, confirmed_fields: null, captured_on: null,
        event_at: now, event_time_is_date_only: false,
      });
      const captureId = randomUUID();
      await tx.insertCapture({
        ...identity, capture_id: captureId, is_reversal: false, corrects_capture_id: null,
        serial_number: request.serial_number, source_code: request.source_code, config_source_code: request.config_source_code,
        vendor_system_code: request.vendor_system_code, enrichment_status_code: request.enrichment_status_code,
        raw_vendor_response: request.vendor_system_code === null ? null : request.raw_vendor_response,
        confirmed_fields: request.confirmed_fields, captured_on: request.captured_on,
        event_at: request.observed_at ?? new Date(`${request.captured_on}T00:00:00+05:30`).toISOString(),
        event_time_is_date_only: request.observed_at === null,
      });
      const projected = await tx.projectCapture({ ...request, confirmation_key: request.idempotency_key });
      const auditId = await recordAuditEvent(tx.audit, { kind: 'human', person_id: personId },
        request.operation === 'correct_capture' ? 90 : 140, 30, request.asset_id,
        { after: { capture_id: captureId, operation: request.operation,
          ...(request.operation === 'correct_capture' ? { corrects_capture_id: request.corrects_capture_id, correction_reason: request.correction_reason } : {}) } },
        undefined, now, new Date(now), request.idempotency_key);
      const receipt: IntakeReceipt = {
        idempotency_key: request.idempotency_key, asset_id: request.asset_id, capture_id: captureId,
        reversal_capture_id: reversalId, movement_ids: projected.movement_id ? [projected.movement_id] : [],
        coverage_ids: [], document_links: [], audit_event_ids: [auditId],
      };
      await tx.insertConfirmation(request, personId, receipt);
      return receipt;
    });
  } catch (error) { return mapConflict(error); }
}

export function parseBaselineCustodyConfirmation(input: unknown): BaselineCustodyConfirmation {
  const row = object(input, ['idempotency_key', 'asset_id', 'expected_movement_id', 'observed_at', 'location_id', 'available_for_issue']);
  if (row.expected_movement_id !== null || row.available_for_issue !== true) return invalid();
  const observed_at = observedInstant(row.observed_at);
  if (observed_at === null) return invalid();
  return { idempotency_key: uuid(row.idempotency_key), asset_id: uuid(row.asset_id), expected_movement_id: null,
    observed_at, location_id: uuid(row.location_id), available_for_issue: true };
}

export async function getIntakeLocations(db: IntakeDb, actor: ActorRef): Promise<{ locations: readonly IntakeLocation[] }> {
  const personId = human(actor);
  return db.transaction(async (tx) => {
    await tx.assertHumanAccess(personId, true);
    return { locations: await tx.listLocations() };
  });
}

/** Explicit observation of available baseline stock; no purchase receipt, ownership or imported custody is asserted. */
export async function confirmBaselineCustody(db: IntakeDb, actor: ActorRef, input: unknown): Promise<BaselineCustodyReceipt> {
  const personId = human(actor), request = parseBaselineCustodyConfirmation(input);
  try {
    return await db.transaction(async (tx) => {
      // The global key lock is shared with capture, before the same portal-custody lock.
      await tx.lockConfirmation(request.idempotency_key);
      const existing = await tx.findBaselineConfirmation(request);
      if (existing) {
        if (existing.actor_person_id !== personId || !existing.payload_matches || !existing.receipt) throw new IntakeRefusedError('IdempotencyConflictError');
        await tx.assertHumanAccess(personId);
        return existing.receipt;
      }
      await tx.lockUnheldBaseline(request.asset_id, request.location_id);
      await tx.assertHumanAccess(personId);
      const now = await tx.transactionTime();
      if (Date.parse(request.observed_at) > Date.parse(now)) throw new IntakeRefusedError('BaselineObservationTimeRefusedError', 400);
      const movement = await birth(tx.movement, {
        asset_id: request.asset_id, action_code: 140, custodian_kind_code: 20,
        custodian_person_id: null, custodian_location_id: request.location_id,
        actor_kind_code: 10, actor_id: personId, origin_system_code: 10, movement_kind_code: 30,
        event_at: request.observed_at, attribute_delta: { baseline_custody_confirmation: { request } },
        external_id: `baseline-custody:${request.idempotency_key}`,
        record_hash: createHash('sha256').update(JSON.stringify(request)).digest('hex'),
      });
      const auditId = await recordAuditEvent(tx.audit, { kind: 'human', person_id: personId }, 140, 30, request.asset_id,
        { after: { baseline_confirmation_key: request.idempotency_key, movement_id: movement.movement_id,
          observed_at: request.observed_at, location_id: request.location_id, available_for_issue: true } }, undefined, request.observed_at, new Date(now));
      return { idempotency_key: request.idempotency_key, asset_id: request.asset_id,
        movement_id: movement.movement_id, audit_event_id: auditId, state_code: 110 };
    });
  } catch (error) { return mapConflict(error); }
}
