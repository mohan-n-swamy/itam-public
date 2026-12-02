import { randomUUID } from 'node:crypto';
import { paise, type Money } from '../shared/money.js';
import type { ActorRef as AuditActorRef } from './audit-log.js';

export type EntityRef = Readonly<{ entity_type_code: number; entity_id: string }>;
export type ActorRef = Readonly<{ actor_id: string | null; actor_kind: 'human' | 'service' }>;
export type EvidenceHumanActor = Extract<AuditActorRef, { kind: 'human' }>;

export type DocumentRow = Readonly<{
  document_id: string;
  document_type_code: number;
  is_financial?: boolean;
  invoice_number: string | null;
  invoice_date: string | null;
  vendor_name: string;
  vendor_gstin: string | null;
  taxable_value_paise: bigint | null;
  cgst_paise: bigint | null;
  sgst_paise: bigint | null;
  igst_paise: bigint | null;
  other_tax_paise: bigint | null;
  total_paise: bigint | null;
  currency: string | null;
  fx_rate: string | null;
  fx_date: string | null;
  uploaded_by_actor_id: string | null;
  uploaded_by_person_id: string | null;
  recorded_at: Date;
}>;

export type DocumentInsert = Omit<DocumentRow, 'uploaded_by_actor_id' | 'uploaded_by_person_id'> & Readonly<{
  uploaded_by_actor_id: null;
  uploaded_by_person_id: string;
}>;

export type DocumentTagRow = Readonly<{
  document_id: string;
  entity_type_code: number;
  entity_id: string;
  tag_role_code: number;
  recorded_at: Date;
}>;

export type DocumentLineRow = Readonly<{
  document_id: string;
  line_no: number;
  description: string | null;
  sku_code: number | null;
  quantity: number;
  unit_price_paise: bigint;
  line_total_paise: bigint;
  spend_class_code: number;
}>;

export type ServiceEventRow = Readonly<{
  event_id: string;
  asset_id: string;
  event_type_code: number;
  event_at: Date;
  recorded_at: Date;
  actor_id: string;
  vendor_name: string | null;
  cost_paise: bigint | null;
  currency: string;
  description: string | null;
  ticket_id: string | null;
  document_id: string | null;
  corrects_event_id: string | null;
}>;

export type KnownIssueRow = Readonly<{
  issue_id: string;
  asset_id: string;
  issue_type_code: number;
  severity_code: number;
  status_code: number;
  opened_at: Date;
  opened_by_actor_id: string;
  source_code: number;
}>;

export type CoverageRow = Readonly<{
  coverage_id: string;
  asset_id: string;
  coverage_type_code: number;
  provider_name: string | null;
  policy_or_contract_number: string | null;
  starts_on: string | null;
  coverage_until: string;
  scope_note: string | null;
  cost_paise: bigint | null;
  currency: string;
  fx_rate: string | null;
  fx_date: string | null;
  document_id: string | null;
  source_code: number;
  confirmed_by_actor_id: string | null;
  confirmed_by_person_id: string | null;
  recorded_at: Date;
  valid_from: Date;
  valid_to: Date | null;
}>;

export type CoverageInsert = Omit<CoverageRow, 'confirmed_by_actor_id' | 'confirmed_by_person_id'> & Readonly<{
  confirmed_by_actor_id: null;
  confirmed_by_person_id: string;
}>;

export type WarrantyVerdict = 'covered' | 'not_covered' | 'unknown';
export type WarrantyCheckRow = Readonly<{
  check_id: string;
  asset_id: string;
  checked_at: Date;
  checked_for_event_id: string | null;
  coverage_in_force_codes: readonly number[];
  verdict_code: number;
  verdict_alias: WarrantyVerdict;
  actor_id: string;
  override_reason: string | null;
  override_actor_id: string | null;
}>;

export type FinanceFactsDb = Readonly<{
  transaction<T>(fn: (tx: FinanceFactsDb) => Promise<T>): Promise<T>;
  insertDocument(row: DocumentInsert): Promise<void>;
  insertDocumentTag(row: DocumentTagRow): Promise<void>;
  insertDocumentLine(row: DocumentLineRow): Promise<void>;
  findDocument(document_id: string): Promise<DocumentRow | null>;
  listDocumentsForEntity(input: EntityRef): Promise<readonly DocumentRow[]>;
  listDocumentLines(document_id: string): Promise<readonly DocumentLineRow[]>;
  canServeDocument(input: Readonly<{ document_id: string; actor: ActorRef }>): Promise<boolean>;
  insertServiceEvent(row: ServiceEventRow): Promise<void>;
  listServiceEvents(asset_id: string): Promise<readonly ServiceEventRow[]>;
  findServiceEvent(event_id: string): Promise<ServiceEventRow | null>;
  insertKnownIssue(row: KnownIssueRow): Promise<void>;
  listKnownIssues(asset_id: string): Promise<readonly KnownIssueRow[]>;
  insertCoverage(row: CoverageInsert): Promise<void>;
  listCoverage(asset_id: string): Promise<readonly CoverageRow[]>;
  closeCoverage(coverage_id: string, valid_to: Date): Promise<boolean>;
  insertWarrantyCheck(row: WarrantyCheckRow): Promise<void>;
  findLatestWarrantyCheck(asset_id: string, checked_for_event_id: string | null): Promise<WarrantyCheckRow | null>;
}>;

export class ScopeRefusedError extends Error {}
export class UntaggedDocumentRefusedError extends Error {}
export class GstComponentsRefusedError extends Error {}
export class InPlaceEditRefusedError extends Error {}
export class NullActorRefusedError extends Error {}
export class SoleActorClosureRefusedError extends Error {}
export class CoverageCloseRefusedError extends Error {}
export class NoCheckPerformedRefusedError extends Error {}
export class UnknownCoverageRefusedError extends Error {}
export class OverrideWithoutHumanActorRefusedError extends Error {}
export class EvidenceHumanActorRefusedError extends Error {}

function evidencePersonId(actor: EvidenceHumanActor): string {
  if (!actor || actor.kind !== 'human' || typeof actor.person_id !== 'string' || !actor.person_id.trim()) {
    throw new EvidenceHumanActorRefusedError('Evidence writes require an explicit nonblank human person ID');
  }
  return actor.person_id;
}

/** C10.md / provenance-and-service-history.md § 2: attachments fetched authenticated and scope-checked, never public static. */
export async function getDocumentForAuthenticatedServe(
  db: FinanceFactsDb,
  input: Readonly<{ document_id: string; actor: ActorRef }>,
): Promise<DocumentRow> {
  if (!(await db.canServeDocument(input))) {
    throw new ScopeRefusedError(
      'ScopeRefusedError: attachments fetched authenticated and scope-checked, never from a public static path (provenance-and-service-history.md § 2).',
    );
  }
  const row = await db.findDocument(input.document_id);
  if (!row) throw new Error(`invoice-store refusal: document '${input.document_id}' was not found`);
  return row;
}

/** C10.md § CODE: upload and at least one document_tag land in one transaction; GST components tolerate one paisa. */
export async function uploadDocument(
  db: FinanceFactsDb,
  input: Readonly<{
    actor: EvidenceHumanActor;
    document: Omit<DocumentRow, 'document_id' | 'uploaded_by_actor_id' | 'uploaded_by_person_id'> & Readonly<{ document_id?: string }>;
    tags: readonly Omit<DocumentTagRow, 'document_id'>[];
    lines?: readonly Omit<DocumentLineRow, 'document_id'>[];
  }>,
): Promise<DocumentRow> {
  const personId = evidencePersonId(input.actor);
  if (input.tags.length === 0) {
    throw new UntaggedDocumentRefusedError(
      'untagged document refused: upload and at least one document_tag land in one transaction',
    );
  }
  const financial = ![40, 50, 60, 70].includes(input.document.document_type_code);
  if ((input.document.is_financial !== undefined && input.document.is_financial !== financial) ||
      (financial ? input.document.total_paise === null || input.document.currency === null :
        [input.document.total_paise, input.document.currency, input.document.taxable_value_paise,
          input.document.cgst_paise, input.document.sgst_paise, input.document.igst_paise,
          input.document.other_tax_paise, input.document.fx_rate, input.document.fx_date].some(value => value !== null))) {
    throw new GstComponentsRefusedError('document_financial_classification: document type determines whether monetary facts are required or absent');
  }
  if (!financial && (input.lines?.length ?? 0) > 0) {
    throw new GstComponentsRefusedError('Nonfinancial evidence cannot contain monetary document lines');
  }
  assertGstComponents(input.document);
  const document: DocumentInsert = { ...input.document, is_financial: financial, document_id: input.document.document_id ?? randomUUID(),
    uploaded_by_actor_id: null, uploaded_by_person_id: personId };
  await db.transaction(async (tx: FinanceFactsDb): Promise<void> => {
    await tx.insertDocument(document);
    for (const tag of input.tags) await tx.insertDocumentTag({ ...tag, document_id: document.document_id });
    for (const line of input.lines ?? []) await tx.insertDocumentLine({ ...line, document_id: document.document_id });
  });
  return document;
}

/** provenance-and-service-history.md § 2 read contract: GST lines are integer paise, exposed as Money at the edge. */
export async function listGstLines(db: FinanceFactsDb, input: EntityRef): Promise<readonly Readonly<{
  document: DocumentRow;
  lines: readonly (DocumentLineRow & Readonly<{ unit_price: Money; line_total: Money }>)[];
}>[]> {
  const documents = await db.listDocumentsForEntity(input);
  return Promise.all(
    documents.map(async (document: DocumentRow) => ({
      document,
      lines: (await db.listDocumentLines(document.document_id)).map((line: DocumentLineRow) => ({
        ...line,
        unit_price: paise(line.unit_price_paise, documentCurrency(document)),
        line_total: paise(line.line_total_paise, documentCurrency(document)),
      })),
    })),
  );
}

function documentCurrency(document: DocumentRow): string {
  if (document.currency === null) throw new GstComponentsRefusedError('Nonfinancial evidence cannot contain monetary document lines');
  return document.currency;
}

/** C11.md § CODE: service_event is append-only; corrections are reversal rows referencing corrects_event_id plus corrected event. */
export async function appendServiceEvent(
  db: FinanceFactsDb,
  input: Omit<ServiceEventRow, 'event_id' | 'recorded_at' | 'actor_id'> & Readonly<{ actor: ActorRef; event_id?: string; recorded_at?: Date }>,
): Promise<ServiceEventRow> {
  if (input.actor.actor_id === null) {
    throw new NullActorRefusedError('null value in column "actor_id" of relation "service_event" violates not-null constraint');
  }
  const row: ServiceEventRow = {
    ...input,
    event_id: input.event_id ?? randomUUID(),
    recorded_at: input.recorded_at ?? new Date(),
    actor_id: input.actor.actor_id,
  };
  await db.insertServiceEvent(row);
  return row;
}

/** M06 C10/C11/C12 triggers: document/service_event/known_issue/warranty_check logs are append-only; no UPDATE/DELETE surface exists. */
export function refuseAppendOnlyMutation(table: 'document' | 'document_tag' | 'document_line' | 'service_event' | 'known_issue' | 'warranty_check'): never {
  if (table === 'service_event' || table === 'known_issue') {
    throw new InPlaceEditRefusedError(
      `itam.${table} is append-only: corrections are reversal rows referencing corrects_event_id plus the corrected event; known issues close by projection, never by UPDATE or DELETE`,
    );
  }
  if (table === 'warranty_check') {
    throw new InPlaceEditRefusedError(
      'itam.warranty_check is append-only: the check is the record, so "we checked and it was out of warranty" is provable later rather than asserted (E5)',
    );
  }
  throw new InPlaceEditRefusedError(
    `itam.${table} is append-only: a wrong row is retired by a correction row, never an UPDATE or a DELETE (E5)`,
  );
}

/** C11.md / provenance-and-service-history.md § 3: known issue closes only by its stated closure event, never status UPDATE. */
export async function closeKnownIssueByEvent(
  db: FinanceFactsDb,
  input: Readonly<{ issue_id: string; asset_id: string; closure_event_id: string; actor: ActorRef }>,
): Promise<Readonly<{ issue: KnownIssueRow; closure_event: ServiceEventRow }>> {
  const issues = await db.listKnownIssues(input.asset_id);
  const issue = issues.find((row: KnownIssueRow): boolean => row.issue_id === input.issue_id);
  const closure = await db.findServiceEvent(input.closure_event_id);
  if (!issue || !closure) {
    throw new Error('NEEDS_LIVE_WIRE: known-issue closure projection shape is not named; closure requires its stated service_event.');
  }
  if (input.actor.actor_id === issue.opened_by_actor_id) {
    throw new SoleActorClosureRefusedError(
      'A known issue is closed by the same actor who opened it and the closure is the sole evidence permitting a re-issue. Closure requires a recorded inspection event.',
    );
  }
  return { issue, closure_event: closure };
}

export async function getOpenKnownIssues(
  db: FinanceFactsDb,
  input: Readonly<{ asset_id: string; open_status_codes: readonly number[] }>,
): Promise<readonly KnownIssueRow[]> {
  const issues = await db.listKnownIssues(input.asset_id);
  return issues.filter((issue: KnownIssueRow): boolean => input.open_status_codes.includes(issue.status_code));
}

/** C12.md § CODE: as-of coverage reads effective-dated rows; coverage_until is calendar date. */
export async function getCoverageAsOf(
  db: FinanceFactsDb,
  input: Readonly<{ asset_id: string; as_of: Date }>,
): Promise<readonly CoverageRow[]> {
  const rows = await db.listCoverage(input.asset_id);
  return rows.filter((row: CoverageRow): boolean => row.valid_from <= input.as_of && (row.valid_to === null || row.valid_to > input.as_of));
}

/** provenance-and-service-history.md § 4: in-warranty today is derived, with specific rows in force. */
export async function isInCoverageToday(
  db: FinanceFactsDb,
  input: Readonly<{ asset_id: string; today: string; now: Date }>,
): Promise<Readonly<{ in_coverage_today: boolean; coverages: readonly CoverageRow[] }>> {
  const coverages = (await getCoverageAsOf(db, { asset_id: input.asset_id, as_of: input.now })).filter(
    (row: CoverageRow): boolean => (row.starts_on === null || row.starts_on <= input.today) && row.coverage_until >= input.today,
  );
  return { in_coverage_today: coverages.length > 0, coverages };
}

/** C12.md § CODE: coverage_close is the single valid_to stamp; every other correction is close plus insert. */
export async function supersedeCoverage(
  db: FinanceFactsDb,
  input: Readonly<{ actor: EvidenceHumanActor; coverage_id: string; valid_to: Date;
    replacement: Omit<CoverageRow, 'confirmed_by_actor_id' | 'confirmed_by_person_id'> }>,
): Promise<CoverageRow> {
  const replacement: CoverageInsert = { ...input.replacement, confirmed_by_actor_id: null,
    confirmed_by_person_id: evidencePersonId(input.actor) };
  await db.transaction(async (tx: FinanceFactsDb): Promise<void> => {
    const closed = await tx.closeCoverage(input.coverage_id, input.valid_to);
    if (!closed) {
      throw new CoverageCloseRefusedError(`itam.coverage ${input.coverage_id} has no open row to close — absent or already closed`);
    }
    await tx.insertCoverage(replacement);
  });
  return replacement;
}

/** C12.md § CODE: nobody moves a coverage date to make a repair payable; delete also has no path. */
export function refuseCoverageMutation(kind: 'date_edit' | 'delete' | 'unstamp_valid_to' | 'closed_row_edit'): never {
  if (kind === 'delete') {
    throw new CoverageCloseRefusedError(
      'itam.coverage rows are never deleted: corrections close and insert (C6); retention is at least 7 years on every row in this cluster',
    );
  }
  if (kind === 'unstamp_valid_to') {
    throw new CoverageCloseRefusedError('itam.coverage.valid_to may be stamped, never unstamped (C6)');
  }
  if (kind === 'closed_row_edit') {
    throw new CoverageCloseRefusedError(
      'itam.coverage row is already closed: a closed row is never reopened or edited — a correction closes the current row and inserts the corrected row with valid_from = now() in one transaction (C6)',
    );
  }
  throw new CoverageCloseRefusedError(
    'the one sanctioned UPDATE on itam.coverage is stamping valid_to on the current row, behind the single writer function itam.coverage_close — no other column is ever touched (C6); nobody moves a coverage date to make a repair payable',
  );
}

/** provenance-and-service-history.md § 4 gate: no repair payment authorisation without a warranty_check row; unknown is not not-covered. */
export async function authorizeRepairAfterWarrantyCheck(
  db: FinanceFactsDb,
  input: Readonly<{ asset_id: string; checked_for_event_id: string | null }>,
): Promise<WarrantyCheckRow> {
  const check = await db.findLatestWarrantyCheck(input.asset_id, input.checked_for_event_id);
  if (!check) {
    throw new NoCheckPerformedRefusedError('No repair is authorised for payment without a warranty check row.');
  }
  // C67: an unknown verdict routes to a human; that human's answer is the override on the check row itself.
  if (check.verdict_alias === 'unknown' && check.override_actor_id === null) {
    throw new UnknownCoverageRefusedError('Coverage state is unknown. Unknown is not "not covered"; it blocks automatic authorisation and routes to a human.');
  }
  return check;
}

/** C12.md § CODE: override reason and override_actor_id travel together; C12a adds human-not-service check. */
export async function recordWarrantyCheck(db: FinanceFactsDb, row: WarrantyCheckRow): Promise<WarrantyCheckRow> {
  if ((row.override_reason === null) !== (row.override_actor_id === null)) {
    throw new OverrideWithoutHumanActorRefusedError('An override is a recorded event with a named human actor and a reason.');
  }
  await db.insertWarrantyCheck(row);
  return row;
}

function assertGstComponents(document: Readonly<Pick<DocumentRow, 'taxable_value_paise' | 'cgst_paise' | 'sgst_paise' | 'igst_paise' | 'other_tax_paise' | 'total_paise'>>): void {
  const parts = [
    document.taxable_value_paise,
    document.cgst_paise,
    document.sgst_paise,
    document.igst_paise,
    document.other_tax_paise,
  ];
  if (document.total_paise === null) {
    if (parts.some(part => part !== null)) throw new GstComponentsRefusedError('GST components require a stated total');
    return;
  }
  if (parts.some((part: bigint | null): boolean => part === null)) return;
  const sum = parts.reduce((total: bigint, part: bigint | null): bigint => total + (part ?? 0n), 0n);
  const delta = sum > document.total_paise ? sum - document.total_paise : document.total_paise - sum;
  if (delta > 1n) {
    throw new GstComponentsRefusedError('document_gst_components_sum: components must sum to total within a one-paise tolerance');
  }
}
