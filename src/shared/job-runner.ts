export type JobRunnerDb = Readonly<{
  withAdvisoryLock<T>(lockKey: string, fn: () => Promise<T>): Promise<T>;
  transaction<T>(fn: () => Promise<T>): Promise<T>;
  recordJobItemError(input: JobItemError): Promise<void>;
}>;

export type DeadmanRegistry = Readonly<{
  isRegistered(jobName: string): Promise<boolean>;
  stampSuccess(jobName: string, stampPath: string, at: Date): Promise<void>;
}>;

export type RegisteredJob = Readonly<{
  jobName: string;
  deadmanStampPath: `/root/state/${string}`;
  failureMode?: 'abort';
  run: () => Promise<readonly JobItemResult[]>;
}>;

export type JobItemResult = Readonly<{
  itemKey: string;
  run: () => Promise<void>;
}>;

export type JobItemError = Readonly<{
  jobName: string;
  itemKey: string;
  errorMessage: string;
}>;

export type JobRunResult = Readonly<{
  jobName: string;
  item_count: number;
  failed_item_count: number;
  stamped_deadman: true;
}>;

export async function runRegisteredJob(
  db: JobRunnerDb,
  deadman: DeadmanRegistry,
  job: RegisteredJob,
  now: Date = new Date(),
): Promise<JobRunResult> {
  if (!(await deadman.isRegistered(job.jobName))) {
    throw new Error(`job-runner refusal: ${job.jobName} missing deadman registration`);
  }

  return db.withAdvisoryLock(job.jobName, async () => {
    const result = await db.transaction(async () => {
      const items = await job.run();
      let failed = 0;

      for (const item of items) {
        try {
          await item.run();
        } catch (error) {
          if (job.failureMode === 'abort') throw error;
          failed += 1;
          await db.recordJobItemError({
            jobName: job.jobName,
            itemKey: item.itemKey,
            errorMessage: error instanceof Error ? error.message : String(error),
          });
        }
      }

      return {
        jobName: job.jobName,
        item_count: items.length,
        failed_item_count: failed,
        stamped_deadman: true as const,
      };
    });
    await deadman.stampSuccess(job.jobName, job.deadmanStampPath, now);
    return result;
  });
}
