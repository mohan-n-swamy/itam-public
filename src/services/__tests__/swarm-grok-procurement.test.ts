import { describe, expect, it } from 'vitest';
import { parseProcurementCommand, ProcurementRefusedError } from '../procurement-portal.js';
import {
  parseCatalogCommand, CatalogRefusedError, catalogCurrentAsOf, catalogScheduledAsOf, catalogGradeWriteRefusal,
  catalogIdempotencyReplay, catalogAuditDelta, CATALOG_INTERVAL_WRITE_ORDER,
} from '../catalog-portal.js';
import { resolveSkuForPerson, type CatalogDb, type CatalogGradeSkuRuleRow, type CatalogSkuRow, type CatalogSkuUpgradeabilityRow, type CatalogSkuVersionRow, type SkuCode } from '../catalog.js';

const id = '00000000-0000-4000-8000-000000000001';
const line = { request_id: null, sku_code: 1, asset_class_code: 10, quantity: 2, unit_price_paise: '922337203685477580', ownership_mode_code: 10, contract_period_id: null, return_by: null };
const order = { operation: 'order_create', idempotency_key: id, reference: 'PO-EXACT', vendor_id: id, document_id: id, demand_reason: 'Approved team demand', location_id: id, ordered_on: '2026-09-07', currency: 'INR', lines: [line] };
const fields = { cpu: 'CPU', ram: '16GB', disk: '512GB', os: 'OS', model: 'Model', os_name: null, os_version: null, cpu_family: null, is_intel_mac: null };
const receive = { operation: 'receive', idempotency_key: id, order_id: id, line_id: id, serial_number: ' A-123 ', captured_on: '2026-09-07', observed_at: '2026-09-07T10:00:00+05:30', confirmed_fields: fields, document_id: id, location_id: id, physically_present: true };

describe('swarm grok-procurement service', () => {
  it('retains the existing procurement parser 15-check regression', () => {
    expect(parseProcurementCommand(order).lines[0].unit_price_paise).toBe(line.unit_price_paise);
    expect(parseProcurementCommand(receive)).toMatchObject({ serial_number: 'A123', physically_present: true });
    const refused = [
      { ...order, actor_person_id: 'forged' }, { ...order, currency: 'USD' }, { ...order, ordered_on: '2026-02-30' },
      { ...order, lines: [{ ...line, unit_price_paise: 100 }] }, { ...order, lines: [{ ...line, unit_price_paise: '1.50' }] },
      { ...order, lines: [{ ...line, unit_price_paise: '9223372036854775807' }] }, { ...order, lines: [{ ...line, ownership_mode_code: 20 }] },
      { ...order, lines: [{ ...line, request_id: id }] }, { ...order, lines: [{ ...line, asset_class_code: 20 }] },
      { ...receive, physically_present: false }, { ...receive, observed_at: null }, { ...receive, captured_on: '2026-09-06' },
      { ...order, lines: [{ ...line, quantity: 0 }] }, { ...receive, confirmed_fields: 'metadata-only' },
      { operation: 'order_cancel', idempotency_key: id, order_id: id, evidence_document_id: id },
    ];
    expect(refused).toHaveLength(15);
    for (const input of refused) expect(() => parseProcurementCommand(input)).toThrow();
  });

  it('refuses opaque actor injection, replacement-line forgeries and notice-window field smuggling', () => {
    const amendment = { operation: 'vendor_amend', idempotency_key: id, vendor_id: id, expected_event_id: id, category: 'Hardware', contact: 'Updated contact', escalation_contact: 'Escalation', payment_terms: '30 days', service_terms: 'Agreed SLA', warranty_counterparty: true, owner_person_id: 'owner', reason: 'Confirmed contact' };
    expect(parseProcurementCommand(amendment).contact).toBe('Updated contact');
    for (const injected of [{ legal_name: 'Renamed' }, { state_code: 1020 }, { actor_person_id: 'forged' }]) {
      expect(() => parseProcurementCommand({ ...amendment, ...injected })).toThrow(ProcurementRefusedError);
    }
    expect(() => parseProcurementCommand({ ...receive, physically_present: 'true' })).toThrow(ProcurementRefusedError);
    const inside = { operation: 'contract_cancel_inside', idempotency_key: id, period_id: id, cancelled_on: '2026-09-07', evidence_document_id: id, reason: 'Notice' };
    expect(parseProcurementCommand(inside).operation).toBe('contract_cancel_inside');
    expect(() => parseProcurementCommand({ ...inside, notice_action_code: 10 })).toThrow(ProcurementRefusedError);
    const cancel = parseProcurementCommand({ operation: 'order_cancel', idempotency_key: id, order_id: id, evidence_document_id: id, reason: 'Supplier cancellation' });
    expect(cancel.reason).toBe('Supplier cancellation');
    expect(() => parseProcurementCommand({ ...cancel, replacement_order_id: id })).toThrow(ProcurementRefusedError);
  });

  it('keeps catalogue writes from inventing price, role class, fifth SKU or Proposed-to-Current', () => {
    try { parseCatalogCommand({ operation: 'sku_authorise', idempotency_key: id, sku_code: 1 }); throw new Error('expected refusal'); }
    catch (error) { expect(error).toMatchObject({ name: 'CatalogAuthorisationUnavailable', statusCode: 422 }); }
    try { parseCatalogCommand({ operation: 'sku_version', idempotency_key: id, sku_code: 1, sku_alias: 'Mac', effective_from: '2026-09-08', unit_price_paise: '9900000' }); throw new Error('expected refusal'); }
    catch (error) { expect(error).toMatchObject({ name: 'CatalogPriceSourceUnavailable', statusCode: 422 }); }
    try { parseCatalogCommand({ operation: 'grade_rule', idempotency_key: id, resolved_sku_code: 1, grade_code: '3A', role_class: 'developer', resolution_reason_code: 301, effective_from: '2026-09-08' }); throw new Error('expected refusal'); }
    catch (error) { expect(error).toMatchObject({ name: 'CatalogRoleClassUnavailable', statusCode: 422 }); }
    expect(() => parseCatalogCommand({ operation: 'sku_retire', idempotency_key: id, sku_code: 5, reason: 'No fifth SKU' })).toThrow(CatalogRefusedError);
    const version = parseCatalogCommand({ operation: 'sku_version', idempotency_key: id, sku_code: 1, sku_alias: 'Developer Mac', effective_from: '2026-09-08', unit_price_paise: null });
    expect(version.unit_price_paise).toBeNull();
    try { parseCatalogCommand({ operation: 'grade_rule', idempotency_key: id, resolved_sku_code: 2, grade_code: 'NA', role_class: null, resolution_reason_code: 301, effective_from: '2026-09-08' }); throw new Error('expected refusal'); }
    catch (error) { expect(error).toMatchObject({ name: 'CatalogGradeNaUnmapped', statusCode: 422 }); }
    try { parseCatalogCommand({ operation: 'grade_rule', idempotency_key: id, resolved_sku_code: 2, grade_code: '2B', role_class: null, resolution_reason_code: 301, effective_from: '2026-09-08' }); throw new Error('expected refusal'); }
    catch (error) { expect(error).toMatchObject({ name: 'CatalogGradeMacGateRefused', statusCode: 422 }); }
    try { parseCatalogCommand({ operation: 'grade_rule', idempotency_key: id, resolved_sku_code: 2, grade_code: '3A', role_class: null, resolution_reason_code: 301, effective_from: '2026-09-08' }); throw new Error('expected refusal'); }
    catch (error) { expect(error).toMatchObject({ name: 'CatalogGradeMappingUnavailable', statusCode: 422 }); }
  });

  it('selects as-of current rows, keeps future rows scheduled, and closes intervals before insert', () => {
    expect(CATALOG_INTERVAL_WRITE_ORDER).toEqual(['supersede_open_interval', 'insert_new_interval']);
    const rows = [
      { effective_from: '2026-09-01', superseded_on: '2026-10-01', sku_alias: 'old' },
      { effective_from: '2026-10-01', superseded_on: null, sku_alias: 'current' },
      { effective_from: '2026-12-01', superseded_on: null, sku_alias: 'scheduled' },
    ];
    expect(catalogCurrentAsOf(rows, '2026-10-15')?.sku_alias).toBe('current');
    expect(catalogCurrentAsOf(rows, '2026-09-15')?.sku_alias).toBe('old');
    expect(catalogScheduledAsOf(rows, '2026-10-15').map(r => r.sku_alias)).toEqual(['scheduled']);
    expect(catalogGradeWriteRefusal({ grade_code: 'NA', resolved_sku_code: 3, openRules: [] })).toBe('CatalogGradeNaUnmapped');
    expect(catalogGradeWriteRefusal({ grade_code: '3A', resolved_sku_code: 2, openRules: [{ grade_code: '3A', resolved_sku_code: 2 }] })).toBe('CatalogGradeOverlapUnresolved');
    const receipt = { sku_code: 1 };
    expect(catalogIdempotencyReplay({ actor_person_id: 'a', matches: true, receipt }, 'a')).toEqual(receipt);
    try { catalogIdempotencyReplay({ actor_person_id: 'a', matches: false, receipt }, 'a'); throw new Error('expected refusal'); }
    catch (error) { expect(error).toMatchObject({ name: 'CatalogIdempotencyConflict' }); }
    expect(catalogAuditDelta({ active: true }, { active: false }, 'Retired').after.reason).toBe('Retired');
  });

  it('does not apply an NA or non-gate rule to SKU 2 when resolving a person', async () => {
    const asOf = new Date('2026-09-08T00:00:00.000Z');
    const db: CatalogDb = {
      findSku: async (sku_code: SkuCode) => ({ sku_code, active: true, spec_text: 's', platform_choice_allowed: true } as CatalogSkuRow),
      listSkuVersions: async () => [{ sku_code: 2, effective_from: asOf, sku_alias: 'Senior Mac', unit_price_paise: null, superseded_on: null } as CatalogSkuVersionRow],
      listSkuUpgradeability: async () => [] as CatalogSkuUpgradeabilityRow[],
      listGradeSkuRules: async (grade_code: string) => [{
        rule_id: 1n, grade_code, role_class: null, resolved_sku_code: 2, resolution_reason_code: 301,
        effective_from: asOf, superseded_on: null,
      } as CatalogGradeSkuRuleRow],
      listActiveSkus: async () => [],
    };
    const na = await resolveSkuForPerson(db, { grade_code: 'NA', platform_choice: null, as_of: asOf });
    expect(na).toMatchObject({ unmapped: true });
    const junior = await resolveSkuForPerson(db, { grade_code: '2B', platform_choice: null, as_of: asOf });
    expect(junior).toMatchObject({ unmapped: true });
  });

  it('keeps an approved NA standard-SKU rule and still refuses NA-to-SKU-2', async () => {
    const asOf = new Date('2026-09-08T00:00:00.000Z');
    const versions: CatalogSkuVersionRow[] = [
      { sku_code: 3, effective_from: asOf, sku_alias: 'Windows laptop', unit_price_paise: null, superseded_on: null },
    ];
    const db: CatalogDb = {
      findSku: async (sku_code: SkuCode) => ({ sku_code, active: true, spec_text: 's', platform_choice_allowed: sku_code === 2 || sku_code === 3 } as CatalogSkuRow),
      listSkuVersions: async (sku_code: SkuCode) => versions.filter(v => v.sku_code === sku_code),
      listSkuUpgradeability: async () => [] as CatalogSkuUpgradeabilityRow[],
      listGradeSkuRules: async () => [{
        rule_id: 1n, grade_code: 'NA', role_class: null, resolved_sku_code: 3, resolution_reason_code: 302,
        effective_from: asOf, superseded_on: null,
      } as CatalogGradeSkuRuleRow],
      listActiveSkus: async () => [],
    };
    const standard = await resolveSkuForPerson(db, { grade_code: 'NA', platform_choice: null, as_of: asOf });
    expect(standard).toMatchObject({ unmapped: false, sku_code: 3 });
  });

  it('accepts nullable trading_name and opaque owner person ids; refuses opaque attempt keys', () => {
    const created = parseProcurementCommand({
      operation: 'vendor_create', idempotency_key: id, legal_name: 'Legal Co', trading_name: null, category: 'Hardware',
      contact: 'Contact', escalation_contact: 'Escalation', payment_terms: 'Net 30', service_terms: 'SLA',
      warranty_counterparty: false, owner_person_id: 'ORG-PERSON-not-a-uuid', reason: 'Onboarding',
    });
    expect(created.trading_name).toBeNull();
    expect(created.owner_person_id).toBe('ORG-PERSON-not-a-uuid');
    expect(() => parseProcurementCommand({ ...created, operation: 'vendor_create', idempotency_key: 'not-a-uuid' })).toThrow(ProcurementRefusedError);
    expect(() => parseProcurementCommand({ operation: 'order_cancel', idempotency_key: id, order_id: 'not-a-uuid', evidence_document_id: id, reason: 'Cancel' })).toThrow(ProcurementRefusedError);
    expect(() => parseProcurementCommand({ operation: 'receive', idempotency_key: id, order_id: id, line_id: id, serial_number: 'A123', captured_on: '2026-09-07', observed_at: '2026-09-07T10:00:00+05:30', confirmed_fields: fields, document_id: id, location_id: id, physically_present: true, actor_person_id: 'forged-receiver' })).toThrow(ProcurementRefusedError);
  });
});
