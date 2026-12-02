import { describe, expect, it } from 'vitest';
import { exitDeadline, EXIT_DEADLINE_DIAL, SEAT_PROPOSAL_DIAL } from '../exit-recovery.js';
import { POLICY_DAY_COUNT_MAX, POLICY_DIALS, parsePolicyCommand } from '../policy-publication.js';

describe('exit recovery deadline is HR exit date plus published days, or nothing', () => {
  it('adds India calendar days across month, year and leap boundaries', () => {
    expect(exitDeadline('2026-09-15', 7)).toBe('2026-09-22');
    expect(exitDeadline('2026-12-28', 7)).toBe('2027-01-04');
    expect(exitDeadline('2028-02-27', 3)).toBe('2028-03-01');
  });
  it.each([[null, 7], ['2026-09-15', null], ['15/09/2026', 7], ['2026-13-45', 7], [20260915, 7], ['', 7]])('derives no deadline from %j and %j', (date, days) => {
    expect(exitDeadline(date, days)).toBeNull();
  });
  it('derives no deadline, and does not throw, when the sum leaves the Date range', () => {
    expect(exitDeadline('2026-01-01', POLICY_DAY_COUNT_MAX)).toBe('2125-12-08'); // positive control: the largest publishable value still derives
    for (const days of [100_000_000, 2_147_483_647, 1e12]) expect(exitDeadline('2026-01-01', days)).toBeNull();
  });
});
describe('C68 dials are published values with no default', () => {
  it.each([EXIT_DEADLINE_DIAL, SEAT_PROPOSAL_DIAL])('%s is a positive whole number owned by role 70', key => {
    expect(POLICY_DIALS.find(dial => dial.key === key)).toMatchObject({ kind: 'integer', owner_role: 70 });
    const command = (value: unknown) => ({ operation: 'publish', idempotency_key: '11111111-1111-4111-8111-111111111111', expected_version_id: null, effective_on: '2026-09-21', reason: 'Synthetic', changes: { [key]: value } });
    expect(parsePolicyCommand(command(7))).toMatchObject({ changes: { [key]: 7 } });
    expect(parsePolicyCommand(command(null))).toMatchObject({ changes: { [key]: null } });
    expect(parsePolicyCommand(command(POLICY_DAY_COUNT_MAX))).toMatchObject({ changes: { [key]: POLICY_DAY_COUNT_MAX } });
    for (const bad of [0, -1, 1.5, '7', true, POLICY_DAY_COUNT_MAX + 1, 2_147_483_647]) expect(() => parsePolicyCommand(command(bad))).toThrow(/PolicyDialValueRefused/);
  });
});
