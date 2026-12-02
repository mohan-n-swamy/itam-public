import { describe, expect, it } from 'vitest';
import { addMoney, assertPaiseColumn, convertMinorToPaise, paise } from '../money.js';
import { indiaDateFromInstant, indiaFyForDate, indiaFyQuarterForDate } from '../india-time.js';
import { runRegisteredJob, type DeadmanRegistry, type JobRunnerDb } from '../job-runner.js';

describe('tier-0 substrate', () => {
  it('keeps money as integer paise and rounds once half up', () => {
    expect(addMoney([paise(100n), paise(200n)])).toEqual({ amount_paise: 300n, currency: 'INR' });
    // C1-2: the number branch's VALUE, not just its refusals. A mutation probe
    // (+1n in the number branch) survived the suite -- nothing asserted this path.
    expect(paise(300)).toEqual({ amount_paise: 300n, currency: 'INR' });
    expect(convertMinorToPaise({
      source_amount_minor: 1n,
      source_minor_units: 0,
      source_currency: 'USD',
      fx_rate: '83.335',
      fx_date: '2026-04-01',
    })).toEqual({ amount_paise: 8334n, currency: 'INR' });
  });

  it('refuses money drift away from INTEGER or BIGINT paise', () => {
    expect(() => assertPaiseColumn('total_paise', 'INTEGER')).not.toThrow();
    expect(() => assertPaiseColumn('total_paise', 'BIGINT')).not.toThrow();
    expect(() => assertPaiseColumn('total_paise', 'NUMERIC')).toThrow('E3 money refusal');
    expect(() => paise(1.5)).toThrow('E3 money refusal');
  });

  it('computes India FY and quarter from Asia/Kolkata dates', () => {
    expect(indiaFyForDate('2026-04-01')).toBe(2026);
    expect(indiaFyForDate('2027-03-31')).toBe(2026);
    expect(indiaFyQuarterForDate('2026-04-01')).toEqual({ fy: 2026, quarter: 1 });
    expect(indiaFyQuarterForDate('2027-03-31')).toEqual({ fy: 2026, quarter: 4 });
    expect(indiaDateFromInstant('2026-03-31T18:29:59.000Z')).toBe('2026-03-31');
    expect(indiaDateFromInstant('2026-03-31T18:30:00.000Z')).toBe('2026-04-01');
  });

  it('uses advisory lock, records per-item errors, and stamps registered deadman success', async () => {
    const events: string[] = [];
    const db: JobRunnerDb = {
      withAdvisoryLock: async <T,>(key: string, fn: () => Promise<T>) => {
        events.push(`lock:${key}`);
        return fn();
      },
      transaction: async <T,>(fn: () => Promise<T>) => {
        events.push('transaction');
        const result = await fn();
        events.push('commit');
        return result;
      },
      recordJobItemError: async (input: { itemKey: string; errorMessage: string }) => {
        events.push(`item-error:${input.itemKey}:${input.errorMessage}`);
      },
    };
    const deadman: DeadmanRegistry = {
      isRegistered: async (jobName: string) => jobName === 'itam-reminder',
      stampSuccess: async (jobName: string, stampPath: string) => {
        events.push(`stamp:${jobName}:${stampPath}`);
      },
    };

    const result = await runRegisteredJob(db, deadman, {
      jobName: 'itam-reminder',
      deadmanStampPath: '/root/state/itam-reminder-last-ok',
      run: async () => [
        { itemKey: 'ok', run: async () => { events.push('item:ok'); } },
        { itemKey: 'bad', run: async () => { throw new Error('poison row'); } },
      ],
    }, new Date('2026-04-01T00:00:00.000Z'));

    expect(result).toEqual({
      jobName: 'itam-reminder',
      item_count: 2,
      failed_item_count: 1,
      stamped_deadman: true,
    });
    expect(events).toEqual([
      'lock:itam-reminder',
      'transaction',
      'item:ok',
      'item-error:bad:poison row',
      'commit',
      'stamp:itam-reminder:/root/state/itam-reminder-last-ok',
    ]);
  });

  it('never stamps when transaction commit fails', async () => {
    let stamped = false;
    const db: JobRunnerDb = {
      withAdvisoryLock: async (_key, fn) => fn(),
      transaction: async (fn) => { await fn(); throw new Error('commit failed'); },
      recordJobItemError: async () => undefined,
    };
    await expect(runRegisteredJob(db, {
      isRegistered: async () => true, stampSuccess: async () => { stamped = true; },
    }, { jobName: 'sync', deadmanStampPath: '/root/state/sync', run: async () => [] })).rejects.toThrow('commit failed');
    expect(stamped).toBe(false);
  });

  it('refuses any scheduled job missing deadman registration', async () => {
    const db: JobRunnerDb = {
      withAdvisoryLock: async (_key, fn) => fn(),
      transaction: async (fn) => fn(),
      recordJobItemError: async () => undefined,
    };
    const deadman: DeadmanRegistry = {
      isRegistered: async () => false,
      stampSuccess: async () => undefined,
    };

    await expect(runRegisteredJob(db, deadman, {
      jobName: 'unregistered',
      deadmanStampPath: '/root/state/unregistered-last-ok',
      run: async () => [],
    })).rejects.toThrow('job-runner refusal: unregistered missing deadman registration');
  });
});
