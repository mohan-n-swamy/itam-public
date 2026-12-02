import { appendFile, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { QuarantinedRow } from '../services/hrms-sync.js';

/** Root-only state written after each successful hrms import (Mohan, 2026-10-25).
 *  - hrms-quarantine.json: the current quarantine set, WITH PII (emails), mode 0600.
 *  - hrms-events.jsonl: append-only, PII-free events; `quarantine_new` when a row
 *    appears that was not quarantined on the previous run. The host alert hook reads it. */
export type QuarantineSummary = Readonly<{ quarantined: number; new_quarantined: number; reasons: Record<string, number> }>;

const keyOf = (row: QuarantinedRow) => `${row.company_email ?? ''}|${row.hrms_employee_id ?? ''}|${row.reason}`;

export async function recordQuarantine(stateDirectory: string, rows: readonly QuarantinedRow[], feedRows: number, synced: number, at: Date): Promise<QuarantineSummary> {
  const file = `${stateDirectory}/hrms-quarantine.json`;
  let previousKeys = new Set<string>();
  try {
    const previous = JSON.parse(await readFile(file, 'utf8')) as { rows?: QuarantinedRow[] };
    previousKeys = new Set((previous.rows ?? []).map(keyOf));
  } catch { /* first run or unreadable: every row counts as new */ }
  const fresh = rows.filter((row) => !previousKeys.has(keyOf(row)));
  const reasons: Record<string, number> = {};
  for (const row of rows) reasons[row.reason] = (reasons[row.reason] ?? 0) + 1;

  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify({ updated_at: at.toISOString(), feed_rows: feedRows, synced, rows }, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
  await rename(temporary, file);
  if (fresh.length > 0) {
    const event = { type: 'quarantine_new', at: at.toISOString(), new_count: fresh.length, quarantined: rows.length, feed_rows: feedRows,
      statuses: fresh.reduce<Record<string, number>>((acc, row) => { const k = row.employee_status ?? 'unknown'; acc[k] = (acc[k] ?? 0) + 1; return acc; }, {}),
      reasons, details_file: file };
    await appendFile(`${stateDirectory}/hrms-events.jsonl`, JSON.stringify(event) + '\n', { mode: 0o600 });
  }
  return { quarantined: rows.length, new_quarantined: fresh.length, reasons };
}
