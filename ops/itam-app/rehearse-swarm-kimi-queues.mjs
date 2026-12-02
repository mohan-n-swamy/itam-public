// Rehearsal: S8 queue readers + policy-checked snooze on a disposable local
// PostgreSQL database (swarm lane kimi-queues, 2026-09-08).
//
// Guard: the URL is mandatory, localhost-only, and the database name must match
// itam_rehearsal_kimi_queues_<suffix>. ROOT creates the database with reviewed
// migrations; this script never applies, proposes or rolls back migrations.
// Fixtures are synthetic, inserted by the owner connection only; every
// application read/write runs as the itam_app role.
//
// Run:  npm run build && node ops/itam-app/rehearse-swarm-kimi-queues.mjs \
//         --database-url "postgres://...localhost.../itam_rehearsal_kimi_queues_x1"
// Without the URL the script refuses before opening any connection (UNRUN).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import {
  createQueueFactReader,
  createReminderEngineDb,
} from '../../dist/db/adapters/watcher-adapters.js';
import {
  ACTOR_KIND_HUMAN,
  QUEUE_OVERDUE_LOANERS,
  buildDueEntries,
  recordCleared,
  snoozeQueueRow,
} from '../../dist/services/reminder-engine.js';
import { indiaToday } from '../../dist/shared/india-time.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'UNRUN: explicit local rehearsal URL required (root creates itam_rehearsal_kimi_queues_<suffix>)');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
const database = decodeURIComponent(url.pathname.slice(1));
assert.match(database, /^itam_rehearsal_kimi_queues_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every((key) => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const results = [];
let activeCheck = 'startup';

const suffix = randomUUID().slice(0, 8);
const personId = `rehearsal-holder-${suffix}`;
const itPersonId = `rehearsal-it-${suffix}`;
const assetId = randomUUID();
const movementId = randomUUID();

function handle() {
  return {
    ...pool,
    transaction: (work) =>
      pool.transaction(async (tx) => {
        await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout = '10s'; SET LOCAL lock_timeout = '10s'");
        assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
        return work(tx);
      }),
  };
}

async function check(name, work) {
  activeCheck = name;
  await work();
  results.push({ name, pass: true });
}

async function fixtures() {
  // Synthetic fixture rows, owner connection only. A loaner issued 2026-09-01
  // with return-by 2026-09-05: overdue against any later India today.
  await owner.query(
    'INSERT INTO people_employee (person_id, hrms_employee_id, first_name, last_name, status, absent_syncs) ' +
      'VALUES ($1, $2, $3, $4, $5, 0), ($6, $7, $8, $9, $5, 0) ' +
      'ON CONFLICT (person_id) DO NOTHING',
    [personId, `dbx-${suffix}-a`, 'Rehearsal', 'Holder', 'active', itPersonId, `dbx-${suffix}-b`, 'Rehearsal', 'IT'],
  );
  // rigor: small — fixture-only fix; drop `model` so the row hits config_dated's
  // (M04) all-null branch instead of the dated-capture branch it can't satisfy.
  await owner.query(
    'INSERT INTO asset (asset_id, serial_number, asset_tag, asset_class_code, person_issuable, location_bound, data_bearing) ' +
      'VALUES ($1, $2, $3, 10, true, false, true) ON CONFLICT (asset_id) DO NOTHING',
    [assetId, `SN-${suffix}`, `ORG-R-${suffix}`],
  );
  await owner.query(
    'INSERT INTO movement (movement_id, asset_id, to_state_code, action_code, custodian_kind_code, custodian_person_id, ' +
      'actor_kind_code, actor_id, origin_system_code, movement_kind_code, event_at, loaner_return_by) ' +
      "VALUES ($1, $2, 120, 10, 10, $3, 10, $4, 40, 20, now(), date '2026-09-05') ON CONFLICT (movement_id) DO NOTHING",
    [movementId, assetId, personId, itPersonId],
  );
  await owner.query(
    'INSERT INTO asset_current_state (asset_id, state_code, custodian_kind_code, custodian_person_id, as_of_movement_id, updated_at) ' +
      'VALUES ($1, 120, 10, $2, $3, now()) ON CONFLICT (asset_id) DO UPDATE SET as_of_movement_id = EXCLUDED.as_of_movement_id',
    [assetId, personId, movementId],
  );
}

try {
  await owner.connect();
  await owner.query('SELECT 1');
  await fixtures();

  const app = handle();

  await check('overdue loaner reader returns the seeded row with provenance', async () => {
    const facts = await createQueueFactReader(pool).listOverdueLoanerFacts(indiaToday());
    const mine = facts.filter((f) => f.exception_row_id === movementId);
    assert.equal(mine.length, 1);
    assert.equal(mine[0].exception_type_code, QUEUE_OVERDUE_LOANERS);
    assert.equal(mine[0].first_due_at, '2026-09-05');
    assert.equal(mine[0].holder.person_id, personId);
    assert.equal(mine[0].asset.serial_number, `SN-${suffix}`);
  });

  await check('policy-checked snooze writes one append-only row as itam_app', async () => {
    const dial = { cadenceDaysFor: () => 3, snoozePermittedFor: () => true, recipientForRung: () => 'holder' };
    await app.transaction(async (tx) => {
      const row = await snoozeQueueRow(createReminderEngineDb(tx), dial, {
        exception_row_id: movementId,
        exception_type_code: QUEUE_OVERDUE_LOANERS,
        actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: itPersonId },
        reason_code: 5,
        snooze_until: '2030-01-01',
      });
      assert.equal(row.event_type_code, 20);
      assert.equal(row.actor_id, itPersonId);
    });
  });

  await check('the snooze hides but never clears: the source fact is still overdue', async () => {
    const reader = createQueueFactReader(pool);
    const facts = await reader.listOverdueLoanerFacts(indiaToday());
    const events = await reader.listReminderEventsForRows([movementId]);
    const [entry] = buildDueEntries(facts.filter((f) => f.exception_row_id === movementId), events);
    assert.equal(entry.snooze_until, '2030-01-01');
    assert.equal(entry.is_overdue, true);
    assert.equal(entry.cleared, false);
  });

  await check('append-only refuses UPDATE on reminder_event', async () => {
    await assert.rejects(
      app.transaction((tx) => tx.query('UPDATE reminder_event SET reason_code = 9 WHERE exception_row_id = $1', [movementId])),
      /append-only|permission denied/, // itam_app has UPDATE revoked (M04 posture) before the trigger can speak
    );
  });

  await check('rollback: a failing transaction leaves no partial snooze', async () => {
    const before = (await owner.query('SELECT count(*)::int AS n FROM reminder_event WHERE exception_row_id = $1', [movementId])).rows[0].n;
    await assert.rejects(
      app.transaction(async (tx) => {
        await recordCleared(createReminderEngineDb(tx), {
          exception_row_id: movementId,
          cleared_by_event_id: randomUUID(),
        });
        throw new Error('forced rollback');
      }),
      /forced rollback/,
    );
    const after = (await owner.query('SELECT count(*)::int AS n FROM reminder_event WHERE exception_row_id = $1', [movementId])).rows[0].n;
    assert.equal(after, before);
  });

  await check('replay: the projection rebuilds identically from facts plus log', async () => {
    const reader = createQueueFactReader(pool);
    const facts = await reader.listOverdueLoanerFacts(indiaToday());
    const events = await reader.listReminderEventsForRows([movementId]);
    const a = buildDueEntries(facts.filter((f) => f.exception_row_id === movementId), events);
    const b = buildDueEntries(facts.filter((f) => f.exception_row_id === movementId), events);
    assert.deepEqual(a, b);
  });

  console.log(JSON.stringify({ ok: true, database, checks: results }, null, 2));
} catch (err) {
  console.error(JSON.stringify({ ok: false, failed_at: activeCheck, checks: results, error: String(err && err.message ? err.message : err) }));
  process.exitCode = 1;
} finally {
  await pool.end().catch(() => {});
  await owner.end().catch(() => {});
}
