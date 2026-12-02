import { describe, expect, it } from 'vitest';
import { confirmBaselineCustody, confirmIntake, parseBaselineCustodyConfirmation, parseIntakeConfirmation, type IntakeDb } from '../intake.js';

const input = {
  idempotency_key: 'AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE', operation: 'recapture',
  asset_id: '00000000-0000-0000-0000-000000000001', serial_number: ' sn-01 ', expected_serial: 'SN01',
  expected_capture_id: null, expected_movement_id: null, captured_on: '2026-09-07',
  observed_at: '2026-09-07T00:00:00.123456+05:30',
  source_code: 10, config_source_code: 10, vendor_system_code: null, enrichment_status_code: 10,
  confirmed_fields: { cpu: null, ram: '16 GB', disk: null, os: null, model: 'Recorded model',
    os_name: null, os_version: null, cpu_family: null, is_intel_mac: false },
};

describe('intake request boundary', () => {
  it('canonicalizes identity and UTC spelling without losing microseconds, false or unknown fields', () => {
    const parsed = parseIntakeConfirmation(input);
    expect(parsed).toMatchObject({ idempotency_key: input.idempotency_key.toLowerCase(), serial_number: 'SN01',
      observed_at: '2026-09-06T18:30:00.123456Z', confirmed_fields: { cpu: null, is_intel_mac: false } });
    expect(parseIntakeConfirmation({ ...input, observed_at: '2026-09-06T18:30:00.123456Z' })).toEqual(parsed);
    expect(parseIntakeConfirmation({ ...input, observed_at: null }).observed_at).toBeNull();
    expect(parseIntakeConfirmation({ ...input, observed_at: '2026-09-07T00:00:00.120000+05:30' }).observed_at).toBe('2026-09-06T18:30:00.12Z');
  });
  it.each([
    { actor_person_id: 'someone-else' }, { raw_vendor_response: {} }, { receipt_evidence: {} },
    { operation: 'first_receipt' }, { serial_number: 'different' }, { expected_capture_id: undefined },
    { observed_at: undefined }, { observed_at: '2026-09-07T00:00:00' },
    { observed_at: '2026-09-07T24:00:00+05:30' }, { observed_at: '2026-09-06T12:00:00Z' },
    { observed_at: '2026-02-30T12:00:00Z', captured_on: '2026-03-02' },
    { captured_on: '2026-02-30', observed_at: null }, { config_source_code: 20 }, { vendor_system_code: 10 },
    { confirmed_fields: { ...input.confirmed_fields, is_intel_mac: 'false' } },
    { confirmed_fields: { ...input.confirmed_fields, cpu: '' } }, { confirmed_fields: { cpu: null } },
    { correction_reason: 'Added to ordinary recapture' },
  ])('refuses invalid or self-attested input %j', (change) => {
    expect(() => parseIntakeConfirmation({ ...input, ...change })).toThrow('IntakeInputRefusedError');
  });
  it('requires an explicit target and bounded hardware-only correction rationale', () => {
    const correction = { ...input, operation: 'correct_capture', corrects_capture_id: input.asset_id, correction_reason: '  RAM observation corrected  ' };
    expect(parseIntakeConfirmation(correction)).toMatchObject({ correction_reason: 'RAM observation corrected' });
    for (const reason of ['', 'x'.repeat(241), 'Email person@example.invalid', 'password=secret']) {
      expect(() => parseIntakeConfirmation({ ...correction, correction_reason: reason })).toThrow('IntakeInputRefusedError');
    }
  });
  it('refuses a service actor before opening a transaction', async () => {
    const db: IntakeDb = { transaction: async () => { throw new Error('unexpected transaction'); } };
    await expect(confirmIntake(db, { kind: 'service', service_identity: 'hrms-sync' }, input)).rejects.toThrow('ServiceIdentityConfirmRefusedError');
    await expect(confirmBaselineCustody(db, { kind: 'service', service_identity: 'hrms-sync' }, input)).rejects.toThrow('ServiceIdentityConfirmRefusedError');
  });
  it('requires an affirmative physical stock attestation, explicit location and actual observation time', () => {
    const body = { idempotency_key: input.idempotency_key, asset_id: input.asset_id, expected_movement_id: null,
      observed_at: input.observed_at, location_id: input.asset_id, available_for_issue: true };
    expect(parseBaselineCustodyConfirmation(body)).toMatchObject({ observed_at: '2026-09-06T18:30:00.123456Z', available_for_issue: true });
    for (const change of [{ available_for_issue: false }, { available_for_issue: undefined }, { observed_at: null },
      { expected_movement_id: input.asset_id }, { location_id: '' }, { actor_person_id: 'forged' }]) {
      expect(() => parseBaselineCustodyConfirmation({ ...body, ...change })).toThrow('IntakeInputRefusedError');
    }
  });
});
