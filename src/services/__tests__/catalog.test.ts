import { describe, expect, it } from 'vitest';
import {
  CatalogDeleteRefusedError,
  CatalogPlatformChoiceRefusedError,
  CatalogUnresolvedPriceError,
  CatalogVersionNotFoundError,
  deleteSku,
  getSkuDetail,
  getSkuDetailForCard,
  getSkuUpgradeability,
  listRequestableItemTypes,
  listSoftwareProducts,
  readSkuPrice,
  resolveCurrentSkuVersion,
  resolveSkuForPerson,
  type CatalogDb,
  type CatalogGradeSkuRuleRow,
  type CatalogSkuRow,
  type CatalogSkuUpgradeabilityRow,
  type CatalogSkuVersionRow,
  type SkuCode,
} from '../catalog.js';

type MemoryDb = CatalogDb &
  Readonly<{
    skus: CatalogSkuRow[];
    versions: CatalogSkuVersionRow[];
    upgradeability: CatalogSkuUpgradeabilityRow[];
    rules: CatalogGradeSkuRuleRow[];
  }>;

const AS_OF = new Date('2026-08-24T10:30:00.000Z');

function makeDb(): MemoryDb {
  const skus: CatalogSkuRow[] = [
    { sku_code: 1, active: true, spec_text: 'MacBook Pro 14 inch, 32 GB, 512 GB', platform_choice_allowed: false },
    { sku_code: 2, active: true, spec_text: 'MacBook Air 13 inch M5, 24 GB, 512 GB', platform_choice_allowed: true },
    { sku_code: 3, active: true, spec_text: 'Win 11 Pro laptop, 16 GB, 512 GB', platform_choice_allowed: true },
    { sku_code: 4, active: true, spec_text: 'Win 11 Pro desktop, 16 GB, 512 GB', platform_choice_allowed: false },
  ];
  const versions: CatalogSkuVersionRow[] = [
    version(1, '2026-08-01', 'Developer Mac v1', null, '2026-09-01'),
    version(1, '2026-09-01', 'Developer Mac v2', 25000000n, null),
    version(2, '2026-08-01', 'Senior Mac', null, null),
    version(3, '2026-08-01', 'Windows laptop', null, null),
    version(4, '2026-08-01', 'Windows desktop', 8500000n, null),
  ];
  const upgradeability: CatalogSkuUpgradeabilityRow[] = [
    {
      sku_code: 3,
      effective_from: new Date('2026-08-01T00:00:00.000Z'),
      superseded_on: null,
      memory_upgradeable: true,
      max_memory_gb: 32,
      storage_upgradeable: true,
      max_storage_gb: 1024,
    },
  ];
  const rules: CatalogGradeSkuRuleRow[] = [
    rule(1n, '3A', 2, 301, '2026-08-01', null),
    rule(2n, 'NA', 3, 302, '2026-08-01', null),
    rule(3n, '2B', 4, 303, '2026-08-01', '2026-08-20'),
    rule(4n, '2B', 3, 304, '2026-08-20', null),
  ];

  const db: MemoryDb = {
    skus,
    versions,
    upgradeability,
    rules,
    findSku: async (sku_code: SkuCode): Promise<CatalogSkuRow | null> =>
      skus.find((sku: CatalogSkuRow): boolean => sku.sku_code === sku_code) ?? null,
    listSkuVersions: async (sku_code: SkuCode): Promise<readonly CatalogSkuVersionRow[]> =>
      versions.filter((row: CatalogSkuVersionRow): boolean => row.sku_code === sku_code),
    listSkuUpgradeability: async (sku_code: SkuCode): Promise<readonly CatalogSkuUpgradeabilityRow[]> =>
      upgradeability.filter((row: CatalogSkuUpgradeabilityRow): boolean => row.sku_code === sku_code),
    listGradeSkuRules: async (grade_code: string): Promise<readonly CatalogGradeSkuRuleRow[]> =>
      rules.filter((row: CatalogGradeSkuRuleRow): boolean => row.grade_code === grade_code),
    listActiveSkus: async (): Promise<readonly CatalogSkuRow[]> =>
      skus.filter((sku: CatalogSkuRow): boolean => sku.active),
  };
  return db;
}

function version(
  sku_code: SkuCode,
  effective_from: string,
  sku_alias: string,
  unit_price_paise: bigint | null,
  superseded_on: string | null,
): CatalogSkuVersionRow {
  return {
    sku_code,
    effective_from: new Date(`${effective_from}T00:00:00.000Z`),
    sku_alias,
    unit_price_paise,
    superseded_on: superseded_on === null ? null : new Date(`${superseded_on}T00:00:00.000Z`),
  };
}

function rule(
  rule_id: bigint,
  grade_code: string,
  resolved_sku_code: SkuCode,
  resolution_reason_code: number,
  effective_from: string,
  superseded_on: string | null,
): CatalogGradeSkuRuleRow {
  return {
    rule_id,
    grade_code,
    role_class: null,
    resolved_sku_code,
    resolution_reason_code,
    effective_from: new Date(`${effective_from}T00:00:00.000Z`),
    superseded_on: superseded_on === null ? null : new Date(`${superseded_on}T00:00:00.000Z`),
  };
}

describe('catalog: effective-dated SKU versions', () => {
  it('activates the newer version at India midnight, retaining the previous version before it', async () => {
    const db = makeDb();
    const before = await resolveCurrentSkuVersion(db, 1, new Date('2026-08-31T18:29:59.999Z'));
    const after = await resolveCurrentSkuVersion(db, 1, new Date('2026-08-31T18:30:00.000Z'));

    expect(before.sku_alias).toBe('Developer Mac v1');
    expect(after.sku_alias).toBe('Developer Mac v2');
    expect(db.versions).toHaveLength(5); // no edit path: both rows still exist
  });

  it('refuses when no version is effective for the instant', async () => {
    const db = makeDb();
    await expect(resolveCurrentSkuVersion(db, 1, new Date('2026-07-31T18:29:59.999Z'))).rejects.toThrow(
      CatalogVersionNotFoundError,
    );
    await expect(resolveCurrentSkuVersion(db, 1, new Date('2026-07-31T18:29:59.999Z'))).rejects.toThrow(
      'no catalog_sku_version row is effective',
    );
  });
});

describe('catalog: grade gate', () => {
  it('resolves against catalog_grade_sku_rule using hrms grade strings, never designation', async () => {
    const db = makeDb();
    const result = await resolveSkuForPerson(db, { grade_code: '2B', platform_choice: null, as_of: AS_OF });

    expect(result).toMatchObject({
      unmapped: false,
      sku_code: 3,
      sku_alias: 'Windows laptop',
      resolution_reason_code: 304,
      unit_price: 'NEEDS_LIVE_WIRE',
    });
  });

  it("honours R27 / E1's NA carve-out through an explicit standard-SKU rule", async () => {
    const db = makeDb();
    const result = await resolveSkuForPerson(db, { grade_code: 'NA', platform_choice: null, as_of: AS_OF });

    expect(result).toMatchObject({
      unmapped: false,
      sku_code: 3,
      resolution_reason_code: 302,
    });
  });

  it('allows grade-3-and-above platform choice only to a choice-enabled SKU', async () => {
    const db = makeDb();
    const mac = await resolveSkuForPerson(db, { grade_code: '3A', platform_choice: 2, as_of: AS_OF });
    const windows = await resolveSkuForPerson(db, { grade_code: '3A', platform_choice: 3, as_of: AS_OF });

    expect(mac).toMatchObject({ unmapped: false, sku_code: 2, unit_price: 'NEEDS_LIVE_WIRE' });
    expect(windows).toMatchObject({ unmapped: false, sku_code: 3, unit_price: 'NEEDS_LIVE_WIRE' });
    await expect(resolveSkuForPerson(db, { grade_code: '3A', platform_choice: 1, as_of: AS_OF })).rejects.toThrow(
      CatalogPlatformChoiceRefusedError,
    );
  });

  it('refuses requester preference when the grade does not open the platform branch', async () => {
    const db = makeDb();
    await expect(resolveSkuForPerson(db, { grade_code: '2B', platform_choice: 2, as_of: AS_OF })).rejects.toThrow(
      CatalogPlatformChoiceRefusedError,
    );
    await expect(resolveSkuForPerson(db, { grade_code: '2B', platform_choice: 2, as_of: AS_OF })).rejects.toThrow(
      'SKU comes from role/grade, not preference',
    );
  });

  it('returns unmapped when no grade rule exists, never a default SKU', async () => {
    const db = makeDb();
    const result = await resolveSkuForPerson(db, { grade_code: '9Z', platform_choice: null, as_of: AS_OF });
    expect(result).toMatchObject({ unmapped: true });
    if (result.unmapped) expect(result.reason).toContain('catalog refuses loose resolution');
  });
});

describe('catalog: prices and approval-card marker', () => {
  it('reads invoice-backed price as bigint paise money', async () => {
    const db = makeDb();
    const price = await readSkuPrice(db, 4, AS_OF);
    expect(price).toEqual({ amount_paise: 8500000n, currency: 'INR' });
  });

  it('throws the unresolved-price refusal carrying NEEDS_LIVE_WIRE semantics for strict price reads', async () => {
    const db = makeDb();
    await expect(readSkuPrice(db, 3, AS_OF)).rejects.toThrow(CatalogUnresolvedPriceError);
    await expect(getSkuDetail(db, 3, AS_OF)).rejects.toThrow(
      'NEEDS_LIVE_WIRE: sku_code=3 unit_price_paise is unresolved',
    );
  });

  it('renders the approval-card price as a marker, never a number, when unpriced', async () => {
    const db = makeDb();
    const detail = await getSkuDetailForCard(db, 3, AS_OF);
    expect(detail.unit_price).toBe('NEEDS_LIVE_WIRE');
    expect(detail.sku_alias).toBe('Windows laptop');
  });
});

describe('catalog: upgradeability on G', () => {
  it('reads current upgradeability for rung 2', async () => {
    const db = makeDb();
    const row = await getSkuUpgradeability(db, 3, AS_OF);
    expect(row).toMatchObject({ memory_upgradeable: true, max_memory_gb: 32, storage_upgradeable: true });
  });

  it('refuses to evaluate rung 2 when upgradeability is absent', async () => {
    const db = makeDb();
    await expect(getSkuUpgradeability(db, 1, AS_OF)).rejects.toThrow('NEEDS_LIVE_WIRE: catalog upgradeability on G');
  });
});

describe('catalog: closed surfaces and refusals', () => {
  it('mirrors the applied trigger: SKU rows are never deleted; retirement is active=false', async () => {
    await expect(deleteSku(makeDb(), 1)).rejects.toThrow(CatalogDeleteRefusedError);
    await expect(deleteSku(makeDb(), 1)).rejects.toThrow('retirement is active = false, never deletion');
  });

  it('lists only the PRD requestable item types', () => {
    expect(listRequestableItemTypes()).toEqual(['new', 'upgrade', 're-allocation', 'licence']);
  });

  it('refuses to invent software product storage absent from M07 catalog tables', () => {
    expect(() => listSoftwareProducts()).toThrow('NEEDS_LIVE_WIRE: software product_code');
  });
});
