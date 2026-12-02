import { createDbHandle } from '../db/pool.js';
import { OpsAlertReadError, OpsAlertRefusedError, resolveAlertConfig, runOpsAlert } from './ops-alert-runtime.js';

// One read-only pass per invocation; no timer is installed here. Always exactly one JSON line, so any
// host supervisor or journal can act on it. Exit 0 only when every count is healthy.
async function main(): Promise<void> {
  if (process.argv.length > 2) throw new Error('Use ops-alert-run with no arguments');
  // Configuration, then the database: a refused configuration opens nothing.
  const config = resolveAlertConfig(process.env);
  const db = createDbHandle(process.env.DATABASE_URL);
  const report = await runOpsAlert(db, config, fetch);
  console.log(JSON.stringify(report));
  if (!report.healthy) process.exitCode = 1; // a failed post only happens on an unhealthy pass
  await db.end();
}
main().catch((error: unknown) => {
  // Message only: pg puts row values in error.detail, which stays out of the log. A failed read adds its reason code and whether the destination heard.
  const read = error instanceof OpsAlertReadError ? error : null;
  const line = JSON.stringify({ healthy: false, reasons: [read?.reason ?? 'ops_alert_refused'], missing_input: error instanceof OpsAlertRefusedError ? error.missing_input : null,
    message: error instanceof Error ? error.message : 'unknown cause', ...(read ? { delivery: read.delivery } : {}) });
  // exit, not exitCode: a connection that hangs would hold the process open past the line, and pool.end() would wait on it.
  process.stdout.write(`${line}\n`, () => process.exit(1));
});
