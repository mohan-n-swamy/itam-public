import { describe, expect, it } from 'vitest';
import { confirmIntake, enrichSerial, parseIntakeConfirmation, type IntakeDb } from '../intake.js';
import { ProviderFailure } from '../providers/provider-http.js';
import { uncredentialedEnrichment, VENDOR_SYSTEM_CODES, type EnrichmentAdapter, type EnrichmentSeam } from '../serial-enrichment.js';

const human = { kind: 'human', person_id: 'it-person' } as const;
const fields = { cpu: null, ram: '16 GB', disk: null, os: null, model: 'Synthetic model',
  os_name: null, os_version: null, cpu_family: null, is_intel_mac: null };
const manual = {
  idempotency_key: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', operation: 'recapture',
  asset_id: '00000000-0000-0000-0000-000000000001', serial_number: 'SN01', expected_serial: 'SN01',
  expected_capture_id: null, expected_movement_id: null, captured_on: '2026-09-07', observed_at: null,
  source_code: 10, config_source_code: 10, vendor_system_code: null, enrichment_status_code: 10, confirmed_fields: fields,
};
// No spec names the vendor-obtained outcome: this integer is a labelled test fixture, never a seeded code.
const SYNTHETIC_OUTCOME = 9901;
const vendor = { ...manual, config_source_code: 30, enrichment_status_code: SYNTHETIC_OUTCOME, vendor_system_code: 10,
  raw_vendor_response: { synthetic_fixture: true, ram: '8 GB' } };
/** Access passes; any other participant call means a test reached the write path unexpectedly. */
const readOnlyDb: IntakeDb = { transaction: (fn) => fn({ assertHumanAccess: async () => undefined } as never) };
const closedDb: IntakeDb = { transaction: async () => { throw new Error('unexpected transaction'); } };
// Labelled synthetic transport: no vendor contract is asserted beyond this fixture.
const synthetic = (lookup: EnrichmentAdapter['lookup']): EnrichmentSeam =>
  ({ 10: { vendor_system_code: 10, credentialed: true, lookup } });

describe('serial enrichment seam', () => {
  it('ships four adapters that make no call and refuse CREDENTIAL_UNAVAILABLE', async () => {
    const seam = uncredentialedEnrichment();
    expect(Object.keys(seam).map(Number)).toEqual([...VENDOR_SYSTEM_CODES]);
    for (const code of VENDOR_SYSTEM_CODES) {
      expect(seam[code]?.credentialed).toBe(false);
      await expect(seam[code]!.lookup('SN01')).rejects.toMatchObject({ code: 'CREDENTIAL_UNAVAILABLE' });
    }
  });
  it('names the exact gap for every absent enrichment and never blocks', async () => {
    const gap = (missing_input: string) => ({ serial_number: 'SN01', vendor_system_code: 10, available: false, missing_input, raw_vendor_response: null, prefill: null });
    const ask = (seam?: EnrichmentSeam) => enrichSerial(readOnlyDb, human, { serial: ' sn-01 ', vendor_system_code: 10 }, seam);
    expect(await ask()).toEqual(gap('ITAM_SERIAL_ENRICHMENT_ENABLED'));
    expect(await ask({})).toEqual(gap('CREDENTIAL_UNAVAILABLE'));
    expect(await ask(uncredentialedEnrichment())).toEqual(gap('CREDENTIAL_UNAVAILABLE'));
    expect(await ask(synthetic(async () => ({ found: false })))).toEqual(gap('VENDOR_RECORD_NOT_FOUND'));
    expect(await ask(synthetic(async () => { throw new ProviderFailure('TIMEOUT'); }))).toEqual(gap('TIMEOUT'));
    // A non-provider error's message (which could carry a vendor body or URL) never leaves.
    expect(await ask(synthetic(async () => { throw new Error('https://vendor.invalid/?token=secret'); }))).toEqual(gap('VENDOR_LOOKUP_FAILED'));
    expect(await ask(synthetic(async () => ({ found: true, raw_vendor_response: {}, prefill: fields })))).toEqual(gap('INVALID_VENDOR_RESPONSE'));
    expect(await ask(synthetic(async () => ({ found: true, raw_vendor_response: { a: 1 }, prefill: { ...fields, ram: '' } })))).toEqual(gap('INVALID_VENDOR_RESPONSE'));
  });
  it('returns a synthetic prefill with its raw response, looked up by the normalised serial', async () => {
    let asked: string | undefined;
    const answer = await enrichSerial(readOnlyDb, human, { serial: ' sn-01 ', vendor_system_code: 10 },
      synthetic(async (serial) => { asked = serial; return { found: true, raw_vendor_response: vendor.raw_vendor_response, prefill: { ...fields, ram: '8 GB' } }; }));
    expect(asked).toBe('SN01');
    expect(answer).toEqual({ serial_number: 'SN01', vendor_system_code: 10, available: true, missing_input: null,
      raw_vendor_response: vendor.raw_vendor_response, prefill: { ...fields, ram: '8 GB' } });
  });
  it('refuses a bad lookup input and a service actor before any adapter runs', async () => {
    const seam = synthetic(async () => { throw new Error('adapter must not run'); });
    for (const input of [{ serial: '', vendor_system_code: 10 }, { serial: 7, vendor_system_code: 10 }, { serial: 'SN01', vendor_system_code: 50 },
      { serial: 'SN01', vendor_system_code: '10' }, { serial: 'SN01', vendor_system_code: undefined }]) {
      await expect(enrichSerial(closedDb, human, input, seam)).rejects.toMatchObject({ name: 'IntakeInputRefusedError', statusCode: 400 });
    }
    await expect(enrichSerial(closedDb, { kind: 'service', service_identity: 'hrms-sync' }, { serial: 'SN01', vendor_system_code: 10 }, seam))
      .rejects.toThrow('ServiceIdentityConfirmRefusedError');
    const denied: IntakeDb = { transaction: (fn) => fn({ assertHumanAccess: async () => { throw new Error('IntakePermissionRefusedError'); } } as never) };
    await expect(enrichSerial(denied, human, { serial: 'SN01', vendor_system_code: 10 }, seam)).rejects.toThrow('IntakePermissionRefusedError');
  });
});

describe('vendor-backed confirmation boundary', () => {
  it('leaves the manual canonical request exactly as it was and carries the vendor tuple whole', () => {
    expect(Object.keys(parseIntakeConfirmation(manual)).sort()).toEqual(Object.keys(manual).sort());
    expect(parseIntakeConfirmation(manual)).not.toHaveProperty('raw_vendor_response');
    expect(parseIntakeConfirmation(vendor)).toMatchObject({ config_source_code: 30, enrichment_status_code: SYNTHETIC_OUTCOME, vendor_system_code: 10,
      raw_vendor_response: vendor.raw_vendor_response, confirmed_fields: { ram: '16 GB' } });
  });
  it.each([
    [{ raw_vendor_response: undefined }], [{ raw_vendor_response: null }], [{ raw_vendor_response: {} }], [{ raw_vendor_response: [1] }],
    [{ raw_vendor_response: 'text' }], [{ raw_vendor_response: { blob: 'x'.repeat(65_536) } }],
    [{ vendor_system_code: null }], [{ vendor_system_code: 50 }], [{ vendor_system_code: '10' }],
    [{ config_source_code: 10 }], [{ enrichment_status_code: 10 }], [{ enrichment_status_code: 0 }], [{ enrichment_status_code: 32768 }],
    [{ enrichment_status_code: 20.5 }], [{ enrichment_status_code: '20' }], [{ enrichment_status_code: null }], [{ source_code: 20 }],
  ])('refuses the partial or forged vendor tuple %j', (change) => {
    expect(() => parseIntakeConfirmation({ ...vendor, ...change })).toThrow('IntakeInputRefusedError');
  });
  it('refuses a vendor tuple without its response, and a response on the manual tuple', () => {
    const { raw_vendor_response: _dropped, ...bare } = vendor;
    expect(() => parseIntakeConfirmation(bare)).toThrow('IntakeInputRefusedError');
    expect(() => parseIntakeConfirmation({ ...manual, raw_vendor_response: vendor.raw_vendor_response })).toThrow('IntakeInputRefusedError');
    for (const body of [null, undefined, [], 'text']) expect(() => parseIntakeConfirmation(body)).toThrow('IntakeInputRefusedError');
  });
  // No write participant exists on these fakes: reaching insertCapture would throw a TypeError, not the asserted refusal.
  const writeDb = (existing: unknown, calls: string[]): IntakeDb => ({ transaction: (fn) => fn({
    lockConfirmation: async () => undefined, findConfirmation: async () => existing, lockAsset: async () => undefined,
    assertHumanAccess: async () => { calls.push('access'); },
    assertCaptureAuthority: async (...args: unknown[]) => { calls.push(`authority ${args.slice(1).join(',')}`); throw new Error('authority reached'); },
  } as never) });
  const withdrawn = [undefined, {}, uncredentialedEnrichment(),
    { 20: { vendor_system_code: 20, credentialed: true, lookup: async () => ({ found: false }) } }] as (EnrichmentSeam | undefined)[];
  it('refuses a new vendor tuple 501 after the access check and before any write unless a credentialed adapter for that vendor is injected', async () => {
    for (const seam of withdrawn) {
      const calls: string[] = [];
      await expect(confirmIntake(writeDb(null, calls), human, vendor, seam)).rejects.toMatchObject({ name: 'NEEDS_LIVE_WIRE: serial enrichment adapter 10', statusCode: 501 });
      expect(calls).toEqual(['access']);
    }
    // Positive control: the credentialed seam passes the gate and hands the supplied outcome code to the database mapping check.
    const calls: string[] = [];
    await expect(confirmIntake(writeDb(null, calls), human, vendor, synthetic(async () => ({ found: false })))).rejects.toThrow('authority reached');
    expect(calls).toEqual(['access', `authority 10,${SYNTHETIC_OUTCOME}`]);
  });
  it('replays a committed vendor confirmation with the adapter withdrawn, and still refuses another person or payload', async () => {
    const receipt = { capture_id: 'stored' };
    const stored = { actor_person_id: human.person_id, payload_matches: true, receipt };
    for (const seam of withdrawn) {
      const calls: string[] = [];
      expect(await confirmIntake(writeDb(stored, calls), human, vendor, seam)).toBe(receipt);
      expect(calls).toEqual(['access']);
    }
    for (const change of [{ payload_matches: false }, { actor_person_id: 'someone-else' }]) {
      await expect(confirmIntake(writeDb({ ...stored, ...change }, []), human, vendor, undefined)).rejects.toThrow('IdempotencyConflictError');
    }
  });
});
