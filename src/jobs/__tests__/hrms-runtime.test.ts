import { mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createhrmsRuntime, createhrmsDeadman, hrmsOverlapError, type hrmsClient } from '../hrms-runtime.js';
import { hrms_RAW_FIELDS } from '../../services/hrms-validation.js';

function row() {
  return { ...Object.fromEntries(hrms_RAW_FIELDS.map((field) => [field, ''])),
    employee_id: 'TEST-EMPLOYEE', first_name: 'Synthetic', last_name: '', employee_status: 'Active', date_of_joining: '29-Feb-2024' };
}

function harness(options: { failSql?: string; overlap?: boolean; registered?: boolean; existing?: boolean; vocabularyCount?: number } = {}) {
  const log: string[] = [];
  let connections = 0;
  let discarded: Error | boolean | undefined;
  const client: hrmsClient = {
    async query(sql) {
      log.push(sql);
      if (options.failSql && sql.includes(options.failSql)) throw new Error('synthetic DB failure');
      if (sql.includes('pg_try_advisory_lock')) return { rows: [{ locked: !options.overlap }], rowCount: 1 };
      if (sql.includes('pg_advisory_unlock')) return { rows: [{ unlocked: true }], rowCount: 1 };
      if (sql.includes('FROM code_alias')) return { rows: [{ count: options.vocabularyCount ?? 4 }], rowCount: 1 };
      if (options.existing && sql.includes('SELECT person_id, status')) return { rows: [{ person_id: 'existing', status: 'active', absent_syncs: 0, date_of_exit: null }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
    release(error) { discarded = error; log.push('RELEASE'); },
  };
  const runtime = createhrmsRuntime({ connect: async () => { connections += 1; return client; } }, {
    isRegistered: async () => options.registered ?? true,
    stampSuccess: async () => { log.push('STAMP'); },
  }, { fetchEmployeeMasterSnapshot: async () => { log.push('FETCH'); return [row()]; } });
  return { runtime, log, connections: () => connections, discarded: () => discarded };
}

describe('hrms concrete PostgreSQL runtime', () => {
  it('uses one session, commits employees/identity/audit before stamping, then unlocks and releases', async () => {
    const h = harness();
    const result = await h.runtime.run({ baseline: true });
    expect(result.records_synced).toBe(1);
    expect(h.connections()).toBe(1);
    expect(h.log.filter((sql) => sql.startsWith('BEGIN'))).toHaveLength(1);
    expect(h.log.some((sql) => sql.startsWith('INSERT INTO external_identity'))).toBe(true);
    expect(h.log.some((sql) => sql.startsWith('INSERT INTO audit_event'))).toBe(true);
    expect(h.log.some((sql) => sql.startsWith('INSERT INTO people_movement_event'))).toBe(false);
    expect(h.log.indexOf('COMMIT')).toBeLessThan(h.log.indexOf('STAMP'));
    expect(h.log.slice(-3)).toEqual(['STAMP', 'SELECT pg_advisory_unlock(hashtextextended($1, 0)) AS unlocked', 'RELEASE']);
  });

  it.each(['INSERT INTO people_employee', 'INSERT INTO external_identity', 'INSERT INTO audit_event', 'INSERT INTO sync_state', 'COMMIT'])('rolls back and does not stamp on %s failure', async (failSql) => {
    const h = harness({ failSql });
    await expect(h.runtime.run({ baseline: true })).rejects.toThrow('synthetic DB failure');
    expect(h.log).toContain('ROLLBACK');
    expect(h.log).not.toContain('STAMP');
    expect(h.log.at(-1)).toBe('RELEASE');
  });

  it('refuses overlap without fetching, beginning or releasing another session lock', async () => {
    const h = harness({ overlap: true });
    await expect(h.runtime.run()).rejects.toBeInstanceOf(hrmsOverlapError);
    expect(h.log).toEqual(['SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS locked', 'RELEASE']);
  });

  it('refuses missing independent monitor registration before acquiring lock', async () => {
    const h = harness({ registered: false });
    await expect(h.runtime.run()).rejects.toThrow('missing deadman registration');
    expect(h.log).toEqual(['RELEASE']);
  });

  it('refuses baseline against an existing snapshot before writing', async () => {
    const h = harness({ existing: true });
    await expect(h.runtime.run({ baseline: true })).rejects.toThrow('baseline requires an empty');
    expect(h.log.some((sql) => sql.startsWith('INSERT'))).toBe(false);
    expect(h.log).toContain('ROLLBACK');
  });

  it('requires explicit baseline mode for the first import', async () => {
    const h = harness();
    await expect(h.runtime.run()).rejects.toThrow('requires explicit baseline mode');
    expect(h.log.some((sql) => sql.startsWith('INSERT'))).toBe(false);
    expect(h.log).not.toContain('STAMP');
  });

  it('refuses missing vocabulary before fetch or domain writes', async () => {
    const h = harness({ vocabularyCount: 3 });
    await expect(h.runtime.run()).rejects.toThrow('required vocabulary');
    expect(h.log).not.toContain('FETCH');
    expect(h.log).toContain('ROLLBACK');
  });

  it('discards a session when unlock fails', async () => {
    const h = harness({ failSql: 'pg_advisory_unlock' });
    await expect(h.runtime.run({ baseline: true })).rejects.toThrow('synthetic DB failure');
    expect(h.discarded()).toBe(true);
  });
});

describe('hrms independent deadman files', () => {
  it('requires monitor registration and atomically replaces a plain ISO success stamp', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'itam-deadman-test-'));
    try {
      const deadman = createhrmsDeadman(dir);
      expect(await deadman.isRegistered('hrms-sync')).toBe(false);
      await writeFile(join(dir, 'hrms-sync-monitor-registered'), 'itam-hrms-monitor.timer\n');
      expect(await deadman.isRegistered('hrms-sync')).toBe(true);
      const instant = new Date('2026-09-05T12:00:00.000Z');
      await deadman.stampSuccess('hrms-sync', '/root/state/hrms-sync-last-ok', instant);
      expect(await readFile(join(dir, 'hrms-sync-last-ok'), 'utf8')).toBe('2026-09-05T12:00:00.000Z\n');
      expect((await readdir(dir)).filter((name) => name.endsWith('.tmp'))).toEqual([]);
      await expect(deadman.stampSuccess('other-job', '/root/state/other', instant)).rejects.toThrow('Unexpected');
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
});
