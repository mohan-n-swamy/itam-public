// rigor: small — governed by the root .rigor.md 2026-09-19 Phase1 continuation (slice finance-spend-budget-wire).
// The one reader of published Finance spend (C59/M50). A figure is served only from the head manifest while it
// still covers every recorded source and the current category/location publication; otherwise the refusal is
// returned, never a zero. Takes the caller's Queryable: it opens no transaction and sets no isolation level.
import { createHash } from 'node:crypto';
import type { Queryable } from '../db/pool.js';

export type InvoiceSource = { document_id: string; sha256: string | null; invoice_number: string | null; invoice_date: string | null; vendor_name: string;
  vendor_gstin: string | null; total_paise: string; currency: string; fx_rate: string | null };
export type OrderSource = { order_id: string; reference: string; location_id: string; currency: string; approved_at: string; line_count: number; total_paise: string | null };

/** The complete recorded source set: every Invoice document, with or without a stored file, and every approved, uncancelled order. Receipts are never invoices. */
export async function sources(tx: Queryable): Promise<{ invoices: InvoiceSource[]; orders: OrderSource[]; digest: string }> {
  // One statement, one snapshot: the fingerprint and the coverage check never span a concurrent upload or approval. Money stays text inside the JSON.
  const row = (await tx.query(`SELECT
    (SELECT coalesce(jsonb_agg(jsonb_build_object('document_id',d.document_id::text,'sha256',b.sha256,'invoice_number',d.invoice_number,'invoice_date',d.invoice_date::text,'vendor_name',d.vendor_name,
        'vendor_gstin',d.vendor_gstin,'total_paise',d.total_paise::text,'currency',d.currency::text,'fx_rate',d.fx_rate::text) ORDER BY d.document_id),'[]'::jsonb)
      FROM itam.document d LEFT JOIN itam.document_blob b USING(document_id) WHERE d.document_type_code=10 AND d.is_financial) AS invoices,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('order_id',o.order_id::text,'reference',o.reference,'location_id',o.location_id::text,'currency',o.currency::text,
        'approved_at',to_char(a.approved_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'line_count',(SELECT count(*)::int FROM itam.procurement_order_line l WHERE l.order_id=o.order_id),
        'total_paise',(SELECT sum(l.quantity::numeric*l.unit_price_paise)::text FROM itam.procurement_order_line l WHERE l.order_id=o.order_id)) ORDER BY o.order_id),'[]'::jsonb)
      FROM itam.procurement_order o JOIN itam.procurement_approval a USING(order_id)
      WHERE NOT EXISTS(SELECT 1 FROM itam.procurement_cancellation c WHERE c.order_id=o.order_id)) AS orders`)).rows[0];
  const invoices = row.invoices as InvoiceSource[], orders = row.orders as OrderSource[];
  return { invoices, orders, digest: createHash('sha256').update(JSON.stringify({ invoices, orders })).digest('hex') };
}

/** Head manifest, head publication, the current source fingerprint and the refusal that follows from them (null when the manifest is current). */
export async function spendHead(tx: Queryable) {
  const publication = (await tx.query('SELECT publication_id,categories,locations FROM itam.finance_source_publication ORDER BY publication_number DESC LIMIT 1')).rows[0] ?? null;
  const manifest = (await tx.query(`SELECT manifest_id::text,manifest_number::text,publication_id::text,source_id::text,document_id::text,source_sha256,source_digest,external_manifest_reference,
    completeness_statement,exclusions,actor_person_id,audit_event_id::text,to_char(recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS recorded_at
    FROM itam.finance_spend_manifest ORDER BY manifest_number DESC LIMIT 1`)).rows[0] ?? null;
  const current = await sources(tx);
  // A missing or stale manifest is a designed gap: no actual or committed figure is served over sources it never covered.
  const refusal: string | null = !manifest ? 'NEEDS_LIVE_WIRE: no Finance spend manifest has been published. Actual and committed spend are unavailable, not zero.'
    : manifest.source_digest !== current.digest ? 'Recorded invoices or approved orders changed after this manifest. Actual and committed spend are refused until Finance publishes a new manifest.'
    : manifest.publication_id !== publication?.publication_id ? 'The Finance category and location publication changed after this manifest. Actual and committed spend are refused until Finance publishes a new manifest.' : null;
  return { publication, manifest, current, refusal };
}

export type SpendKey = Readonly<{ fy: number; quarter: number; category_code: number; location: string }>;
export type SpendFigures = Readonly<{ actual_paise: bigint; committed_paise: bigint }>;
type Sourced = Readonly<{ refusal: null; manifest_id: string; publication_id: string }>;
export type SpendForLocations = Readonly<{ refusal: string } | Sourced & { by_location: ReadonlyMap<string, SpendFigures> }>;
export type SpendForKey = Readonly<{ refusal: string } | Sourced & SpendFigures>;
/** Actual = attributed invoices; committed = attributed orders. A settled order is never attributed (M50), so committed is approved-not-invoiced by construction.
 *  Under a current manifest a key with no attribution is Finance's sourced zero; a missing or stale manifest is the refusal.
 *  One head check and one statement over that manifest's immutable rows: every figure returned, for every location, is from the named manifest. */
export async function spendForLocations(tx: Queryable, key: Omit<SpendKey, 'location'>, locations: readonly string[]): Promise<SpendForLocations> {
  const { manifest, refusal } = await spendHead(tx);
  if (refusal !== null) return { refusal };
  const { rows } = await tx.query(`SELECT location,coalesce(sum(amount_paise) FILTER(WHERE invoice_document_id IS NOT NULL),0)::text AS actual_paise,
      coalesce(sum(amount_paise) FILTER(WHERE order_id IS NOT NULL),0)::text AS committed_paise
    FROM itam.finance_spend_attribution WHERE manifest_id=$1 AND fy=$2 AND quarter=$3 AND category_code=$4 AND location=ANY($5::text[]) GROUP BY location`,
  [manifest.manifest_id, key.fy, key.quarter, key.category_code, [...locations]]);
  const found = new Map(rows.map(row => [String(row.location), { actual_paise: BigInt(row.actual_paise), committed_paise: BigInt(row.committed_paise) }]));
  return { refusal: null, manifest_id: String(manifest.manifest_id), publication_id: String(manifest.publication_id),
    by_location: new Map(locations.map(location => [location, found.get(location) ?? { actual_paise: 0n, committed_paise: 0n }])) };
}
export async function spendForKey(tx: Queryable, key: SpendKey): Promise<SpendForKey> {
  const spend = await spendForLocations(tx, key, [key.location]);
  if (spend.refusal !== null) return spend;
  return { refusal: null, manifest_id: spend.manifest_id, publication_id: spend.publication_id, ...spend.by_location.get(key.location)! };
}

export type SpendAttributionRow = Readonly<{ external_record_id: string; invoice_document_id: string | null; order_id: string | null; category_code: number; location: string;
  fy: number; quarter: number; amount_paise: string; currency: string; vendor_name: string | null; invoice_number: string | null; invoice_date: string | null }>;
/** Every attribution of one manifest, with the invoice document's own vendor and number, for the report readers (R11, R16). The caller has already
 *  passed spendHead's refusal; one row past the limit is returned so the caller can refuse a partial read. Money stays text. */
export async function manifestAttributions(tx: Queryable, manifest_id: string, limit: number): Promise<SpendAttributionRow[]> {
  return (await tx.query(`SELECT a.external_record_id,a.invoice_document_id::text,a.order_id::text,a.category_code,a.location,a.fy,a.quarter,a.amount_paise::text,a.currency::text,
      d.vendor_name,d.invoice_number,d.invoice_date::text
    FROM itam.finance_spend_attribution a LEFT JOIN itam.document d ON d.document_id=a.invoice_document_id
    WHERE a.manifest_id=$1 ORDER BY a.fy,a.quarter,a.category_code,a.location,a.external_record_id LIMIT $2`, [manifest_id, limit + 1])).rows
    .map(row => ({ ...row, category_code: Number(row.category_code), fy: Number(row.fy), quarter: Number(row.quarter) })) as SpendAttributionRow[];
}
