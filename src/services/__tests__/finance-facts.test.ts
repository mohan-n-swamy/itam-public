import { describe, expect, it } from 'vitest';
import {
  CoverageCloseRefusedError,
  EvidenceHumanActorRefusedError,
  GstComponentsRefusedError,
  InPlaceEditRefusedError,
  NoCheckPerformedRefusedError,
  NullActorRefusedError,
  OverrideWithoutHumanActorRefusedError,
  ScopeRefusedError,
  SoleActorClosureRefusedError,
  UnknownCoverageRefusedError,
  UntaggedDocumentRefusedError,
  appendServiceEvent,
  authorizeRepairAfterWarrantyCheck,
  closeKnownIssueByEvent,
  getDocumentForAuthenticatedServe,
  getOpenKnownIssues,
  isInCoverageToday,
  listGstLines,
  recordWarrantyCheck,
  refuseAppendOnlyMutation,
  refuseCoverageMutation,
  supersedeCoverage,
  uploadDocument,
  type ActorRef,
  type CoverageRow,
  type DocumentLineRow,
  type DocumentRow,
  type DocumentTagRow,
  type EvidenceHumanActor,
  type FinanceFactsDb,
  type KnownIssueRow,
  type ServiceEventRow,
  type WarrantyCheckRow,
} from '../finance-facts.js';

type MemoryDb = FinanceFactsDb &
  Readonly<{
    documents: DocumentRow[];
    tags: DocumentTagRow[];
    lines: DocumentLineRow[];
    events: ServiceEventRow[];
    issues: KnownIssueRow[];
    coverage: CoverageRow[];
    checks: WarrantyCheckRow[];
  }>;

const HUMAN: ActorRef = { actor_id: '00000000-0000-0000-0000-000000000001', actor_kind: 'human' };
const OTHER_HUMAN: ActorRef = { actor_id: '00000000-0000-0000-0000-000000000002', actor_kind: 'human' };
const NULL_ACTOR: ActorRef = { actor_id: null, actor_kind: 'service' };
const EVIDENCE_HUMAN: EvidenceHumanActor = { kind: 'human', person_id: 'EMP-opaque-001' };
const T0 = new Date('2026-08-24T04:00:00.000Z');

function makeDb(): MemoryDb {
  const documents: DocumentRow[] = [];
  const tags: DocumentTagRow[] = [];
  const lines: DocumentLineRow[] = [];
  const events: ServiceEventRow[] = [];
  const issues: KnownIssueRow[] = [];
  const coverage: CoverageRow[] = [];
  const checks: WarrantyCheckRow[] = [];
  const db: MemoryDb = {
    documents,
    tags,
    lines,
    events,
    issues,
    coverage,
    checks,
    transaction: async <T>(fn: (tx: FinanceFactsDb) => Promise<T>): Promise<T> => fn(db),
    insertDocument: async (row: DocumentRow): Promise<void> => {
      documents.push(row);
    },
    insertDocumentTag: async (row: DocumentTagRow): Promise<void> => {
      tags.push(row);
    },
    insertDocumentLine: async (row: DocumentLineRow): Promise<void> => {
      lines.push(row);
    },
    findDocument: async (document_id: string): Promise<DocumentRow | null> =>
      documents.find((document: DocumentRow): boolean => document.document_id === document_id) ?? null,
    listDocumentsForEntity: async (input): Promise<readonly DocumentRow[]> => {
      const ids = tags
        .filter((tag: DocumentTagRow): boolean => tag.entity_type_code === input.entity_type_code && tag.entity_id === input.entity_id)
        .map((tag: DocumentTagRow): string => tag.document_id);
      return documents.filter((document: DocumentRow): boolean => ids.includes(document.document_id));
    },
    listDocumentLines: async (document_id: string): Promise<readonly DocumentLineRow[]> =>
      lines.filter((line: DocumentLineRow): boolean => line.document_id === document_id),
    canServeDocument: async (input): Promise<boolean> => input.actor.actor_kind === 'human' && input.actor.actor_id !== 'blocked',
    insertServiceEvent: async (row: ServiceEventRow): Promise<void> => {
      events.push(row);
    },
    listServiceEvents: async (asset_id: string): Promise<readonly ServiceEventRow[]> =>
      events.filter((event: ServiceEventRow): boolean => event.asset_id === asset_id),
    findServiceEvent: async (event_id: string): Promise<ServiceEventRow | null> =>
      events.find((event: ServiceEventRow): boolean => event.event_id === event_id) ?? null,
    insertKnownIssue: async (row: KnownIssueRow): Promise<void> => {
      issues.push(row);
    },
    listKnownIssues: async (asset_id: string): Promise<readonly KnownIssueRow[]> =>
      issues.filter((issue: KnownIssueRow): boolean => issue.asset_id === asset_id),
    insertCoverage: async (row: CoverageRow): Promise<void> => {
      coverage.push(row);
    },
    listCoverage: async (asset_id: string): Promise<readonly CoverageRow[]> =>
      coverage.filter((row: CoverageRow): boolean => row.asset_id === asset_id),
    closeCoverage: async (coverage_id: string, valid_to: Date): Promise<boolean> => {
      const index = coverage.findIndex((row: CoverageRow): boolean => row.coverage_id === coverage_id && row.valid_to === null);
      if (index < 0) return false;
      coverage[index] = { ...coverage[index], valid_to };
      return true;
    },
    insertWarrantyCheck: async (row: WarrantyCheckRow): Promise<void> => {
      checks.push(row);
    },
    findLatestWarrantyCheck: async (asset_id: string, checked_for_event_id: string | null): Promise<WarrantyCheckRow | null> =>
      checks
        .filter(
          (check: WarrantyCheckRow): boolean =>
            check.asset_id === asset_id && check.checked_for_event_id === checked_for_event_id,
        )
        .sort((a: WarrantyCheckRow, b: WarrantyCheckRow): number => b.checked_at.getTime() - a.checked_at.getTime())[0] ?? null,
  };
  return db;
}

function documentFixture(overrides: Partial<DocumentRow> = {}): DocumentRow {
  return {
    document_id: 'doc-1',
    document_type_code: 10,
    invoice_number: 'INV-1',
    invoice_date: '2026-08-01',
    vendor_name: 'Test Vendor',
    vendor_gstin: '29ABCDE1234F1Z5',
    taxable_value_paise: 100000n,
    cgst_paise: 9000n,
    sgst_paise: 9000n,
    igst_paise: 0n,
    other_tax_paise: 0n,
    total_paise: 118000n,
    currency: 'INR',
    fx_rate: null,
    fx_date: null,
    uploaded_by_actor_id: HUMAN.actor_id ?? '',
    uploaded_by_person_id: null,
    recorded_at: T0,
    ...overrides,
  };
}

function tagFixture(overrides: Partial<DocumentTagRow> = {}): DocumentTagRow {
  return { document_id: 'doc-1', entity_type_code: 10, entity_id: 'asset-1', tag_role_code: 10, recorded_at: T0, ...overrides };
}

function lineFixture(overrides: Partial<DocumentLineRow> = {}): DocumentLineRow {
  return {
    document_id: 'doc-1',
    line_no: 1,
    description: 'Laptop',
    sku_code: 10,
    quantity: 1,
    unit_price_paise: 118000n,
    line_total_paise: 118000n,
    spend_class_code: 10,
    ...overrides,
  };
}

function serviceEventFixture(overrides: Partial<ServiceEventRow> = {}): ServiceEventRow {
  return {
    event_id: 'event-1',
    asset_id: 'asset-1',
    event_type_code: 10,
    event_at: T0,
    recorded_at: T0,
    actor_id: HUMAN.actor_id ?? '',
    vendor_name: 'Repair Vendor',
    cost_paise: 25000n,
    currency: 'INR',
    description: 'inspection complete',
    ticket_id: null,
    document_id: null,
    corrects_event_id: null,
    ...overrides,
  };
}

function coverageFixture(overrides: Partial<CoverageRow> = {}): CoverageRow {
  return {
    coverage_id: 'coverage-1',
    asset_id: 'asset-1',
    coverage_type_code: 10,
    provider_name: 'Dell',
    policy_or_contract_number: null,
    starts_on: '2026-01-01',
    coverage_until: '2027-01-01',
    scope_note: null,
    cost_paise: 10000n,
    currency: 'INR',
    fx_rate: null,
    fx_date: null,
    document_id: 'doc-1',
    source_code: 10,
    confirmed_by_actor_id: HUMAN.actor_id ?? '',
    confirmed_by_person_id: null,
    recorded_at: T0,
    valid_from: new Date('2026-01-01T00:00:00.000Z'),
    valid_to: null,
    ...overrides,
  };
}

function checkFixture(overrides: Partial<WarrantyCheckRow> = {}): WarrantyCheckRow {
  return {
    check_id: 'check-1',
    asset_id: 'asset-1',
    checked_at: T0,
    checked_for_event_id: 'event-1',
    coverage_in_force_codes: [10],
    verdict_code: 5910,
    verdict_alias: 'covered',
    actor_id: HUMAN.actor_id ?? '',
    override_reason: null,
    override_actor_id: null,
    ...overrides,
  };
}

describe('finance-facts: invoice-store reads', () => {
  it('uploads a document with tags and GST lines, exposing money as bigint paise', async () => {
    const db = makeDb();
    await uploadDocument(db, {
      actor: EVIDENCE_HUMAN,
      document: documentFixture(),
      tags: [tagFixture()],
      lines: [lineFixture()],
    });

    const result = await listGstLines(db, { entity_type_code: 10, entity_id: 'asset-1' });
    expect(result).toHaveLength(1);
    expect(result[0].document.total_paise).toBe(118000n);
    expect(result[0].lines[0].line_total.amount_paise).toBe(118000n);
    expect(result[0].document.uploaded_by_actor_id).toBeNull();
    expect(result[0].document.uploaded_by_person_id).toBe(EVIDENCE_HUMAN.person_id);
  });

  it('serves documents only through the authenticated path', async () => {
    const db = makeDb();
    db.documents.push(documentFixture());

    const row = await getDocumentForAuthenticatedServe(db, { document_id: 'doc-1', actor: HUMAN });
    expect(row.document_id).toBe('doc-1');
  });
});

describe('finance-facts: invoice-store named refusals', () => {
  it('stores nonfinancial proof with absent monetary facts and derives classification from type', async () => {
    const db = makeDb();
    const proof = documentFixture({ document_type_code: 60, total_paise: null, currency: null,
      taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null });
    expect(await uploadDocument(db, { actor: EVIDENCE_HUMAN, document: proof, tags: [tagFixture()] }))
      .toMatchObject({ is_financial: false, total_paise: null, currency: null });
    await expect(uploadDocument(db, { actor: EVIDENCE_HUMAN, document: { ...proof, document_type_code: 10, is_financial: false }, tags: [tagFixture()] }))
      .rejects.toThrow(GstComponentsRefusedError);
    await expect(uploadDocument(db, { actor: EVIDENCE_HUMAN, document: { ...proof, cgst_paise: 1n }, tags: [tagFixture()] }))
      .rejects.toThrow(GstComponentsRefusedError);
    expect(db.documents).toHaveLength(1);
  });
  it('refuses an upload with no document_tag rows', async () => {
    const db = makeDb();
    await expect(uploadDocument(db, { actor: EVIDENCE_HUMAN, document: documentFixture(), tags: [] })).rejects.toThrow(UntaggedDocumentRefusedError);
  });

  it('refuses GST components outside the one-paise tolerance', async () => {
    const db = makeDb();
    await expect(
      uploadDocument(db, { actor: EVIDENCE_HUMAN, document: documentFixture({ total_paise: 118003n }), tags: [tagFixture()] }),
    ).rejects.toThrow(GstComponentsRefusedError);
  });

  it('refuses unauthenticated document serving', async () => {
    const db = makeDb();
    db.documents.push(documentFixture());
    await expect(
      getDocumentForAuthenticatedServe(db, { document_id: 'doc-1', actor: { actor_id: 'blocked', actor_kind: 'human' } }),
    ).rejects.toThrow(ScopeRefusedError);
  });

  it('mirrors document append-only trigger refusals as typed contract errors', () => {
    expect(() => refuseAppendOnlyMutation('document')).toThrow(InPlaceEditRefusedError);
    expect(() => refuseAppendOnlyMutation('document_line')).toThrow('wrong row is retired by a correction row');
  });
});

describe('finance-facts: service-history', () => {
  it('appends service events and derives open known issues by status code', async () => {
    const db = makeDb();
    const event = await appendServiceEvent(db, { ...serviceEventFixture(), actor: HUMAN });
    await db.insertKnownIssue({
      issue_id: 'issue-1',
      asset_id: 'asset-1',
      issue_type_code: 10,
      severity_code: 10,
      status_code: 10,
      opened_at: T0,
      opened_by_actor_id: HUMAN.actor_id ?? '',
      source_code: 10,
    });

    const open = await getOpenKnownIssues(db, { asset_id: 'asset-1', open_status_codes: [10] });
    expect(event.event_id).toBe('event-1');
    expect(open.map((issue: KnownIssueRow): string => issue.issue_id)).toEqual(['issue-1']);
  });

  it('closes a known issue only by its stated closure service_event', async () => {
    const db = makeDb();
    await db.insertServiceEvent(serviceEventFixture({ event_id: 'inspection-1', actor_id: OTHER_HUMAN.actor_id ?? '' }));
    await db.insertKnownIssue({
      issue_id: 'issue-1',
      asset_id: 'asset-1',
      issue_type_code: 10,
      severity_code: 10,
      status_code: 10,
      opened_at: T0,
      opened_by_actor_id: HUMAN.actor_id ?? '',
      source_code: 10,
    });

    const result = await closeKnownIssueByEvent(db, {
      issue_id: 'issue-1',
      asset_id: 'asset-1',
      closure_event_id: 'inspection-1',
      actor: OTHER_HUMAN,
    });
    expect(result.closure_event.event_id).toBe('inspection-1');
  });
});

describe('finance-facts: service-history named refusals', () => {
  it('refuses a null actor service event', async () => {
    const db = makeDb();
    await expect(appendServiceEvent(db, { ...serviceEventFixture(), actor: NULL_ACTOR })).rejects.toThrow(NullActorRefusedError);
  });

  it('refuses same-actor known-issue closure as sole re-issue evidence', async () => {
    const db = makeDb();
    await db.insertServiceEvent(serviceEventFixture({ event_id: 'inspection-1' }));
    await db.insertKnownIssue({
      issue_id: 'issue-1',
      asset_id: 'asset-1',
      issue_type_code: 10,
      severity_code: 10,
      status_code: 10,
      opened_at: T0,
      opened_by_actor_id: HUMAN.actor_id ?? '',
      source_code: 10,
    });
    await expect(
      closeKnownIssueByEvent(db, { issue_id: 'issue-1', asset_id: 'asset-1', closure_event_id: 'inspection-1', actor: HUMAN }),
    ).rejects.toThrow(SoleActorClosureRefusedError);
  });

  it('mirrors service-history append-only trigger refusals as typed contract errors', () => {
    expect(() => refuseAppendOnlyMutation('service_event')).toThrow(InPlaceEditRefusedError);
    expect(() => refuseAppendOnlyMutation('known_issue')).toThrow('known issues close by projection');
  });
});

describe('finance-facts: coverage', () => {
  it('reads in-coverage-today from effective-dated coverage rows', async () => {
    const db = makeDb();
    db.coverage.push(coverageFixture());

    const result = await isInCoverageToday(db, {
      asset_id: 'asset-1',
      today: '2026-08-24',
      now: new Date('2026-08-24T04:00:00.000Z'),
    });
    expect(result.in_coverage_today).toBe(true);
    expect(result.coverages[0].coverage_id).toBe('coverage-1');
  });

  it('supersedes coverage by coverage_close valid_to stamp plus replacement insert', async () => {
    const db = makeDb();
    db.coverage.push(coverageFixture());
    await supersedeCoverage(db, {
      actor: EVIDENCE_HUMAN,
      coverage_id: 'coverage-1',
      valid_to: T0,
      replacement: coverageFixture({ coverage_id: 'coverage-2', coverage_until: '2028-01-01', valid_from: T0 }),
    });

    expect(db.coverage).toHaveLength(2);
    expect(db.coverage[0].valid_to).toEqual(T0);
    expect(db.coverage[1].coverage_until).toBe('2028-01-01');
    expect(db.coverage[0].confirmed_by_actor_id).toBe(HUMAN.actor_id);
    expect(db.coverage[0].confirmed_by_person_id).toBeNull();
    expect(db.coverage[1].confirmed_by_actor_id).toBeNull();
    expect(db.coverage[1].confirmed_by_person_id).toBe(EVIDENCE_HUMAN.person_id);
  });

  it('authorizes after a non-unknown warranty_check row', async () => {
    const db = makeDb();
    await recordWarrantyCheck(db, checkFixture());

    const check = await authorizeRepairAfterWarrantyCheck(db, { asset_id: 'asset-1', checked_for_event_id: 'event-1' });
    expect(check.verdict_alias).toBe('covered');
  });
});

describe('finance-facts: coverage named refusals', () => {
  it('refuses coverage_close when there is no open row', async () => {
    const db = makeDb();
    await expect(
      supersedeCoverage(db, { actor: EVIDENCE_HUMAN, coverage_id: 'missing', valid_to: T0, replacement: coverageFixture({ coverage_id: 'coverage-2' }) }),
    ).rejects.toThrow(CoverageCloseRefusedError);
  });

  it('refuses repair authorization when no warranty check was performed', async () => {
    const db = makeDb();
    await expect(authorizeRepairAfterWarrantyCheck(db, { asset_id: 'asset-1', checked_for_event_id: 'event-1' })).rejects.toThrow(
      NoCheckPerformedRefusedError,
    );
  });

  it('refuses unknown coverage as distinct from not-covered', async () => {
    const db = makeDb();
    await recordWarrantyCheck(db, checkFixture({ verdict_alias: 'unknown', verdict_code: 5930 }));
    await expect(authorizeRepairAfterWarrantyCheck(db, { asset_id: 'asset-1', checked_for_event_id: 'event-1' })).rejects.toThrow(
      UnknownCoverageRefusedError,
    );
  });

  it('refuses an override without both human actor and reason', async () => {
    const db = makeDb();
    await expect(recordWarrantyCheck(db, checkFixture({ override_reason: 'vendor exception' }))).rejects.toThrow(
      OverrideWithoutHumanActorRefusedError,
    );
  });

  it('mirrors coverage and warranty_check trigger refusals as typed contract errors', () => {
    expect(() => refuseCoverageMutation('date_edit')).toThrow(CoverageCloseRefusedError);
    expect(() => refuseCoverageMutation('delete')).toThrow('coverage rows are never deleted');
    expect(() => refuseAppendOnlyMutation('warranty_check')).toThrow(InPlaceEditRefusedError);
  });
});

describe('finance-facts: explicit evidence human', () => {
  it.each([undefined, null, { kind: 'service', service_identity: 'synthetic-service' },
    { kind: 'human', person_id: null }, { kind: 'human', person_id: '' },
    { kind: 'human', person_id: ' \t\n' }, { kind: 'human', person_id: 42 },
  ])('refuses invalid actor before upload or coverage close: %j', async actor => {
    const db = makeDb();
    db.coverage.push(coverageFixture());
    await expect(uploadDocument(db, { actor: actor as EvidenceHumanActor, document: documentFixture(),
      tags: [tagFixture()], lines: [lineFixture()] })).rejects.toThrow(EvidenceHumanActorRefusedError);
    await expect(supersedeCoverage(db, { actor: actor as EvidenceHumanActor, coverage_id: 'coverage-1',
      valid_to: T0, replacement: coverageFixture({ coverage_id: 'coverage-2' }) })).rejects.toThrow(EvidenceHumanActorRefusedError);
    expect(db.documents).toEqual([]);
    expect(db.tags).toEqual([]);
    expect(db.lines).toEqual([]);
    expect(db.coverage).toEqual([coverageFixture()]);
  });

  it('keeps a UUID-shaped person ID as explicit human identity without converting it to legacy evidence', async () => {
    const db = makeDb();
    const person_id = '00000000-0000-0000-0000-000000000099';
    const row = await uploadDocument(db, { actor: { kind: 'human', person_id }, document: documentFixture(), tags: [tagFixture()] });
    expect(row.uploaded_by_actor_id).toBeNull();
    expect(row.uploaded_by_person_id).toBe(person_id);
  });
});
