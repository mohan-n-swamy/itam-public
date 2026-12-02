// Operational baseline: preserves source rows, registers reported identities,
// and never synthesizes custody, physical observations or purchase receipts.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { createDbHandle } from '../../dist/db/pool.js';
import { createAssetRegistryDb, createAuditDb } from '../../dist/db/adapters/spine-adapters.js';
import { getAsset, registerAsset } from '../../dist/services/asset-registry.js';
import { recordAuditEvent } from '../../dist/services/audit-log.js';

const flags = new Map([[10, [true, false, true]], [30, [false, true, true]],
  [40, [true, false, true]], [50, [false, true, true]]]);
// Existing dated policy table: design/services/the-door.md section 3. No prices
// or designation-to-grade mapping are supplied by that table.
const catalogue = [
  [1, 'Developer Mac', 'MacBook Pro 14 inch, 32 GB, 512 GB, AppleCare+ 2y', false],
  [2, 'Senior Mac', 'MacBook Air 13 inch M5, 24 GB, 512 GB, AppleCare+ 2y', true],
  [3, 'Windows laptop', 'One named Win 11 Pro model, 16 GB, 512 GB, 3y onsite', true],
  [4, 'Windows desktop', 'One named Win 11 Pro desktop, 16 GB, 512 GB', false],
];

export async function importWorkbook(db, plan, actorEmail, { apply = false, sourceId, expectedSha256 }) {
  assert.equal(plan.version, 1, 'Unsupported workbook format');
  assert.match(expectedSha256, /^[a-f0-9]{64}$/);
  assert.equal(plan.file_digest, expectedSha256, 'Workbook digest differs from reviewed source');
  assert.ok(typeof sourceId === 'string' && sourceId.trim(), 'Explicit source ID required');
  assert.ok(typeof actorEmail === 'string' && actorEmail.trim(), 'Explicit human actor required');
  assert.ok(Array.isArray(plan.rows) && Array.isArray(plan.assets));
  const preparedIds = new Set();
  for (const asset of plan.assets) {
    assert.ok(!preparedIds.has(asset.asset_id), 'Repeated prepared asset ID');
    preparedIds.add(asset.asset_id);
    assert.deepEqual([asset.person_issuable, asset.location_bound, asset.data_bearing], flags.get(asset.asset_class_code));
    assert.equal(asset.config_source_code, 20);
    assert.equal(asset.config_captured_at, null);
  }
  for (const row of plan.rows) {
    assert.ok(row.asset_id === null || preparedIds.has(row.asset_id), 'Unknown prepared asset link');
    assert.ok(Array.isArray(row.row_payload) && Array.isArray(row.issues));
    assert.ok(Number.isInteger(row.sheet_row_number) && row.sheet_row_number > 0);
  }
  return db.transaction(async tx => {
    // ponytail: one import at a time; per-source locks only if bulk frequency grows.
    await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('supplied-workbook-import', 0))");
    const people = await tx.query(`SELECT p.person_id FROM people_employee p
      WHERE lower(p.company_email) = lower($1) AND p.status = 'active'
        AND EXISTS (SELECT 1 FROM auth_role_member r WHERE r.person_id = p.person_id
          AND r.role_code = 10 AND r.revoked_at IS NULL)`, [actorEmail]);
    assert.equal(people.rows.length, 1, 'Import actor must resolve uniquely to an active IT employee');
    const actor = { kind: 'human', person_id: people.rows[0].person_id };
    const aliases = await tx.query("SELECT code FROM code_alias WHERE vocabulary = 'asset_class' AND active");
    for (const asset of plan.assets) assert.ok(aliases.rows.some(row => row.code === asset.asset_class_code), 'Class mapping missing');
    const registry = createAssetRegistryDb({ ...tx, transaction: fn => fn(tx), end: async () => {} });
    const audit = createAuditDb(tx), idMap = new Map();
    const result = { source_sha256: expectedSha256, source_rows: plan.rows.length,
      register_identities: plan.assets.length, inserted_assets: 0, existing_assets: 0,
      inserted_source_rows: 0, existing_source_rows: 0, inserted_links: 0,
      catalogue_seeded: 0, locations_seeded: 0,
      rows_needing_review: plan.rows.filter(row => row.issues.length > 0).length,
      apply };
    for (const [code, alias, spec, choice] of catalogue) {
      const current = await tx.query('SELECT sku_code FROM catalog_sku WHERE sku_code = $1', [code]);
      if (current.rows.length) continue;
      result.catalogue_seeded++;
      if (!apply) continue;
      await tx.query('INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES($1,$2,$3)', [code, spec, choice]);
      await tx.query('INSERT INTO catalog_sku_version(sku_code,effective_from,sku_alias,unit_price_paise) VALUES($1,current_date,$2,NULL)', [code, alias]);
      await recordAuditEvent(audit, actor, 150, 40, String(code), { after: {
        source: 'specs/001-itam-phase1/design/services/the-door.md section 3, dated 2026-08-21',
        sku_alias: alias, spec_text: spec, unit_price_paise: null,
      } });
    }
    for (const location of plan.locations ?? []) {
      assert.ok(typeof location.name === 'string' && location.name.trim());
      assert.ok(typeof location.city === 'string' && location.city.trim());
      assert.ok(Array.isArray(location.source_rows) && location.source_rows.length > 0);
      const existing = await tx.query('SELECT city FROM asset_location WHERE name = $1', [location.name]);
      if (existing.rows.length) {
        assert.equal(existing.rows[0].city, location.city, 'Location has a different recorded city; review required');
        continue;
      }
      result.locations_seeded++;
      if (!apply) continue;
      const inserted = await tx.query('INSERT INTO asset_location(name,city) VALUES($1,$2) RETURNING location_id', [location.name, location.city]);
      await recordAuditEvent(audit, actor, 160, 50, inserted.rows[0].location_id, { after: {
        name: location.name, city: location.city, file_digest: expectedSha256, source_rows: location.source_rows,
      } });
    }
    for (const input of plan.assets) {
      const existing = await getAsset(registry, input.serial_number
        ? { raw_serial: input.serial_number } : { asset_tag: input.asset_tag });
      if (existing) {
        assert.ok(existing.active && !existing.merged_into_id, 'Existing identity is inactive or merged; review required');
        idMap.set(input.asset_id, existing.asset_id);
        result.existing_assets++;
      } else if (apply) {
        const { asset_id: preparedId, ...facts } = input;
        const asset = await registerAsset(registry, facts);
        idMap.set(preparedId, asset.asset_id);
        result.inserted_assets++;
        await recordAuditEvent(audit, actor, 120, 30, asset.asset_id, { after: {
          source_id: sourceId, file_digest: expectedSha256,
          verification: 'supplied_workbook_unverified',
          source_rows: plan.rows.filter(row => row.asset_id === preparedId)
            .map(row => ({ sheet: row.sheet_tab, row: row.sheet_row_number })),
        } });
      } else {
        result.inserted_assets++;
        idMap.set(input.asset_id, input.asset_id);
      }
    }
    for (const row of plan.rows) {
      const prior = await tx.query(`SELECT staging_row_id, row_payload = $4::jsonb AS matches
        FROM legacy_import_staging WHERE file_digest = $1 AND sheet_tab = $2 AND sheet_row_number = $3`,
      [expectedSha256, row.sheet_tab, row.sheet_row_number, JSON.stringify(row.row_payload)]);
      if (prior.rows.length) {
        assert.equal(prior.rows[0].matches, true, 'Same source digest and row has different payload');
        result.existing_source_rows++;
      } else {
        if (apply) await tx.query(`INSERT INTO legacy_import_staging
          (staging_row_id,file_digest,import_job_id,sheet_tab,sheet_row_number,row_payload,
           serial_raw,status_raw,site_raw,row_content_hash)
          VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10)`,
        [row.staging_row_id, expectedSha256, plan.import_job_id, row.sheet_tab, row.sheet_row_number,
          JSON.stringify(row.row_payload), row.serial_raw, row.status_raw, row.site_raw, row.row_content_hash]);
        result.inserted_source_rows++;
      }
      const stagingId = prior.rows[0]?.staging_row_id ?? row.staging_row_id;
      const assetId = row.asset_id ? idMap.get(row.asset_id) : null;
      const links = await tx.query('SELECT asset_id, issues FROM asset_import_row WHERE staging_row_id = $1', [stagingId]);
      if (links.rows.length) {
        assert.equal(links.rows[0].asset_id, assetId, 'Stored import identity differs; correction required');
        assert.deepEqual(links.rows[0].issues, row.issues, 'Stored import review differs; correction required');
      } else {
        if (apply) await tx.query(`INSERT INTO asset_import_row(staging_row_id,asset_id,issues,imported_by)
          VALUES($1,$2,$3::jsonb,$4)`, [stagingId, assetId, JSON.stringify(row.issues), actor.person_id]);
        result.inserted_links++;
      }
    }
    return result;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { input: { type: 'string' }, 'actor-email': { type: 'string' },
    'source-id': { type: 'string' }, 'expected-sha256': { type: 'string' }, apply: { type: 'boolean', default: false } } });
  assert.ok(values.input, '--input is required');
  const plan = JSON.parse(await readFile(values.input, 'utf8'));
  const db = createDbHandle(process.env.DATABASE_URL);
  try {
    console.log(JSON.stringify(await importWorkbook(db, plan, values['actor-email'], {
      apply: values.apply, sourceId: values['source-id'], expectedSha256: values['expected-sha256'],
    })));
  } finally { await db.end(); }
}
