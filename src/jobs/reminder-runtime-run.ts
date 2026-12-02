import { createDbHandle } from '../db/pool.js';
import { runReminderSweep } from '../services/reminder-runtime.js';

// One sweep per invocation; no timer is installed here. Enqueue only: nothing is sent.
async function main(): Promise<void> {
  if (process.env.ITAM_REQUEST_NOTIFICATIONS_ENABLED !== 'true') { console.log('Reminder runtime disabled'); return; }
  const db = createDbHandle(process.env.DATABASE_URL);
  try { console.log(JSON.stringify(await runReminderSweep(db))); } finally { await db.end(); }
}
main().catch((error: unknown) => {
  // Message only: pg puts row values in error.detail, which stays out of the log.
  console.error(`Reminder sweep refused or rolled back (${error instanceof Error ? error.message : 'unknown cause'}); nothing was enqueued.`); process.exitCode = 1;
});
