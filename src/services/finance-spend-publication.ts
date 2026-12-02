import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { recordAuditEvent } from './audit-log.js';
import { indiaFyQuarterForDate } from '../shared/india-time.js';
import { sources, spendHead, type InvoiceSource, type OrderSource } from './finance-spend-reader.js';

export class FinanceSpendRefusedError extends Error {
  constructor(message: string, readonly statusCode = 422) { super(message); this.name = 'FinanceSpendRefusedError'; }
}
// ponytail: one manifest restates the whole source set, capped per list; chunked manifests if the recorded set outgrows it.
export const FINANCE_SPEND_MAX_ROWS = 2000;
type Scope = { external_record_id: string; category_code: number; location: string };
type InvoiceEntry = Scope & { invoice_document_id: string };
type CommitmentEntry = Scope & { order_id: string; fy: number; quarter: number };
type Settlement = { invoice_document_id: string; order_id: string };
type Attribution = Scope & { invoice_document_id: string | null; order_id: string | null; fy: number; quarter: number; amount_paise: string; currency: 'INR' };
type Exclusion = { invoice_document_id: string | null; order_id: string | null; reason: string };
export type FinanceSpendCommand = Readonly<{ idempotency_key: string; reason: string; source_id: string; document_id: string; publication_id: string;
  expected_manifest_id: string | null; external_manifest_reference: string; completeness_statement: string;
  invoices: InvoiceEntry[]; commitments: CommitmentEntry[]; settlements: Settlement[]; exclusions: Exclusion[] }>;
type BudgetLocation = { location: string; location_ids: string[] };

const refuse = (message: string, status = 422): never => { throw new FinanceSpendRefusedError(message, status); };
// Prose (reason, completeness statement) keeps its line breaks; every other field is one line. A lone surrogate is refused here, never by the jsonb cast.
function text(value: unknown, max = 2000, prose = false): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /\p{Cs}/u.test(value)
    || (prose ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/).test(value)) return refuse('Invalid Finance spend text', 400);
  return value.trim();
}
function uuid(value: unknown): string { const id = text(value, 36); if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return refuse('Invalid Finance spend identifier', 400); return id.toLowerCase(); }
function integer(value: unknown, min: number, max: number): number { if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) return refuse('Invalid Finance spend integer', 400); return value; }
function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return refuse('Invalid Finance spend manifest', 400);
  const r = value as Record<string, unknown>;
  if (Object.keys(r).sort().join(',') !== [...keys].sort().join(',')) return refuse('Unexpected or missing Finance spend fields', 400);
  return r;
}
function rows<T>(value: unknown, parse: (row: unknown) => T): T[] {
  if (!Array.isArray(value) || value.length > FINANCE_SPEND_MAX_ROWS) return refuse(`Each Finance spend list is an array of at most ${FINANCE_SPEND_MAX_ROWS} source rows`, 400);
  return value.map(parse);
}
const unique = (values: string[]) => new Set(values).size === values.length;
export function parseFinanceSpendCommand(input: unknown): FinanceSpendCommand {
  const r = object(input, ['idempotency_key','reason','source_id','document_id','publication_id','expected_manifest_id','external_manifest_reference','completeness_statement','invoices','commitments','settlements','exclusions']);
  const scope = (c: Record<string, unknown>): Scope => ({ external_record_id: text(c.external_record_id, 200), category_code: integer(c.category_code, -32768, 32767), location: text(c.location, 180) });
  const invoices = rows(r.invoices, value => { const c = object(value, ['external_record_id','invoice_document_id','category_code','location']); return { ...scope(c), invoice_document_id: uuid(c.invoice_document_id) }; })
    .sort((a, b) => a.invoice_document_id.localeCompare(b.invoice_document_id));
  const commitments = rows(r.commitments, value => { const c = object(value, ['external_record_id','order_id','category_code','location','fy','quarter']);
    return { ...scope(c), order_id: uuid(c.order_id), fy: integer(c.fy, 2000, 2100), quarter: integer(c.quarter, 1, 4) }; }).sort((a, b) => a.order_id.localeCompare(b.order_id));
  const settlements = rows(r.settlements, value => { const c = object(value, ['invoice_document_id','order_id']); return { invoice_document_id: uuid(c.invoice_document_id), order_id: uuid(c.order_id) }; })
    .sort((a, b) => a.invoice_document_id.localeCompare(b.invoice_document_id));
  const exclusions = rows(r.exclusions, value => { const c = object(value, ['invoice_document_id','order_id','reason']);
    if ((c.invoice_document_id === null) === (c.order_id === null)) return refuse('An exclusion names exactly one invoice document or one order', 400);
    return { invoice_document_id: c.invoice_document_id === null ? null : uuid(c.invoice_document_id), order_id: c.order_id === null ? null : uuid(c.order_id), reason: text(c.reason) }; })
    .sort((a, b) => (a.invoice_document_id ?? a.order_id!).localeCompare(b.invoice_document_id ?? b.order_id!));
  const invoiceIds = [...invoices.map(v => v.invoice_document_id), ...exclusions.flatMap(v => v.invoice_document_id ?? [])];
  const orderIds = [...commitments.map(v => v.order_id), ...settlements.map(v => v.order_id), ...exclusions.flatMap(v => v.order_id ?? [])];
  if (!unique(invoiceIds) || !unique(orderIds) || !unique(settlements.map(v => v.invoice_document_id)) || !unique([...invoices, ...commitments].map(v => v.external_record_id)))
    return refuse('A source record appears more than once in the Finance spend manifest', 400);
  if (settlements.some(s => !invoices.some(v => v.invoice_document_id === s.invoice_document_id))) return refuse('A settlement requires its invoice to be attributed in the same manifest', 400);
  return { idempotency_key: uuid(r.idempotency_key), reason: text(r.reason, 2000, true), source_id: uuid(r.source_id), document_id: uuid(r.document_id), publication_id: uuid(r.publication_id),
    expected_manifest_id: r.expected_manifest_id === null ? null : uuid(r.expected_manifest_id), external_manifest_reference: text(r.external_manifest_reference, 500),
    completeness_statement: text(r.completeness_statement, 2000, true), invoices, commitments, settlements, exclusions };
}
async function authorize(tx: Queryable, actor: string): Promise<void> {
  try { if ((await activeEmployee(tx, 'staff1@ops.example.org', actor)).roles.includes(40)) return; } catch { /* Refuse ambiguous, stale or inactive identity. */ }
  return refuse('Only active FinanceLead with current Finance authority may publish Finance spend', 403);
}
async function lock(tx: Queryable, key: string) { await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [key]); }
async function proof(tx: Queryable, sourceId: string, documentId: string): Promise<string> {
  const row = (await tx.query(`SELECT b.sha256 FROM itam.document_blob b JOIN itam.document d USING(document_id)
    WHERE b.document_id=$1 AND d.document_type_code=40 AND NOT d.is_financial
      AND EXISTS(SELECT 1 FROM itam.finance_source s WHERE s.source_id=$2)
      AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=b.document_id AND t.entity_type_code=70 AND t.entity_id=$2)`, [documentId, sourceId])).rows[0];
  if (!row) return refuse('Finance spend requires an uploaded nonfinancial Approval document tagged to its actual Finance source');
  return String(row.sha256);
}
// ponytail: the vendor-name key also refuses two vendors sharing a name and an invoice number; Finance excludes one with a reason. A vendor master key if that ever bites.
const invoiceIdentities = (v: InvoiceSource) => [v.vendor_name, ...(v.vendor_gstin ? [v.vendor_gstin] : [])].map(vendor => JSON.stringify([vendor.trim().toLowerCase(), v.invoice_number!.trim().toLowerCase()]));

export function createFinanceSpendPublication(db: DbHandle) {
  return {
    async read(actor: string) {
      return db.transaction(async tx => {
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        const identity = (await tx.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1', [actor])).rows[0];
        let person;
        try { person = await activeEmployee(tx, String(identity?.company_email ?? '').toLowerCase(), actor); } catch { return refuse('Finance spend read access unavailable', 403); }
        if (!person.roles.some(role => [40, 60, 70].includes(role))) return refuse('Finance spend read access unavailable', 403);
        const finance = person.roles.includes(40), canPublish = finance && person.company_email?.toLowerCase() === 'staff1@ops.example.org';
        // The shared reader (finance-spend-reader.ts) decides currency; budget position and breach evaluation refuse on the same terms.
        const { publication, manifest: m, current, refusal } = await spendHead(tx);
        const rollup = refusal ? null : (await tx.query(`SELECT fy::int,quarter::int,category_code::int,location,currency::text,
            coalesce(sum(amount_paise) FILTER(WHERE invoice_document_id IS NOT NULL),0)::text AS actual_paise,
            coalesce(sum(amount_paise) FILTER(WHERE order_id IS NOT NULL),0)::text AS committed_paise,
            count(*) FILTER(WHERE invoice_document_id IS NOT NULL)::int AS invoice_count,count(*) FILTER(WHERE order_id IS NOT NULL)::int AS order_count
          FROM itam.finance_spend_attribution WHERE manifest_id=$1 GROUP BY fy,quarter,category_code,location,currency ORDER BY fy,quarter,category_code,location`, [m.manifest_id])).rows;
        return { manifest: m, refusal, rollup, publication, actor_person_id: actor, allowed_operations: canPublish ? ['publish_spend_manifest'] : [],
          max_rows: FINANCE_SPEND_MAX_ROWS, source_digest: finance ? current.digest : null,
          // Recorded source rows are Finance working data; aggregate readers see the published rollup only.
          sources: finance ? { invoices: current.invoices.slice(0, FINANCE_SPEND_MAX_ROWS), orders: current.orders.slice(0, FINANCE_SPEND_MAX_ROWS),
            truncated: current.invoices.length > FINANCE_SPEND_MAX_ROWS || current.orders.length > FINANCE_SPEND_MAX_ROWS } : null };
      });
    },
    async publish(input: unknown, actor: string): Promise<Record<string, unknown>> {
      const command = parseFinanceSpendCommand(input);
      return db.transaction(async tx => {
        await lock(tx, `finance-spend-manifest:${command.idempotency_key}`);
        await lock(tx, 'itam.rbac.authority'); await authorize(tx, actor);
        const prior = (await tx.query('SELECT actor_person_id,request_payload=$2::jsonb AS matches,receipt FROM itam.finance_spend_manifest WHERE idempotency_key=$1', [command.idempotency_key, JSON.stringify(command)])).rows[0];
        if (prior) { if (prior.actor_person_id !== actor || !prior.matches) return refuse('Finance spend idempotency conflict', 409); return prior.receipt; }
        await lock(tx, 'finance-source-publication'); await lock(tx, 'finance-spend-manifest');
        // Reauthorize after waiting; no stale role or feed grant survives a lock wait.
        await authorize(tx, actor);
        const head = (await tx.query('SELECT manifest_id FROM itam.finance_spend_manifest ORDER BY manifest_number DESC LIMIT 1')).rows[0];
        if ((head?.manifest_id ?? null) !== command.expected_manifest_id) return refuse('Finance spend manifest changed; reload before publishing', 409);
        const publication = (await tx.query('SELECT publication_id,categories,locations FROM itam.finance_source_publication ORDER BY publication_number DESC LIMIT 1')).rows[0];
        if (!publication || publication.publication_id !== command.publication_id) return refuse('Finance publication changed or unavailable', 409);
        const digest = await proof(tx, command.source_id, command.document_id), recorded = await sources(tx);
        const invoiceById = new Map(recorded.invoices.map(v => [v.document_id, v])), orderById = new Map(recorded.orders.map(v => [v.order_id, v]));
        const locations = new Map((publication.locations as BudgetLocation[]).map(l => [l.location, l.location_ids]));
        const scoped = (entry: Scope) => {
          if (!(publication.categories as { category_code: number }[]).some(c => c.category_code === entry.category_code)) return refuse(`Category ${entry.category_code} is absent from the published Finance mapping`);
          return locations.get(entry.location) ?? refuse(`Location ${entry.location} is absent from the published Finance mapping`);
        };
        const order = (id: string, sites: string[]): OrderSource & { total_paise: string } => {
          const found = orderById.get(id);
          if (!found) return refuse(`Order ${id} is not an approved, uncancelled procurement order`);
          if (found.currency !== 'INR' || !found.line_count || found.total_paise === null || BigInt(found.total_paise) <= 0n || BigInt(found.total_paise) > 9223372036854775807n) return refuse(`Order ${id} has no recorded INR line total within the supported range`);
          if (!sites.includes(found.location_id)) return refuse(`Order ${id} was placed for a site outside the attributed Finance location`);
          return found as OrderSource & { total_paise: string };
        };
        const seen = new Set<string>();
        const attributions: Attribution[] = command.invoices.map((entry): Attribution => {
          const sites = scoped(entry), invoice = invoiceById.get(entry.invoice_document_id);
          if (!invoice) return refuse(`Invoice ${entry.invoice_document_id} is not an uploaded Invoice document`);
          if (!invoice.sha256) return refuse(`Invoice ${invoice.document_id} has no stored file; exclude it with a reason`);
          if (invoice.currency !== 'INR' || invoice.fx_rate !== null) return refuse(`Invoice ${invoice.document_id} is not a plain INR invoice; FX attribution is not supported`);
          if (!invoice.invoice_number || !invoice.invoice_date) return refuse(`Invoice ${invoice.document_id} has no recorded invoice number and date`);
          if (BigInt(invoice.total_paise) <= 0n) return refuse(`Invoice ${invoice.document_id} has no positive recorded total; credits are not supported`);
          const identities = invoiceIdentities(invoice), period = indiaFyQuarterForDate(invoice.invoice_date);
          if (identities.some(identity => seen.has(identity))) return refuse(`Invoice ${invoice.invoice_number} is recorded more than once; exclude the duplicate upload with a reason`);
          for (const identity of identities) seen.add(identity);
          if (period.fy < 2000 || period.fy > 2100) return refuse(`Invoice ${invoice.document_id} has an invoice date outside the supported Finance years; exclude it with a reason or correct the upload`);
          const settled = command.settlements.find(s => s.invoice_document_id === invoice.document_id);
          if (settled && order(settled.order_id, sites).total_paise !== invoice.total_paise) return refuse(`Invoice ${invoice.document_id} does not settle order ${settled.order_id} exactly; partial settlement is not supported`);
          return { ...entry, order_id: null, ...period, amount_paise: invoice.total_paise, currency: 'INR' };
        });
        for (const entry of command.commitments) attributions.push({ ...entry, invoice_document_id: null, amount_paise: order(entry.order_id, scoped(entry)).total_paise, currency: 'INR' });
        for (const e of command.exclusions) if (e.invoice_document_id ? !invoiceById.has(e.invoice_document_id) : !orderById.has(e.order_id!)) return refuse(`Excluded record ${e.invoice_document_id ?? e.order_id} is not a recorded source`);
        const coveredInvoices = new Set([...command.invoices.map(v => v.invoice_document_id), ...command.exclusions.map(v => v.invoice_document_id)]);
        const coveredOrders = new Set([...command.commitments.map(v => v.order_id), ...command.settlements.map(v => v.order_id), ...command.exclusions.map(v => v.order_id)]);
        const missing = [...recorded.invoices.filter(v => !coveredInvoices.has(v.document_id)).map(v => `invoice ${v.document_id}`), ...recorded.orders.filter(v => !coveredOrders.has(v.order_id)).map(v => `order ${v.order_id}`)];
        if (missing.length) return refuse(`The manifest leaves ${missing.length} recorded source(s) unaccounted for: ${missing.slice(0, 5).join(', ')}. Attribute, settle or exclude each with a reason.`);
        const now = new Date((await tx.query('SELECT clock_timestamp() AS now')).rows[0].now), manifestId = randomUUID();
        const total = (kind: 'invoice_document_id' | 'order_id') => attributions.reduce((sum, a) => a[kind] ? sum + BigInt(a.amount_paise) : sum, 0n).toString();
        let receipt: Record<string, unknown> = { operation: 'publish_spend_manifest', manifest_id: manifestId, previous_manifest_id: command.expected_manifest_id, publication_id: command.publication_id,
          source_id: command.source_id, document_id: command.document_id, source_sha256: digest, source_digest: recorded.digest, invoice_count: command.invoices.length, commitment_count: command.commitments.length,
          settlement_count: command.settlements.length, exclusion_count: command.exclusions.length, actual_paise: total('invoice_document_id'), committed_paise: total('order_id'), currency: 'INR', recorded_at: now.toISOString() };
        const audit = await recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: actor }, 620, 620, manifestId, { after: { ...receipt, operation_id: command.idempotency_key, command } }, undefined, now.toISOString(), now);
        receipt = { ...receipt, audit_event_id: audit };
        await tx.query(`INSERT INTO itam.finance_spend_manifest(manifest_id,idempotency_key,previous_manifest_id,publication_id,source_id,document_id,source_sha256,source_digest,external_manifest_reference,
          completeness_statement,exclusions,actor_person_id,recorded_at,audit_event_id,request_payload,receipt) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15::jsonb,$16::jsonb)`,
          [manifestId, command.idempotency_key, command.expected_manifest_id, command.publication_id, command.source_id, command.document_id, digest, recorded.digest, command.external_manifest_reference,
            command.completeness_statement, JSON.stringify(command.exclusions), actor, now, audit, JSON.stringify(command), JSON.stringify(receipt)]);
        await tx.query(`INSERT INTO itam.finance_spend_attribution(manifest_id,external_record_id,invoice_document_id,order_id,category_code,location,fy,quarter,amount_paise,currency)
          SELECT $1,x.external_record_id,x.invoice_document_id,x.order_id,x.category_code,x.location,x.fy,x.quarter,x.amount_paise,x.currency FROM jsonb_to_recordset($2::jsonb)
          AS x(external_record_id text,invoice_document_id uuid,order_id uuid,category_code smallint,location text,fy smallint,quarter smallint,amount_paise bigint,currency text)`, [manifestId, JSON.stringify(attributions)]);
        await tx.query(`INSERT INTO itam.finance_invoice_settlement(manifest_id,invoice_document_id,order_id)
          SELECT $1,x.invoice_document_id,x.order_id FROM jsonb_to_recordset($2::jsonb) AS x(invoice_document_id uuid,order_id uuid)`, [manifestId, JSON.stringify(command.settlements)]);
        return receipt;
      });
    },
  };
}
