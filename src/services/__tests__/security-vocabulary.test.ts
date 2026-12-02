import { expect, it } from 'vitest';
import { loadSecurityGateVocabulary } from '../security-vocabulary.js';

it('resolves active exact meanings and refuses missing, ambiguous or unknown evidence', async () => {
  const rows = [
    ['bar_event_kind', 10, 'Bar placed'], ['bar_event_kind', 20, 'Bar lifted'],
    ['bar_state', 10, 'Barred'], ['bar_state', 20, 'Not barred'],
    ['wipe_event_kind', 10, 'Backup confirmed'], ['wipe_event_kind', 20, 'Wipe attested'],
    ['wipe_event_kind', 30, 'Wipe verified'], ['wipe_event_kind', 40, 'ITAD certificate attached'],
  ].map(([vocabulary, code, alias]) => ({ vocabulary, code, alias }));
  const tx = { query: async () => ({ rows, rowCount: rows.length }) };
  const vocabulary = await loadSecurityGateVocabulary(tx);
  expect(vocabulary.isBarPlaced(10)).toBe(true);
  expect(vocabulary.isBarPlaced(20)).toBe(false);
  expect(vocabulary.isBarLifted(20)).toBe(true);
  expect(vocabulary.barStateAliasFor(vocabulary.barStateCodeFor('not_barred'))).toBe('not_barred');
  expect(vocabulary.wipeGateFor(30)).toBe('wipe_verified');
  expect(() => vocabulary.isBarPlaced(90)).toThrow('Unknown bar');
  expect(() => vocabulary.isBarLifted(90)).toThrow('Unknown bar');
  expect(() => vocabulary.barStateAliasFor(90)).toThrow('Unknown bar state');
  expect(() => vocabulary.wipeGateFor(90)).toThrow('Unknown wipe');
  rows.push(rows[0]);
  await expect(loadSecurityGateVocabulary(tx)).rejects.toThrow('NEEDS_LIVE_WIRE');
  rows.pop(); rows.pop();
  await expect(loadSecurityGateVocabulary(tx)).rejects.toThrow('NEEDS_LIVE_WIRE');
});
