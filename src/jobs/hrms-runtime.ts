import { readFile, writeFile, rename, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { Queryable } from '../db/pool.js';
import { createhrmsSyncQueries } from '../db/adapters/watcher-adapters.js';
import { createhrmsFeedFetcher } from '../services/hrms-client.js';
import { syncPeopleFeed, type hrmsFeedFetcher } from '../services/hrms-sync.js';
import { converthrmsDates, hrms_RAW_FIELDS, hrms_RAW_MAPPING } from '../services/hrms-validation.js';
import type { DeadmanRegistry, JobRunnerDb } from '../shared/job-runner.js';

export type hrmsClient = Queryable & { release(error?: Error | boolean): void };
export type hrmsPool = { connect(): Promise<hrmsClient> };
export class hrmsOverlapError extends Error {
  constructor() { super('hrms sync already running'); }
}

/** All lock, transaction and adapter calls use one checked-out client. Each run
 * owns its session; overlapping invocations fail instead of queuing old pulls. */
export function createhrmsRuntime(
  pool: hrmsPool,
  deadman: DeadmanRegistry,
  fetcher: hrmsFeedFetcher = createhrmsFeedFetcher(),
) {
  return {
    async run(options: Readonly<{ baseline?: boolean }> = {}) {
      const client = await pool.connect();
      let transactionOpen = false;
      let discardClient = false;
      const queries: Queryable = {
        query: (text, values) => {
          if (!transactionOpen) throw new Error('hrms query outside snapshot transaction');
          return client.query(text, values);
        },
      };
      const lockDb: JobRunnerDb = {
        withAdvisoryLock: async (key, fn) => {
          const lock = await client.query('SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS locked', [key]);
          if (lock.rows[0]?.locked !== true) throw new hrmsOverlapError();
          try { return await fn(); }
          finally {
            try {
              const unlocked = await client.query('SELECT pg_advisory_unlock(hashtextextended($1, 0)) AS unlocked', [key]);
              if (unlocked.rows[0]?.unlocked !== true) throw new Error('hrms lock release failed');
            } catch (error) { discardClient = true; throw error; }
          }
        },
        transaction: async (fn) => {
          if (transactionOpen) throw new Error('hrms nested transaction refused');
          await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
          transactionOpen = true;
          try {
            await client.query('SET LOCAL search_path = itam');
            // No audit row may use an unseeded code. Schema grants/unique indexes
            // are installed with these codes by forward migration M19.
            const vocabulary = await client.query(
              "SELECT count(*)::int AS count FROM code_alias WHERE (vocabulary, code) IN (('action', 100), ('external_system', 10), ('service_identity', 10), ('entity_type', 10))",
            );
            if (vocabulary.rows[0]?.count !== 4) throw new Error('hrms required vocabulary is not installed');
            const result = await fn();
            await client.query('COMMIT');
            return result;
          } catch (error) {
            try { await client.query('ROLLBACK'); }
            catch { discardClient = true; }
            throw error;
          } finally { transactionOpen = false; }
        },
        recordJobItemError: async () => { throw new Error('hrms snapshot must abort on item failure'); },
      };
      try {
        const adapter = createhrmsSyncQueries(queries);
        return await syncPeopleFeed(lockDb, deadman, {
          fetcher: { fetchEmployeeMasterSnapshot: async () => converthrmsDates(await fetcher.fetchEmployeeMasterSnapshot()) },
          queries: {
            ...adapter,
            getAllPreviousRows: async () => {
              const rows = await adapter.getAllPreviousRows();
              if (!options.baseline && rows.length === 0) throw new Error('Initial hrms import requires explicit baseline mode');
              return rows;
            },
          },
          expectedRawFields: hrms_RAW_FIELDS,
          normalize: { rawFieldNameFor: hrms_RAW_MAPPING },
          baseline: options.baseline,
        });
      } finally { client.release(discardClient); }
    },
  };
}

/** Root's independent monitor registration is a prerequisite, not created by
 * the job itself. Atomic rename ensures monitor never reads a partial stamp. */
export function createhrmsDeadman(stateDirectory = '/root/state'): DeadmanRegistry {
  return {
    async isRegistered(jobName) {
      if (jobName !== 'hrms-sync') return false;
      try {
        return (await readFile(`${stateDirectory}/hrms-sync-monitor-registered`, 'utf8')).trim() === 'itam-hrms-monitor.timer';
      } catch { return false; }
    },
    async stampSuccess(jobName, stampPath, at) {
      if (jobName !== 'hrms-sync' || stampPath !== '/root/state/hrms-sync-last-ok') {
        throw new Error('Unexpected hrms success stamp');
      }
      const target = `${stateDirectory}/hrms-sync-last-ok`;
      const temporary = `${target}.${randomUUID()}.tmp`;
      try {
        await writeFile(temporary, `${at.toISOString()}\n`, { mode: 0o600, flag: 'wx' });
        await rename(temporary, target);
      } finally { await unlink(temporary).catch(() => undefined); }
    },
  };
}
