import {createSoftwareRequests} from '../../dist/services/software-request-binding.js';
import {createRequestPortalDb} from '../../dist/db/adapters/door-adapters.js';
import {decidePortalRequest} from '../../dist/services/request-workflow.js';
import {createProvisionalDb} from '../../dist/db/adapters/provisional-adapters.js';
import {confirmReconciliation} from '../../dist/services/provisional-person.js';
// Explicit local disposable PostgreSQL rehearsal for grok-software.
// Database name must match itam_rehearsal_grok_software_<suffix>. Root prepares
// M11 plus results/grok-software/schema-proposal.sql. This script never applies
// migrations.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import { mkdtemp } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createPolicyPublication } from '../../dist/services/policy-publication.js';
import { indiaDateFromInstant } from '../../dist/shared/india-time.js';
import { createApp } from '../../dist/http/app.js';
import { authorizeRoute } from '../../dist/services/access-policy.js';
import { registerStaticSite } from '../../dist/http/static-site.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' }, browser: { type: 'boolean', default: false } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_grok_software_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every((key) => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

// rigor: small — debug wrapper reverted after diagnosis of the getTerm date bug.
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const db = createDbHandle(url.href);
const restricted = {
  ...db,
  transaction: (work) => db.transaction(async (tx) => {
    await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'");
    return work(tx);
  }),
};
const results = [];
let active = 'setup';
async function check(name, work) { active = name; await work(); results.push({ name, result: 'PASS' }); }

try {
  await owner.connect();
  const tables = await owner.query(`SELECT table_name FROM information_schema.tables
    WHERE table_schema='itam' AND table_name = ANY($1)`, [['software_product_event', 'software_product_current', 'software_operation', 'licence_seat_event', 'licence_seat_current', 'licence_product_pool', 'licence_product_term']]);
  const present = new Set(tables.rows.map((row) => row.table_name));
  const missing = ['software_product_event', 'software_product_current', 'software_operation', 'licence_seat_event', 'licence_seat_current', 'licence_product_pool'].filter((name) => !present.has(name));
  if (missing.length) {
    console.log(JSON.stringify({
      result: 'UNRUN',
      prerequisite: 'Root must assemble and apply M11 plus .session/itam-operational-launch/swarm/results/grok-software/schema-proposal.sql onto itam_rehearsal_grok_software_<suffix>. This script does not apply migrations.',
      missing,
    }, null, 2));
    process.exit(2);
  }

  // rigor: small — corrected per root feedback ("Exact remaining semantics"):
  // explicit current_user assertion so a silent SET LOCAL ROLE failure
  // (e.g. itam_app dropped from the cluster) does not pass as if every
  // write below ran under the restricted app role.
  await check('every software-lane write runs as itam_app, not the owner role', async () => {
    const role = await restricted.transaction(async (tx) => {
      const { rows } = await tx.query('SELECT current_user AS role');
      return rows[0].role;
    });
    assert.equal(role, 'itam_app');
  });

  const suffix = randomUUID();
  const people = {
    it: `sw-it-${suffix}`, holder: `sw-holder-${suffix}`, other: `sw-other-${suffix}`,
    sku: `sw-sku-${suffix}`, security: `sw-sec-${suffix}`, owner: `sw-owner-${suffix}`,
    joiner: `sw-joiner-${suffix}`,
  };
  for (const [name, id] of Object.entries(people)) {
    if (name === 'joiner') continue;
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city,date_of_joining)
      VALUES ($1,$2,$3,'Acceptance',$4,'active','Software city','2026-01-01')`,
    [id, `SW-${name}-${suffix}`, `Software ${name}`, `sw-${name}-${suffix}@example.invalid`]);
  }
  // Row 11 joiner readiness: the joiner's hrms row has landed but they
  // have not started — status 'pending' (identity-and-routing § 1.3 maps raw
  // "Pending" here). E1/LIFECYCLES: seats are provisioned on approval, before
  // day one.
  await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city,date_of_joining)
    VALUES ($1,$2,$3,'Acceptance',$4,'pending','Software city','2026-09-14')`,
  [people.joiner, `SW-joiner-${suffix}`, 'Software joiner', `sw-joiner-${suffix}@example.invalid`]);
  for (const [name, role] of [['it', 10], ['sku', 100], ['security', 50], ['owner', 70]]) {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,$2)', [people[name], role]);
  }
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES ('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=clock_timestamp(),status='ok'`);

  const fixturePerson = (request) => {
    const role = request.headers['x-software-fixture'];
    if (typeof role !== 'string' || !people[role]) throw new Error('Synthetic session absent');
    return people[role];
  };
  // Synthetic identity only; actual createApp routes, central policy, service and SQL.
  const app = createApp(restricted, {
    resolvePerson: async () => { throw new Error('Synthetic request identity required'); },
    resolveRequest: async request => fixturePerson(request),
    install: app => app.addHook('preHandler', async (request, reply) => {
      if (!request.url.startsWith('/api/')) return;
      let personId;
      try { personId = fixturePerson(request); }
      catch { return reply.code(401).send({ error: 'unauthenticated' }); }
      const { rows } = await owner.query('SELECT role_code FROM auth_role_member WHERE person_id=$1 AND revoked_at IS NULL', [personId]);
      if (!await authorizeRoute(restricted, { personId, roles: rows.map(row => Number(row.role_code)) }, request)) {
        return reply.code(403).send({ error: request.method === 'POST' ? 'SoftwareStaleHrOrRoleError' : 'SoftwareAccessRefusedError' });
      }
    }),
  });
  if (values.browser) {
    app.get('/auth/whoami', async request => ({ person_id: fixturePerson(request), roles: [10], csrf_token: 's'.repeat(43),
      first_name: 'Synthetic', last_name: 'Software operator', company_email: 'software@example.invalid' }));
    assert.equal(registerStaticSite(app), true, 'Build web before browser rehearsal');
  }
  const command = (operation, rest) => ({ operation, idempotency_key: randomUUID(), ...rest });
  async function post(actor, body, status = 200) {
    const response = await app.inject({ method: 'POST', url: '/api/software/operations', headers: { 'x-software-fixture': actor }, payload: body });
    assert.equal(response.statusCode, status, `${body.operation}: ${response.body}`);
    return response.json();
  }
  async function get(path, actor = 'it', status = 200) {
    const response = await app.inject({ method: 'GET', url: path, headers: { 'x-software-fixture': actor } });
    assert.equal(response.statusCode, status, `${path}: ${response.body}`);
    return response.json();
  }

  const deleteGrant = await owner.query(`SELECT 1 FROM information_schema.role_table_grants
    WHERE table_schema='itam' AND table_name='licence_seat_current' AND grantee='itam_app' AND privilege_type='DELETE'`);
  if (!deleteGrant.rows.length) {
    console.log(JSON.stringify({
      result: 'UNRUN',
      prerequisite: 'schema-proposal.sql must GRANT DELETE ON itam.licence_seat_current TO itam_app so reclaim can remove the projection under the app role.',
    }, null, 2));
    process.exit(2);
  }

  let productId;
  let vendorId = randomUUID();
  const vendorTable = await owner.query(`SELECT to_regclass('itam.procurement_vendor_event') AS name`);
  await check('cross-person seat read is refused', async () => {
    const denied = await get(`/api/software/people/${encodeURIComponent(people.holder)}/seats`, 'other', 403);
    assert.equal(denied.error, 'SoftwareAccessRefusedError');
  });

  await check('IT proposes a product; duplicate name is refused', async () => {
    if (!vendorTable.rows[0].name) {
      results[results.length - 1] = { name: 'IT proposes a product; duplicate name is refused', result: 'UNRUN', prerequisite: 'procurement_vendor_event must exist so vendor_id is an authoritative current vendor' };
      return;
    }
    // rigor: small — corrected per root feedback ("Exact remaining
    // semantics"): procurement_vendor_event.CHECK(previous_event_id IS NOT
    // NULL OR state_code=1010) requires an initial 1010 row; a bare 1020
    // initial row violates the constraint. Insert the real provisional ->
    // active predecessor chain instead of weakening it.
    const provisionalEventId = randomUUID();
    await owner.query(`INSERT INTO procurement_vendor_event(event_id, vendor_id, previous_event_id, legal_name, state_code, category, contact, escalation_contact, payment_terms, service_terms, warranty_counterparty, owner_person_id, reason, actor_person_id, recorded_at)
      VALUES ($1,$2,NULL,'Synthetic software vendor',1010,'Software','c','e','t','s',false,$3,'fixture',$3,clock_timestamp())`,
    [provisionalEventId, vendorId, people.it]);
    await owner.query(`INSERT INTO procurement_vendor_event(event_id, vendor_id, previous_event_id, legal_name, state_code, category, contact, escalation_contact, payment_terms, service_terms, warranty_counterparty, owner_person_id, reason, actor_person_id, recorded_at)
      VALUES ($1,$2,$3,'Synthetic software vendor',1020,'Software','c','e','t','s',false,$4,'fixture',$4,clock_timestamp())`,
    [randomUUID(), vendorId, provisionalEventId, people.it]);
    const created = await post('it', command('product_propose', {
      product_name: `Workspace ${suffix}`, vendor_id: vendorId, vendor_name: 'Synthetic software vendor',
      business_owner_person_id: people.owner, category: 'Productivity', data_processing: 'Mail',
      data_residency: 'IN', sso_position: 'SSO in front', reason: 'Joiner demand',
    }));
    productId = created.product_id;
    assert.equal(created.state_code, 1210);
    const dup = await post('it', command('product_propose', {
      product_name: `Workspace ${suffix}`, vendor_id: vendorId, vendor_name: 'Synthetic software vendor',
      business_owner_person_id: people.owner, category: 'Productivity', data_processing: 'Mail',
      data_residency: 'IN', sso_position: 'SSO in front', reason: 'Joiner demand',
    }), 409);
    assert.equal(dup.error, 'SoftwareDuplicateProductError');
  });

  await check('onboarding, probe, first I period and activation', async () => {
    const current = await get(`/api/software/products/${productId}`);
    await post('it', command('product_review', { product_id: productId, expected_event_id: current.expected_event_id, reason: 'Ready for review' }));
    const reviewed = await get(`/api/software/products/${productId}`);
    await post('security', command('product_security_review', {
      product_id: productId, expected_event_id: reviewed.expected_event_id,
      security_review_outcome: 'Accepted against recorded source', reason: 'Review complete',
    }));
    const secured = await get(`/api/software/products/${productId}`);
    await post('it', command('record_probe', {
      product_id: productId, expected_event_id: secured.expected_event_id,
      admin_api_capability: 'none', deprovisioning_probe: 'Manual console removal; no admin API', reason: 'Probed none',
    }));
    // rigor: small — corrected per root feedback ("Exact remaining
    // semantics"): the prior INSERTs used stale columns (uploaded_by_person_id,
    // no upload_key/input_hash, missing tag_role_code) that M06/M27 do not
    // have; swallowing the failure with .catch(()=>{}) hid a document
    // fixture that was never actually written. Use the real schema — a
    // 'Contract' (50) document is non-financial (is_financial=FALSE, every
    // financial column NULL) per M27's document_financial_classification
    // check — and a genuine audit_event row for document_blob's FK.
    // rigor: small — M23's document_new_human trigger forbids the legacy
    // uploaded_by_actor_id column now; uploaded_by_person_id must carry a
    // real people_employee.person_id. currency defaults to 'INR' (M06), so
    // a non-financial document_type (50 Contract) must null it explicitly
    // or document_financial_classification's is_financial=FALSE branch fails.
    // M06's document_tagged_at_commit is DEFERRABLE INITIALLY DEFERRED: the
    // document and its document_tag must land in one transaction, checked
    // at COMMIT, not as three separate auto-committed statements.
    const doc = randomUUID();
    const docAuditEventId = randomUUID();
    await owner.query('BEGIN');
    try {
      await owner.query(`INSERT INTO document(document_id, document_type_code, vendor_name, is_financial, uploaded_by_person_id, currency, recorded_at)
        VALUES ($1,50,$2,FALSE,$3,NULL,clock_timestamp())`,
        [doc, 'Synthetic software vendor', people.it]);
      await owner.query(`INSERT INTO audit_event(event_id, actor_kind_code, actor_person_id, action_code, entity_type_code, entity_id, event_at, recorded_at, delta)
        VALUES ($1,10,$2,380,380,$3,clock_timestamp(),clock_timestamp(),'{}'::jsonb)`,
        [docAuditEventId, people.it, doc]);
      await owner.query(`INSERT INTO document_blob(document_id, upload_key, input_hash, sha256, byte_length, content_type, file_name, audit_event_id)
        VALUES ($1,$2,$3,$3,12,'application/pdf','contract.pdf',$4)`,
        [doc, randomUUID(), 'a'.repeat(64), docAuditEventId]);
      await owner.query(`INSERT INTO document_tag(document_id, entity_type_code, entity_id, tag_role_code, recorded_at)
        VALUES ($1,40,$2,10,clock_timestamp())`,
        [doc, vendorId]);
      await owner.query('COMMIT');
    } catch (error) {
      await owner.query('ROLLBACK');
      throw error;
    }
    const probed = await get(`/api/software/products/${productId}`);
    // rigor: small — corrected per root feedback ("Exact remaining
    // semantics"): renewal_type_code has no seed anywhere in M31; an
    // unseeded code must refuse, and a positive fixture path may seed an
    // explicitly synthetic code_alias row (never a production seed).
    const unseeded = await post('it', command('first_entitlement', {
      product_id: productId, expected_event_id: probed.expected_event_id, acquisition_lane: 'subscription',
      term_start: '2026-04-01', term_end: '2027-03-31', auto_renew: false, notice_period_days: 30,
      seats_contracted: 1, document_id: doc, renewal_type_code: 32000,
    }), 422);
    assert.equal(unseeded.error, 'RenewalTypeVocabularyUnavailable');
    await owner.query(`INSERT INTO code_alias(vocabulary,code,alias) VALUES ('renewal_type',1,'synthetic-fixture-annual')
      ON CONFLICT DO NOTHING`);
    const period = await post('it', command('first_entitlement', {
      product_id: productId, expected_event_id: probed.expected_event_id, acquisition_lane: 'subscription',
      term_start: '2026-04-01', term_end: '2027-03-31', auto_renew: false, notice_period_days: 30,
      seats_contracted: 2, document_id: doc, renewal_type_code: 1,
    }));
    if (period.error) {
      results[results.length - 1] = { name: 'onboarding, probe, first I period and activation', result: 'UNRUN', prerequisite: 'document table/row for first entitlement', error: period.error };
      return;
    }
    const entitled = await get(`/api/software/products/${productId}`);
    await post('sku', command('product_approve', { product_id: productId, expected_event_id: entitled.expected_event_id, reason: 'SKU owner approval' }));
    const approved = await get(`/api/software/products/${productId}`);
    const activated = await post('sku', command('product_activate', { product_id: productId, expected_event_id: approved.expected_event_id, reason: 'First period and probe recorded' }));
    assert.equal(activated.state_code, 1240);
  });

  // M47: construct lawful source-bound requests through the actual existing door.
  for(const person of [people.holder,people.other,people.it])await owner.query(`UPDATE people_employee SET manager_hrms_id=(SELECT hrms_employee_id FROM people_employee WHERE person_id=$2) WHERE person_id=$1`,[person,people.owner]);
  const requestService=createSoftwareRequests(restricted),requestDb=createRequestPortalDb(restricted);
  const approvedSoftwareRequest=async(person,pending=false)=>{
    const command={idempotency_key:randomUUID(),software_product_id:productId,request_reason:'Synthetic observed software need',...(pending?{beneficiary:{full_name:'Synthetic pending joiner',start_date:'2026-09-20',role_text:'Operations',level_text:'3A',location_text:'Bengaluru',hiring_manager_person_id:people.owner}}:{})};
    let r=await requestService.submit(command,pending?people.it:person);
    r=await decidePortalRequest(requestDb,{request_id:r.request.request_id,person_id:people.owner,expected_state_code:220,action:'approve'});
    if(pending){const employee=(await owner.query('SELECT hrms_employee_id FROM people_employee WHERE person_id=$1',[person])).rows[0];
      await confirmReconciliation(createProvisionalDb(restricted),{provisional_id:r.request.beneficiary_provisional_id,hrms_employee_id:employee.hrms_employee_id,idempotency_key:randomUUID(),actor_person_id:people.it});}
    r=await requestService.checkPool(r.request.request_id,people.it);assert.equal(r.stamp.request_state_code,250);return r.request.request_id;
  };
  const requestId=await approvedSoftwareRequest(people.holder);

  const assignCmd = command('manual_seat_entry', { product_id: productId, person_id: people.holder, request_id: requestId, vendor_seat_external_id: 'observed-holder-seat', evidence_ref: 'Synthetic console evidence' });
  await check('automated assignment refuses without any seat, operation or audit write', async () => {
    const count = async () => (await owner.query(`SELECT
      (SELECT count(*) FROM licence_seat_event) AS events,
      (SELECT count(*) FROM licence_seat_current) AS seats,
      (SELECT count(*) FROM software_operation) AS operations,
      (SELECT count(*) FROM audit_event) AS audits`)).rows[0];
    const before = await count();
    const denied = await post('it', command('assign_seat', { product_id: productId, person_id: people.holder, request_id: requestId }), 422);
    assert.equal(denied.error, 'SoftwareAssignmentUnavailableError');
    assert.deepEqual(await count(), before);
  });
  await check('joiner readiness: an observed manual seat is recorded for a pending joiner against an approved request', async () => {
    const joinerReq=await approvedSoftwareRequest(people.joiner,true);
    const assigned = await post('it', command('manual_seat_entry', { product_id: productId, person_id: people.joiner, request_id: joinerReq, vendor_seat_external_id: 'observed-joiner-seat', evidence_ref: 'Synthetic console evidence' }));
    assert.equal(assigned.event.event_kind, 'seat_assigned');
    assert.equal(assigned.vendor_call_outcome, 'pending');
    assert.equal(assigned.vendor_identifier_basis, 'human_entered_console_id');
    const detail = await get(`/api/software/products/${productId}`);
    assert.equal(detail.pool.seats_owned, 2);
    assert.equal(detail.pool.seats_assigned, 1);
    assert.equal(detail.pool.seats_free, 1);
    const seat = await owner.query(`SELECT person_id, assignment_source_code FROM licence_seat_current WHERE product_id=$1 AND person_id=$2`, [productId, people.joiner]);
    assert.equal(seat.rows.length, 1);
  });

  await check('quantity race: second assignment against the last free seat is refused', async () => {
    const secondReq=await approvedSoftwareRequest(people.other);
    const first = await post('it', assignCmd);
    assert.equal(first.event.event_kind, 'seat_assigned');
    const empty = await post('it', command('manual_seat_entry', { product_id: productId, person_id: people.other, request_id: secondReq, vendor_seat_external_id: 'observed-other-seat', evidence_ref: 'Synthetic console evidence' }), 409);
    assert.equal(empty.error, 'PoolEmptyError');
  });

  // rigor: small — M31 made software_operation append-only (E5, correctly);
  // the prior UPDATE-based test is no longer legal SQL against real PG.
  // JSONB, unlike JSON, normalizes key order on storage regardless of
  // insertion order — so replaying with a payload object whose JS key order
  // differs from the one originally saved proves the same property
  // (request_payload=$2::jsonb compares by JSONB value, not by
  // JSON.stringify's insertion-order string) without ever mutating the row.
  await check('JSONB key order does not break idempotent replay', async () => {
    const reorderedReplay = {
      idempotency_key: assignCmd.idempotency_key, operation: assignCmd.operation,
      product_id: assignCmd.product_id, request_id: assignCmd.request_id, person_id: assignCmd.person_id,
      vendor_seat_external_id: assignCmd.vendor_seat_external_id, evidence_ref: assignCmd.evidence_ref,
    };
    const replayed = await post('it', reorderedReplay);
    assert.equal(replayed.event.event_kind, 'seat_assigned');
    const audits = await owner.query('SELECT count(*)::int AS n FROM audit_event WHERE entity_id=$1', [replayed.event.event_id]);
    assert.equal(audits.rows[0].n, 1);
  });

  await check('duplicate assignment of the same person is refused', async () => {
    const dup = await post('it', command('manual_seat_entry', { product_id: productId, person_id: people.holder, request_id: requestId, vendor_seat_external_id: 'observed-holder-seat', evidence_ref: 'Synthetic console evidence' }), 409);
    assert.equal(dup.error, 'DuplicateAssignmentError');
  });

  await check('unverified / unpublished snapshot age does not reclaim', async () => {
    const refused = await post('it', command('reclaim_seat', { product_id: productId, person_id: people.holder, evidence_ref: 'No published N17' }), 422);
    assert.equal(refused.error, 'SoftwareSnapshotAgeUnavailableError');
  });

  const policy = createPolicyPublication(restricted);
  let policyVersion = null;
  const publish = async changes => {
    policyVersion = await policy.execute({ operation: 'publish', idempotency_key: randomUUID(),
      expected_version_id: policyVersion?.version_id ?? null, effective_on: indiaDateFromInstant(new Date()),
      changes, reason: 'Synthetic N17 rehearsal policy; not production publication' }, people.owner);
  };
  const seat = async () => (await owner.query('SELECT * FROM licence_seat_current WHERE product_id=$1 AND person_id=$2', [productId, people.holder])).rows;
  const counts = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM licence_seat_event) AS events,
    (SELECT count(*)::int FROM software_operation) AS operations, (SELECT count(*)::int FROM audit_event) AS audits`)).rows[0];
  await check('older publication without N17 stays refused; only an explicit published24h dial enables the guard', async () => {
    await publish({ 'queue.width_threshold': 10 });
    const before = await counts();
    assert.equal((await post('it', command('reclaim_seat', { product_id: productId, person_id: people.holder, evidence_ref: 'Old policy lacks N17' }), 422)).error, 'SoftwareSnapshotAgeUnavailableError');
    assert.deepEqual(await counts(), before);
    await publish({ 'people_feed.maximum_snapshot_age_seconds': 86400 });
    assert.equal(policyVersion.values['people_feed.maximum_snapshot_age_seconds'], 86400);
  });
  await check('published N17 does not bypass active-holder or stale-source refusals', async () => {
    const before = await counts();
    assert.equal((await post('it', command('reclaim_seat', { product_id: productId, person_id: people.holder, evidence_ref: 'Still active' }), 422)).error, 'ActiveHolderRefusedError');
    await owner.query("UPDATE people_employee SET status='exited',date_of_exit=CURRENT_DATE-1 WHERE person_id=$1", [people.holder]);
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
    try {
      await post('it', command('reclaim_seat', { product_id: productId, person_id: people.holder, evidence_ref: 'Stale source' }), 403);
      assert.deepEqual(await counts(), before);
      assert.equal((await seat()).length, 1);
    } finally {
      await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp(),status='ok' WHERE source='hrms.employee_master'");
    }
  });
  let reclaimed, seatBefore;
  await check('manual capability-none reclaim commits once and exact replay adds no events or audits', async () => {
    seatBefore = (await seat())[0];
    const cmd = command('reclaim_seat', { product_id: productId, person_id: people.holder, evidence_ref: 'Synthetic manual-console removal' });
    reclaimed = await post('it', cmd);
    assert.equal(reclaimed.reclaim_state_alias, 'complete');
    assert.equal((await seat()).length, 0);
    const before = await counts();
    assert.deepEqual(await post('it', cmd), reclaimed);
    assert.deepEqual(await counts(), before);
  });
  await check('reclaim reversal restores original vendor identity, assignment time and source without rewriting history', async () => {
    const cmd = command('reverse_event', { product_id: productId, corrects_event_id: reclaimed.events[0].event_id, reason: 'Synthetic mistaken reclaim' });
    const reversal = await post('it', cmd);
    const restored = (await seat())[0];
    assert.equal(restored.vendor_seat_external_id, seatBefore.vendor_seat_external_id);
    assert.equal(restored.assigned_at.toISOString(), seatBefore.assigned_at.toISOString());
    assert.equal(restored.assignment_source_code, seatBefore.assignment_source_code);
    const before = await counts();
    assert.deepEqual(await post('it', cmd), reversal);
    assert.deepEqual(await counts(), before);
  });
  await check('unsetting published N17 refuses later reclaim and retains the restored seat', async () => {
    await publish({ 'people_feed.maximum_snapshot_age_seconds': null });
    const before = await counts();
    assert.equal((await post('it', command('reclaim_seat', { product_id: productId, person_id: people.holder, evidence_ref: 'Unset policy' }), 422)).error, 'SoftwareSnapshotAgeUnavailableError');
    assert.equal((await seat()).length, 1);
    assert.deepEqual(await counts(), before);
  });

  await check('history is append-only; replay matches or alarms', async () => {
    const history = await get(`/api/software/products/${productId}/history`);
    assert.ok(history.items.length >= 1);
    const replay = await get(`/api/software/products/${productId}/replay`);
    assert.equal(typeof replay.alarm, 'boolean');
  });

  if (values.browser) await check('375px and 1440px built shell reads composed software API against actual PostgreSQL', async () => {
    await app.listen({ host: '127.0.0.1', port: 0 });
    const base = `http://127.0.0.1:${app.server.address().port}`;
    const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
    const evidence = await mkdtemp('/tmp/itam-software-composed-browser-');
    try {
      for (const width of [375, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 1000 }, extraHTTPHeaders: { 'x-software-fixture': 'it' } });
        const responses = [];
        page.on('response', response => { if (response.url().includes('/api/software/')) responses.push(response.status()); });
        const navigate = async id => {
          if (width <= 720) await page.locator('[data-ui-mobile-toggle]').click();
          await page.locator(`[data-ui-${width <= 720 ? 'mobile' : 'nav'}-item="${id}"]`).click();
        };
        try {
          await page.goto(base, { waitUntil: 'domcontentloaded' });
          await navigate('products');
          await page.getByRole('button', { name: new RegExp(`^Open product Workspace ${suffix}`) }).click();
          await page.getByRole('button', { name: 'Manual seat entry (no admin API)', exact: true }).waitFor();
          await page.screenshot({ path: `${evidence}/software-product-${width}.png`, fullPage: true });
          await navigate('licence-pools');
          await page.getByRole('button', { name: 'Seats', exact: true }).click();
          await page.getByRole('button', { name: /^Open seat / }).first().click();
          await page.getByText('Seat identity', { exact: true }).waitFor();
          await page.screenshot({ path: `${evidence}/software-seat-${width}.png`, fullPage: true });
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
          assert.ok(responses.length >= 4 && responses.every(status => status === 200), JSON.stringify(responses));
        } finally { await page.close(); }
      }
      results.push({ name: 'software browser screenshots', path: evidence });
    } finally { await browser.close(); }
  });

  await check('revoked role cannot replay the original attempt', async () => {
    await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1', [people.it]);
    const denied = await post('it', assignCmd, 403);
    assert.equal(denied.error, 'SoftwareStaleHrOrRoleError');
  });
  await app.close();

  console.log(JSON.stringify({ result: 'PASS', checks: results, external_vendor_calls: 'UNRUN — connectors remain unprobed N6/N7; actual-PG reclaim verified only for explicit manual capability none' }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ result: 'FAIL', active, error: String(error) }, null, 2));
  process.exit(1);
} finally {
  await owner.end().catch(() => {});
  await db.end().catch(() => {});
}
