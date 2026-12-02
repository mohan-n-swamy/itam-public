// work-profile (C28a) — the service half of C28's contract, cut now that
// N-STACK is closed (TypeScript on Node) and the three tables C28.md's
// migration partition names (work_profile_row, work_profile_validation,
// interview_answer) are applied in M09 (migrations/M09-satellites.up.sql,
// the C28 partition).
//
// Sources (every non-obvious value below cites one of these):
//   specs/001-itam-phase1/components/C28.md — the migration partition, its
//     six carried markers (N77, N79-N83) and the STOP list this file refuses
//     everything named on.
//   specs/001-itam-phase1/design/services/work-profile.md — the contract of
//     record: § 1 the five owned facts, § 3 the seven-band vocabulary
//     (verbatim), § 6 re-validation and staleness, § 8 the read contract,
//     § 9 the write contract, § 13 the gate.
//   migrations/M09-satellites.up.sql (the C28 partition) — the applied table
//     shapes this file's row types mirror column-for-column, including the
//     `work_profile_code_closed_set`, `basis_word_alias_only` and
//     `evidenced_requires_corroborator` CHECKs this file's validate*
//     functions mirror, and the seven code_alias rows this file never
//     hardcodes (read instead through the injected WorkProfileCodeTable).
//
// Deliberately NOT built here, each throwing a named refusal or
// NEEDS_LIVE_WIRE rather than minted, per C28.md's markers:
//   - who owns the profile vocabulary and its SKU mapping (N77). Nothing
//     here maps a band to a SKU; that mapping is stated nowhere.
//   - the memory-pressure collection mechanism (N79). corroborator_ref is
//     carried through opaque; nothing here can settle a memory claim as
//     evidenced beyond what the caller already asserts via basis.
//   - profile 30 Creative's fate (N80) — the band is accepted like any other
//     seeded band; this file decides nothing about retiring it.
//   - the lab EOL pin attribute (N81) — no pin field exists here.
//   - which screen hosts the small profile view (N82) — no UI surface.
//   - the basis vocabulary's integer codes (N83): basisCodeFor refuses by
//     construction — basis stays a TEXT word alias, no code_alias row.
//   - the verbatim interview question text (unnumbered marker): getInterview
//     throws NEEDS_LIVE_WIRE rather than inventing question strings.
//   - the validity window's length (unnumbered marker): staleness is
//     computed against an injected StalenessPolicy seam, NEEDS_LIVE_WIRE by
//     default, never a hardcoded day count.
//   - the live HOD resolution against people.hierarchy_v (C28.md: "this
//     component has not seen their files"): classify() takes an injected
//     HodResolver seam, NEEDS_LIVE_WIRE by default.
//   - any write to a trigger (§ 9 last row, "There is no such write"):
//     assertNoTriggerWrite is the named refusal surface.

// ---------------------------------------------------------------------------
// The seven-band vocabulary — codes only, verbatim from work-profile.md § 3
// and the applied `work_profile_code_closed_set` CHECK. Aliases are NOT
// hardcoded here (E1: "integers with mutable aliases resolved from a lookup
// table at display time") — they are read through the injected
// WorkProfileCodeTable below, the same posture sync-health.ts's
// SyncCodeTable takes against its own seeded vocabulary.
// ---------------------------------------------------------------------------

export const WORK_PROFILE_LIGHT_OFFICE = 10;
export const WORK_PROFILE_HEAVY_ANALYST = 20;
export const WORK_PROFILE_CREATIVE = 30;
export const WORK_PROFILE_BUILDER = 40;
export const WORK_PROFILE_AI_ASSISTED_BUILDER = 50;
export const WORK_PROFILE_LAB_AND_CLINICAL = 60;
export const WORK_PROFILE_FIELD_AND_MOBILE = 70;

const CLOSED_WORK_PROFILE_CODES: ReadonlySet<number> = new Set([
  WORK_PROFILE_LIGHT_OFFICE,
  WORK_PROFILE_HEAVY_ANALYST,
  WORK_PROFILE_CREATIVE,
  WORK_PROFILE_BUILDER,
  WORK_PROFILE_AI_ASSISTED_BUILDER,
  WORK_PROFILE_LAB_AND_CLINICAL,
  WORK_PROFILE_FIELD_AND_MOBILE,
]);

export type BasisAlias = 'declared' | 'evidenced';

/** Reads the code_alias rows the M09/C28 partition seeded (vocabulary
 * 'work_profile') — never a hardcoded string table in this file (E1). */
export type WorkProfileCodeTable = Readonly<{
  aliasFor(work_profile_code: number): string;
}>;

// ---------------------------------------------------------------------------
// Row shapes — mirrored column-for-column against the applied M09 (C28
// partition) tables (migrations/M09-satellites.up.sql; verified present
// there before this file was written).
// ---------------------------------------------------------------------------

export type WorkProfileRow = Readonly<{
  profile_row_id: string;
  person_id: string;
  work_profile_code: number;
  basis: BasisAlias;
  corroborator_ref: string | null;
  classifying_hod_person_id: string;
  established_on: string;
  recorded_at: Date;
}>;

export type WorkProfileValidationRow = Readonly<{
  validation_id: string;
  person_id: string;
  validated_on: string;
  actor_person_id: string;
  recorded_at: Date;
}>;

export type InterviewAnswerRow = Readonly<{
  answer_id: string;
  person_id: string;
  question_ref: string;
  answer_value: string;
  answered_on: string;
  recorded_at: Date;
}>;

// ---------------------------------------------------------------------------
// Errors — thrown verbatim per work-profile.md, never softened into a
// validation or a default return.
// ---------------------------------------------------------------------------

export class NotClassifyingHodError extends Error {}
export class WorkProfileCodeClosedSetError extends Error {}
export class EvidencedRequiresCorroboratorError extends Error {}
export class TriggerWriteRefusedError extends Error {}
export class BasisCodeRefusedError extends Error {}

// ---------------------------------------------------------------------------
// Runtime mirrors of the applied CHECK constraints — the same defence the
// database gives the table itself, given to a caller before the write.
// ---------------------------------------------------------------------------

export function validateWorkProfileCode(work_profile_code: number): void {
  if (!CLOSED_WORK_PROFILE_CODES.has(work_profile_code)) {
    throw new WorkProfileCodeClosedSetError(
      `work-profile refusal: work_profile_code_closed_set — ${work_profile_code} is not in the closed ` +
        'seven-band set (10, 20, 30, 40, 50, 60, 70); a new band is a new migration, never a guessed value ' +
        '(work-profile.md § 3).',
    );
  }
}

export function validateBasis(basis: BasisAlias, corroborator_ref: string | null): void {
  if (basis === 'evidenced' && corroborator_ref === null) {
    throw new EvidencedRequiresCorroboratorError(
      'work-profile refusal: evidenced_requires_corroborator — a basis of evidenced requires a ' +
        "corroborator reference (the measurement's reference, the config read, or the ticket history); " +
        'declared needs none (work-profile.md § 9 "Basis change declared → evidenced").',
    );
  }
}

/** N83: "no source assigns it integer codes ... until the LLD seed migration
 * names them, every reference is by word alias and no surface prints a
 * made-up code for it." Asking for the code is the failure this refuses. */
export function basisCodeFor(_basis: BasisAlias): never {
  throw new BasisCodeRefusedError(
    'work-profile refusal: N83 — the basis vocabulary (declared, evidenced) has no code_alias row and no ' +
      'integer code. No surface prints a made-up code for it; every reference stays a TEXT word alias.',
  );
}

/** § 9, last write-contract row: "Anything touching a trigger. Refused. ' +
 * There is no such write." The five triggers are the request path's. */
export function assertNoTriggerWrite(): never {
  throw new TriggerWriteRefusedError(
    'work-profile refusal: there is no write route from this service to a trigger — the five triggers ' +
      'belong to the request path and this service may never create, advance or re-fire one (work-profile.md § 9).',
  );
}

// ---------------------------------------------------------------------------
// The live-HOD seam — C28.md: "the live HOD resolution against
// people.hierarchy_v (C4/C6's — this component has not seen their files)."
// The default names the gap rather than guessing at C4/C6's shape, the same
// posture sync-health.ts's needsLiveWireSyncCodeTable takes.
// ---------------------------------------------------------------------------

export type HodResolver = Readonly<{
  /** The person's current HOD, resolved live — "never a cached HOD id"
   * (work-profile.md § 9). Null when no HOD can be resolved. */
  resolveCurrentHod(person_id: string): Promise<string | null>;
}>;

export function needsLiveWireHodResolver(): HodResolver {
  return {
    async resolveCurrentHod(person_id: string): Promise<string | null> {
      throw new Error(
        `NEEDS_LIVE_WIRE: live HOD resolution for person '${person_id}' against people.hierarchy_v — ` +
          "C4/C6's landed shape has not been read by this component (C28.md). classify() must resolve the " +
          'current HOD live, never from a cached id (work-profile.md § 9).',
      );
    },
  };
}

// ---------------------------------------------------------------------------
// The staleness policy seam — the validity window's length is an unnumbered,
// undecided marker (C28.md: "must not be silently minted as a column or a
// config row"). NEEDS_LIVE_WIRE by default, the same posture sync-health.ts's
// needsLiveWireStalenessPolicy takes.
// ---------------------------------------------------------------------------

export type ValidityWindowPolicy = Readonly<{
  validityWindowDays(): number;
}>;

export function needsLiveWireValidityWindowPolicy(): ValidityWindowPolicy {
  return {
    validityWindowDays(): number {
      throw new Error(
        'NEEDS_LIVE_WIRE: the validity window\'s length is stated by no source (C28.md, unnumbered marker) ' +
          '— it is stored nowhere and must not be silently minted as a column or a config row here.',
      );
    },
  };
}

// ---------------------------------------------------------------------------
// The narrow injected db interface — no ssh, no live connection; a fake
// implements this in tests exactly as budget.ts's tests do.
// ---------------------------------------------------------------------------

export type AuditEventInput = Readonly<{
  action: string;
  entity_type: string;
  entity_id: string;
  delta: Readonly<Record<string, unknown>>;
}>;

export type WorkProfileDb = Readonly<{
  transaction<T>(fn: (tx: WorkProfileDb) => Promise<T>): Promise<T>;

  insertWorkProfileRow(row: WorkProfileRow): Promise<void>;
  /** The newest work_profile_row for a person — current state is derived,
   * never an editable field (E5); this is the read the derivation is over. */
  findLatestWorkProfileRow(person_id: string): Promise<WorkProfileRow | null>;

  insertWorkProfileValidation(row: WorkProfileValidationRow): Promise<void>;
  /** date last validated is DERIVED (E5) as the newest validated_on. */
  findLatestValidation(person_id: string): Promise<WorkProfileValidationRow | null>;

  insertInterviewAnswer(row: InterviewAnswerRow): Promise<void>;
  listInterviewAnswers(person_id: string): Promise<readonly InterviewAnswerRow[]>;

  recordAuditEvent(input: AuditEventInput): Promise<void>;
}>;

// ---------------------------------------------------------------------------
// classify — § 9 "Classification": sets work_profile_code with basis,
// classifying HOD, date established, date last validated. "The actor must
// be the person's current HOD as people-read resolves the chain right now —
// IT is refused, the line manager alone is refused, and a cached HOD id is
// refused." Append-only: the prior row stays. Writes a validation row in
// the same transaction (work-profile.md § 9: "classify() writes a
// validation row in the same transaction").
// ---------------------------------------------------------------------------

export type ClassifyInput = Readonly<{
  profile_row_id: string;
  validation_id: string;
  person_id: string;
  work_profile_code: number;
  basis: BasisAlias;
  corroborator_ref: string | null;
  actor_person_id: string;
  established_on: string;
}>;

export async function classify(db: WorkProfileDb, hod: HodResolver, input: ClassifyInput, now: Date = new Date()): Promise<WorkProfileRow> {
  validateWorkProfileCode(input.work_profile_code);
  validateBasis(input.basis, input.corroborator_ref);

  const currentHod = await hod.resolveCurrentHod(input.person_id);
  if (currentHod === null || currentHod !== input.actor_person_id) {
    throw new NotClassifyingHodError(
      `work-profile refusal: '${input.actor_person_id}' is not the current live-resolved HOD of ` +
        `'${input.person_id}' — only the HOD classifies; IT is refused, the line manager alone is refused, ` +
        'and a cached HOD id is refused (work-profile.md § 2, § 9, § 13 gate 1).',
    );
  }

  return db.transaction(async (tx: WorkProfileDb): Promise<WorkProfileRow> => {
    const row: WorkProfileRow = {
      profile_row_id: input.profile_row_id,
      person_id: input.person_id,
      work_profile_code: input.work_profile_code,
      basis: input.basis,
      corroborator_ref: input.corroborator_ref,
      classifying_hod_person_id: input.actor_person_id,
      established_on: input.established_on,
      recorded_at: now,
    };
    await tx.insertWorkProfileRow(row);
    await tx.insertWorkProfileValidation({
      validation_id: input.validation_id,
      person_id: input.person_id,
      validated_on: input.established_on,
      actor_person_id: input.actor_person_id,
      recorded_at: now,
    });
    await tx.recordAuditEvent({
      action: 'work-profile-classify',
      entity_type: 'person',
      entity_id: input.person_id,
      delta: { actor_person_id: input.actor_person_id, work_profile_code: input.work_profile_code, basis: input.basis },
    });
    return row;
  });
}

// ---------------------------------------------------------------------------
// revalidate — § 9 "Re-validation": refreshes the date last validated; "the
// HOD sees it again only when the band would change. A like-for-like refresh
// records the act without an approval round-trip" — so this write does not
// re-run the live-HOD check classify() does; it is the no-approval path by
// contract, and a band change goes back through classify().
// ---------------------------------------------------------------------------

export type RevalidateInput = Readonly<{
  validation_id: string;
  person_id: string;
  actor_person_id: string;
  validated_on: string;
}>;

export async function revalidate(db: WorkProfileDb, input: RevalidateInput, now: Date = new Date()): Promise<WorkProfileValidationRow> {
  const existing = await db.findLatestWorkProfileRow(input.person_id);
  if (!existing) {
    throw new Error(
      `work-profile refusal: '${input.person_id}' has no classification on record to re-validate ` +
        '(work-profile.md § 9 — re-validation refreshes an existing classification).',
    );
  }
  return db.transaction(async (tx: WorkProfileDb): Promise<WorkProfileValidationRow> => {
    const row: WorkProfileValidationRow = {
      validation_id: input.validation_id,
      person_id: input.person_id,
      validated_on: input.validated_on,
      actor_person_id: input.actor_person_id,
      recorded_at: now,
    };
    await tx.insertWorkProfileValidation(row);
    await tx.recordAuditEvent({
      action: 'work-profile-revalidate',
      entity_type: 'person',
      entity_id: input.person_id,
      delta: { actor_person_id: input.actor_person_id, validated_on: input.validated_on },
    });
    return row;
  });
}

// ---------------------------------------------------------------------------
// getInterview — work-profile.md § 4 gives structure only ("Q1 routes ...
// then the branch asks questions ... the closing question is asked of
// everyone") and "not one question string." The unnumbered marker at the top
// of C28.md is explicit: "no question rows are seeded and no question table
// is created; writing question text would be inventing the instrument."
// ---------------------------------------------------------------------------

export function getInterview(): never {
  throw new Error(
    'NEEDS_LIVE_WIRE: the interview\'s verbatim question text — work-profile.md § 4 states structure ' +
      '(a routing question, six behavioural branches, a closing free-text question) but "not one question ' +
      'string"; no question table is seeded (C28.md, unnumbered marker). A dated question bank is a new ' +
      'migration and a re-cut, never invented here.',
  );
}

// ---------------------------------------------------------------------------
// recordAnswers — § 9 "Interview answers": "Stored as the evidence base
// behind the basis: dated, attributable to the person, behavioural. Never
// edited; a re-interview is a new set of rows." question_ref is opaque TEXT
// (no question registry exists to validate it against, per the unnumbered
// marker) — this function never validates its content.
// ---------------------------------------------------------------------------

export type RecordAnswersInput = Readonly<{
  person_id: string;
  answers: readonly Readonly<{ answer_id: string; question_ref: string; answer_value: string }>[];
  answered_on: string;
}>;

export async function recordAnswers(db: WorkProfileDb, input: RecordAnswersInput, now: Date = new Date()): Promise<void> {
  await db.transaction(async (tx: WorkProfileDb): Promise<void> => {
    for (const answer of input.answers) {
      await tx.insertInterviewAnswer({
        answer_id: answer.answer_id,
        person_id: input.person_id,
        question_ref: answer.question_ref,
        answer_value: answer.answer_value,
        answered_on: input.answered_on,
        recorded_at: now,
      });
    }
    await tx.recordAuditEvent({
      action: 'work-profile-interview-answers',
      entity_type: 'person',
      entity_id: input.person_id,
      delta: { answered_on: input.answered_on, count: input.answers.length },
    });
  });
}

// ---------------------------------------------------------------------------
// getProfile — § 8 read row 1, for S4: "The code with its display alias, the
// basis shown as declared or evidenced, the classifying HOD, the date
// established, the date last validated, and stale if the validity window
// has passed." Staleness is computed at read (E5), never cached, against the
// injected ValidityWindowPolicy — no source states the window's length.
// ---------------------------------------------------------------------------

export type WorkProfileView = Readonly<{
  person_id: string;
  work_profile_code: number;
  work_profile_alias: string;
  basis: BasisAlias;
  classifying_hod_person_id: string;
  established_on: string;
  date_last_validated: string;
  is_stale: boolean;
}>;

export async function getProfile(
  db: WorkProfileDb,
  codes: WorkProfileCodeTable,
  policy: ValidityWindowPolicy,
  person_id: string,
  now: Date = new Date(),
): Promise<WorkProfileView | null> {
  const row = await db.findLatestWorkProfileRow(person_id);
  if (!row) {
    return null;
  }
  const latestValidation = await db.findLatestValidation(person_id);
  const date_last_validated = latestValidation ? latestValidation.validated_on : row.established_on;

  const windowDays = policy.validityWindowDays();
  const validatedAt = new Date(`${date_last_validated}T00:00:00.000Z`).getTime();
  const ageDays = Math.floor((now.getTime() - validatedAt) / (24 * 60 * 60 * 1000));
  const is_stale = ageDays > windowDays;

  return {
    person_id,
    work_profile_code: row.work_profile_code,
    work_profile_alias: codes.aliasFor(row.work_profile_code),
    basis: row.basis,
    classifying_hod_person_id: row.classifying_hod_person_id,
    established_on: row.established_on,
    date_last_validated,
    is_stale,
  };
}

// ---------------------------------------------------------------------------
// getProfileForFulfilment — § 8 read row 3, for fulfilment-resolver rung 5:
// "The code, the basis, and the staleness state — the rung reads whether the
// person's claim is evidenced and fresh enough to weigh." Same projection as
// getProfile, narrowed to the fields the rung actually reads.
// ---------------------------------------------------------------------------

export type FulfilmentProfileRead = Readonly<{
  work_profile_code: number;
  basis: BasisAlias;
  is_stale: boolean;
}>;

export async function getProfileForFulfilment(
  db: WorkProfileDb,
  codes: WorkProfileCodeTable,
  policy: ValidityWindowPolicy,
  person_id: string,
  now: Date = new Date(),
): Promise<FulfilmentProfileRead | null> {
  const view = await getProfile(db, codes, policy, person_id, now);
  if (!view) {
    return null;
  }
  return { work_profile_code: view.work_profile_code, basis: view.basis, is_stale: view.is_stale };
}
