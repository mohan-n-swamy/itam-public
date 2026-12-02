// Disposable PostgreSQL only: C70 watched location source import under itam_app. Every sheet row here is synthetic.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createLocationSourceImport } from '../../dist/services/location-source-import.js';
// Measured, not asserted by constant: every HTTP client entry point refuses and is counted. pg's own socket is not HTTP.
const outbound = [];
const refuseOutbound = kind => (...args) => { outbound.push(`${kind} ${String(args[0]?.href ?? args[0])}`); throw new Error('OutboundCallRefused'); };
globalThis.fetch = async (...args) => refuseOutbound('fetch')(...args);
for (const [name, client] of [['http', http], ['https', https]]) { client.request = refuseOutbound(`${name}.request`); client.get = refuseOutbound(`${name}.get`); }
syncBuiltinESMExports();
const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r2_location_source_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const db = { ...pool, transaction: work => pool.transaction(async q => {
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
 assert.equal((await q.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
 return work(q);
}) };
const loader = createLocationSourceImport(db), ServiceHub = 'occ_master_sheet';
const key = randomUUID().slice(0, 8), operator = `loc-it-${key}`, other = `loc-other-${key}`;
const site = label => `ServiceHub Synthetic ${label} ${key}`;
const file = rows => new TextEncoder().encode(['ServiceHub ID,Name,City,Rent,Status', ...rows.map(r => r.join(','))].join('\n'));
const load = (bytes, actor = operator, source = ServiceHub, name = 'synthetic-occ.csv') => loader.importFile({ source, file_name: name, bytes }, actor);
const first = file([[`S1-${key}`, site('Alpha'), 'Bangalore', '100', 'Live'], [`S2-${key}`, site('Beta'), 'Hyderabad', '', 'Live'],
 [`S3-${key}`, site('Gamma'), 'Noida', '', 'Live'], [`S4-${key}`, site('Delta'), 'Mumbai', '', 'Live'],
 [`S5-${key}`, site('Epsilon'), 'Pune', '', 'Closed'], [`S6-${key}`, site('Zeta'), 'Bangalore', '', 'Live']]);
const second = file([[`S1-${key}`, site('Alpha Renamed'), 'Bangalore', '100', 'Live'], [`S2-${key}`, site('Beta'), 'Secunderabad', '', 'Live'],
 [`S3-${key}`, site('Gamma'), 'Noida', '', 'Closed'], [`S4-${key}`, site('Delta'), 'Mumbai', '', 'live']]);
// The second file again with one uninterpreted cell changed (so it is a new snapshot), optionally with Zeta back under a new name.
const later = (rent, zeta = []) => file([[`S1-${key}`, site('Alpha Renamed'), 'Bangalore', rent, 'Live'], [`S2-${key}`, site('Beta'), 'Secunderabad', '', 'Live'],
 [`S3-${key}`, site('Gamma'), 'Noida', '', 'Closed'], [`S4-${key}`, site('Delta'), 'Mumbai', '', 'live'], ...zeta]);
const stored = async id => (await one('SELECT count(*)::int n FROM location_source_proposal WHERE snapshot_id=$1', [id])).n;
const results = []; let current = 'setup';
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
const one = async (sql, args = []) => (await owner.query(sql, args)).rows[0];
const counts = () => one(`SELECT (SELECT count(*)::int FROM location_source_snapshot) snapshots,(SELECT count(*)::int FROM location_source_row) source_rows,
 (SELECT count(*)::int FROM location_source_proposal) proposals,(SELECT count(*)::int FROM audit_event) audits,
 (SELECT count(*)::int FROM asset_location) locations,(SELECT count(*)::int FROM location_governance_event) governance,
 (SELECT md5(string_agg(location_id::text||name||city||active::text,'|' ORDER BY location_id)) FROM asset_location) master_digest`);
const state = source => one('SELECT status,error,records_synced,last_synced_at IS NOT NULL AS stamped FROM sync_state WHERE source=$1', [source]);
try {
 await owner.connect();
 assert.equal((await one('SELECT count(*)::int n FROM migration WHERE number=62')).n, 1, 'Real M62 required');
 for (const id of [operator, other]) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
  VALUES($1,$1,'Synthetic',$2,'active','Bengaluru')`, [id, `${id}@example.invalid`]);
 await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [operator]);
 await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
  ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
 const master = {};
 for (const [label, city] of [['Alpha', 'Bangalore'], ['Beta', 'Hyderabad'], ['Gamma', 'Noida'], ['Zeta', 'Bangalore']])
  master[label] = (await one('INSERT INTO asset_location(name,city) VALUES($1,$2) RETURNING location_id', [site(label), city])).location_id;
 const original = await counts();
 let one_, two, five;
 await check('outbound instrument counts and refuses every HTTP client entry point', async () => {
  await assert.rejects(fetch('https://sheets.example.invalid/'), /OutboundCallRefused/);
  assert.throws(() => https.request('https://sheets.example.invalid/'), /OutboundCallRefused/);
  assert.throws(() => http.get('http://sheets.example.invalid/'), /OutboundCallRefused/);
  assert.equal(outbound.length, 3); outbound.length = 0;
 });
 await check('both watched sources are registered with no run: red from registration', async () => {
  for (const source of [ServiceHub, 'facilities_register']) assert.deepEqual(await state(source), { status: null, error: null, records_synced: null, stamped: false });
 });
 await check('concurrent first load is one snapshot: name links, one new-site proposal, human audit, fresh sync_state', async () => {
  const [a, b] = await Promise.all([load(first), load(first)]);
  assert.equal(a.snapshot_id, b.snapshot_id); assert.deepEqual([a.replay, b.replay].sort(), [false, true]); one_ = a;
  assert.equal(a.row_count, 6); assert.equal(a.linked, 4); assert.equal(a.previous_snapshot_id, null);
  assert.deepEqual(a.proposals, { 6910: 1, 6920: 0, 6930: 0, 6940: 0, 6950: 0, 6960: 0 });
  const after = await counts();
  assert.equal(after.snapshots, original.snapshots + 1); assert.equal(after.source_rows, original.source_rows + 6);
  assert.equal(after.proposals, original.proposals + 1); assert.equal(after.audits, original.audits + 1);
  const audit = await one(`SELECT e.actor_person_id,e.service_identity_code,e.action_code,e.entity_type_code FROM audit_event e
   JOIN location_source_snapshot s ON s.audit_event_id=e.event_id WHERE s.snapshot_id=$1`, [a.snapshot_id]);
  assert.deepEqual(audit, { actor_person_id: operator, service_identity_code: null, action_code: 690, entity_type_code: 690 });
  assert.deepEqual(await state(ServiceHub), { status: 'ok', error: null, records_synced: 6, stamped: true });
  const kept = await one("SELECT raw->>'rent' AS rent,location_id FROM location_source_row WHERE snapshot_id=$1 AND natural_id=$2", [a.snapshot_id, `S1-${key}`]);
  assert.deepEqual(kept, { rent: '100', location_id: master.Alpha });
  // The never-seen Closed site is staged but is neither linked nor proposed.
  assert.equal((await one('SELECT location_id FROM location_source_row WHERE snapshot_id=$1 AND natural_id=$2', [a.snapshot_id, `S5-${key}`])).location_id, null);
 });
 await check('same bytes replay: no snapshot, row, proposal or audit; freshness restamped', async () => {
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '3 days' WHERE source=$1", [ServiceHub]);
  const before = await counts(), again = await load(first, operator, ServiceHub, 'renamed-file.csv');
  assert.equal(again.snapshot_id, one_.snapshot_id); assert.equal(again.replay, true); assert.deepEqual(await counts(), before);
  assert.equal((await one("SELECT last_synced_at>clock_timestamp()-interval '1 minute' AS fresh FROM sync_state WHERE source=$1", [ServiceHub])).fresh, true);
 });
 await check('next file: rename, city change, non-Live status and dropped site are found by ServiceHub ID; links carry forward', async () => {
  two = await load(second);
  assert.equal(two.replay, false); assert.equal(two.previous_snapshot_id, one_.snapshot_id); assert.equal(two.linked, 3);
  assert.deepEqual(two.proposals, { 6910: 1, 6920: 1, 6930: 1, 6940: 1, 6950: 1, 6960: 0 });
  const open = (await loader.openProposals(ServiceHub, operator)).proposals.map(({ proposal_id, snapshot_id, ...rest }) => { assert.equal(snapshot_id, two.snapshot_id); return rest; });
  assert.deepEqual(open, [
   { kind_code: 6910, natural_id: `S4-${key}`, location_id: null, from_value: null, to_value: site('Delta') },
   { kind_code: 6920, natural_id: `S1-${key}`, location_id: master.Alpha, from_value: site('Alpha'), to_value: site('Alpha Renamed') },
   { kind_code: 6930, natural_id: `S2-${key}`, location_id: master.Beta, from_value: 'Hyderabad', to_value: 'Secunderabad' },
   { kind_code: 6940, natural_id: `S3-${key}`, location_id: master.Gamma, from_value: 'Live', to_value: 'Closed' },
   { kind_code: 6950, natural_id: `S6-${key}`, location_id: master.Zeta, from_value: site('Zeta'), to_value: null }]);
  assert.equal(await stored(two.snapshot_id), 5); // the as-of-load record equals the open set at load time
 });
 await check('a dropped site stays proposed across two further files without it, and returns renamed as a rename, not a new site', async () => {
  for (const rent of ['200', '300']) {
   const next = await load(later(rent));
   assert.equal(next.replay, false); assert.equal(next.linked, 3);
   assert.deepEqual(next.proposals, { 6910: 1, 6920: 1, 6930: 1, 6940: 1, 6950: 1, 6960: 0 });
   const absent = (await loader.openProposals(ServiceHub, operator)).proposals.filter(p => p.kind_code === 6950);
   assert.deepEqual(absent.map(p => [p.snapshot_id, p.natural_id, p.location_id]), [[next.snapshot_id, `S6-${key}`, master.Zeta]]);
  }
  five = await load(later('300', [[`S6-${key}`, site('Zeta Renamed'), 'Bangalore', '', 'Live']]));
  assert.equal(five.linked, 4); assert.deepEqual(five.proposals, { 6910: 1, 6920: 2, 6930: 1, 6940: 1, 6950: 0, 6960: 0 });
  const zeta = (await loader.openProposals(ServiceHub, operator)).proposals.filter(p => p.natural_id === `S6-${key}`).map(({ snapshot_id, ...rest }) => rest);
  assert.deepEqual(zeta, [{ kind_code: 6920, natural_id: `S6-${key}`, location_id: master.Zeta, from_value: site('Zeta'), to_value: site('Zeta Renamed') }]);
  assert.equal((await one('SELECT location_id FROM location_source_row WHERE snapshot_id=$1 AND natural_id=$2', [five.snapshot_id, `S6-${key}`])).location_id, master.Zeta);
 });
 await check('the open set follows the location master on a same-bytes replay: applied proposals leave, a reopened disagreement appears', async () => {
  const bytes = later('300', [[`S6-${key}`, site('Zeta Renamed'), 'Bangalore', '', 'Live']]), before = await counts();
  const kinds = async () => (await loader.openProposals(ServiceHub, operator)).proposals.map(p => `${p.kind_code}:${p.natural_id.split('-')[0]}`);
  assert.deepEqual(await kinds(), ['6910:S4', '6920:S1', '6920:S6', '6930:S2', '6940:S3']); // positive control: all open before the master moves
  // What S30 would do, done here as owner: apply the Alpha rename, close Gamma, and close Beta although the sheet says Live.
  await owner.query('UPDATE asset_location SET name=$2 WHERE location_id=$1', [master.Alpha, site('Alpha Renamed')]);
  await owner.query('UPDATE asset_location SET active=false WHERE location_id=ANY($1)', [[master.Gamma, master.Beta]]);
  const again = await load(bytes);
  assert.equal(again.replay, true); assert.equal(again.snapshot_id, five.snapshot_id);
  assert.deepEqual(again.proposals, { 6910: 1, 6920: 1, 6930: 1, 6940: 0, 6950: 0, 6960: 1 });
  assert.deepEqual(await kinds(), ['6910:S4', '6920:S6', '6930:S2', '6960:S2']);
  const moved = await counts();
  assert.deepEqual({ ...moved, master_digest: null }, { ...before, master_digest: null }); // the replay and the reads wrote nothing
  assert.equal(await stored(five.snapshot_id), 5); // the as-of-load record is untouched
  // A changed file loaded while Beta is inactive records the Live-but-inactive disagreement as of the load.
  const six = await load(later('400', [[`S6-${key}`, site('Zeta Renamed'), 'Bangalore', '', 'Live']]));
  assert.equal(six.proposals[6960], 1);
  assert.deepEqual(await one('SELECT natural_id,location_id,from_value,to_value FROM location_source_proposal WHERE snapshot_id=$1 AND kind_code=6960', [six.snapshot_id]),
   { natural_id: `S2-${key}`, location_id: master.Beta, from_value: null, to_value: 'Live' });
  await owner.query('UPDATE asset_location SET name=$2 WHERE location_id=$1', [master.Alpha, site('Alpha')]);
  await owner.query('UPDATE asset_location SET active=true WHERE location_id=ANY($1)', [[master.Gamma, master.Beta]]);
  assert.equal((await counts()).master_digest, original.master_digest);
  assert.deepEqual(await kinds(), ['6910:S4', '6920:S1', '6920:S6', '6930:S2', '6940:S3']);
 });
 await check('a revert to earlier bytes is a new snapshot on the chain, not a replay', async () => {
  const head = await one('SELECT snapshot_id FROM location_source_snapshot s WHERE NOT EXISTS(SELECT 1 FROM location_source_snapshot c WHERE c.previous_snapshot_id=s.snapshot_id) AND source=$1', [ServiceHub]);
  const three = await load(first);
  assert.equal(three.replay, false); assert.equal(three.previous_snapshot_id, head.snapshot_id); assert.notEqual(three.snapshot_id, one_.snapshot_id);
  // Every site that was ever linked keeps its link by ServiceHub ID, whatever the files in between said.
  assert.equal(three.linked, 4); assert.deepEqual(three.proposals, { 6910: 1, 6920: 0, 6930: 0, 6940: 0, 6950: 0, 6960: 0 });
 });
 await check('malformed file stages nothing and turns the source red; an unauthorised bad file does not; a good load clears it', async () => {
  const before = await counts();
  for (const [bytes, reason] of [[file([[`S1-${key}`, site('Alpha'), 'Bangalore', '', '']]), /row 1 has no status/],
   [new TextEncoder().encode('Name,City\nA,B\n'), /required column missing: occ_id, status/],
   [file([[`S1-${key}`, site('Alpha'), 'Bangalore', '', 'Live'], [`S1-${key}`, site('Beta'), 'Hyderabad', '', 'Live']]), /row 2 repeats an occ_id/],
   [new TextEncoder().encode(`ServiceHub ID,Name,City,Status,${'Pasted cell content '.repeat(200)}\nA,B,C,Live,x\n`), /header column 5 has a name longer than 64/]]) {
   await assert.rejects(load(bytes), reason);
   const red = await state(ServiceHub); assert.equal(red.status, 'error'); assert.match(red.error, reason); assert.equal(red.stamped, true);
   assert.ok(red.error.length <= 500); assert.doesNotMatch(red.error, /pasted/i);
  }
  // The red mark takes the source lock a good load takes: held elsewhere, the bad load waits and sync_state does not move.
  assert.equal((await load(first)).replay, true);
  await owner.query("SELECT pg_advisory_lock(hashtextextended($1,0))", [`location-source:${ServiceHub}`]);
  const waiting = load(new TextEncoder().encode('Name,City\nA,B\n')).then(() => 'loaded', error => String(error));
  assert.equal(await Promise.race([waiting, new Promise(done => setTimeout(() => done('still waiting'), 500))]), 'still waiting');
  assert.equal((await state(ServiceHub)).status, 'ok');
  await owner.query("SELECT pg_advisory_unlock(hashtextextended($1,0))", [`location-source:${ServiceHub}`]);
  assert.match(await waiting, /required column missing/); assert.equal((await state(ServiceHub)).status, 'error');
  // An unregistered source refuses on both paths instead of losing the mark silently.
  const registered = await one('SELECT * FROM sync_state WHERE source=$1', [ServiceHub]);
  await owner.query('DELETE FROM sync_state WHERE source=$1', [ServiceHub]);
  await assert.rejects(load(new TextEncoder().encode('Name,City\nA,B\n')), /LocationSourceNotRegistered/);
  await assert.rejects(load(first), /LocationSourceNotRegistered/);
  await owner.query('INSERT INTO sync_state(source,last_synced_at,status,error,records_synced) VALUES($1,$2,$3,$4,$5)',
   [registered.source, registered.last_synced_at, registered.status, registered.error, registered.records_synced]);
  assert.deepEqual(await counts(), before);
  assert.equal((await load(first)).replay, true);
  assert.deepEqual(await state(ServiceHub), { status: 'ok', error: null, records_synced: 6, stamped: true });
  await assert.rejects(load(new TextEncoder().encode('Name,City\nA,B\n'), other), /LocationSourceOperatorRequired/);
  assert.equal((await state(ServiceHub)).status, 'ok');
 });
 await check('wrong role, inactive actor and stale HR feed refuse without writes', async () => {
  assert.equal((await load(first)).replay, true); // positive control: this actor and call shape load
  const before = await counts(), fresh = file([[`S9-${key}`, site('Omega'), 'Pune', '', 'Live']]);
  await assert.rejects(load(fresh, other), /LocationSourceOperatorRequired/);
  await assert.rejects(load(fresh, `missing-${key}`), /LocationSourceAccessRefused/);
  await assert.rejects(loader.openProposals(ServiceHub, other), /LocationSourceOperatorRequired/);
  await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1", [operator]);
  await assert.rejects(load(fresh), /LocationSourceIdentityUnavailable/);
  await owner.query("UPDATE people_employee SET status='active' WHERE person_id=$1", [operator]);
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '2 days' WHERE source='hrms.employee_master'");
  await assert.rejects(load(fresh), /LocationSourceIdentityUnavailable/);
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
  assert.deepEqual(await counts(), before);
  assert.equal((await load(first)).replay, true); // restored identity and feed load again
 });
 await check('facilities register refuses naming the missing field list and stays red from registration', async () => {
  const before = await counts();
  assert.equal((await load(first)).replay, true); // positive control: the same call shape loads for the ServiceHub source
  await assert.rejects(load(first, operator, 'facilities_register'), /FacilitiesRegisterContractMissing.*site id column.*site name column.*city column.*status column.*joins a facilities ServiceHub/);
  await assert.rejects(load(first, operator, 'it_observation'), /LocationSourceUnknown/);
  assert.deepEqual(await counts(), before);
  assert.deepEqual(await state('facilities_register'), { status: null, error: null, records_synced: null, stamped: false });
 });
 await check('database refuses a forked or cross-source chain, a mis-shaped or cross-snapshot proposal, and any insert into a sealed snapshot under itam_app', async () => {
  const audit = (await one('SELECT audit_event_id FROM location_source_snapshot WHERE snapshot_id=$1', [one_.snapshot_id])).audit_event_id;
  const snapshot = (source, previous) => db.transaction(q => q.query(`INSERT INTO itam.location_source_snapshot(snapshot_id,source,previous_snapshot_id,content_sha256,file_name,row_count,actor_person_id,audit_event_id,loaded_at)
   VALUES(gen_random_uuid(),$1,$2,$3,'forged.csv',1,$4,$5,clock_timestamp())`, [source, previous, 'a'.repeat(64), operator, audit]));
  await assert.rejects(snapshot(ServiceHub, one_.snapshot_id), /location_source_snapshot_next/);
  await assert.rejects(snapshot(ServiceHub, null), /location_source_snapshot_first/);
  await assert.rejects(snapshot('facilities_register', one_.snapshot_id), /LocationSourceChainSourceMismatch/);
  await assert.rejects(snapshot('it_observation', null), /location_source_snapshot_source_check/);
  // A snapshot is sealed at commit, so every shape check runs inside a forged snapshot's own transaction, which is then rolled back.
  const before = await counts();
  const forge = work => db.transaction(async q => {
   const head = (await q.query(`SELECT snapshot_id FROM itam.location_source_snapshot s WHERE source=$1
    AND NOT EXISTS(SELECT 1 FROM itam.location_source_snapshot c WHERE c.previous_snapshot_id=s.snapshot_id)`, [ServiceHub])).rows[0].snapshot_id;
   const snapshotId = randomUUID(), rowId = randomUUID();
   await q.query(`INSERT INTO itam.location_source_snapshot(snapshot_id,source,previous_snapshot_id,content_sha256,file_name,row_count,actor_person_id,audit_event_id,loaded_at)
    VALUES($1,$2,$3,$4,'forged.csv',1,$5,$6,clock_timestamp())`, [snapshotId, ServiceHub, head, 'b'.repeat(64), operator, audit]);
   await q.query(`INSERT INTO itam.location_source_row(row_id,snapshot_id,natural_id,name,city,status,raw,location_id) VALUES($1,$2,'forged','Forged','Pune','Closed','{}',$3)`, [rowId, snapshotId, master.Beta]);
   await work(q, snapshotId, rowId);
   throw new Error('ForgeRolledBack');
  });
  const proposal = (q, snapshotId, rowId, kind, locationId, naturalId = 'forged') => q.query(`INSERT INTO itam.location_source_proposal(proposal_id,snapshot_id,row_id,kind_code,natural_id,location_id)
   VALUES(gen_random_uuid(),$1,$2,$3,$4,$5)`, [snapshotId, rowId, kind, naturalId, locationId]);
  const old = (await one('SELECT row_id FROM location_source_row WHERE snapshot_id=$1 AND natural_id=$2', [two.snapshot_id, `S2-${key}`])).row_id;
  await assert.rejects(forge((q, s, r) => proposal(q, s, r, 6940, master.Beta)), /ForgeRolledBack/); // positive control: a well-shaped proposal in its snapshot's own transaction is accepted
  await assert.rejects(forge((q, s, r) => proposal(q, s, r, 6960, master.Beta)), /ForgeRolledBack/);
  await assert.rejects(forge((q, s, r) => proposal(q, s, r, 6910, master.Beta)), /location_source_proposal_check/);
  await assert.rejects(forge((q, s, r) => proposal(q, s, r, 6950, master.Beta)), /location_source_proposal_check/);
  await assert.rejects(forge((q, s, r) => proposal(q, s, r, 6999, master.Beta)), /location_source_proposal_kind_code_check/);
  await assert.rejects(forge((q, s) => proposal(q, s, old, 6940, master.Beta, `S2-${key}`)), /row_id_natural_id_fkey/); // another snapshot's row
  await assert.rejects(forge((q, s, r) => proposal(q, s, r, 6940, master.Beta, 'another-id')), /row_id_natural_id_fkey/); // the row's ServiceHub ID, not free text
  // Late inserts into committed snapshots, first or head, are refused.
  await assert.rejects(db.transaction(q => proposal(q, two.snapshot_id, old, 6940, master.Beta, `S2-${key}`)), /LocationSourceSnapshotSealed/);
  await assert.rejects(db.transaction(q => proposal(q, two.snapshot_id, null, 6950, master.Zeta, 'late')), /LocationSourceSnapshotSealed/);
  for (const sealed of [one_.snapshot_id, (await one('SELECT snapshot_id FROM location_source_snapshot ORDER BY loaded_at DESC LIMIT 1')).snapshot_id])
   await assert.rejects(db.transaction(q => q.query(`INSERT INTO itam.location_source_row(row_id,snapshot_id,natural_id,name,city,status,raw)
    VALUES(gen_random_uuid(),$1,'late','Late','Pune','Live','{}')`, [sealed])), /LocationSourceSnapshotSealed/);
  assert.deepEqual(await counts(), before);
 });
 await check('snapshot, row and proposal tables refuse UPDATE DELETE and TRUNCATE even as owner', async () => {
  for (const table of ['location_source_snapshot', 'location_source_row', 'location_source_proposal']) {
   assert.ok((await one(`SELECT count(*)::int n FROM itam.${table}`)).n > 0);
   await assert.rejects(owner.query(`UPDATE itam.${table} SET snapshot_id=snapshot_id`), /append.only/i);
   await assert.rejects(owner.query(`DELETE FROM itam.${table}`), /append.only/i);
   await assert.rejects(db.transaction(q => q.query(`DELETE FROM itam.${table}`)), /permission denied/);
   await assert.rejects(owner.query(`TRUNCATE itam.${table} CASCADE`), /append.only/i);
  }
 });
 await check('the location master and its governance history never moved', async () => {
  const after = await counts();
  assert.equal(after.locations, original.locations); assert.equal(after.governance, original.governance); assert.equal(after.master_digest, original.master_digest);
 });
 assert.deepEqual(outbound, [], 'no service path may reach an HTTP client');
 console.log(JSON.stringify({ checks: results.length, passed: results.length, external_calls: outbound.length,
  unexercised: ['ServiceHub-versus-facilities disagreement: the facilities register has no stated field list, so no facilities row exists to disagree'], results }, null, 2));
} catch (error) { console.error(JSON.stringify({ failed_check: current, message: String(error) })); process.exitCode = 1; }
finally { await owner.end(); await pool.end(); }
