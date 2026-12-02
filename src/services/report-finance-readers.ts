// R10, R11 and R16 — the money reports whose Finance sources are applied (REPORTING.md money rules; prd.md "Capex spend vs budget",
// "investment (capital deployed ...)", Finance "spend ... invoices"). Read-only, and every figure comes from its owning reader:
//   R16  open itam.budget_line rows (C53/M44) against the head C59 spend manifest (finance-spend-reader), derived by budget.ts derivePosition
//   R11  the head manifest's invoice attributions, by the invoice document's own vendor name and the attribution's FY quarter
//   R14  the replacement wave only: laptops and desktops counted by the quarter they reach five years; the joiner wave is a named omission
//   R10  assets that were never issued and sit Available at a location, each priced by money-adapters createAssetAcquisitionReader
// Integer paise with a currency on every figure; actual and committed stay separate; nothing is summed across currencies; an absent
// Finance input is a stated omission naming it, never a zero. The one sourced zero is a budget key the CURRENT manifest attributes
// nothing to: Finance's completeness statement covers it, and the manifest row is that figure's evidence.
import type { Queryable } from '../db/pool.js';
import type { ReportEvidenceRow, ReportFigure, ReportMetric, ReportQueryRequest, ReportResult } from './report-engine.js';
import { AcquisitionUnallocatedError, createAssetAcquisitionReader } from '../db/adapters/money-adapters.js';
import { createCatalogDb } from '../db/adapters/door-adapters.js';
import { CatalogVersionNotFoundError, resolveCurrentSkuVersion } from './catalog.js';
import { derivePosition } from './budget.js';
import { manifestAttributions, spendHead, type SpendAttributionRow } from './finance-spend-reader.js';
import { indiaDateFromInstant, indiaFyForDate, indiaFyQuarterForDate, parseIndiaDate } from '../shared/india-time.js';

type Row = Record<string, any>;
const LIMIT = 5000, ASSET_LIMIT = 500, KEY_LIMIT = 500;
export const FINANCE_REPORTS: ReadonlySet<string> = new Set(['R10', 'R11', 'R14', 'R16']);
const SUPPORTED: Readonly<Record<string, readonly string[]>> = { R10: ['city', 'location'], R11: ['vendor', 'time'], R14: ['time', 'city', 'model_sku'], R16: ['time', 'location'] };
// Money is read by Finance, Leadership and Sysadmin; IT and Security read the count reports only.
export const FINANCE_REPORT_READERS: readonly number[] = [40, 60, 70];
const values = (request: ReportQueryRequest, name: string) => request.slice.dimensions.filter(d => d.dimension === name).map(d => d.value);
const period = (fy: number, quarter: number) => `FY${fy} Q${quarter}`;

export async function readFinanceReport(tx: Queryable, request: ReportQueryRequest, now: Date) {
  const figures: ReportFigure[] = [], omissions: { marker: string; reason: string }[] = [], members = new Map<string, ReportEvidenceRow[]>();
  const finish = () => ({ result: { report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures, omissions,
    evidence_rows: [...new Map([...members.values()].flat().map(row => [`${row.kind}:${row.id}`, row])).values()] } as ReportResult, members });
  const omit = (marker: string, reason: string) => { omissions.push({ marker, reason }); };
  const figure = (parts: string[], evidence: ReportEvidenceRow[], value: { amount_paise: bigint; currency: string } | { metric: ReportMetric } | { count: number }) => {
    const key = JSON.stringify(parts);
    if (key.length > KEY_LIMIT) { omit(`key:${key.slice(0, 80)}`, 'This group label exceeds the drilldown key limit; the figure is omitted rather than shown undrillable.'); return; }
    members.set(key, evidence); figures.push({ key, ...value, computed_at: now, evidence_refs: [`drilldown:${request.report_code}:${key}`] });
  };
  if (!(await tx.query('SELECT 1 FROM itam.auth_role_member WHERE person_id=$1 AND revoked_at IS NULL AND role_code=ANY($2::smallint[])', [request.requested_by_person_id, FINANCE_REPORT_READERS])).rows.length)
    throw new Error('ReportSourceAccessRefusedError');
  const valid = (date: string) => { try { parseIndiaDate(date); return true; } catch { return false; } };
  for (const d of request.slice.dimensions) if (!SUPPORTED[request.report_code]!.includes(d.dimension)) omit(`slice:${d.dimension}`, 'Unsupported filter; no unfiltered figures were returned.');
  if (!values(request, 'time').every(valid)) omit('slice:time', 'Use valid India calendar dates for time slices; a date selects the India financial-year quarter that contains it.');
  // The head manifest, open budget lines and current custody answer "today" only; a historical as-at is stated, never re-dated.
  if (request.as_of !== indiaDateFromInstant(now.toISOString())) omit('as_of', 'This report reads the current Finance publication and current custody only; a historical or future as-at (NEEDS_LIVE_WIRE N50) is omitted rather than silently re-dated.');
  if (omissions.length) return finish();
  const quarters = values(request, 'time').map(date => { const q = indiaFyQuarterForDate(date); return period(q.fy, q.quarter); });
  const wanted = (row: { fy: number; quarter: number }) => !quarters.length || quarters.includes(period(row.fy, row.quarter));

  if (request.report_code === 'R10') { await undeployed(); return finish(); }
  if (request.report_code === 'R14') { await replacementWave(); return finish(); }

  async function replacementWave() {
    // prd.md:445: the forecast is two labelled halves, never one number. This is the replacement half only, read live from asset age:
    // trigger 10's age leg (prd.md:425; request-workflow: purchase date five years back or more) for laptops and desktops, the classes
    // a replacement request can name. Nothing is stored: forecast_report and its wave_code integers stay unminted (C23 STOP).
    const horizon = `${indiaFyForDate(request.as_of) + 2}-03-31`, OVERDUE = 'Already past 5 years';
    const filters = [values(request, 'city'), values(request, 'model_sku')];
    // The time slice is applied in the read, so the 500-unit cap counts only the sliced set: a date selects the quarter that holds it
    // (India FY quarters are the calendar quarters) and, as below, leaves out every unit already past five years.
    const FROM = `FROM itam.asset a LEFT JOIN itam.asset_current_state c USING(asset_id) LEFT JOIN itam.asset_location l ON l.location_id=c.custodian_location_id
      LEFT JOIN itam.people_employee p ON p.person_id=c.custodian_person_id
      WHERE a.active AND a.merged_into_id IS NULL AND a.asset_class_code IN (10,30)
        AND ($1::text[]='{}' OR COALESCE(l.city,p.office_city)=ANY($1)) AND ($2::text[]='{}' OR a.model=ANY($2))`;
    const assets = (await tx.query(`SELECT a.asset_id::text,a.asset_tag,a.serial_number,a.asset_class_code,a.model,a.purchase_date::text AS purchase_date,
        (a.purchase_date + interval '5 years')::date::text AS due_on,COALESCE(l.city,p.office_city) AS city,c.state_code
      ${FROM} AND a.purchase_date IS NOT NULL AND (a.purchase_date + interval '5 years')::date <= $3::date
        AND ($4::date[]='{}' OR ((a.purchase_date + interval '5 years')::date > $5::date
          AND date_trunc('quarter',(a.purchase_date + interval '5 years')::timestamp) IN (SELECT date_trunc('quarter',d::timestamp) FROM unnest($4::date[]) d)))
      ORDER BY due_on,a.asset_id LIMIT ${ASSET_LIMIT + 1}`, [...filters, horizon, values(request, 'time'), request.as_of])).rows as Row[];
    if (assets.length > ASSET_LIMIT) { omit('source_limit', 'More than 500 laptops and desktops fall due in this slice. Narrow by city, model or quarter; no partial figures were returned.'); standing(); return; }
    const undated = Number(((await tx.query(`SELECT count(*)::int AS n ${FROM} AND a.purchase_date IS NULL`, filters)).rows[0] as Row | undefined)?.n ?? 0);
    const groups = new Map<string, ReportEvidenceRow[]>();
    for (const asset of assets) {
      const overdue = String(asset.due_on) <= request.as_of, q = indiaFyQuarterForDate(String(asset.due_on));
      // A time slice selects a quarter; a unit already past five years falls due in no quarter, so it is outside every time slice.
      if (quarters.length && (overdue || !wanted(q))) continue;
      const key = JSON.stringify(['Replacement wave', overdue ? OVERDUE : period(q.fy, q.quarter), String(asset.city ?? 'City not recorded'), String(asset.model ?? 'Model not recorded')]);
      groups.set(key, [...(groups.get(key) ?? []), { id: asset.asset_id, kind: 'asset_replacement_due', fields: { asset_tag: asset.asset_tag ?? null, serial_number: asset.serial_number ?? null,
        model: asset.model ?? null, asset_class_code: Number(asset.asset_class_code), city: asset.city ?? null, state_code: asset.state_code == null ? null : Number(asset.state_code),
        purchase_date: asset.purchase_date, five_years_on: asset.due_on } }]);
    }
    for (const [key, rows] of groups) figure(JSON.parse(key), rows, { count: rows.length });
    if (!groups.size) omit('source:asset_age', 'No dated laptop or desktop reaches five years in this slice by the end of the next financial year. No zero was emitted.');
    if (undated) omit('source:purchase_date', `${undated} active laptops and desktops in this slice carry no purchase date. The missing input is that date; they are in no period and in no count.`);
    // Reference prices, never multiplied here: no source says which SKU replaces a given unit (the sku_mapping omission below).
    const catalog = createCatalogDb(tx);
    for (const sku of await catalog.listActiveSkus()) {
      let version: Awaited<ReturnType<typeof resolveCurrentSkuVersion>> | null = null;
      try { version = await resolveCurrentSkuVersion(catalog, sku.sku_code, now); }
      catch (error) { if (!(error instanceof CatalogVersionNotFoundError)) throw error; }
      if (!version || version.unit_price_paise === null) { omit(`sku_price:${sku.sku_code}`, `NEEDS_LIVE_WIRE N37: catalogue SKU ${sku.sku_code} has no current unit price. The missing input is that price; it is omitted, never zero.`); continue; }
      const from = version.effective_from.toISOString().slice(0, 10); // a catalogue calendar date, held at UTC midnight
      figure(['Catalogue unit price (reference, not multiplied)', `SKU ${sku.sku_code} ${version.sku_alias}`], [{ id: `${sku.sku_code}:${from}`, kind: 'catalog_sku_price',
        fields: { sku_code: sku.sku_code, sku_alias: version.sku_alias, effective_from: from, unit_price_paise: String(version.unit_price_paise), currency: 'INR' } }],
        { amount_paise: BigInt(version.unit_price_paise), currency: 'INR' });
    }
    standing();
    // Every R14 answer carries these, a refused oversize slice included: prd.md:445 wants the missing half named on every output.
    function standing() {
      omit('wave:joiner', 'NEEDS_LIVE_WIRE: the new-joiner wave is not computed. The missing inputs are the hiring plan as a machine-readable artifact with its format and refresh cadence (PeopleLead), the pool-absorption rule (Finance, FinanceLead) and the known projects such as new ServiceHub kits. No headcount, growth rate or joiner figure is assumed, and nothing here stands in for that half.');
      omit('sku_mapping', 'The wave is counted, not priced. A replacement resolves to a catalogue SKU by the holder\'s role, and the people feed carries no grade, so no source says which SKU replaces a given unit; IT confirms it per request. The missing input is the hrms grade on the people record. Unit prices are listed beside the counts and are not multiplied.');
      omit('trigger_10_legs', 'Only the age leg of trigger 10 is dated. Windows 10 and Intel Mac units are eligible today on a captured configuration, carry no future date, and are not in this wave.');
      omit('horizon', `Periods run to ${horizon}, this India financial year and the next. A unit already past five years on ${request.as_of} is listed as "${OVERDUE}", never moved into a quarter; a time slice selects one quarter and so leaves those units out.`);
      omit('no_blended_total', 'Every count is one period, city and model. No total across periods, no money total and no figure that mixes the replacement wave with the joiner wave is printed. Role changes (trigger 40) are in neither wave.');
    }
  }

  const head = await spendHead(tx);
  let spend: SpendAttributionRow[] | null = null;
  if (head.refusal !== null) omit('source:finance_spend_manifest', `${head.refusal} The missing input is a current Finance spend manifest; no actual, committed, remaining, burn or overrun figure was emitted.`);
  else {
    spend = await manifestAttributions(tx, head.manifest.manifest_id, LIMIT);
    if (spend.length > LIMIT) { spend = null; omit('source_limit', 'The current spend manifest holds more than 5000 attributions; no partial spend figure was emitted.'); }
  }
  const manifest: ReportEvidenceRow | null = spend === null ? null : { id: head.manifest.manifest_id, kind: 'finance_spend_manifest', fields: { manifest_number: head.manifest.manifest_number,
    publication_id: head.manifest.publication_id, external_manifest_reference: head.manifest.external_manifest_reference, completeness_statement: head.manifest.completeness_statement,
    exclusions: JSON.stringify(head.manifest.exclusions), published_by_person_id: head.manifest.actor_person_id, recorded_at: head.manifest.recorded_at } };
  const attribution = (row: SpendAttributionRow): ReportEvidenceRow => ({ id: `${head.manifest.manifest_id}:${row.external_record_id}`, kind: 'finance_spend_attribution', fields: {
    external_record_id: row.external_record_id, basis: row.invoice_document_id ? 'actual (invoice)' : 'committed (approved order, not invoiced)', invoice_document_id: row.invoice_document_id,
    order_id: row.order_id, invoice_number: row.invoice_number, invoice_date: row.invoice_date, vendor_name: row.vendor_name, category_code: row.category_code, location: row.location,
    period: period(row.fy, row.quarter), amount_paise: row.amount_paise, currency: row.currency } });
  const sum = (rows: readonly SpendAttributionRow[]) => rows.reduce((total, row) => total + BigInt(row.amount_paise), 0n);

  if (request.report_code === 'R11') {
    if (spend === null) return finish();
    const vendors = values(request, 'vendor'), groups = new Map<string, SpendAttributionRow[]>();
    for (const row of spend) {
      if (row.invoice_document_id === null || !wanted(row) || (vendors.length && !vendors.includes(String(row.vendor_name)))) continue;
      const key = JSON.stringify([String(row.vendor_name ?? 'Vendor not recorded on the invoice document'), period(row.fy, row.quarter), row.currency]);
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
    if (!groups.size) { omit('source:invoice_attribution', 'The current Finance spend manifest attributes no invoice to this slice. No zero was emitted.'); return finish(); }
    for (const [key, rows] of groups) figure(JSON.parse(key), [manifest!, ...rows.map(attribution)], { amount_paise: sum(rows), currency: rows[0]!.currency });
    omit('vendor_grain', 'Vendor is the name recorded on each invoice document, exactly as written; it is not reconciled to the vendor register, so one supplier spelled two ways is two rows.');
    omit('committed', 'Invoice actuals only. Approved orders not yet invoiced are committed spend and appear in R16, never added to a vendor figure here.');
    omit('completeness', 'Only invoices Finance attributed in the current manifest appear; its completeness statement and exclusions travel on the manifest evidence row.');
    return finish();
  }

  // R16
  // Location here is the Finance publication's label. Every other report slices by the location master's name, so a site name is
  // resolved through the head publication's own mapping to the label(s) that cover that site; a label is taken as written.
  const asked = values(request, 'location'), published = (head.publication?.locations ?? []) as { location: string; location_ids: string[] }[];
  const sites = asked.length ? (await tx.query('SELECT location_id::text,name FROM itam.asset_location WHERE name=ANY($1::text[])', [asked])).rows as Row[] : [];
  const mapped = (value: string) => published.filter(l => sites.some(site => site.name === value && l.location_ids.includes(site.location_id))).map(l => l.location);
  const places = [...new Set(asked.flatMap(value => [value, ...mapped(value)]))];
  const open = (await tx.query(`SELECT budget_line_id::text,fy,quarter,category_code,location,budget_paise::text,currency::text,loaded_by_actor_id,
      to_char(valid_from AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS valid_from
    FROM itam.budget_line WHERE valid_to IS NULL AND ($1::text[]='{}' OR location=ANY($1)) ORDER BY fy,quarter,category_code,location LIMIT ${LIMIT + 1}`, [places])).rows as Row[];
  type Line = { budget_line_id: string; fy: number; quarter: number; category_code: number; location: string; budget_paise: string; currency: string; loaded_by_actor_id: string; valid_from: string };
  const lines = open.map(row => ({ ...row, fy: Number(row.fy), quarter: Number(row.quarter), category_code: Number(row.category_code) }) as Line).filter(wanted);
  if (open.length > LIMIT) { omit('source_limit', 'More than 5000 open budget lines match. Narrow by location; no partial figures were returned.'); return finish(); }
  // A value that is no published label, no mapped site and on no open line is a wrong filter, not a missing budget load
  // (with no publication at all, the budget load below is the true gap).
  const unknown = !head.publication ? [] : asked.filter(value => !published.some(l => l.location === value) && !mapped(value).length && !open.some(row => row.location === value));
  for (const value of unknown) omit('slice:location', `R16 location is the Finance publication location; ${value} is not one of its labels or mapped sites. No unfiltered figures were returned.`);
  if (unknown.length) return finish();
  const labels = new Map<number, string>((head.publication?.categories ?? []).map((c: Row) => [Number(c.category_code), String(c.label)]));
  const category = (code: number) => labels.has(code) ? `${code} ${labels.get(code)}` : `${code} (not in the current Finance category publication)`;
  const keyOf = (row: { fy: number; quarter: number; category_code: number; location: string }) => JSON.stringify([row.fy, row.quarter, row.category_code, row.location]);
  const spent = new Map<string, SpendAttributionRow[]>();
  for (const row of spend ?? []) if (wanted(row) && (!places.length || places.includes(row.location))) spent.set(keyOf(row), [...(spent.get(keyOf(row)) ?? []), row]);
  if (!lines.length) omit('source:budget_line', 'No Finance budget line is loaded for this slice. The missing input is the Finance budget load (financial year, quarter, category, location, amount); no budget, remaining, burn or overrun figure was emitted and no zero stands in for one.');
  for (const line of lines) {
    const parts = [period(line.fy, line.quarter), category(line.category_code), String(line.location)], budget = BigInt(line.budget_paise);
    const lineEvidence: ReportEvidenceRow = { id: line.budget_line_id, kind: 'finance_budget_line', fields: { period: parts[0]!, category_code: line.category_code, location: line.location,
      budget_paise: line.budget_paise, currency: line.currency, loaded_by_actor_id: line.loaded_by_actor_id, valid_from: line.valid_from } };
    figure([...parts, 'Budget'], [lineEvidence], { amount_paise: budget, currency: line.currency });
    const rows = spent.get(keyOf(line)) ?? []; spent.delete(keyOf(line));
    if (spend === null) continue;
    const actual = rows.filter(row => row.invoice_document_id !== null), committed = rows.filter(row => row.invoice_document_id === null);
    figure([...parts, 'Actual (invoices)'], [manifest!, ...actual.map(attribution)], { amount_paise: sum(actual), currency: 'INR' });
    figure([...parts, 'Committed (approved orders not yet invoiced)'], [manifest!, ...committed.map(attribution)], { amount_paise: sum(committed), currency: 'INR' });
    // Published spend is INR by constraint (M50); a budget in another currency, or a non-positive one, has no honest remainder or burn.
    if (line.currency !== 'INR' || budget <= 0n) { omit(`position:${line.budget_line_id}`, 'Remaining, burn and overrun need a positive INR budget for this line; none was derived.'); continue; }
    const position = derivePosition({ budget_paise: budget, currency: line.currency }, { actual_paise: sum(actual), committed_paise: sum(committed) }, now);
    const all = [lineEvidence, manifest!, ...rows.map(attribution)];
    figure([...parts, 'Remaining (budget less actual less committed)'], all, { amount_paise: position.remaining_paise, currency: line.currency });
    figure([...parts, 'Burn'], all, { metric: { value: position.burn_percent, unit: 'percent', label: 'Actual plus committed over budget, rounded half up once' } });
    if (position.projected_overrun_paise !== null) figure([...parts, 'Projected overrun'], all, { amount_paise: position.projected_overrun_paise, currency: line.currency });
  }
  // Spend Finance attributed to a key with no open budget line: the money is shown, the budget is the named gap.
  for (const rows of spent.values()) {
    const first = rows[0]!, parts = [period(first.fy, first.quarter), category(first.category_code), first.location];
    const actual = rows.filter(row => row.invoice_document_id !== null), committed = rows.filter(row => row.invoice_document_id === null);
    if (actual.length) figure([...parts, 'Actual (invoices)'], [manifest!, ...actual.map(attribution)], { amount_paise: sum(actual), currency: 'INR' });
    if (committed.length) figure([...parts, 'Committed (approved orders not yet invoiced)'], [manifest!, ...committed.map(attribution)], { amount_paise: sum(committed), currency: 'INR' });
    omit(`budget_line:${parts.join(' / ')}`, 'Spend is attributed here but no budget is loaded for this quarter, category and location. The missing input is the Finance budget line; budget, remaining, burn and overrun are omitted, never zero.');
  }
  if (figures.length) {
    omit('no_blended_total', 'Every figure is one budget line. No total across lines, quarters, categories or locations is printed, and actual and committed are never one spend number.');
    // With spend refused there is no overrun statement to make: the manifest omission above already names the gap.
    if (spend !== null) omit('overrun', 'Projected overrun is actual plus committed less budget, shown only when positive. It projects no future spend; a line without one has not overrun on what is recorded.');
    omit('department', 'Budget lines carry no department or cost centre; the grain is quarter, category and Finance location.');
  }
  return finish();

  async function undeployed() {
    // "Store, new: never issued" (LIFECYCLES.md § 1). No bucket column exists, so it is read from the append-only movement spine:
    // Available at a location, with no movement into an issued state ever recorded.
    // ponytail: one acquisition read per asset, capped at 500; move to a set-based read if store-new stock ever exceeds that.
    const assets = (await tx.query(`SELECT a.asset_id::text,a.asset_tag,a.serial_number,a.model,l.name AS location_name,l.city
      FROM itam.asset a JOIN itam.asset_current_state c USING(asset_id) LEFT JOIN itam.asset_location l ON l.location_id=c.custodian_location_id
      WHERE a.active AND a.merged_into_id IS NULL AND c.state_code=110 AND c.custodian_kind_code=20
        AND NOT EXISTS(SELECT 1 FROM itam.movement m WHERE m.asset_id=a.asset_id AND m.to_state_code IN (120,130))
        AND ($1::text[]='{}' OR l.city=ANY($1)) AND ($2::text[]='{}' OR l.name=ANY($2))
      ORDER BY a.asset_tag NULLS LAST,a.asset_id LIMIT ${ASSET_LIMIT + 1}`, [values(request, 'city'), values(request, 'location')])).rows as Row[];
    if (assets.length > ASSET_LIMIT) { omit('source_limit', 'More than 500 never-issued assets match. Narrow by city or location; no partial figures were returned.'); return; }
    if (!assets.length) { omit('source:store_new', 'No never-issued asset sits Available at a location in this slice. An empty shelf in the register is not evidence of no undeployed capital; no zero was emitted.'); return; }
    const acquisitions = createAssetAcquisitionReader(tx), totals = new Map<string, { amount: bigint; rows: ReportEvidenceRow[] }>();
    for (const asset of assets) {
      const label = String(asset.asset_tag ?? asset.serial_number ?? asset.asset_id), place = String(asset.location_name ?? 'Location not recorded');
      let fact: Awaited<ReturnType<typeof acquisitions.findAssetAcquisition>>;
      try { fact = await acquisitions.findAssetAcquisition(asset.asset_id); }
      catch (error) { if (!(error instanceof AcquisitionUnallocatedError)) throw error; omit(`asset:${label}`, error.message); continue; }
      if (!fact) { omit(`asset:${label}`, 'No purchase evidence: no procurement receipt ties this asset to a priced, owned order line with a dated intake movement. The missing input is that receipt; the acquisition cost is omitted, never zero.'); continue; }
      const evidence: ReportEvidenceRow = { id: asset.asset_id, kind: 'asset_acquisition', fields: { asset_tag: asset.asset_tag ?? null, serial_number: asset.serial_number ?? null, model: asset.model ?? null,
        location: place, city: asset.city ?? null, acquisition_paise: fact.acquisition_paise.toString(), currency: fact.currency, purchase_date: fact.purchase_date,
        in_store_since: fact.in_service_date, provenance: fact.provenance } };
      figure(['Per asset', place, label], [evidence], { amount_paise: fact.acquisition_paise, currency: fact.currency });
      const key = JSON.stringify(['By location and currency', place, fact.currency]), total = totals.get(key) ?? { amount: 0n, rows: [] };
      totals.set(key, { amount: total.amount + fact.acquisition_paise, rows: [...total.rows, evidence] });
    }
    for (const [key, total] of totals) figure(JSON.parse(key), total.rows, { amount_paise: total.amount, currency: JSON.parse(key)[2] });
    omit('store_new_grain', 'Store-new is read as: Available at a location now, and never moved into an issued state. It is purchase cost, not book value, and rented or leased units are recurring spend, not capital.');
    omit('no_blended_total', 'Location figures sum only the assets priced above, one currency at a time; an asset listed as omitted is in no sum, and no figure crosses currencies or locations.');
  }
}
