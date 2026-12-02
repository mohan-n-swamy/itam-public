import { paise, type Money } from '../shared/money.js';
import { indiaDateFromInstant } from '../shared/india-time.js';

export type SkuCode = 1 | 2 | 3 | 4;

export type CatalogSkuRow = Readonly<{
  sku_code: SkuCode;
  active: boolean;
  spec_text: string;
  platform_choice_allowed: boolean;
}>;

export type CatalogSkuVersionRow = Readonly<{
  sku_code: SkuCode;
  effective_from: Date;
  sku_alias: string;
  unit_price_paise: bigint | null;
  superseded_on: Date | null;
}>;

export type CatalogSkuUpgradeabilityRow = Readonly<{
  sku_code: SkuCode;
  effective_from: Date;
  superseded_on: Date | null;
  memory_upgradeable: boolean | null;
  max_memory_gb: number | null;
  storage_upgradeable: boolean | null;
  max_storage_gb: number | null;
}>;

export type CatalogGradeSkuRuleRow = Readonly<{
  rule_id: bigint;
  grade_code: string | null;
  role_class: string | null;
  resolved_sku_code: SkuCode;
  resolution_reason_code: number;
  effective_from: Date;
  superseded_on: Date | null;
}>;

export type CatalogDb = Readonly<{
  findSku(sku_code: SkuCode): Promise<CatalogSkuRow | null>;
  listSkuVersions(sku_code: SkuCode): Promise<readonly CatalogSkuVersionRow[]>;
  listSkuUpgradeability(sku_code: SkuCode): Promise<readonly CatalogSkuUpgradeabilityRow[]>;
  listGradeSkuRules(grade_code: string): Promise<readonly CatalogGradeSkuRuleRow[]>;
  listActiveSkus(): Promise<readonly CatalogSkuRow[]>;
  deleteSku?(sku_code: SkuCode): Promise<never>;
}>;

export type CatalogSkuDetail = Readonly<{
  sku_code: SkuCode;
  sku_alias: string;
  spec_text: string;
  unit_price: Money;
  active: boolean;
  platform_choice_allowed: boolean;
}>;

export type CatalogSkuDetailUnpriced = Readonly<{
  sku_code: SkuCode;
  sku_alias: string;
  spec_text: string;
  unit_price: 'NEEDS_LIVE_WIRE';
  active: boolean;
  platform_choice_allowed: boolean;
}>;

export type ResolveSkuInput = Readonly<{
  grade_code: string;
  platform_choice: SkuCode | null;
  as_of: Date;
}>;

export type ResolveSkuResult =
  | Readonly<{
      unmapped: false;
      sku_code: SkuCode;
      sku_alias: string;
      resolution_reason_code: number;
      unit_price: Money | 'NEEDS_LIVE_WIRE';
    }>
  | Readonly<{ unmapped: true; reason: string }>;

export class CatalogSkuNotFoundError extends Error {}
export class CatalogVersionNotFoundError extends Error {}
export class CatalogDeleteRefusedError extends Error {}
export class CatalogUnresolvedPriceError extends Error {}
export class CatalogPlatformChoiceRefusedError extends Error {}

const SENIOR_MAC_CHOICE_GRADES = new Set<string>(['3A', '3B', '3C', '4A', '4B', '5A', '5B']);

/** the-door.md § 3: codes 1 through 4 are permanent; retirement is active = false, never deletion. */
export function refuseSkuDeletion(sku_code: SkuCode): never {
  throw new CatalogDeleteRefusedError(
    `itam.catalog_sku rows are permanent: retirement is active = false, never deletion (the-door.md § 3); sku_code=${sku_code}`,
  );
}

/** C16.md / M07 catalog_sku_never_deleted trigger mirror for callers with a delete-shaped interface. */
export async function deleteSku(_db: CatalogDb, sku_code: SkuCode): Promise<never> {
  return refuseSkuDeletion(sku_code);
}

/** lld.md § 6 / M07: effective-dated rows supersede by date; new version, never edit. */
export async function resolveCurrentSkuVersion(
  db: CatalogDb,
  sku_code: SkuCode,
  as_of: Date = new Date(),
): Promise<CatalogSkuVersionRow> {
  const versions = await db.listSkuVersions(sku_code);
  const current = currentEffective(versions, as_of);
  if (!current) {
    throw new CatalogVersionNotFoundError(
      `catalog version refusal: no catalog_sku_version row is effective for sku_code=${sku_code} as of ${indiaDateFromInstant(as_of)} (M07 catalog_sku_version effective_from / superseded_on)`,
    );
  }
  return current;
}

/** the-door.md § 3: price is NEEDS_LIVE_WIRE unless a PO or invoice actual resolved it. */
export async function readSkuPrice(db: CatalogDb, sku_code: SkuCode, as_of: Date = new Date()): Promise<Money> {
  const version = await resolveCurrentSkuVersion(db, sku_code, as_of);
  if (version.unit_price_paise === null) {
    throw new CatalogUnresolvedPriceError(
      `NEEDS_LIVE_WIRE: sku_code=${sku_code} unit_price_paise is unresolved; a card with an unresolved price renders the label, not a figure (the-door.md § 3, N37)`,
    );
  }
  return paise(version.unit_price_paise);
}

/** the-door.md § 3 SKU detail read: price is returned only when the version carries invoice-backed paise. */
export async function getSkuDetail(
  db: CatalogDb,
  sku_code: SkuCode,
  as_of: Date = new Date(),
): Promise<CatalogSkuDetail> {
  const sku = await requireSku(db, sku_code);
  const version = await resolveCurrentSkuVersion(db, sku_code, as_of);
  if (version.unit_price_paise === null) {
    throw new CatalogUnresolvedPriceError(
      `NEEDS_LIVE_WIRE: sku_code=${sku_code} unit_price_paise is unresolved; approval card renders NEEDS_LIVE_WIRE, never a number (the-door.md § 3, N37)`,
    );
  }
  return {
    sku_code,
    sku_alias: version.sku_alias,
    spec_text: sku.spec_text,
    unit_price: paise(version.unit_price_paise),
    active: sku.active,
    platform_choice_allowed: sku.platform_choice_allowed,
  };
}

/** the-door.md § 3 approval-card surface: unresolved price is a marker, not a defaulted amount. */
export async function getSkuDetailForCard(
  db: CatalogDb,
  sku_code: SkuCode,
  as_of: Date = new Date(),
): Promise<CatalogSkuDetail | CatalogSkuDetailUnpriced> {
  const sku = await requireSku(db, sku_code);
  const version = await resolveCurrentSkuVersion(db, sku_code, as_of);
  return {
    sku_code,
    sku_alias: version.sku_alias,
    spec_text: sku.spec_text,
    unit_price: version.unit_price_paise === null ? 'NEEDS_LIVE_WIRE' : paise(version.unit_price_paise),
    active: sku.active,
    platform_choice_allowed: sku.platform_choice_allowed,
  };
}

/** the-door.md § 3 / R27: grade strings are hrms vocabulary; designation is explanation, never rule. */
export async function resolveSkuForPerson(db: CatalogDb, input: ResolveSkuInput): Promise<ResolveSkuResult> {
  const rule = currentEffective(await db.listGradeSkuRules(input.grade_code), input.as_of);
  if (!rule) {
    return {
      unmapped: true,
      reason:
        input.grade_code === 'NA'
          ? 'grade NA does not clear the Mac gate and has no current catalog_grade_sku_rule row; no default SKU is invented (R27 / C16 N84)'
          : `no current catalog_grade_sku_rule row covers hrms grade '${input.grade_code}' as of ${isoDate(input.as_of)}; catalog refuses loose resolution`,
    };
  }
  if (rule.resolved_sku_code === 2 && (input.grade_code === 'NA' || !SENIOR_MAC_CHOICE_GRADES.has(input.grade_code))) {
    return {
      unmapped: true,
      reason: `SKU 2 is the R27 Mac-choice gate for grades 3A–5B only; a rule mapping grade '${input.grade_code}' to SKU 2 is not applied`,
    };
  }

  if (SENIOR_MAC_CHOICE_GRADES.has(input.grade_code) && input.platform_choice !== null) {
    const sku = await requireSku(db, input.platform_choice);
    if (!sku.platform_choice_allowed) {
      throw new CatalogPlatformChoiceRefusedError(
        `catalog platform choice refused: sku_code=${input.platform_choice} is not platform_choice_allowed for grade ${input.grade_code} (the-door.md § 3)`,
      );
    }
    return resolvedResult(db, input.platform_choice, rule.resolution_reason_code, input.as_of);
  }
  if (!SENIOR_MAC_CHOICE_GRADES.has(input.grade_code) && input.platform_choice !== null) {
    throw new CatalogPlatformChoiceRefusedError(
      `catalog platform choice refused: grade ${input.grade_code} does not open requester platform choice; SKU comes from role/grade, not preference (the-door.md § 3)`,
    );
  }
  return resolvedResult(db, rule.resolved_sku_code, rule.resolution_reason_code, input.as_of);
}

/** the-door.md § 2 rung 2 reads catalog upgradeability on G; no row means the rung cannot be evaluated. */
export async function getSkuUpgradeability(
  db: CatalogDb,
  sku_code: SkuCode,
  as_of: Date = new Date(),
): Promise<CatalogSkuUpgradeabilityRow> {
  await requireSku(db, sku_code);
  const row = currentEffective(await db.listSkuUpgradeability(sku_code), as_of);
  if (!row) {
    throw new Error(
      `NEEDS_LIVE_WIRE: catalog upgradeability on G is absent for sku_code=${sku_code}; rung 2 cannot be evaluated without it (the-door.md § 2 failure modes)`,
    );
  }
  return row;
}

/** the-door.md § 3: requestable item types are the PRD questionnaire's closed set. */
export function listRequestableItemTypes(): readonly ['new', 'upgrade', 're-allocation', 'licence'] {
  return ['new', 'upgrade', 're-allocation', 'licence'];
}

/** C16.md: software products and acquisition lanes are not in M07 catalog tables, so no shape is invented. */
export function listSoftwareProducts(): never {
  throw new Error(
    'NEEDS_LIVE_WIRE: software product_code, lane_code and poolable storage shape is not present in M07 catalog_sku tables (C16.md read contract)',
  );
}

async function requireSku(db: CatalogDb, sku_code: SkuCode): Promise<CatalogSkuRow> {
  const sku = await db.findSku(sku_code);
  if (!sku) {
    throw new CatalogSkuNotFoundError(`catalog SKU refusal: sku_code=${sku_code} is not one of the configured rows`);
  }
  return sku;
}

async function resolvedResult(
  db: CatalogDb,
  sku_code: SkuCode,
  resolution_reason_code: number,
  as_of: Date,
): Promise<ResolveSkuResult> {
  const version = await resolveCurrentSkuVersion(db, sku_code, as_of);
  return {
    unmapped: false,
    sku_code,
    sku_alias: version.sku_alias,
    resolution_reason_code,
    unit_price: version.unit_price_paise === null ? 'NEEDS_LIVE_WIRE' : paise(version.unit_price_paise),
  };
}

function currentEffective<T extends Readonly<{ effective_from: Date; superseded_on: Date | null }>>(
  rows: readonly T[],
  as_of: Date,
): T | null {
  const asOfDate = indiaDateFromInstant(as_of);
  const effective = rows
    .filter((row: T): boolean => isoDate(row.effective_from) <= asOfDate)
    .filter((row: T): boolean => row.superseded_on === null || isoDate(row.superseded_on) > asOfDate)
    .sort((left: T, right: T): number => right.effective_from.getTime() - left.effective_from.getTime());
  return effective[0] ?? null;
}

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}
