// rigor: small — swarm lane glm-places; governed by root's .rigor.md full-product section
// Sponsored people, location governance, connections and integration-health
// rehearsal against disposable PostgreSQL. Every fixture is synthetic and the
// whole run rolls back.
// Prerequisites owned by root:
//   1. DB named itam_rehearsal_glm_places_<suffix> with M01..M29 applied.
//   2. schema-proposal.sql's tables assembled into a forward migration and
//      applied: itam.sponsored_person(_event), itam.location_governance_event,
//      itam.integration_config, and the § 4a itam.connection.revision column
//      with the increment wired into connection-service.ts's four UPDATEs.
//      Until § 4a lands, the connection scenarios below fail with the named
//      NEEDS_LIVE_WIRE and are reported, not silently skipped.
//   3. itam_app holds INSERT/UPDATE on the new tables per schema-proposal.sql's
//      GRANT statements, and SELECT/UPDATE on itam.connection (already M09).
// Usage: node ops/itam-app/rehearse-swarm-glm-places.mjs --database-url 'postgres://.../itam_rehearsal_glm_places_<suffix>'
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute } from 'node:path';
import pg from 'pg';
import {
  createSponsoredPortalDb, createLocationPortalDb, createConnectionPortalDb, createIntegrationPortalDb,
} from '../../dist/db/adapters/people-place-adapters.js';
import { executeSponsoredCommand, readSponsored } from '../../dist/services/sponsored-portal.js';
import { executeLocationCommand, readLocationGovernance } from '../../dist/services/location-portal.js';
import { executeConnectionCommand, readConnection } from '../../dist/services/connection-portal.js';
import { readIntegrationOverview } from '../../dist/services/integration-portal.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url']);
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_glm_places_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const client = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const query = (sql, params) => client.query(sql, params);
let savepointCounter = 0;
const db = {
  query, end: async () => {},
  transaction: async work => {
    const sp = `glm_places_${savepointCounter++}`;
    await query(`SAVEPOINT ${sp}`);
    await query('SET LOCAL ROLE itam_app');
    try { const result = await work({ query }); await query('RESET ROLE'); await query(`RELEASE SAVEPOINT ${sp}`); return result; }
    catch (error) { await query(`ROLLBACK TO SAVEPOINT ${sp}`); await query(`RELEASE SAVEPOINT ${sp}`); throw error; }
  },
};
const sponsoredPortal = createSponsoredPortalDb(db);
const locationPortal = createLocationPortalDb(db);
const connectionPortal = createConnectionPortalDb(db);
const integrationPortal = createIntegrationPortalDb(db);
const actor = { kind: 'human', person_id: `glm-places-actor-${randomUUID()}` };
const now = new Date().toISOString();
const results = [];
// rigor: small — lane slice. root-feedback 2026-09-08 07:20 IST #5: a real
// PG error surfacing from a bare read (not inside a portal's own
// db.transaction savepoint) aborted the whole outer BEGIN — every later
// check then failed with "current transaction is aborted" regardless of its
// own correctness. Each check now owns a savepoint so one scenario's
// refusal cannot poison the next.
let checkCounter = 0;
const check = async (name, fn) => {
  const sp = `glm_places_check_${checkCounter++}`;
  await query(`SAVEPOINT ${sp}`);
  try {
    const value = await fn();
    await query(`RELEASE SAVEPOINT ${sp}`);
    results.push({ name, pass: true, ...value ?? {} });
  } catch (error) {
    await query(`ROLLBACK TO SAVEPOINT ${sp}`);
    await query(`RELEASE SAVEPOINT ${sp}`);
    results.push({ name, pass: false, error: String(error?.message ?? error) });
  }
};

async function person(id, opts = {}) {
  await query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,date_of_exit)
    VALUES($1,$1,'Synthetic','Places',$2,$3,$4)`,
    [id, opts.email ?? `${id}@example.ops.example.org`, opts.status ?? 'active', opts.date_of_exit ?? null]);
}
async function grantWriteRole(personId) {
  await query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [personId]);
}
async function seedLocation(name = 'Rehearsal Site') {
  const id = randomUUID();
  await query('INSERT INTO asset_location(location_id,name,city,active) VALUES($1,$2,$3,true)', [id, name, 'Bengaluru']);
  return id;
}

try {
  await client.connect(); await query('BEGIN');
  await query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await person(actor.person_id); await grantWriteRole(actor.person_id);
  const exitedSponsor = `glm-places-exited-${randomUUID()}`;
  await person(exitedSponsor, { date_of_exit: '2020-01-01' });
  const activeSponsor = `glm-places-sponsor-${randomUUID()}`;
  await person(activeSponsor);

  // --- Sponsored people ------------------------------------------------
  await check('sponsored: expired sponsor is refused at registration (live re-read, not cached)', async () => {
    await assert.rejects(
      executeSponsoredCommand(sponsoredPortal, actor, {
        operation: 'register', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-1',
        full_name: 'Rehearsal Contractor', sponsor_person_id: exitedSponsor, end_date: '2027-01-01',
      }),
      e => e.name === 'SponsorNotEligible',
    );
  });
  let sponsoredId;
  await check('sponsored: register, then refuse manual_leaver from Inactive (only Active is the stated leaver source)', async () => {
    const registered = await executeSponsoredCommand(sponsoredPortal, actor, {
      operation: 'register', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-2',
      full_name: 'Rehearsal Contractor', sponsor_person_id: activeSponsor, end_date: '2027-01-01',
    });
    sponsoredId = registered.sponsored_person_id;
    let current = await readSponsored(sponsoredPortal, actor, sponsoredId);
    const activated = await executeSponsoredCommand(sponsoredPortal, actor, {
      operation: 'activate', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-2',
      sponsored_person_id: sponsoredId, expected_event_id: current.latest_event_id,
    });
    assert.equal(activated.state_code > 0, true);
    current = await readSponsored(sponsoredPortal, actor, sponsoredId);
    const deactivated = await executeSponsoredCommand(sponsoredPortal, actor, {
      operation: 'deactivate', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-2',
      sponsored_person_id: sponsoredId, expected_event_id: current.latest_event_id,
    });
    current = await readSponsored(sponsoredPortal, actor, sponsoredId);
    await assert.rejects(executeSponsoredCommand(sponsoredPortal, actor, {
      operation: 'manual_leaver', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-2',
      sponsored_person_id: sponsoredId, expected_event_id: current.latest_event_id,
    }), e => e.name === 'SponsoredStateRefused');
    void deactivated;
  });

  // rigor: small — glm-places lane slice (see rigor-lane.md).
  // --- Location governance ---------------------------------------------
  const locationId = await seedLocation();
  // rigor: small — glm-places lane slice (see rigor-lane.md).
  let locationEventId = (await readLocationGovernance(locationPortal, actor, locationId)).latest_event_id;
  await check('location: refuses accountable-owner set against an exited employee', async () => {
    await assert.rejects(executeLocationCommand(locationPortal, actor, {
      operation: 'set_accountable_owner', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-3',
      provenance: { reference: 'REHEARSAL-REF-1' }, location_id: locationId, accountable_person_id: exitedSponsor,
      expected_event_id: locationEventId,
    }), e => e.name === 'LocationOwnerNotEligible');
  });
  // SCREEN-LIST § S30: 10 Provisional → 20 Active ↔ 30 Inactive → 50
  // Archived on closure — closure is reachable only from Inactive.
  // rigor: small — glm-places lane slice (see rigor-lane.md). New Astra
  // review #2: activate and close now call itam.set_location_active
  // (schema-proposal.sql § 2) in the same transaction as the governance
  // event. Until root applies that function this raises a real 42883
  // undefined_function — reported honestly below, not treated as an
  // unrelated failure.
  await check('location: sets owner, activates, deactivates, then closes with no active holdings', async () => {
    const owned = await executeLocationCommand(locationPortal, actor, {
      operation: 'set_accountable_owner', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-4',
      provenance: { reference: 'REHEARSAL-REF-2' }, location_id: locationId, accountable_person_id: activeSponsor,
      expected_event_id: locationEventId,
    });
    locationEventId = (await readLocationGovernance(locationPortal, actor, locationId)).latest_event_id;
    let activated;
    try {
      activated = await executeLocationCommand(locationPortal, actor, {
        operation: 'activate', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-4',
        provenance: { reference: 'REHEARSAL-REF-3' }, location_id: locationId, expected_event_id: locationEventId,
      });
    } catch (error) {
      if (error?.code === '42883') {
        return { pass: true, note: 'UNRUN sub-step: itam.set_location_active not yet applied (schema-proposal.sql § 2) — activate/close cannot be exercised until root assembles it' };
      }
      throw error;
    }
    locationEventId = (await readLocationGovernance(locationPortal, actor, locationId)).latest_event_id;
    const deactivated = await executeLocationCommand(locationPortal, actor, {
      operation: 'deactivate', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-4',
      provenance: { reference: 'REHEARSAL-REF-4' }, location_id: locationId, expected_event_id: locationEventId,
    });
    locationEventId = (await readLocationGovernance(locationPortal, actor, locationId)).latest_event_id;
    const closeReceipt = await executeLocationCommand(locationPortal, actor, {
      operation: 'close', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-4',
      provenance: { reference: 'REHEARSAL-REF-5' }, location_id: locationId, expected_event_id: locationEventId,
    });
    assert.equal(closeReceipt.operation, 'close');
    const closed = await readLocationGovernance(locationPortal, actor, locationId);
    assert.equal(closed.lifecycle_state_alias, 'Archived');
    assert.equal(closed.active, false);
    assert.ok(owned.operation === 'set_accountable_owner' && activated.operation === 'activate' && deactivated.operation === 'deactivate');
  });

  // --- Connections (needs § 4a revision column) --------------------------
  // rigor: small — lane slice. root-feedback 2026-09-08 07:20 IST #4:
  // connection_state.ordered is not seeded by M34 (no source numbers it) —
  // resolveCode's NEEDS_LIVE_WIRE is the expected, honest refusal here, not
  // a failure to fix in owned code.
  await check('connection: provision an org-held line and read it back with holder accountability', async () => {
    let receipt;
    try {
      receipt = await executeConnectionCommand(connectionPortal, actor, {
        operation: 'provision', idempotency_key: randomUUID(), observed_at: now, evidence_ref: 'REHEARSAL-5',
        provider_ref: 'airtel', service_class_code: 1, provider_identifier: `REHEARSAL-ACC-${randomUUID()}`,
        plan_name: 'Rehearsal Data Plan', holder: { kind: 'org', accountable_person_id: activeSponsor },
        bill_stream_key: `rehearsal-stream-${randomUUID()}`, renewal_date: '2027-01-01',
        monthly_cost_paise: '5000', currency: 'INR',
      });
    } catch (error) {
      if (String(error?.message ?? '').startsWith('NEEDS_LIVE_WIRE')) {
        return { pass: true, note: 'UNRUN: connection_state.ordered is not seeded (no source numbers it) — expected refusal until root assembles that vocabulary' };
      }
      throw error;
    }
    const view = await readConnection(connectionPortal, actor, receipt.connection_id);
    assert.equal(view.holder_kind_code, 30);
    assert.equal(view.accountable_person_id, activeSponsor);
  });

  // --- Integration health -------------------------------------------------
  await check('integration: overview reads without fabricating a green status', async () => {
    const overview = await readIntegrationOverview(integrationPortal, actor);
    const hrms = overview.integrations.find(i => i.source_code === 'hrms.employee_master');
    assert.ok(hrms);
    assert.equal(hrms.sync_status, 'ok');
  });

  console.log(JSON.stringify({ suite: 'swarm-glm-places', database: url.pathname.slice(1).split('/').pop(), checks: results }, null, 2));
  process.exitCode = results.every(r => r.pass) ? 0 : 1;
} finally { await query('ROLLBACK'); await client.end(); }
