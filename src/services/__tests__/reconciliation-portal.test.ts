import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseReconciliationCommand } from '../reconciliation-portal.js';

const scan = () => ({ operation: 'scan', idempotency_key: randomUUID(), reason: 'Physical walk observation',
  cycle_id: randomUUID(), location_id: randomUUID(), serial_number: 'sn-1234', custodian_person_id: null,
  observed_at: '2026-09-07T13:00:00+05:30', physically_present: true, custodian_checked: true });
describe('reconciliation command boundary', () => {
  it('preserves an explicit empty holder and normalises serial/time', () => {
    expect(parseReconciliationCommand(scan())).toMatchObject({ serial_number: 'SN1234', custodian_person_id: null,
      observed_at: '2026-09-07T07:30:00.000Z', physically_present: true, custodian_checked: true });
  });
  it.each([{ actor_id: 'forged' }, { movement_kind_code: 10 }, { physically_present: false }, { custodian_checked: false },
    { serial_number: '---' }, { observed_at: '2026-02-30T13:00:00Z' }, { reason: '' }])('refuses unsupported assertions %j', extra => {
    expect(() => parseReconciliationCommand({ ...scan(), ...extra })).toThrow();
  });
  it('requires a selected unique real population, scanner roster and ordered window', () => {
    const asset = randomUUID();
    const open = { operation: 'open', idempotency_key: randomUUID(), reason: 'A named actual office walk',
      site_ids: [randomUUID()], asset_ids: [asset], scanner_person_ids: ['actual-hr-person-id'],
      window_start: '2026-09-07T00:00:00Z', window_end: '2026-09-08T00:00:00Z' };
    expect(parseReconciliationCommand(open)).toMatchObject({ asset_ids: [asset] });
    for (const extra of [{ asset_ids: [] }, { asset_ids: [asset, asset] }, { scanner_person_ids: [] }, { window_end: open.window_start }]) {
      expect(() => parseReconciliationCommand({ ...open, ...extra })).toThrow();
    }
  });
  it('does not offer arbitrary discrepancy closure or a Missing state update', () => {
    expect(() => parseReconciliationCommand({ operation: 'close_missing', idempotency_key: randomUUID(), reason: 'found' })).toThrow();
    expect(() => parseReconciliationCommand({ operation: 'resolve', idempotency_key: randomUUID(), reason: 'corrected',
      cycle_id: randomUUID(), discrepancy_event_id: randomUUID(), movement_id: null })).toThrow();
  });
});
