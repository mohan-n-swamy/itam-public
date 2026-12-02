import { describe, expect, it } from 'vitest';
import { parsePolicyCommand, policyDiff, POLICY_DIALS } from '../policy-publication.js';
const id = '11111111-1111-4111-8111-111111111111';
const command = { operation: 'publish', idempotency_key: id, expected_version_id: null,
  effective_on: '2026-09-07', changes: { 'queue.width_threshold': 10 }, reason: 'Authorized policy input' };
describe('policy publication boundary', () => {
  it('exposes N17 as an unsettable positive integer owned by the staleness-policy role', () => {
    const key = 'people_feed.maximum_snapshot_age_seconds';
    expect(POLICY_DIALS.find(d => d.key === key)).toMatchObject({ owner_role: 70, kind: 'integer' });
    for (const seconds of [86400, null]) expect(parsePolicyCommand({ ...command, changes: { [key]: seconds } }))
      .toMatchObject({ changes: { [key]: seconds } });
    for (const seconds of [0, -1, 86400.5, '86400']) expect(() => parsePolicyCommand({ ...command, changes: { [key]: seconds } })).toThrow();
    expect(policyDiff({}, { [key]: null })).toEqual({});
  });

  it('preserves exact typed changes and rejects forged authority and undecided methodology', () => {
    expect(parsePolicyCommand(command)).toEqual(command);
    for (const changed of [
      { ...command, actor: 'sysadmin' }, { ...command, effective_on: '2026-02-30' },
      { ...command, changes: { 'spend.threshold': 100 } },
      { ...command, changes: { 'queue.width_threshold': '10' } },
      { ...command, changes: { 'queue.width_threshold': 0 } },
      { ...command, changes: { 'reconciliation.minimum_coverage_percent': 100.1 } },
      { ...command, changes: { 'depreciation.partial_year_attribution': 'monthly' } },
      { ...command, changes: { 'depreciation.method': 'straight line' } },
      { ...command, changes: { 'tco.include_gst': 1 } },
    ]) expect(() => parsePolicyCommand(changed)).toThrow();
    expect(parsePolicyCommand({ ...command, changes: { 'depreciation.salvage_percent': 0, 'tco.include_gst': null } }).operation).toBe('publish');
    expect(() => parsePolicyCommand({ ...command, changes: { 'tco.include_gst': false } })).toThrow('PolicyMethodologyUnavailable');
  });
  it('revert carries an exact prior version and selected keys, never an editable old value', () => {
    const { changes: _changes, ...common } = command;
    const revert = { ...common, operation: 'revert', expected_version_id: id, source_version_id: id, keys: ['queue.width_threshold'] };
    expect(parsePolicyCommand(revert)).toEqual(revert);
    expect(() => parsePolicyCommand({ ...revert, keys: ['queue.width_threshold', 'queue.width_threshold'] })).toThrow();
    expect(() => parsePolicyCommand({ ...revert, changes: {} })).toThrow();
  });
  it('history compares real values without manufacturing a change for an unset dial', () => {
    expect(policyDiff({}, { 'queue.width_threshold': null })).toEqual({});
    expect(policyDiff({ 'queue.width_threshold': 10 }, { 'queue.width_threshold': 12 })).toEqual({ 'queue.width_threshold': { before: 10, after: 12 } });
  });
});
