import { createHash } from 'node:crypto';
import type { Queryable } from '../pool.js';
import type { RawPayloadStore } from '../../services/notification.js';

/** C64: one store per inbound request. The body hash is kept, never the body.
 * Only signature-verified traffic is stored: the route is public, so an unverified
 * request must cost no connection and no row in a table nobody can delete from.
 * hasSeenEventId claims the event id atomically (partial unique index), so two
 * concurrent deliveries of one Slack event forward at most once. */
export function createSlackInteractionStore(db: Queryable, rawBody: string): RawPayloadStore & { repeated(): boolean; recorded(): boolean } {
  const hash = createHash('sha256').update(rawBody, 'utf8').digest('hex');
  let claimed: string | null = null, repeat: string | null = null, wrote = false;
  return {
    repeated: () => repeat !== null,
    recorded: () => wrote,
    async hasSeenEventId(event_id) {
      const first = await db.query(`INSERT INTO itam.slack_interaction_receipt(event_id,body_sha256,verified,duplicate) VALUES($1,$2,true,false)
        ON CONFLICT(event_id) WHERE verified AND NOT duplicate DO NOTHING RETURNING receipt_id`, [event_id, hash]);
      if (first.rows.length) { claimed = event_id; wrote = true; return false; }
      repeat = event_id; return true;
    },
    async recordRawPayload(event_id, _rawBody, verified) {
      if (!verified || event_id === claimed) return;
      await db.query('INSERT INTO itam.slack_interaction_receipt(event_id,body_sha256,verified,duplicate) VALUES($1,$2,true,$3)',
        [event_id, hash, event_id === repeat]);
      wrote = true;
    },
  };
}
