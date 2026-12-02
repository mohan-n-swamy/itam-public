import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';
import { createhrmsRuntime, createhrmsDeadman, hrmsOverlapError } from './hrms-runtime.js';
import { recordQuarantine } from './hrms-quarantine.js';
import { BreakerTrippedError, hrmsShapeError } from '../services/hrms-sync.js';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const baseline = args.length === 1 && args[0] === '--baseline';
  if (args.length !== 0 && !baseline) throw new Error('Usage: hrms-run [--baseline]');
  if (!process.env.DATABASE_URL) throw new Error('Missing ITAM database configuration');
  const secretDir = process.env.ITAM_hrms_SECRET_DIR;
  if (!secretDir) throw new Error('Missing mounted ITAM secret directory');
  for (const [name, filename] of Object.entries({
    ITAM_hrms_CLIENT_ID: 'client_id', ITAM_hrms_CLIENT_SECRET: 'client_secret', ITAM_hrms_DATASET_KEY: 'dataset_key',
  })) {
    const value = (await readFile(join(secretDir, filename), 'utf8')).trim();
    if (!value) throw new Error('Empty ITAM secret file');
    process.env[name] = value;
  }
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 15_000 });
  try {
    const result = await createhrmsRuntime(pool, createhrmsDeadman()).run({ baseline });
    const quarantine = await recordQuarantine(process.env.ITAM_hrms_STATE_DIR ?? '/root/state', result.quarantined, result.feed_rows, result.records_synced, new Date());
    // PII-free per-run summary: counts and field-name reasons only.
    console.log(JSON.stringify({ mode: 'import', baseline, feed_rows: result.feed_rows, records_synced: result.records_synced,
      quarantined: quarantine.quarantined, new_quarantined: quarantine.new_quarantined, quarantine_reasons: quarantine.reasons,
      failed_item_count: result.failed_item_count, stamped_deadman: result.stamped_deadman }));
  } finally { await pool.end(); }
}

main().catch((error: unknown) => {
  // Vendor and PostgreSQL errors may contain credentials or employee values.
  // Shape/breaker messages carry only field names and counts, so they are safe to print.
  console.error(error instanceof hrmsOverlapError ? 'hrms sync already running; overlap refused.' :
    error instanceof hrmsShapeError || error instanceof BreakerTrippedError ? `hrms sync refused: ${error.message}` :
    'hrms sync failed. Check configuration, feed validation, database and success-monitor state.');
  process.exitCode = error instanceof hrmsOverlapError ? 75 : 1;
});
