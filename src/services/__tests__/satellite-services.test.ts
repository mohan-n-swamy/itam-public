import { describe, expect, it } from 'vitest';
import {
  changeHolder,
  changeRate,
  HOLDER_KIND_LOCATION,
  HOLDER_KIND_ORG,
  HOLDER_KIND_PERSON,
  HolderConstraintViolationError,
  insertConnection,
  LeaverReclaimNotApplicableError,
  listNullHolderConnections,
  OpenBillStreamError,
  OverrideRefusedError,
  reclaimLeaverLine,
  renderConnectionState,
  StructuralWriteRefusedError,
  swapSim,
  terminateConnection,
  assertStructuralWriteRefused,
  validateHolder,
  type AuditEventInput,
  type ConnectionRateRow,
  type ConnectionRow,
  type ConnectionServiceDb,
  type ConnectionSimSwapRow,
  type HolderRef,
} from '../connection-service.js';
import {
  assertNoTriggerWrite,
  BasisCodeRefusedError,
  basisCodeFor,
  classify,
  EvidencedRequiresCorroboratorError,
  getInterview,
  getProfile,
  getProfileForFulfilment,
  needsLiveWireHodResolver,
  needsLiveWireValidityWindowPolicy,
  NotClassifyingHodError,
  recordAnswers,
  revalidate,
  TriggerWriteRefusedError,
  validateBasis,
  validateWorkProfileCode,
  WORK_PROFILE_HEAVY_ANALYST,
  WORK_PROFILE_LIGHT_OFFICE,
  WorkProfileCodeClosedSetError,
  type HodResolver,
  type InterviewAnswerRow,
  type ValidityWindowPolicy,
  type WorkProfileCodeTable,
  type WorkProfileDb,
  type WorkProfileRow,
  type WorkProfileValidationRow,
} from '../work-profile.js';

// ===========================================================================
// connection-service — in-memory fake mirroring the applied M09 (C27
// partition) tables, exactly as budget.ts's and sync-health.ts's tests do.
// ===========================================================================

type ConnectionMemoryDb = ConnectionServiceDb &
  Readonly<{
    connections: Map<string, ConnectionRow>;
    rates: ConnectionRateRow[];
    swaps: ConnectionSimSwapRow[];
    auditEvents: AuditEventInput[];
    openBillStreams: Set<string>;
  }>;

function makeConnectionDb(overrides?: Partial<{ openBillStreams: Set<string> }>): ConnectionMemoryDb {
  const db: ConnectionMemoryDb = {
    connections: new Map<string, ConnectionRow>(),
    rates: [],
    swaps: [],
    auditEvents: [],
    openBillStreams: overrides?.openBillStreams ?? new Set<string>(),

    async transaction<T>(fn: (tx: ConnectionServiceDb) => Promise<T>): Promise<T> {
      return fn(db);
    },
    async insertConnection(row: ConnectionRow): Promise<void> {
      db.connections.set(row.connection_id, row);
    },
    async findConnection(connection_id: string): Promise<ConnectionRow | null> {
      return db.connections.get(connection_id) ?? null;
    },
    async updateConnectionHolder(connection_id: string, holder: HolderRef): Promise<void> {
      const existing = db.connections.get(connection_id);
      if (!existing) throw new Error('not found');
      db.connections.set(connection_id, {
        ...existing,
        holder_kind_code: holder.kind,
        holder_person_ref: holder.holder_person_ref,
        holder_location_ref: holder.holder_location_ref,
        accountable_person_ref: holder.accountable_person_ref,
      });
    },
    async updateConnectionState(connection_id: string, state_code: number): Promise<void> {
      const existing = db.connections.get(connection_id);
      if (!existing) throw new Error('not found');
      db.connections.set(connection_id, { ...existing, state_code });
    },
    async updateConnectionCurrentIccid(connection_id: string, new_iccid: string): Promise<void> {
      const existing = db.connections.get(connection_id);
      if (!existing) throw new Error('not found');
      db.connections.set(connection_id, { ...existing, current_iccid: new_iccid });
    },
    async updateConnectionMonthlyCost(connection_id: string, monthly_cost_paise: bigint): Promise<void> {
      const existing = db.connections.get(connection_id);
      if (!existing) throw new Error('not found');
      db.connections.set(connection_id, { ...existing, monthly_cost_paise });
    },
    async findOpenConnectionRate(connection_id: string): Promise<ConnectionRateRow | null> {
      return db.rates.find((r: ConnectionRateRow): boolean => r.connection_id === connection_id && r.valid_to === null) ?? null;
    },
    async insertConnectionRate(row: ConnectionRateRow): Promise<void> {
      db.rates.push(row);
    },
    async closeConnectionRate(rate_id: string, valid_to: Date): Promise<void> {
      const idx = db.rates.findIndex((r: ConnectionRateRow): boolean => r.rate_id === rate_id);
      if (idx === -1) throw new Error('rate not found');
      db.rates[idx] = { ...db.rates[idx], valid_to };
    },
    async insertConnectionSimSwap(row: ConnectionSimSwapRow): Promise<void> {
      db.swaps.push(row);
    },
    async hasOpenBillStream(connection_id: string): Promise<boolean> {
      return db.openBillStreams.has(connection_id);
    },
    async listNullHolderConnections(): Promise<readonly ConnectionRow[]> {
      return [...db.connections.values()].filter((c: ConnectionRow): boolean => c.holder_kind_code === null);
    },
    async recordAuditEvent(input: AuditEventInput): Promise<void> {
      db.auditEvents.push(input);
    },
  };
  return db;
}

function baseConnection(overrides: Partial<ConnectionRow> = {}): ConnectionRow {
  return {
    connection_id: 'conn-1',
    provider_ref: 'provider-1',
    service_class_code: 10,
    provider_identifier: 'ACC-001',
    plan_name: 'Basic',
    holder_kind_code: HOLDER_KIND_PERSON,
    holder_person_ref: 'person-1',
    holder_location_ref: null,
    accountable_person_ref: null,
    asset_ref: null,
    bill_stream_key: 'stream-1',
    contract_ref: null,
    renewal_date: '2026-12-01',
    monthly_cost_paise: 50000n,
    currency: 'INR',
    current_iccid: '8991000000000000001',
    state_code: 0,
    recorded_at: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('connection-service', () => {
  describe('validateHolder — the holder_exactly_one_by_kind CHECK, mirrored', () => {
    it('accepts kind 10 with only the person ref populated', () => {
      expect(() =>
        validateHolder({ kind: HOLDER_KIND_PERSON, holder_person_ref: 'p-1', holder_location_ref: null, accountable_person_ref: null }),
      ).not.toThrow();
    });

    it('accepts kind 20 with only the location ref populated', () => {
      expect(() =>
        validateHolder({ kind: HOLDER_KIND_LOCATION, holder_location_ref: 'loc-1', holder_person_ref: null, accountable_person_ref: null }),
      ).not.toThrow();
    });

    it('accepts kind 30 with only the accountable person populated', () => {
      expect(() =>
        validateHolder({ kind: HOLDER_KIND_ORG, accountable_person_ref: 'acct-1', holder_person_ref: null, holder_location_ref: null }),
      ).not.toThrow();
    });

    it('accepts the null kind with every ref null (the admitted unknown-holder case)', () => {
      expect(() =>
        validateHolder({ kind: null, holder_person_ref: null, holder_location_ref: null, accountable_person_ref: null }),
      ).not.toThrow();
    });

    it('refuses person and location both populated', () => {
      expect(() =>
        validateHolder({
          kind: HOLDER_KIND_PERSON,
          holder_person_ref: 'p-1',
          holder_location_ref: 'loc-1' as unknown as null,
          accountable_person_ref: null,
        } as HolderRef),
      ).toThrow(HolderConstraintViolationError);
    });

    it('refuses kind 30 without its accountable person', () => {
      expect(() =>
        validateHolder({
          kind: HOLDER_KIND_ORG,
          accountable_person_ref: null as unknown as string,
          holder_person_ref: null,
          holder_location_ref: null,
        } as HolderRef),
      ).toThrow(HolderConstraintViolationError);
    });
  });

  describe('insertConnection', () => {
    it('inserts a valid kind-10 row and emits an audit event in the same transaction', async () => {
      const db = makeConnectionDb();
      const row = baseConnection();
      await insertConnection(db, row, 'actor-1');
      expect(db.connections.get('conn-1')).toEqual(row);
      expect(db.auditEvents).toHaveLength(1);
      expect(db.auditEvents[0].action).toBe('connection-insert');
    });

    it('refuses an insert whose holder shape violates the check (kind 30 missing accountable person)', async () => {
      const db = makeConnectionDb();
      const row = baseConnection({ holder_kind_code: HOLDER_KIND_ORG, holder_person_ref: null, accountable_person_ref: null });
      await expect(insertConnection(db, row, 'actor-1')).rejects.toThrow(HolderConstraintViolationError);
      expect(db.connections.size).toBe(0);
    });
  });

  describe('changeHolder — superseding write, never a partial edit', () => {
    it('replaces all four holder columns together', async () => {
      const db = makeConnectionDb();
      await insertConnection(db, baseConnection(), 'actor-1');
      await changeHolder(db, 'conn-1', { kind: HOLDER_KIND_ORG, accountable_person_ref: 'acct-9', holder_person_ref: null, holder_location_ref: null }, 'actor-2');
      const after = db.connections.get('conn-1')!;
      expect(after.holder_kind_code).toBe(HOLDER_KIND_ORG);
      expect(after.holder_person_ref).toBeNull();
      expect(after.accountable_person_ref).toBe('acct-9');
      expect(db.auditEvents.at(-1)?.action).toBe('connection-holder-change');
    });

    it('refuses a new holder shape that violates the constraint', async () => {
      const db = makeConnectionDb();
      await insertConnection(db, baseConnection(), 'actor-1');
      const bad = {
        kind: HOLDER_KIND_PERSON,
        holder_person_ref: 'p-2',
        holder_location_ref: 'loc-2',
        accountable_person_ref: null,
      } as unknown as HolderRef;
      await expect(changeHolder(db, 'conn-1', bad, 'actor-2')).rejects.toThrow(HolderConstraintViolationError);
    });
  });

  describe('changeRate — superseding row with from/to, never an overwrite', () => {
    it('closes the prior open rate row and inserts a new one, updating the cached rate', async () => {
      const db = makeConnectionDb();
      await insertConnection(db, baseConnection({ monthly_cost_paise: 50000n }), 'actor-1');
      await changeRate(db, { rate_id: 'rate-1', connection_id: 'conn-1', to_paise: 75000n, actor_id: 'actor-2', valid_from: new Date('2026-02-01T00:00:00.000Z') });
      expect(db.connections.get('conn-1')!.monthly_cost_paise).toBe(75000n);
      expect(db.rates).toHaveLength(1);
      expect(db.rates[0]).toMatchObject({ from_paise: 50000n, to_paise: 75000n });

      await changeRate(db, { rate_id: 'rate-2', connection_id: 'conn-1', to_paise: 90000n, actor_id: 'actor-3', valid_from: new Date('2026-03-01T00:00:00.000Z') });
      expect(db.rates).toHaveLength(2);
      expect(db.rates[0].valid_to).not.toBeNull();
      expect(db.rates[1]).toMatchObject({ from_paise: 75000n, to_paise: 90000n, valid_to: null });
    });
  });

  describe('swapSim — append-only history, current_iccid derived from the latest swap', () => {
    it('records the swap and moves current_iccid', async () => {
      const db = makeConnectionDb();
      await insertConnection(db, baseConnection({ current_iccid: 'OLD-ICCID' }), 'actor-1');
      await swapSim(db, { swap_id: 'swap-1', connection_id: 'conn-1', new_iccid: 'NEW-ICCID', actor_id: 'actor-2', swapped_on: '2026-02-01' });
      expect(db.connections.get('conn-1')!.current_iccid).toBe('NEW-ICCID');
      expect(db.swaps).toEqual([
        expect.objectContaining({ connection_id: 'conn-1', old_iccid: 'OLD-ICCID', new_iccid: 'NEW-ICCID' }),
      ]);
    });
  });

  describe('terminateConnection — the open-bill-stream refusal (§ 1.4 refusal 2, N89)', () => {
    it('terminates cleanly when the bill stream is closed', async () => {
      const db = makeConnectionDb();
      await insertConnection(db, baseConnection({ state_code: 0 }), 'actor-1');
      await terminateConnection(db, 'conn-1', 99, 'actor-2');
      expect(db.connections.get('conn-1')!.state_code).toBe(99);
    });

    it('refuses termination with an open bill stream and no override', async () => {
      const db = makeConnectionDb({ openBillStreams: new Set(['conn-1']) });
      await insertConnection(db, baseConnection(), 'actor-1');
      await expect(terminateConnection(db, 'conn-1', 99, 'actor-2')).rejects.toThrow(OpenBillStreamError);
      expect(db.connections.get('conn-1')!.state_code).toBe(0);
    });

    it('refuses an override missing a named actor or a reason', async () => {
      const db = makeConnectionDb({ openBillStreams: new Set(['conn-1']) });
      await insertConnection(db, baseConnection(), 'actor-1');
      await expect(
        terminateConnection(db, 'conn-1', 99, 'actor-2', { actor_id: '', reason: 'ported out' }),
      ).rejects.toThrow(OverrideRefusedError);
    });

    it('allows termination over an open bill stream with a named actor and a reason', async () => {
      const db = makeConnectionDb({ openBillStreams: new Set(['conn-1']) });
      await insertConnection(db, baseConnection(), 'actor-1');
      await terminateConnection(db, 'conn-1', 99, 'actor-2', { actor_id: 'FinanceLead', reason: 'ported out, provider confirmed' });
      expect(db.connections.get('conn-1')!.state_code).toBe(99);
    });
  });

  describe('reclaimLeaverLine — § 1.5, kind 20 and kind 30 refused for separate reasons', () => {
    it('raises a kind-10 line for the N90 decision and writes no disposition', async () => {
      const db = makeConnectionDb();
      await insertConnection(db, baseConnection({ holder_kind_code: HOLDER_KIND_PERSON, holder_person_ref: 'p-1' }), 'actor-1');
      const result = await reclaimLeaverLine(db, 'conn-1', 'actor-2');
      expect(result).toEqual({ connection_id: 'conn-1', applicable: true });
      // No disposition written: the row is otherwise unchanged.
      expect(db.connections.get('conn-1')!.holder_kind_code).toBe(HOLDER_KIND_PERSON);
    });

    it('refuses a kind-20 (location-held) line, citing site continuity', async () => {
      const db = makeConnectionDb();
      await insertConnection(
        db,
        baseConnection({ holder_kind_code: HOLDER_KIND_LOCATION, holder_person_ref: null, holder_location_ref: 'loc-1' }),
        'actor-1',
      );
      await expect(reclaimLeaverLine(db, 'conn-1', 'actor-2')).rejects.toThrow(LeaverReclaimNotApplicableError);
    });

    it('refuses a kind-30 (org-held) line, citing that it never had a person holder', async () => {
      const db = makeConnectionDb();
      await insertConnection(
        db,
        baseConnection({ holder_kind_code: HOLDER_KIND_ORG, holder_person_ref: null, accountable_person_ref: 'acct-1' }),
        'actor-1',
      );
      await expect(reclaimLeaverLine(db, 'conn-1', 'actor-2')).rejects.toThrow(LeaverReclaimNotApplicableError);
    });
  });

  describe('listNullHolderConnections — the unreachable-as-specified queue read', () => {
    it('returns empty when every row has a holder (the honest, expected state)', async () => {
      const db = makeConnectionDb();
      await insertConnection(db, baseConnection(), 'actor-1');
      expect(await listNullHolderConnections(db)).toEqual([]);
    });
  });

  describe('N88 — no S state is printed by code or alias', () => {
    it('renders every state unlabeled', () => {
      expect(renderConnectionState(0)).toContain('unlabeled');
      expect(renderConnectionState(99)).toContain('unlabeled');
      expect(renderConnectionState(0)).not.toBe(renderConnectionState(99));
    });
  });

  describe('§ 1.4 refusals 3 and 4 — structural, never a dial', () => {
    it('refuses to write a money record', () => {
      expect(() => assertStructuralWriteRefused('money_record')).toThrow(StructuralWriteRefusedError);
    });
    it('refuses to write a contract attribute', () => {
      expect(() => assertStructuralWriteRefused('contract_attribute')).toThrow(StructuralWriteRefusedError);
    });
    it('refuses to write a provider attribute', () => {
      expect(() => assertStructuralWriteRefused('provider_attribute')).toThrow(StructuralWriteRefusedError);
    });
  });
});

// ===========================================================================
// work-profile — in-memory fake mirroring the applied M09 (C28 partition)
// tables.
// ===========================================================================

type WorkProfileMemoryDb = WorkProfileDb &
  Readonly<{
    rows: WorkProfileRow[];
    validations: WorkProfileValidationRow[];
    answers: InterviewAnswerRow[];
    auditEvents: AuditEventInput[];
  }>;

function makeWorkProfileDb(): WorkProfileMemoryDb {
  const db: WorkProfileMemoryDb = {
    rows: [],
    validations: [],
    answers: [],
    auditEvents: [],

    async transaction<T>(fn: (tx: WorkProfileDb) => Promise<T>): Promise<T> {
      return fn(db);
    },
    async insertWorkProfileRow(row: WorkProfileRow): Promise<void> {
      db.rows.push(row);
    },
    async findLatestWorkProfileRow(person_id: string): Promise<WorkProfileRow | null> {
      const rows = db.rows.filter((r: WorkProfileRow): boolean => r.person_id === person_id);
      return rows.length > 0 ? rows[rows.length - 1] : null;
    },
    async insertWorkProfileValidation(row: WorkProfileValidationRow): Promise<void> {
      db.validations.push(row);
    },
    async findLatestValidation(person_id: string): Promise<WorkProfileValidationRow | null> {
      const rows = db.validations.filter((r: WorkProfileValidationRow): boolean => r.person_id === person_id);
      return rows.length > 0 ? rows[rows.length - 1] : null;
    },
    async insertInterviewAnswer(row: InterviewAnswerRow): Promise<void> {
      db.answers.push(row);
    },
    async listInterviewAnswers(person_id: string): Promise<readonly InterviewAnswerRow[]> {
      return db.answers.filter((r: InterviewAnswerRow): boolean => r.person_id === person_id);
    },
    async recordAuditEvent(input: AuditEventInput): Promise<void> {
      db.auditEvents.push(input);
    },
  };
  return db;
}

function fixedHod(hodId: string | null): HodResolver {
  return { async resolveCurrentHod(): Promise<string | null> { return hodId; } };
}

function fixedPolicy(days: number): ValidityWindowPolicy {
  return { validityWindowDays: (): number => days };
}

const aliasByCode: Readonly<Record<number, string>> = {
  10: 'Light office',
  20: 'Heavy analyst',
  30: 'Creative',
  40: 'Builder',
  50: 'AI-assisted builder',
  60: 'Lab and clinical',
  70: 'Field and mobile',
};
const fixedCodes: WorkProfileCodeTable = { aliasFor: (code: number): string => aliasByCode[code] ?? 'unknown' };

const baseClassify = {
  profile_row_id: 'row-1',
  validation_id: 'val-1',
  person_id: 'person-1',
  work_profile_code: WORK_PROFILE_LIGHT_OFFICE,
  basis: 'declared' as const,
  corroborator_ref: null,
  actor_person_id: 'hod-1',
  established_on: '2026-01-01',
};

describe('work-profile', () => {
  describe('validateWorkProfileCode — the closed seven-band set, mirrored', () => {
    it('accepts every seeded band', () => {
      for (const code of [10, 20, 30, 40, 50, 60, 70]) {
        expect(() => validateWorkProfileCode(code)).not.toThrow();
      }
    });
    it('refuses a code outside the closed set', () => {
      expect(() => validateWorkProfileCode(80)).toThrow(WorkProfileCodeClosedSetError);
    });
  });

  describe('validateBasis — evidenced_requires_corroborator, mirrored', () => {
    it('accepts declared with no corroborator', () => {
      expect(() => validateBasis('declared', null)).not.toThrow();
    });
    it('accepts evidenced with a corroborator', () => {
      expect(() => validateBasis('evidenced', 'config-read-2026-01')).not.toThrow();
    });
    it('refuses evidenced with no corroborator', () => {
      expect(() => validateBasis('evidenced', null)).toThrow(EvidencedRequiresCorroboratorError);
    });
  });

  describe('classify — only the live-resolved HOD, never a cached id', () => {
    it('writes an append-only classification row plus a validation row, in one transaction', async () => {
      const db = makeWorkProfileDb();
      const row = await classify(db, fixedHod('hod-1'), baseClassify, new Date('2026-01-01T00:00:00.000Z'));
      expect(row.work_profile_code).toBe(WORK_PROFILE_LIGHT_OFFICE);
      expect(db.rows).toHaveLength(1);
      expect(db.validations).toHaveLength(1);
      expect(db.auditEvents).toHaveLength(1);
    });

    it('a second classification appends rather than replacing the first (history is the whole point)', async () => {
      const db = makeWorkProfileDb();
      await classify(db, fixedHod('hod-1'), baseClassify);
      await classify(db, fixedHod('hod-1'), { ...baseClassify, profile_row_id: 'row-2', validation_id: 'val-2', work_profile_code: WORK_PROFILE_HEAVY_ANALYST });
      expect(db.rows).toHaveLength(2);
      expect(db.rows[0].work_profile_code).toBe(WORK_PROFILE_LIGHT_OFFICE);
      expect(db.rows[1].work_profile_code).toBe(WORK_PROFILE_HEAVY_ANALYST);
    });

    it('refuses a classification by anyone other than the live-resolved current HOD', async () => {
      const db = makeWorkProfileDb();
      await expect(classify(db, fixedHod('hod-99'), baseClassify)).rejects.toThrow(NotClassifyingHodError);
      expect(db.rows).toHaveLength(0);
    });

    it('refuses when no HOD can be resolved at all (a cached/absent id is never trusted)', async () => {
      const db = makeWorkProfileDb();
      await expect(classify(db, fixedHod(null), baseClassify)).rejects.toThrow(NotClassifyingHodError);
    });

    it('refuses a work_profile_code outside the closed set before writing anything', async () => {
      const db = makeWorkProfileDb();
      await expect(classify(db, fixedHod('hod-1'), { ...baseClassify, work_profile_code: 80 })).rejects.toThrow(WorkProfileCodeClosedSetError);
      expect(db.rows).toHaveLength(0);
    });

    it('refuses evidenced without a corroborator before writing anything', async () => {
      const db = makeWorkProfileDb();
      await expect(
        classify(db, fixedHod('hod-1'), { ...baseClassify, basis: 'evidenced', corroborator_ref: null }),
      ).rejects.toThrow(EvidencedRequiresCorroboratorError);
      expect(db.rows).toHaveLength(0);
    });

    it('uses the live-wire default HOD resolver to name the gap rather than guessing', async () => {
      await expect(classify(makeWorkProfileDb(), needsLiveWireHodResolver(), baseClassify)).rejects.toThrow(/NEEDS_LIVE_WIRE/);
    });
  });

  describe('revalidate — a like-for-like refresh needs no HOD round-trip', () => {
    it('appends a validation row without touching work_profile_row', async () => {
      const db = makeWorkProfileDb();
      await classify(db, fixedHod('hod-1'), baseClassify, new Date('2026-01-01T00:00:00.000Z'));
      await revalidate(db, { validation_id: 'val-2', person_id: 'person-1', actor_person_id: 'anyone', validated_on: '2026-06-01' }, new Date('2026-06-01T00:00:00.000Z'));
      expect(db.rows).toHaveLength(1);
      expect(db.validations).toHaveLength(2);
      expect(db.validations[1].validated_on).toBe('2026-06-01');
    });

    it('refuses to revalidate a person with no classification on record', async () => {
      const db = makeWorkProfileDb();
      await expect(
        revalidate(db, { validation_id: 'val-1', person_id: 'nobody', actor_person_id: 'anyone', validated_on: '2026-06-01' }),
      ).rejects.toThrow();
    });
  });

  describe('recordAnswers — append-only, question_ref opaque', () => {
    it('stores every answer, dated and attributable', async () => {
      const db = makeWorkProfileDb();
      await recordAnswers(db, {
        person_id: 'person-1',
        answers: [
          { answer_id: 'a-1', question_ref: 'q-routing', answer_value: 'building software' },
          { answer_id: 'a-2', question_ref: 'q-closing', answer_value: 'video calls stutter' },
        ],
        answered_on: '2026-01-01',
      });
      expect(db.answers).toHaveLength(2);
      expect(db.auditEvents).toHaveLength(1);
    });
  });

  describe('getInterview — the unnumbered marker, no question bank invented', () => {
    it('throws NEEDS_LIVE_WIRE rather than printing question text', () => {
      expect(() => getInterview()).toThrow(/NEEDS_LIVE_WIRE/);
    });
  });

  describe('basisCodeFor — N83, no integer code exists', () => {
    it('refuses to mint a code for declared', () => {
      expect(() => basisCodeFor('declared')).toThrow(BasisCodeRefusedError);
    });
    it('refuses to mint a code for evidenced', () => {
      expect(() => basisCodeFor('evidenced')).toThrow(BasisCodeRefusedError);
    });
  });

  describe('assertNoTriggerWrite — § 9 last row, "there is no such write"', () => {
    it('always refuses', () => {
      expect(() => assertNoTriggerWrite()).toThrow(TriggerWriteRefusedError);
    });
  });

  describe('getProfile / getProfileForFulfilment — staleness computed at read (E5)', () => {
    it('renders the alias through the injected code table, never hardcoded', async () => {
      const db = makeWorkProfileDb();
      await classify(db, fixedHod('hod-1'), baseClassify, new Date('2026-01-01T00:00:00.000Z'));
      const view = await getProfile(db, fixedCodes, fixedPolicy(30), 'person-1', new Date('2026-01-10T00:00:00.000Z'));
      expect(view).not.toBeNull();
      expect(view!.work_profile_alias).toBe('Light office');
      expect(view!.is_stale).toBe(false);
    });

    it('shows stale once the injected validity window has passed, never silently trusted', async () => {
      const db = makeWorkProfileDb();
      await classify(db, fixedHod('hod-1'), baseClassify, new Date('2026-01-01T00:00:00.000Z'));
      const view = await getProfile(db, fixedCodes, fixedPolicy(30), 'person-1', new Date('2026-06-01T00:00:00.000Z'));
      expect(view!.is_stale).toBe(true);
    });

    it('returns null for a person with no classification, never a fabricated default', async () => {
      const db = makeWorkProfileDb();
      const view = await getProfile(db, fixedCodes, fixedPolicy(30), 'nobody');
      expect(view).toBeNull();
    });

    it('the fulfilment-resolver rung-5 read narrows to code, basis and staleness only', async () => {
      const db = makeWorkProfileDb();
      await classify(db, fixedHod('hod-1'), { ...baseClassify, basis: 'evidenced', corroborator_ref: 'ticket-42' }, new Date('2026-01-01T00:00:00.000Z'));
      const read = await getProfileForFulfilment(db, fixedCodes, fixedPolicy(30), 'person-1', new Date('2026-01-10T00:00:00.000Z'));
      expect(read).toEqual({ work_profile_code: WORK_PROFILE_LIGHT_OFFICE, basis: 'evidenced', is_stale: false });
    });

    it('uses the live-wire default validity policy to name the undecided window rather than guessing', async () => {
      const db = makeWorkProfileDb();
      await classify(db, fixedHod('hod-1'), baseClassify, new Date('2026-01-01T00:00:00.000Z'));
      await expect(getProfile(db, fixedCodes, needsLiveWireValidityWindowPolicy(), 'person-1')).rejects.toThrow(/NEEDS_LIVE_WIRE/);
    });
  });
});
