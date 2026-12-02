import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createDbHandle } from '../db/pool.js';
import { createhrmsFeedFetcher } from '../services/hrms-client.js';
import { validatehrmsSnapshot } from '../services/hrms-validation.js';

/** Deliberately read-only entrypoint. There is no import/enable flag. */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const baseline = args.length === 1 && args[0] === '--baseline';
  if (args.length !== 0 && !baseline) throw new Error('Usage: hrms-validate [--baseline]');
  const secretDir = process.env.ITAM_hrms_SECRET_DIR;
  if (secretDir) {
    for (const [name, file] of Object.entries({
      ITAM_hrms_CLIENT_ID: 'client_id', ITAM_hrms_CLIENT_SECRET: 'client_secret',
      ITAM_hrms_DATASET_KEY: 'dataset_key',
    })) process.env[name] = readFileSync(join(secretDir, file), 'utf8').trim();
  }
  const db = createDbHandle(process.env.DATABASE_URL);
  try {
    const rows = await createhrmsFeedFetcher().fetchEmployeeMasterSnapshot();
    const summary = await db.transaction(async (tx) => {
      await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
      return validatehrmsSnapshot(tx, rows, baseline);
    });
    console.log(JSON.stringify(summary));
  } finally { await db.end(); }
}

main().catch(() => {
  // Vendor responses and pg errors may contain employee values: never log them.
  console.error('hrms validation failed; no import attempted. Check configuration, feed shape and ITAM database access.');
  process.exitCode = 1;
});
