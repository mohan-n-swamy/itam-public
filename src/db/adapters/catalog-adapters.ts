import type { Queryable } from '../pool.js';

export type CatalogSkuRow = {
  sku_code: number;
  active: boolean;
  spec_text: string;
  platform_choice_allowed: boolean;
};
export type CatalogVersionRow = {
  sku_code: number;
  effective_from: string;
  sku_alias: string;
  unit_price_paise: string | null;
  superseded_on: string | null;
};
export type CatalogUpgradeabilityRow = {
  sku_code: number;
  effective_from: string;
  superseded_on: string | null;
  memory_upgradeable: boolean | null;
  max_memory_gb: number | null;
  storage_upgradeable: boolean | null;
  max_storage_gb: number | null;
};
export type CatalogGradeRuleRow = {
  rule_id: string;
  grade_code: string | null;
  role_class: string | null;
  resolved_sku_code: number;
  resolution_reason_code: number;
  effective_from: string;
  superseded_on: string | null;
};

export function createCatalogWriteAdapter(tx: Queryable) {
  return {
    async findSku(skuCode: number): Promise<CatalogSkuRow | null> {
      const r = await tx.query(
        `SELECT sku_code, active, spec_text, platform_choice_allowed FROM itam.catalog_sku WHERE sku_code=$1`,
        [skuCode],
      );
      return (r.rows[0] as CatalogSkuRow | undefined) ?? null;
    },
    async listSkus(): Promise<CatalogSkuRow[]> {
      const r = await tx.query(
        `SELECT sku_code, active, spec_text, platform_choice_allowed FROM itam.catalog_sku ORDER BY sku_code`,
      );
      return r.rows as CatalogSkuRow[];
    },
    async listVersions(skuCode: number): Promise<CatalogVersionRow[]> {
      const r = await tx.query(
        `SELECT sku_code, effective_from::text, sku_alias, unit_price_paise::text, superseded_on::text
         FROM itam.catalog_sku_version WHERE sku_code=$1 ORDER BY effective_from DESC`,
        [skuCode],
      );
      return r.rows as CatalogVersionRow[];
    },
    async listUpgradeability(skuCode: number): Promise<CatalogUpgradeabilityRow[]> {
      const r = await tx.query(
        `SELECT sku_code, effective_from::text, superseded_on::text, memory_upgradeable, max_memory_gb,
                storage_upgradeable, max_storage_gb
         FROM itam.catalog_sku_upgradeability WHERE sku_code=$1 ORDER BY effective_from DESC`,
        [skuCode],
      );
      return r.rows as CatalogUpgradeabilityRow[];
    },
    async listGradeRules(skuCode: number): Promise<CatalogGradeRuleRow[]> {
      const r = await tx.query(
        `SELECT rule_id::text, grade_code, role_class, resolved_sku_code, resolution_reason_code,
                effective_from::text, superseded_on::text
         FROM itam.catalog_grade_sku_rule WHERE resolved_sku_code=$1
         ORDER BY effective_from DESC, rule_id DESC`,
        [skuCode],
      );
      return r.rows as CatalogGradeRuleRow[];
    },
    async currentVersion(skuCode: number, asOf: string): Promise<CatalogVersionRow | null> {
      const r = await tx.query(
        `SELECT sku_code, effective_from::text, sku_alias, unit_price_paise::text, superseded_on::text
         FROM itam.catalog_sku_version
         WHERE sku_code=$1 AND effective_from<=$2::date
           AND (superseded_on IS NULL OR superseded_on>$2::date)
         ORDER BY effective_from DESC LIMIT 1`,
        [skuCode, asOf],
      );
      return (r.rows[0] as CatalogVersionRow | undefined) ?? null;
    },
    async scheduledVersions(skuCode: number, asOf: string): Promise<CatalogVersionRow[]> {
      const r = await tx.query(
        `SELECT sku_code, effective_from::text, sku_alias, unit_price_paise::text, superseded_on::text
         FROM itam.catalog_sku_version
         WHERE sku_code=$1 AND effective_from>$2::date AND superseded_on IS NULL
         ORDER BY effective_from`,
        [skuCode, asOf],
      );
      return r.rows as CatalogVersionRow[];
    },
    async currentUpgradeability(skuCode: number, asOf: string): Promise<CatalogUpgradeabilityRow | null> {
      const r = await tx.query(
        `SELECT sku_code, effective_from::text, superseded_on::text, memory_upgradeable, max_memory_gb,
                storage_upgradeable, max_storage_gb
         FROM itam.catalog_sku_upgradeability
         WHERE sku_code=$1 AND effective_from<=$2::date
           AND (superseded_on IS NULL OR superseded_on>$2::date)
         ORDER BY effective_from DESC LIMIT 1`,
        [skuCode, asOf],
      );
      return (r.rows[0] as CatalogUpgradeabilityRow | undefined) ?? null;
    },
    async scheduledUpgradeability(skuCode: number, asOf: string): Promise<CatalogUpgradeabilityRow[]> {
      const r = await tx.query(
        `SELECT sku_code, effective_from::text, superseded_on::text, memory_upgradeable, max_memory_gb,
                storage_upgradeable, max_storage_gb
         FROM itam.catalog_sku_upgradeability
         WHERE sku_code=$1 AND effective_from>$2::date AND superseded_on IS NULL
         ORDER BY effective_from`,
        [skuCode, asOf],
      );
      return r.rows as CatalogUpgradeabilityRow[];
    },
    async openGradeRulesForGrade(gradeCode: string, asOf: string): Promise<CatalogGradeRuleRow[]> {
      const r = await tx.query(
        `SELECT rule_id::text, grade_code, role_class, resolved_sku_code, resolution_reason_code,
                effective_from::text, superseded_on::text
         FROM itam.catalog_grade_sku_rule
         WHERE grade_code=$1 AND effective_from<=$2::date
           AND (superseded_on IS NULL OR superseded_on>$2::date)
         ORDER BY effective_from DESC, rule_id DESC`,
        [gradeCode, asOf],
      );
      return r.rows as CatalogGradeRuleRow[];
    },
    /** M07 GiST is nondeferrable: close the open interval before inserting the next. */
    async supersedeThenInsertVersion(skuCode: number, openFrom: string | null, nextFrom: string, skuAlias: string): Promise<CatalogVersionRow> {
      if (openFrom !== null) {
        await tx.query(
          `UPDATE itam.catalog_sku_version SET superseded_on=$3::date
           WHERE sku_code=$1 AND effective_from=$2::date AND superseded_on IS NULL`,
          [skuCode, openFrom, nextFrom],
        );
      }
      const r = await tx.query(
        `INSERT INTO itam.catalog_sku_version(sku_code, effective_from, sku_alias, unit_price_paise, superseded_on)
         VALUES($1,$2::date,$3,NULL,NULL)
         RETURNING sku_code, effective_from::text, sku_alias, unit_price_paise::text, superseded_on::text`,
        [skuCode, nextFrom, skuAlias],
      );
      return r.rows[0] as CatalogVersionRow;
    },
    async supersedeThenInsertUpgradeability(
      skuCode: number,
      openFrom: string | null,
      nextFrom: string,
      memoryUpgradeable: boolean | null,
      maxMemoryGb: number | null,
      storageUpgradeable: boolean | null,
      maxStorageGb: number | null,
    ): Promise<CatalogUpgradeabilityRow> {
      if (openFrom !== null) {
        await tx.query(
          `UPDATE itam.catalog_sku_upgradeability SET superseded_on=$3::date
           WHERE sku_code=$1 AND effective_from=$2::date AND superseded_on IS NULL`,
          [skuCode, openFrom, nextFrom],
        );
      }
      const r = await tx.query(
        `INSERT INTO itam.catalog_sku_upgradeability(
           sku_code, effective_from, superseded_on, memory_upgradeable, max_memory_gb, storage_upgradeable, max_storage_gb)
         VALUES($1,$2::date,NULL,$3,$4,$5,$6)
         RETURNING sku_code, effective_from::text, superseded_on::text, memory_upgradeable, max_memory_gb,
                   storage_upgradeable, max_storage_gb`,
        [skuCode, nextFrom, memoryUpgradeable, maxMemoryGb, storageUpgradeable, maxStorageGb],
      );
      return r.rows[0] as CatalogUpgradeabilityRow;
    },
    async retire(skuCode: number): Promise<CatalogSkuRow | null> {
      const r = await tx.query(
        `UPDATE itam.catalog_sku SET active=false WHERE sku_code=$1 AND active=true
         RETURNING sku_code, active, spec_text, platform_choice_allowed`,
        [skuCode],
      );
      return (r.rows[0] as CatalogSkuRow | undefined) ?? null;
    },
    async insertVersion(skuCode: number, effectiveFrom: string, skuAlias: string): Promise<CatalogVersionRow> {
      const r = await tx.query(
        `INSERT INTO itam.catalog_sku_version(sku_code, effective_from, sku_alias, unit_price_paise, superseded_on)
         VALUES($1,$2::date,$3,NULL,NULL)
         RETURNING sku_code, effective_from::text, sku_alias, unit_price_paise::text, superseded_on::text`,
        [skuCode, effectiveFrom, skuAlias],
      );
      return r.rows[0] as CatalogVersionRow;
    },
    async findVersion(skuCode: number, effectiveFrom: string): Promise<CatalogVersionRow | null> {
      const r = await tx.query(
        `SELECT sku_code, effective_from::text, sku_alias, unit_price_paise::text, superseded_on::text
         FROM itam.catalog_sku_version WHERE sku_code=$1 AND effective_from=$2::date`,
        [skuCode, effectiveFrom],
      );
      return (r.rows[0] as CatalogVersionRow | undefined) ?? null;
    },
    async supersedeVersion(skuCode: number, previousFrom: string, nextFrom: string): Promise<void> {
      await tx.query(
        `UPDATE itam.catalog_sku_version SET superseded_on=$3::date
         WHERE sku_code=$1 AND effective_from=$2::date AND superseded_on IS NULL`,
        [skuCode, previousFrom, nextFrom],
      );
    },
    async insertUpgradeability(
      skuCode: number,
      effectiveFrom: string,
      memoryUpgradeable: boolean | null,
      maxMemoryGb: number | null,
      storageUpgradeable: boolean | null,
      maxStorageGb: number | null,
    ): Promise<CatalogUpgradeabilityRow> {
      const r = await tx.query(
        `INSERT INTO itam.catalog_sku_upgradeability(
           sku_code, effective_from, superseded_on, memory_upgradeable, max_memory_gb, storage_upgradeable, max_storage_gb)
         VALUES($1,$2::date,NULL,$3,$4,$5,$6)
         RETURNING sku_code, effective_from::text, superseded_on::text, memory_upgradeable, max_memory_gb,
                   storage_upgradeable, max_storage_gb`,
        [skuCode, effectiveFrom, memoryUpgradeable, maxMemoryGb, storageUpgradeable, maxStorageGb],
      );
      return r.rows[0] as CatalogUpgradeabilityRow;
    },
    async findUpgradeability(skuCode: number, effectiveFrom: string): Promise<CatalogUpgradeabilityRow | null> {
      const r = await tx.query(
        `SELECT sku_code, effective_from::text, superseded_on::text, memory_upgradeable, max_memory_gb,
                storage_upgradeable, max_storage_gb
         FROM itam.catalog_sku_upgradeability WHERE sku_code=$1 AND effective_from=$2::date`,
        [skuCode, effectiveFrom],
      );
      return (r.rows[0] as CatalogUpgradeabilityRow | undefined) ?? null;
    },
    async supersedeUpgradeability(skuCode: number, previousFrom: string, nextFrom: string): Promise<void> {
      await tx.query(
        `UPDATE itam.catalog_sku_upgradeability SET superseded_on=$3::date
         WHERE sku_code=$1 AND effective_from=$2::date AND superseded_on IS NULL`,
        [skuCode, previousFrom, nextFrom],
      );
    },
    async insertGradeRule(
      gradeCode: string,
      resolvedSkuCode: number,
      resolutionReasonCode: number,
      effectiveFrom: string,
    ): Promise<CatalogGradeRuleRow> {
      const r = await tx.query(
        `INSERT INTO itam.catalog_grade_sku_rule(
           grade_code, role_class, resolved_sku_code, resolution_reason_code, effective_from, superseded_on)
         VALUES($1,NULL,$2,$3,$4::date,NULL)
         RETURNING rule_id::text, grade_code, role_class, resolved_sku_code, resolution_reason_code,
                   effective_from::text, superseded_on::text`,
        [gradeCode, resolvedSkuCode, resolutionReasonCode, effectiveFrom],
      );
      return r.rows[0] as CatalogGradeRuleRow;
    },
    async findIdenticalGradeRule(
      gradeCode: string,
      resolvedSkuCode: number,
      resolutionReasonCode: number,
      effectiveFrom: string,
    ): Promise<CatalogGradeRuleRow | null> {
      const r = await tx.query(
        `SELECT rule_id::text, grade_code, role_class, resolved_sku_code, resolution_reason_code,
                effective_from::text, superseded_on::text
         FROM itam.catalog_grade_sku_rule
         WHERE grade_code=$1 AND role_class IS NULL AND resolved_sku_code=$2 AND resolution_reason_code=$3
           AND effective_from=$4::date AND superseded_on IS NULL
         ORDER BY rule_id LIMIT 1`,
        [gradeCode, resolvedSkuCode, resolutionReasonCode, effectiveFrom],
      );
      return (r.rows[0] as CatalogGradeRuleRow | undefined) ?? null;
    },
  };
}
export type CatalogWriteAdapter = ReturnType<typeof createCatalogWriteAdapter>;
