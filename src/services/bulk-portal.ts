import { isBulkApprover } from './bulk-approval.js';
// bulk-portal — the S39 read surface and the two missing pipeline stages
// (parse, validate) over bulk-runner. The job record, stage stamps, retained
// dry runs, confirms, overrides and per-row outcomes are read here; the write
// path stays bulk-runner's, and upload/dry-run/confirm/execute routes remain
// admin-routes'. The blast-radius bar is the published policy dial
// bulk.failure_threshold_percent (N58): while no value is published the bar
// is an explicit unset refusal, never an invented number.
//
// Sources:
//   specs/001-itam-phase1/design/services/bulk-runner.md § Read contract,
//     § Write contract, gates 1-6, N58/N59/N60/N61.
//   migrations/M09-satellites.up.sql — the bulk_job* table shapes.
//   src/services/policy-publication.ts — readPublishedPolicy(tx), the only
//     sanctioned policy read; no fallback on an unset value.

import type { DbHandle, Queryable } from '../db/pool.js';
import { ACCESS_ROLE } from './access-policy.js';
import { readPublishedPolicy } from './policy-publication.js';
import type { BulkPortalReader } from '../db/adapters/bulk-adapters.js';
import type { BulkDriveClass, BulkOperationType, BulkRowStage, BulkStage } from './bulk-runner.js';

export class BulkRefusedError extends Error {
  constructor(name: string, readonly statusCode: 400 | 403 | 404) {
    super(name);
    this.name = name;
  }
}

function refuse(name = 'BulkInputRefusedError', status: 400 | 403 | 404 = 400): never {
  throw new BulkRefusedError(name, status);
}
function hasControl(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 32 || code === 127) return true;
  }
  return false;
}
function text(value: unknown, maximum = 200): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum || hasControl(value)) refuse();
  return value.trim();
}

const BULK_ACTORS: readonly number[] = [ACCESS_ROLE.it, ACCESS_ROLE.sysadmin];

const OPERATIONS: readonly BulkOperationType[] = [
  'Asset intake against a PO',
  'Invoice and document attachment',
  'Reconciliation scan results',
  'Seat assignment for a team',
  'Seat reclaim after a restructure',
  'Budget lines for a quarter',
  'Sponsored non-HR people',
  'Asset transfer between sites',
  'SKU and catalogue definitions',
  'Vendor and contract records',
];
const DRIVE_CLASSES: readonly BulkDriveClass[] = ['reconciliation drive', 'legacy import', 'standing job'];
const STAGES: readonly BulkStage[] = ['upload', 'parse', 'validate', 'dry_run', 'confirm', 'execute', 'result', 'halted'];
const ROW_STAGES: readonly BulkRowStage[] = ['validate', 'dry_run', 'execute'];

type Context = Readonly<{ tx: Queryable; computed_at: string; people_feed_as_of: string }>;

async function read<T>(db: DbHandle, actor: string, work: (ctx: Context) => Promise<T>): Promise<T> {
  text(actor);
  return db.transaction(async (tx: Queryable) => {
    await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const result = await tx.query(
      `SELECT p.status, (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date) AS not_exited,
        (s.status='ok' AND s.last_synced_at <= clock_timestamp()
          AND s.last_synced_at >= clock_timestamp()-interval '24 hours') AS feed_fresh,
        to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS computed_at,
        to_char(s.last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS people_feed_as_of,
        COALESCE((SELECT array_agg(r.role_code) FROM itam.auth_role_member r
          WHERE r.person_id=p.person_id AND r.revoked_at IS NULL),'{}'::smallint[]) AS roles
      FROM itam.people_employee p LEFT JOIN itam.sync_state s ON s.source='hrms.employee_master'
      WHERE p.person_id=$1`,
      [actor],
    );
    const row = result.rows[0];
    if (!row || row.status !== 'active' || !row.not_exited) refuse('BulkAccessRefusedError', 403);
    if (!row.feed_fresh) refuse('BulkPeopleFeedRefusedError', 403);
    if (!(row.roles as number[]).some((role) => BULK_ACTORS.includes(Number(role))) && !await isBulkApprover(tx,actor)) {
      refuse('BulkAccessRefusedError', 403);
    }
    return work({ tx, computed_at: row.computed_at, people_feed_as_of: row.people_feed_as_of });
  });
}

/** The N58 bar: the published value or an explicit unset. Never a default. */
export type BlastRadiusBar = Readonly<
  | { bar_percent: number; status: 'published'; policy_version_id: string }
  | { bar_percent: null; status: 'refused-unset'; reason: string }
>;

export async function readBlastRadiusBar(tx: Queryable): Promise<BlastRadiusBar> {
  const policy = await readPublishedPolicy(tx);
  const value = policy?.values['bulk.failure_threshold_percent'];
  if (policy && typeof value === 'number') {
    return { bar_percent: value, status: 'published', policy_version_id: policy.version_id };
  }
  return {
    bar_percent: null,
    status: 'refused-unset',
    reason:
      'NEEDS_LIVE_WIRE N58: no published bulk.failure_threshold_percent value exists; until the Sysadmin policy publication sets it, no blast-radius bar is shown and none is enforced from an invented constant (bulk-runner.md failure modes).',
  };
}

function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const guarded = /^[=+\-@]/.test(raw) || hasControl(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

const iso = (value: Date): string => value.toISOString();

export type BulkPortalDeps = Readonly<{
  db: DbHandle;
  bindReader: (tx: Queryable) => BulkPortalReader;
}>;

export function createBulkPortal(deps: BulkPortalDeps) {
  async function requireJob(reader: BulkPortalReader, jobId: unknown): Promise<string> {
    const id = text(jobId, 40);
    if (!(await reader.findJob(id))) refuse('BulkNotFoundError', 404);
    return id;
  }

  return {
    async listJobs(input: unknown, actor: string) {
      if (input === null || typeof input !== 'object' || Array.isArray(input)) refuse();
      const q = input as Record<string, unknown>;
      for (const key of Object.keys(q)) {
        if (!['operation_type', 'drive_class', 'stage', 'limit', 'after'].includes(key)) refuse();
      }
      const operation_type = q.operation_type === undefined ? undefined : (text(q.operation_type, 60) as BulkOperationType);
      if (operation_type !== undefined && !OPERATIONS.includes(operation_type)) refuse();
      const drive_class = q.drive_class === undefined ? undefined : (text(q.drive_class, 30) as BulkDriveClass);
      if (drive_class !== undefined && !DRIVE_CLASSES.includes(drive_class)) refuse();
      const stage = q.stage === undefined ? undefined : (text(q.stage, 10) as BulkStage);
      if (stage !== undefined && !STAGES.includes(stage)) refuse();
      let limit = 25;
      if (q.limit !== undefined) {
        const raw = text(q.limit, 3);
        if (!/^[1-9][0-9]{0,2}$/.test(raw) || Number(raw) > 100) refuse();
        limit = Number(raw);
      }
      let after: { created_at: Date; job_id: string } | null = null;
      if (q.after !== undefined) {
        try {
          const decoded: unknown = JSON.parse(Buffer.from(text(q.after, 2048), 'base64url').toString('utf8'));
          if (!Array.isArray(decoded) || decoded.length !== 3 || decoded[0] !== 'bulk') refuse();
          const at = new Date(text(decoded[1], 40));
          if (!Number.isFinite(at.getTime())) refuse();
          after = { created_at: at, job_id: text(decoded[2], 40) };
        } catch (error) {
          if (error instanceof BulkRefusedError) throw error;
          refuse();
        }
      }
      return read(deps.db, actor, async (ctx) => {
        const reader = deps.bindReader(ctx.tx);
        const rows = await reader.listJobs({ operation_type, drive_class, stage, limit: limit + 1, after });
        const visible = rows.slice(0, limit);
        const last = visible.at(-1);
        return {
          jobs: visible.map((entry) => ({
            ...entry.job,
            drive_class: entry.job.drive_class,
            created_at: iso(entry.job.created_at),
            recorded_at: iso(entry.job.recorded_at),
            current_stage: entry.current_stage,
            outcome_counts: entry.outcome_counts,
          })),
          next_cursor:
            rows.length > limit && last
              ? Buffer.from(JSON.stringify(['bulk', iso(last.job.created_at), last.job.job_id])).toString('base64url')
              : null,
          computed_at: ctx.computed_at,
          people_feed_as_of: ctx.people_feed_as_of,
        };
      });
    },

    async jobDetail(jobId: unknown, actor: string) {
      return read(deps.db, actor, async (ctx) => {
        const reader = deps.bindReader(ctx.tx);
        const id = await requireJob(reader, jobId);
        const [stages, parse, dryRuns, confirms, overrides, outcomes, bar] = await Promise.all([
          reader.listStages(id),
          reader.findParse(id),
          reader.listDryRuns(id),
          reader.listConfirms(id),
          reader.listOverrides(id),
          reader.listOutcomes(id),
          readBlastRadiusBar(ctx.tx),
        ]);
        const outcome_counts: Record<string, number> = {};
        for (const row of outcomes) {
          outcome_counts[row.outcome] = (outcome_counts[row.outcome] ?? 0) + 1;
        }
        return {
          job: (await reader.findJob(id))!,
          stages: stages.map((stage) => ({ ...stage, stamped_at: iso(stage.stamped_at), recorded_at: iso(stage.recorded_at) })),
          parse: parse ? { ...parse, recorded_at: iso(parse.recorded_at) } : null,
          dry_runs: dryRuns.map((run) => ({
            ...run,
            scope_as_at: iso(run.scope_as_at),
            computed_at: iso(run.computed_at),
            recorded_at: iso(run.recorded_at),
            blast_radius_share:
              run.addressed_scope_count > 0
                ? { numerator: run.blast_radius_count, denominator: run.addressed_scope_count }
                : null,
          })),
          confirms: confirms.map((row) => ({ ...row, recorded_at: iso(row.recorded_at) })),
          can_approve_override: await isBulkApprover(ctx.tx,actor),
          overrides: overrides.map((row) => ({ ...row, recorded_at: iso(row.recorded_at) })),
          outcome_counts,
          bar,
          computed_at: ctx.computed_at,
          people_feed_as_of: ctx.people_feed_as_of,
        };
      });
    },

    async results(jobId: unknown, input: unknown, actor: string) {
      if (input === null || typeof input !== 'object' || Array.isArray(input)) refuse();
      const q = input as Record<string, unknown>;
      for (const key of Object.keys(q)) {
        if (!['stage'].includes(key)) refuse();
      }
      const stage = q.stage === undefined ? undefined : (text(q.stage, 10) as BulkRowStage);
      if (stage !== undefined && !ROW_STAGES.includes(stage)) refuse();
      return read(deps.db, actor, async (ctx) => {
        const reader = deps.bindReader(ctx.tx);
        const id = await requireJob(reader, jobId);
        const outcomes = await reader.listOutcomes(id, stage);
        return {
          outcomes: outcomes.map((row) => ({ ...row, recorded_at: iso(row.recorded_at) })),
          computed_at: ctx.computed_at,
          people_feed_as_of: ctx.people_feed_as_of,
        };
      });
    },

    /** The stage-7 failures file: rejected/skipped/failed rows with their
     * mandatory reasons, in the upload's own natural-key column. A re-upload
     * of this file is always a new job. */
    async failuresCsv(jobId: unknown, actor: string): Promise<string> {
      return read(deps.db, actor, async (ctx) => {
        const reader = deps.bindReader(ctx.tx);
        const id = await requireJob(reader, jobId);
        const outcomes = (await reader.listOutcomes(id)).filter((row) =>
          ['rejected', 'skipped', 'failed to write'].includes(row.outcome),
        );
        const lines = ['natural_key_value,produced_by_stage,outcome,reason'];
        for (const row of outcomes) {
          lines.push(
            [csvCell(row.natural_key_value), csvCell(row.produced_by_stage), csvCell(row.outcome), csvCell(row.reason)].join(','),
          );
        }
        return lines.join('\n') + '\n';
      });
    },

    async bar(actor: string) {
      return read(deps.db, actor, async (ctx) => ({
        bar: await readBlastRadiusBar(ctx.tx),
        computed_at: ctx.computed_at,
        people_feed_as_of: ctx.people_feed_as_of,
      }));
    },
  };
}

export type BulkPortal = ReturnType<typeof createBulkPortal>;
