import { mkdtemp, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { recordQuarantine } from '../hrms-quarantine.js';

const row = (email: string) => ({ row_index: 1, reason: "missing 'hrms_employee_id'", employee_status: 'Pending', company_email: email, hrms_employee_id: null });

describe('recordQuarantine', () => {
  it('writes a 0600 state file and a PII-free quarantine_new event only for new rows', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dbxq-'));
    const first = await recordQuarantine(dir, [row('a@x.in')], 100, 99, new Date('2026-10-25T00:00:00Z'));
    expect(first).toMatchObject({ quarantined: 1, new_quarantined: 1 });
    expect((await stat(join(dir, 'hrms-quarantine.json'))).mode & 0o777).toBe(0o600);
    const again = await recordQuarantine(dir, [row('a@x.in')], 100, 99, new Date());
    expect(again.new_quarantined).toBe(0);
    await recordQuarantine(dir, [row('a@x.in'), row('b@x.in')], 100, 98, new Date());
    const events = (await readFile(join(dir, 'hrms-events.jsonl'), 'utf8')).trim().split('\n');
    expect(events).toHaveLength(2);
    expect(events.join('')).not.toContain('@x.in');
    expect(JSON.parse(events[1]!)).toMatchObject({ type: 'quarantine_new', new_count: 1, quarantined: 2 });
  });
});
