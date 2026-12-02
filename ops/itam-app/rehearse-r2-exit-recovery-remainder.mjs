// C68 exit deadline, seat reclaim proposals and the remaining reminder families through actual itam_app PostgreSQL.
// No provider is called, no seat is reclaimed and nothing is sent.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createExitRecovery, EXIT_DEADLINE_DIAL, SEAT_PROPOSAL_DIAL } from '../../dist/services/exit-recovery.js';
import { createPolicyPublication, POLICY_DAY_COUNT_MAX } from '../../dist/services/policy-publication.js';
import { runReminderSweep } from '../../dist/services/reminder-runtime.js';
import { indiaDateFromInstant } from '../../dist/shared/india-time.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r2_exit_remainder_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
// SET only: the exit run sets its isolation level first, and PostgreSQL refuses that after any query.
const asApp = tx => tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
const app = { ...pool, query: (sql, params) => pool.transaction(async tx => { await asApp(tx); return tx.query(sql, params); }),
  transaction: work => pool.transaction(async tx => { await asApp(tx); return work(tx); }) };
const service = createExitRecovery(app), policy = createPolicyPublication(app);
const suffix = randomUUID(), admin = `c68-admin-${suffix}`, it = `c68-it-${suffix}`, location = randomUUID();
const results = [];
let activeCheck = 'setup', head = null;
const check = async (name, work) => { activeCheck = name; await work(); results.push({ name, result: 'PASS' }); };
const one = async (sql, params) => (await owner.query(sql, params)).rows[0];
async function publish(changes, reason) {
  head = await policy.execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: head?.version_id ?? null,
    effective_on: indiaDateFromInstant(new Date().toISOString()), changes, reason }, admin);
  return head;
}
async function person() {
  const id = `c68-person-${randomUUID()}`;
  await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,status) VALUES($1,$1,'Synthetic','active')`, [id]);
  return id;
}
const exit = holder => owner.query(`UPDATE people_employee SET status='exited',date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 WHERE person_id=$1`, [holder]);
async function asset(holder, { dataBearing = false, coverage = null } = {}) {
  const id = randomUUID();
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing,warranty_until,applecare_until,insurance_until)
    VALUES($1,$2,10,true,false,$3,$4,$4,$4)`, [id, id, dataBearing, coverage]);
  await app.transaction(async tx => {
    const db = createMovementDb(tx), base = { asset_id: id, actor_kind_code: 10, actor_id: it, origin_system_code: 10, event_at: new Date(), attribute_delta: null };
    await db.applyMovement({ ...base, from_state_code: null, to_state_code: 110, action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: location, movement_kind_code: 30 });
    await db.applyMovement({ ...base, from_state_code: 110, to_state_code: 120, action_code: 10, custodian_kind_code: 10, custodian_person_id: holder, custodian_location_id: null, movement_kind_code: 10 });
  });
  return id;
}
// A seat as the Software lane leaves it: one seat_assigned event and its current projection row.
async function seat(holder, product = `c68-product-${randomUUID()}`, assignedAt = "clock_timestamp()-interval '1 day'") {
  const eventId = randomUUID(), vendorSeat = `seat-${randomUUID()}`;
  await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,vendor_call_outcome,event_at,recorded_at,assignment_source_code)
    VALUES($1,10,$2,$3,$4,10,$5,10,'verified',${assignedAt},${assignedAt},20)`, [eventId, product, holder, vendorSeat, it]);
  await owner.query(`INSERT INTO licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,assignment_source_code,seat_state_code,last_event_id)
    VALUES($1,$2,$3,${assignedAt},20,1320,$4)`, [product, holder, vendorSeat, eventId]);
  return { product, vendorSeat };
}
async function signal(holder, source = 'hrms', kind = 'leaver') {
  const id = randomUUID();
  await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) SELECT $1,$2,$3,
    jsonb_build_object('source',$4::text)||CASE WHEN $4='hrms' AND date_of_exit IS NOT NULL THEN jsonb_build_object('date_of_exit',date_of_exit::text) ELSE '{}'::jsonb END,clock_timestamp()
    FROM people_employee WHERE person_id=$2`, [id, holder, kind, source]);
  await new Promise(resolve => setTimeout(resolve, 5)); // the run's clock is millisecond grain; the signal must predate it
  return id;
}
const counts = () => one(`SELECT (SELECT count(*)::int FROM movement) AS movement,(SELECT count(*)::int FROM audit_event) AS audit,(SELECT count(*)::int FROM licence_seat_event) AS seat_event,
  (SELECT count(*)::int FROM people_event_outcome) AS outcome,(SELECT md5(COALESCE(string_agg(s::text,'|' ORDER BY s.product_id,s.person_id,s.vendor_seat_external_id),'')) FROM licence_seat_current s) AS seat_current`);
const proposals = leaver => owner.query(`SELECT * FROM licence_seat_event WHERE event_kind_code=30 AND leaver_signal_id=$1 ORDER BY product_id`, [leaver]).then(r => r.rows);
// The documented definition of an open proposal: its leaver signal's latest outcome is 10 and it has not expired.
const openProposals = holder => one(`SELECT count(*)::int AS n FROM licence_seat_event q WHERE q.event_kind_code=30 AND q.person_id=$1 AND q.proposal_expires_at>clock_timestamp()
  AND (SELECT o.outcome_code FROM people_event_outcome o WHERE o.event_id::text=q.leaver_signal_id ORDER BY o.recorded_at DESC,o.outcome_row_id DESC LIMIT 1)=10`, [holder]).then(r => r.n);
const directProposal = (row, patch = {}) => {
  // snapshot null = the live sync row's id at microsecond grain, read in SQL (never through a JS Date); extra = further column assignments.
  const v = { actor_kind_code: 20, actor_id: 'hrms-sync', origin: 20, snapshot: null, expires: "statement_timestamp()+interval '1 day'", recorded: 'statement_timestamp()', extra: {},
    key: `people-exit-seat:${row.leaver}:${row.product}:${row.vendorSeat}`, ...row, ...patch };
  const columns = Object.keys(v.extra);
  return app.query(`INSERT INTO itam.licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,leaver_signal_id,snapshot_id,
    proposal_expires_at,idempotency_key,event_at,recorded_at${columns.map(c => `,${c}`).join('')}) VALUES($1,30,$2,$3,$4,$5,$6,$7,$8,
    COALESCE($9,(SELECT 'hrms.employee_master@'||to_char(last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') FROM itam.sync_state WHERE source='hrms.employee_master')),
    ${v.expires},$10,statement_timestamp(),${v.recorded}${columns.map(c => `,${v.extra[c]}`).join('')})`,
  [randomUUID(), v.product, v.holder, v.vendorSeat, v.actor_kind_code, v.actor_id, v.origin, v.leaver, v.snapshot, v.key]);
};

try {
  await owner.connect();
  assert.equal((await one('SELECT count(*)::int n FROM migration WHERE number=60')).n, 1);
  assert.equal((await app.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  for (const [id, role] of [[admin, 70], [it, 10]]) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status) VALUES($1,$1,'Synthetic',$2,'active')`, [id, `${id}@ops.example.org`]);
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [id, role]);
  }
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [location, `C68 rehearsal ${suffix}`, 'Synthetic']);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  head = await one('SELECT version_id,dial_values FROM policy_publication ORDER BY publication_number DESC LIMIT 1') ?? null;

  await check('the guard accepts the 20-key snapshot and refuses one without the C68 keys', async () => {
    const published = await publish({ 'reminder.escalation_hours': 24 }, 'Synthetic cadence for disposable C68 acceptance');
    assert.equal(Object.keys(published.values).length, 21); // C71 added the revocation client list
    assert.equal(published.values[EXIT_DEADLINE_DIAL], null); assert.equal(published.values[SEAT_PROPOSAL_DIAL], null);
    const { [EXIT_DEADLINE_DIAL]: _a, [SEAT_PROPOSAL_DIAL]: _b, ...legacy } = published.values;
    await assert.rejects(() => owner.query(`INSERT INTO policy_publication(version_id,previous_version_id,effective_on,effective_at,published_at,published_by,reason,dial_values,audit_event_id,idempotency_key,request_payload)
      VALUES($1,$2,current_date,clock_timestamp(),clock_timestamp(),$3,'legacy 18-key snapshot',$4::jsonb,$5,$6,'{}'::jsonb)`,
    [randomUUID(), published.version_id, admin, JSON.stringify(legacy), randomUUID(), randomUUID()]), /full known dial snapshot/);
    await assert.rejects(() => publish({ [EXIT_DEADLINE_DIAL]: 0 }, 'zero days is not a deadline'), /PolicyDialValueRefused/);
    // A day count is added to a date: both dials stop at the ceiling the arithmetic supports, in the service and in the database guard.
    for (const key of [EXIT_DEADLINE_DIAL, SEAT_PROPOSAL_DIAL]) await assert.rejects(() => publish({ [key]: POLICY_DAY_COUNT_MAX + 1 }, 'a day count past the date range'), /PolicyDialValueRefused/);
    const ceiling = await publish({ [EXIT_DEADLINE_DIAL]: POLICY_DAY_COUNT_MAX, [SEAT_PROPOSAL_DIAL]: POLICY_DAY_COUNT_MAX }, 'Synthetic ceiling probe'); // positive control: service and guard admit the ceiling itself
    assert.deepEqual([ceiling.values[EXIT_DEADLINE_DIAL], ceiling.values[SEAT_PROPOSAL_DIAL]], [POLICY_DAY_COUNT_MAX, POLICY_DAY_COUNT_MAX]);
    // The guard validates values before order and audit, so a direct insert past the service reaches exactly the day-count refusal.
    const raw = dials => owner.query(`INSERT INTO policy_publication(version_id,previous_version_id,effective_on,effective_at,published_at,published_by,reason,dial_values,audit_event_id,idempotency_key,request_payload)
      VALUES($1,$2,current_date,clock_timestamp(),clock_timestamp(),$3,'direct day-count probe',$4::jsonb,$5,$6,'{}'::jsonb)`, [randomUUID(), ceiling.version_id, admin, JSON.stringify(dials), randomUUID(), randomUUID()]);
    for (const key of [EXIT_DEADLINE_DIAL, SEAT_PROPOSAL_DIAL]) for (const days of [POLICY_DAY_COUNT_MAX + 1, 2147483647])
      await assert.rejects(() => raw({ ...ceiling.values, [key]: days }), /invalid policy day count/);
    await assert.rejects(() => raw({ ...ceiling.values, 'loaner.maximum_days': 2147483648 }), /invalid positive policy integer/); // other integer dials keep the M36 range
    const far = await publish({ [EXIT_DEADLINE_DIAL]: null, [SEAT_PROPOSAL_DIAL]: null }, 'Synthetic withdrawal of the ceiling probe');
    assert.deepEqual([far.values[EXIT_DEADLINE_DIAL], far.values[SEAT_PROPOSAL_DIAL]], [null, null]);
  });

  const holder = await person(), device = await asset(holder), held = await seat(holder); await exit(holder); const leaver = await signal(holder);
  await check('unpublished: dry run names both keys, invents no deadline, proposes no seat and writes nothing', async () => {
    const before = await counts(), result = await service.run({ event_id: leaver });
    assert.deepEqual([result.deadline_status, result.deadline_days, result.seat_proposal_status], ['unavailable', null, 'unavailable']);
    assert.deepEqual(result.missing_policy, [EXIT_DEADLINE_DIAL, SEAT_PROPOSAL_DIAL]);
    assert.equal(result.events[0].outcome, 'verified_exit'); assert.equal(result.events[0].deadline, null);
    assert.deepEqual(result.events[0].seats, [{ product_id: held.product, vendor_seat_external_id: held.vendorSeat, disposition: 'refused_policy_unpublished' }]);
    assert.deepEqual(await counts(), before);
  });
  await check('unpublished expiry refuses only the seat step: the hardware recovery movement still commits', async () => {
    const result = await service.run({ apply: true, event_id: leaver });
    assert.equal(result.events[0].assets[0].disposition, 'recorded'); assert.equal(result.events[0].seats[0].disposition, 'refused_policy_unpublished');
    assert.equal((await one('SELECT state_code FROM asset_current_state WHERE asset_id=$1', [device])).state_code, 180);
    assert.equal((await proposals(leaver)).length, 0);
    const page = await service.listProposals({ requested_by_person_id: it });
    assert.match(page.deadline_unavailable_reason, /exit_recovery\.deadline_days is not published/); assert.match(page.seat_proposal_unavailable_reason, /seat_reclaim\.proposal_expiry_days is not published/);
    const row = page.proposals.find(p => p.event_id === leaver);
    assert.deepEqual([row.deadline, row.assigned_seat_count, row.open_seat_proposal_count], [null, 1, 0]);
  });
  await check('published: the unattended batch picks the waiting seat up once and proposes it as the hrms-sync engine', async () => {
    await publish({ [EXIT_DEADLINE_DIAL]: 7, [SEAT_PROPOSAL_DIAL]: 14 }, 'Synthetic exit deadline and proposal expiry for disposable C68 acceptance');
    const before = await counts(), result = await service.run({ apply: true });
    const entry = result.events.find(e => e.event_id === leaver);
    assert.ok(entry, 'a consumed verified exit with an unproposed seat is selected again'); assert.equal(entry.seats[0].disposition, 'proposed');
    const rows = await proposals(leaver); assert.equal(rows.length, 1);
    const [row] = rows, sync = await one(`SELECT 'hrms.employee_master@'||to_char(last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS id FROM sync_state WHERE source='hrms.employee_master'`);
    assert.deepEqual([row.event_id, row.person_id, row.product_id, row.vendor_seat_external_id, row.actor_kind_code, row.actor_id, row.origin_system_code, row.snapshot_id],
      [entry.seats[0].seat_event_id, holder, held.product, held.vendorSeat, 20, 'hrms-sync', 20, sync.id]);
    assert.equal((await one(`SELECT (proposal_expires_at=event_at+interval '14 days') AS exact FROM licence_seat_event WHERE event_id=$1`, [row.event_id])).exact, true);
    const audit = (await owner.query('SELECT * FROM audit_event WHERE action_code=680 AND entity_id=$1', [row.event_id])).rows;
    assert.deepEqual(audit.map(a => [a.actor_kind_code, a.actor_person_id, a.service_identity_code, a.entity_type_code]), [[20, null, 10, 680]]);
    const after = await counts();
    assert.equal(after.seat_event, before.seat_event + 1); assert.equal(after.movement, before.movement, 'no second recovery movement');
    assert.equal(after.seat_current, before.seat_current, 'a proposal reclaims nothing: the seat projection is byte-identical');
  });
  await check('deadline is the HR exit date plus the published days, in the reader and in the run', async () => {
    const expected = (await one('SELECT (date_of_exit+7)::text AS d FROM people_employee WHERE person_id=$1', [holder])).d;
    const page = await service.listProposals({ requested_by_person_id: it }), row = page.proposals.find(p => p.event_id === leaver);
    assert.deepEqual([page.deadline_status, page.deadline_days, page.deadline_unavailable_reason, row.deadline, row.open_seat_proposal_count], ['published', 7, null, expected, 1]);
    const dry = await service.run({ event_id: leaver });
    assert.equal(dry.events[0].deadline, expected); assert.deepEqual(dry.missing_policy, []); assert.equal(dry.events[0].seats[0].disposition, 'already_proposed');
  });

  const second = await person(), pair = [await seat(second), await seat(second)]; await exit(second); const secondLeaver = await signal(second);
  await check('a concurrent pair proposes each seat once; dry run and replay append nothing', async () => {
    const dryBefore = await counts(), dry = await service.run({ event_id: secondLeaver });
    assert.deepEqual(dry.events[0].seats.map(s => s.disposition), ['would_propose_reclaim', 'would_propose_reclaim']); assert.deepEqual(await counts(), dryBefore);
    await Promise.all([service.run({ apply: true, event_id: secondLeaver }), service.run({ apply: true, event_id: secondLeaver })]);
    assert.deepEqual((await proposals(secondLeaver)).map(r => r.product_id).sort(), pair.map(s => s.product).sort());
    const before = await counts(), replay = await service.run({ apply: true, event_id: secondLeaver });
    assert.deepEqual(replay.events[0].seats.map(s => s.disposition), ['already_proposed', 'already_proposed']); assert.deepEqual(await counts(), before);
  });
  await check('a seat assigned after the leaver signal is left for a human, never proposed', async () => {
    const late = await seat(second, undefined, 'clock_timestamp()');
    const result = await service.run({ apply: true, event_id: secondLeaver });
    assert.equal(result.events[0].seats.find(s => s.product_id === late.product).disposition, 'requires_human_review');
    assert.equal((await proposals(secondLeaver)).length, 2);
    await assert.rejects(() => directProposal({ holder: second, leaver: secondLeaver, ...late }), /SeatReclaimProposalRefused: no verified open hrms leaver signal holds this assigned seat/);
  });

  await check('the database refuses every kind-30 row that is not the engine\'s source-bound proposal', async () => {
    const fourth = await person(), mine = await seat(fourth), spare = await seat(fourth); await exit(fourth); const fourthLeaver = await signal(fourth);
    await owner.query(`INSERT INTO people_event_consumed(event_id,person_id,event_type,leaver_source_code,detected_at,consumed_at) SELECT event_id,person_id,event_type,NULL,detected_at,clock_timestamp() FROM people_movement_event WHERE event_id=$1`, [fourthLeaver]);
    await owner.query('INSERT INTO people_event_outcome(event_id,outcome_code,recorded_at) VALUES($1,10,clock_timestamp())', [fourthLeaver]);
    const row = { holder: fourth, leaver: fourthLeaver, ...mine }, refused = /SeatReclaimProposalRefused/;
    await directProposal(row); // positive control: the exact lawful row commits under itam_app
    assert.equal((await proposals(fourthLeaver)).length, 1);
    const target = { holder: fourth, leaver: fourthLeaver, ...spare };
    await assert.rejects(() => directProposal(target, { actor_kind_code: 10, actor_id: it }), refused);
    await assert.rejects(() => directProposal(target, { origin: 10 }), refused);
    await assert.rejects(() => directProposal(target, { key: `people-exit-seat:${fourthLeaver}:other` }), refused);
    await assert.rejects(() => directProposal(target, { snapshot: ' ' }), refused);
    // The cited snapshot is the live sync row, never a caller's string: a fabricated or stale id is refused.
    await assert.rejects(() => directProposal(target, { snapshot: 'hrms.employee_master@synthetic' }), /no verified open hrms leaver signal/);
    await assert.rejects(() => directProposal(target, { snapshot: 'hrms.employee_master@2026-01-01T00:00:00.000000Z' }), /no verified open hrms leaver signal/);
    assert.equal((await proposals(fourthLeaver))[0].snapshot_id, (await one(`SELECT 'hrms.employee_master@'||to_char(last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS id FROM sync_state WHERE source='hrms.employee_master'`)).id);
    for (const extra of [{ outstanding_steps: "ARRAY['suspend']" }, { pool_position_at_refusal: '1' }, { resulting_pool_position: '1' }, { assignment_source_code: '20' }])
      await assert.rejects(() => directProposal(target, { extra }), refused);
    await assert.rejects(() => directProposal(target, { recorded: "statement_timestamp()+interval '1 second'" }), refused);
    await assert.rejects(() => directProposal(target, { expires: 'statement_timestamp()' }), refused);
    await assert.rejects(() => directProposal({ ...target, leaver: randomUUID() }), /no verified open hrms leaver signal/);
    await assert.rejects(() => directProposal({ ...target, vendorSeat: 'never-assigned' }), /no verified open hrms leaver signal/);
    await assert.rejects(() => directProposal(row), /licence_seat_event_idempotency_ix/); // the lawful row a second time is a duplicate, not a second proposal
    const absent = await person(), absentSeat = await seat(absent); await owner.query("UPDATE people_employee SET status='missing',absent_syncs=2 WHERE person_id=$1", [absent]);
    const absence = await signal(absent, 'absence'); await service.run({ apply: true, event_id: absence });
    await assert.rejects(() => directProposal({ holder: absent, leaver: absence, ...absentSeat }), /no verified open hrms leaver signal/);
    await directProposal(target); // the same seat is still lawful: every refusal above was the named defect, not the fixture
    assert.equal((await proposals(fourthLeaver)).length, 2);
  });
  await check('a lapsed proposal is named, not hidden: the run and the reader report it and nothing re-raises it', async () => {
    const fifth = await person(), lapsing = await seat(fifth), live = await seat(fifth); await exit(fifth); const fifthLeaver = await signal(fifth);
    await service.run({ apply: true, event_id: fifthLeaver }); // positive control: both seats proposed and open
    const openPage = (await service.listProposals({ requested_by_person_id: it, limit: 100 })).proposals.find(p => p.event_id === fifthLeaver);
    assert.deepEqual([openPage.open_seat_proposal_count, openPage.expired_seat_proposal_count], [2, 0]);
    // Proposals are append-only, so a lapsed one is built on a sixth leaver: the lawful row with the shortest legal life, then the clock passes it.
    const sixth = await person(), brief = await seat(sixth); await exit(sixth); const sixthLeaver = await signal(sixth);
    await owner.query(`INSERT INTO people_event_consumed(event_id,person_id,event_type,leaver_source_code,detected_at,consumed_at) SELECT event_id,person_id,event_type,NULL,detected_at,clock_timestamp() FROM people_movement_event WHERE event_id=$1`, [sixthLeaver]);
    await owner.query('INSERT INTO people_event_outcome(event_id,outcome_code,recorded_at) VALUES($1,10,clock_timestamp())', [sixthLeaver]);
    await directProposal({ holder: sixth, leaver: sixthLeaver, ...brief }, { expires: "statement_timestamp()+interval '1 millisecond'" });
    await new Promise(resolve => setTimeout(resolve, 20));
    const before = await counts(), result = await service.run({ apply: true, event_id: sixthLeaver });
    assert.deepEqual(result.events[0].seats.map(s => s.disposition), ['proposal_expired']); assert.ok(result.events[0].seats[0].seat_event_id);
    assert.equal((await counts()).seat_event, before.seat_event, 'a lapsed proposal is not silently re-raised');
    assert.equal((await service.run({ event_id: sixthLeaver })).events[0].seats[0].disposition, 'proposal_expired');
    const lapsed = (await service.listProposals({ requested_by_person_id: it, limit: 100 })).proposals.find(p => p.event_id === sixthLeaver);
    assert.deepEqual([lapsed.assigned_seat_count, lapsed.open_seat_proposal_count, lapsed.expired_seat_proposal_count], [1, 0, 1]);
    assert.ok(lapsing && live);
  });
  await check('a proposal is immutable under the app role and the owner', async () => {
    const [row] = await proposals(leaver);
    await app.query('SELECT 1 FROM itam.licence_seat_event WHERE event_id=$1', [row.event_id]); // positive control: the app role can read it
    for (const sql of ["UPDATE itam.licence_seat_event SET proposal_expires_at=clock_timestamp()+interval '99 days' WHERE event_id=$1", 'DELETE FROM itam.licence_seat_event WHERE event_id=$1']) {
      await assert.rejects(() => app.query(sql, [row.event_id]), /permission denied/);
      await assert.rejects(() => owner.query(sql, [row.event_id]), /append-only/);
    }
  });
  await check('a rejoin closes every open seat proposal through the existing cancellation, with no seat write', async () => {
    assert.equal(await openProposals(second), 2);
    await owner.query("UPDATE people_employee SET status='active',date_of_exit=NULL WHERE person_id=$1", [second]);
    const joiner = await signal(second, 'hrms', 'joiner'), before = await counts();
    const result = await service.run({ apply: true, event_id: joiner });
    assert.equal(result.events[0].outcome, 'cancel_open_proposals');
    assert.equal(await openProposals(second), 0);
    const after = await counts(); assert.equal(after.seat_event, before.seat_event); assert.equal(after.seat_current, before.seat_current);
    assert.ok(!(await service.listProposals({ requested_by_person_id: it })).proposals.some(p => p.event_id === secondLeaver));
    const again = await service.run({ apply: true, event_id: secondLeaver });
    assert.equal(again.events[0].outcome, 'human_proposal_exit_unproven'); assert.deepEqual(again.events[0].seats, []);
  });

  await check('the sweep derives every remaining date family, counts each as unresolved and enqueues none', async () => {
    const keeper = await person(); await asset(keeper, { coverage: '2026-01-31' });
    const wiper = await person(), wipeAsset = await asset(wiper, { dataBearing: true });
    await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: wipeAsset, from_state_code: 120, to_state_code: 190, action_code: 20, custodian_kind_code: 20, custodian_person_id: null,
      custodian_location_id: location, actor_kind_code: 10, actor_id: it, origin_system_code: 10, movement_kind_code: 30, event_at: new Date(), attribute_delta: { evidence_ref: 'synthetic physical return' } }));
    const term = randomUUID();
    await owner.query(`INSERT INTO licence_product_term(product_term_id,product_id,term_start,term_end,renewal_type_code,auto_renew,notice_period_days,seats_contracted,valid_from,event_at,recorded_at)
      VALUES($1,$2,'2025-04-01','2026-03-31',10,true,30,5,clock_timestamp(),clock_timestamp(),clock_timestamp())`, [term, `c68-term-${suffix}`]);
    const before = (await one('SELECT count(*)::int AS n FROM reminder_notification_outbox')).n;
    const future = new Date(Date.now() + 40 * 86_400_000); // past the exit deadline and one cadence past the wipe-pending entry
    const swept = await runReminderSweep(app, future);
    for (const code of [809, 811]) assert.ok(swept.subjects_by_type[code] >= 1, `family ${code} is derived`);
    assert.deepEqual(swept.withheld, []); assert.equal(swept.enqueued, 0);
    assert.ok(swept.unresolved_recipient >= 2, 'no source names who to chase for these families');
    // No exception_queue code is reserved past 812: the coverage and licence-notice families are named by source date and counted, never coded.
    assert.deepEqual(Object.keys(swept.subjects_by_type).filter(code => Number(code) > 812), []);
    assert.deepEqual(swept.uncoded_date_families.map(f => f.source_date), ['asset.applecare_until', 'asset.insurance_until', 'asset.warranty_until', 'licence_product_term.term_end-notice_period_days']);
    for (const family of swept.uncoded_date_families) { assert.ok(family.subjects >= 1 && family.lapsed >= 1, `${family.source_date} is derived and lapsed`); assert.match(family.missing, /reserved exception_queue code/); }
    assert.equal((await one("SELECT count(*)::int AS n FROM code_alias WHERE vocabulary='exception_queue' AND code>812")).n, 0, 'M60 mints no queue code');
    assert.equal((await one('SELECT count(*)::int AS n FROM reminder_notification_outbox')).n, before);
    const today = await runReminderSweep(app, new Date());
    assert.ok(today.not_yet_due >= 1, 'the exit deadline is seven days after an exit dated yesterday: not yet due today');
  });
  await check('an unpublished deadline withholds pending retrieval by key and counts the waiting assets', async () => {
    await publish({ [EXIT_DEADLINE_DIAL]: null }, 'Synthetic withdrawal of the exit deadline');
    const swept = await runReminderSweep(app, new Date(Date.now() + 40 * 86_400_000));
    assert.equal(swept.subjects_by_type[809], undefined);
    assert.equal(swept.withheld.length, 1); assert.deepEqual([swept.withheld[0].exception_type_code, swept.withheld[0].missing_policy], [809, EXIT_DEADLINE_DIAL]);
    assert.ok(swept.withheld[0].subjects >= 1);
    assert.equal((await service.run({ event_id: leaver })).events[0].deadline, null);
  });
  await check('the outbox admits the two coded families in their lawful shape only and no unreserved code', async () => {
    const insert = (code, assetId) => app.query(`INSERT INTO itam.reminder_notification_outbox(exception_row_id,exception_type_code,rung,reminder_day,first_due_at,pending_since,recipient_person_id,request_id,asset_id,policy_version_id,escalation_hours)
      VALUES($1,$2,1,current_date,clock_timestamp(),clock_timestamp(),$3,NULL,$4,$5,24)`, [randomUUID(), code, it, assetId, head.version_id]);
    await insert(809, device); await insert(811, device); // positive controls
    await assert.rejects(() => insert(809, null), /reminder_outbox_asset/);
    await assert.rejects(() => insert(811, null), /reminder_outbox_asset/);
    for (const code of [812, 813, 816]) await assert.rejects(() => insert(code, null), /reminder_outbox_type/);
    assert.equal((await one('SELECT count(*)::int AS n FROM reminder_notification_attempt a JOIN reminder_notification_outbox o USING(notification_id) WHERE o.exception_type_code IN (809,811)')).n, 0, 'nothing is sent or attempted');
  });
  console.log(JSON.stringify({ result: 'PASS', checks: results.length, results }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ result: 'FAIL', stage: activeCheck, checks: results.length, error: error.message, code: error.code }, null, 2));
  process.exitCode = 1;
} finally { await owner.end(); await pool.end(); }
