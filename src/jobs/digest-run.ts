import { createDbHandle } from '../db/pool.js';
import { createDigests, DIGEST_FAILED, DIGEST_MONTHLY, DIGEST_WEEKLY } from '../services/digest.js';

// One digest per invocation; no timer is installed here. Render and record only: no digest sender exists (C76 § STOP).
async function main(): Promise<void> {
  const at = process.argv.indexOf('--kind'), kind = at < 0 ? undefined : process.argv[at + 1];
  if (kind !== 'weekly' && kind !== 'monthly') throw new Error('usage: digest-run --kind weekly|monthly');
  // Its own flag, never ITAM_REQUEST_NOTIFICATIONS_ENABLED: enabling request cards must not change what a digest records.
  if (process.env.ITAM_DIGEST_DELIVERY_ENABLED === 'true') throw new Error('ITAM_DIGEST_DELIVERY_ENABLED=true is refused: no digest sender exists, so nothing was rendered or recorded');
  const db = createDbHandle(process.env.DATABASE_URL);
  try {
    const run = await createDigests(db).run(kind === 'weekly' ? DIGEST_WEEKLY : DIGEST_MONTHLY);
    console.log(JSON.stringify(run));
    if (run.outcome_code === DIGEST_FAILED) process.exitCode = 1;
  } finally { await db.end(); }
}
main().catch((error: unknown) => {
  // Message only: pg puts row values in error.detail, which stays out of the log.
  console.error(`Digest run refused (${error instanceof Error ? error.message : 'unknown cause'}); nothing was sent.`); process.exitCode = 1;
});
