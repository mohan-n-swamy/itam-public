import type { Queryable } from '../db/pool.js';
import type { SecurityGateVocabulary, WipeGate } from './security-gate.js';

/** C36: active, exact vocabulary; missing or unknown evidence never means clear. */
export async function loadSecurityGateVocabulary(tx: Queryable): Promise<SecurityGateVocabulary> {
  const { rows } = await tx.query(
    `SELECT vocabulary, code, alias FROM code_alias WHERE active
       AND vocabulary = ANY($1::text[])`, [['bar_event_kind', 'bar_state', 'wipe_event_kind']],
  );
  const resolve = (vocabulary: string, alias: string): number => {
    const matches = rows.filter(row => row.vocabulary === vocabulary && row.alias === alias);
    if (matches.length !== 1) throw new Error(`NEEDS_LIVE_WIRE: security vocabulary ${vocabulary}/${alias}`);
    return Number(matches[0].code);
  };
  const placed = resolve('bar_event_kind', 'Bar placed');
  const lifted = resolve('bar_event_kind', 'Bar lifted');
  const barred = resolve('bar_state', 'Barred');
  const clear = resolve('bar_state', 'Not barred');
  const wipes = new Map<number, WipeGate>([
    [resolve('wipe_event_kind', 'Backup confirmed'), 'backup_confirmed'],
    [resolve('wipe_event_kind', 'Wipe attested'), 'wipe_attested'],
    [resolve('wipe_event_kind', 'Wipe verified'), 'wipe_verified'],
    [resolve('wipe_event_kind', 'ITAD certificate attached'), 'itad_certificate_attached'],
  ]);
  const checkBarCode = (code: number): void => {
    if (code !== placed && code !== lifted) throw new Error(`Unknown bar event ${code}`);
  };
  return {
    isBarPlaced(code) { checkBarCode(code); return code === placed; },
    isBarLifted(code) { checkBarCode(code); return code === lifted; },
    barStateCodeFor: alias => alias === 'barred' ? barred : clear,
    barStateAliasFor(code) {
      if (code === barred) return 'barred';
      if (code === clear) return 'not_barred';
      throw new Error(`Unknown bar state ${code}`);
    },
    wipeGateFor(code) {
      const gate = wipes.get(code);
      if (!gate) throw new Error(`Unknown wipe event ${code}`);
      return gate;
    },
  };
}
