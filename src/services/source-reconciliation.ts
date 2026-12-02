import { randomUUID } from 'node:crypto';
import type { DbHandle } from '../db/pool.js';

export class SourceReconciliationRefusedError extends Error {
  constructor(name: string, readonly statusCode: 400 | 403 | 404 | 409 = 400) { super(name); this.name = name; }
}
type Fields = Readonly<Record<string, string | null>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FIELD_NAMES = new Set(['vendor', 'assigned_to', 'employee_id', 'location', 'asset_status', 'configuration', 'software', 'purchase_price', 'invoice_number', 'warranty_expiry', 'amc_evidence']);
function refuse(name = 'SourceReconciliationInputRefused', status: 400 | 403 | 404 | 409 = 400): never { throw new SourceReconciliationRefusedError(name, status); }
function text(value: unknown, max = 500): string { if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) return refuse(); return value.trim(); }
function uuid(value: unknown): string { const valueText = text(value, 36); if (!UUID.test(valueText)) return refuse(); return valueText.toLowerCase(); }
function fields(value: unknown): Fields {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return refuse();
  const result: Record<string, string | null> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!FIELD_NAMES.has(key) || (raw !== null && typeof raw !== 'string')) return refuse();
    result[key] = raw === null ? null : text(raw);
  }
  if (!Object.keys(result).length) return refuse();
  return result;
}
function timestamp(value: unknown): string {
  const parsed = new Date(text(value, 40));
  if (!Number.isFinite(parsed.getTime())) return refuse();
  return parsed.toISOString();
}

export type SourceReconciliationInput = Readonly<{
  staging_row_id: string;
  idempotency_key: string;
  observed_at: string;
  verified_fields: Fields;
  evidence_reference?: string | null;
  corrects_confirmation_id?: string | null;
}>;
export type SourceReconciliationReceipt = Readonly<{ confirmation_id: string; staging_row_id: string; asset_id: string | null; idempotency_key: string; recorded_at: string }>;

export function parseSourceReconciliationInput(stagingRowId: unknown, input: unknown): SourceReconciliationInput {
  const row = uuid(stagingRowId);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return refuse();
  const value = input as Record<string, unknown>;
  const allowed = ['idempotency_key', 'observed_at', 'verified_fields', 'evidence_reference', 'corrects_confirmation_id'];
  if (Object.keys(value).some(key => !allowed.includes(key)) || value.idempotency_key === undefined || value.observed_at === undefined || value.verified_fields === undefined) return refuse();
  return { staging_row_id: row, idempotency_key: uuid(value.idempotency_key), observed_at: timestamp(value.observed_at), verified_fields: fields(value.verified_fields),
    evidence_reference: value.evidence_reference === null || value.evidence_reference === undefined ? null : text(value.evidence_reference, 2000),
    corrects_confirmation_id: value.corrects_confirmation_id === null || value.corrects_confirmation_id === undefined ? null : uuid(value.corrects_confirmation_id) };
}

export async function confirmSourceRow(db: DbHandle, actor: string, input: SourceReconciliationInput): Promise<SourceReconciliationReceipt> {
  return db.transaction(async tx => {
    const actorRow = await tx.query(`SELECT p.person_id
      FROM itam.people_employee p
      WHERE p.person_id=$1 AND p.status='active'
        AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
        AND (lower(p.company_email) IN ('operator@ops.example.org','staff2@ops.example.org')
          AND EXISTS (SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.role_code=70 AND r.revoked_at IS NULL)
          OR EXISTS (SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.role_code=10 AND r.revoked_at IS NULL))`, [actor]);
    if (actorRow.rows.length !== 1) return refuse('SourceReconciliationAccessRefused', 403);
    const prior = await tx.query(`SELECT confirmation_id::text,staging_row_id::text,asset_id::text,idempotency_key::text,recorded_at::text
      FROM itam.source_reconciliation_confirmation WHERE idempotency_key=$1`, [input.idempotency_key]);
    if (prior.rows.length) return prior.rows[0] as SourceReconciliationReceipt;
    const source = await tx.query(`SELECT s.staging_row_id::text,i.asset_id::text
      FROM itam.legacy_import_staging s JOIN itam.asset_import_row i USING(staging_row_id)
      WHERE s.staging_row_id=$1`, [input.staging_row_id]);
    if (source.rows.length !== 1) return refuse('SourceReconciliationRowNotFound', 404);
    if (input.corrects_confirmation_id) {
      const target = await tx.query(`SELECT confirmation_id FROM itam.source_reconciliation_confirmation
        WHERE confirmation_id=$1 AND staging_row_id=$2`, [input.corrects_confirmation_id, input.staging_row_id]);
      if (target.rows.length !== 1) return refuse('SourceReconciliationCorrectionTargetRefused', 409);
    }
    const inserted = await tx.query(`INSERT INTO itam.source_reconciliation_confirmation
      (staging_row_id,asset_id,confirmed_by_actor_id,idempotency_key,observed_at,corrects_confirmation_id,verified_fields,evidence_reference)
      VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8)
      RETURNING confirmation_id::text,staging_row_id::text,asset_id::text,idempotency_key::text,recorded_at::text`,
    [input.staging_row_id, source.rows[0].asset_id, actor, input.idempotency_key, input.observed_at, input.corrects_confirmation_id, JSON.stringify(input.verified_fields), input.evidence_reference]);
    return inserted.rows[0] as SourceReconciliationReceipt;
  });
}

export const newSourceReconciliationIdempotencyKey = (): string => randomUUID();
