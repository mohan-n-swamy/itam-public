// M23 participants plus the transaction-bound confirmation receipt/authority reads.
import type { DbHandle, Queryable } from '../pool.js';
import { createAuditDb, createMovementDb } from './spine-adapters.js';
import { IntakeRefusedError, type IntakeDb, type IntakeTx, type IntakeCaptureInsert,
  type IntakeExpectedVersion, type IntakeProjectionResult } from '../../services/intake.js';
export type { IntakeConfirmedFields, IntakeCaptureInsert, IntakeExpectedVersion, IntakeProjectionResult } from '../../services/intake.js';

export function createIntakeDb(db: DbHandle): IntakeDb {
  return { transaction: (fn) => db.transaction((tx) => fn(createIntakeTxAdapter(tx))) };
}

/** Bind only the Queryable from the coordinator's existing transaction. */
export function createIntakeTxAdapter(tx: Queryable): IntakeTx {
  return {
    audit: createAuditDb(tx),
    movement: createMovementDb(tx),
    async lockConfirmation(key) {
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('intake-confirmation:' || $1::uuid::text, 0))", [key]);
    },
    async findConfirmation(key, request) {
      const result = await tx.query(`SELECT confirmed_by_actor_id AS actor_person_id,
        request_payload = $2::jsonb AS payload_matches, receipt FROM itam.intake_confirmation WHERE idempotency_key = $1
        UNION ALL SELECT actor_id, false, NULL::jsonb FROM itam.movement
          WHERE origin_system_code = 10 AND external_id = 'baseline-custody:' || $1::uuid::text`,
        [key, JSON.stringify(request)]);
      if (result.rows.length > 1) throw new IntakeRefusedError('IdempotencyConflictError');
      return result.rows[0] ?? null;
    },
    async assertHumanAccess(personId, readOnly = false) {
      // IT's established register scope is organisation-wide. One statement
      // revalidates the active human, current role and feed after any lock wait.
      const result = await tx.query(`SELECT p.person_id FROM itam.people_employee p
        WHERE p.person_id = $1 AND p.status = 'active'
          AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
          AND EXISTS (SELECT 1 FROM itam.auth_role_member r WHERE r.person_id = p.person_id AND (r.role_code = 10 OR ($2 AND r.role_code = 70)) AND r.revoked_at IS NULL)
          AND EXISTS (SELECT 1 FROM itam.sync_state s WHERE s.source = 'hrms.employee_master' AND s.status = 'ok'
            AND s.last_synced_at > clock_timestamp() - interval '24 hours' AND s.last_synced_at <= clock_timestamp())`, [personId, readOnly]);
      if (result.rows.length !== 1) throw new IntakeRefusedError('IntakePermissionRefusedError', 403);
    },
    async assertCaptureAuthority(assetId, vendorSystemCode = null, enrichmentStatusCode = 10) {
      // C73: a vendor tuple additionally needs M63's two aliases live and an established alias for its supplied outcome code,
      // which no migration seeds yet; the manual tuple's requirement is unchanged.
      const result = await tx.query(`SELECT
        (EXISTS (SELECT 1 FROM itam.asset_import_row WHERE asset_id = $1)
         OR EXISTS (SELECT 1 FROM itam.intake_confirmation WHERE asset_id = $1 AND request_payload->>'operation' = 'first_receipt')) AS provenance,
        (SELECT count(*) = 3 FROM itam.code_alias WHERE active AND code = 10
          AND vocabulary IN ('intake_source','config_source','enrichment_status')) AS mapped,
        ($2::smallint IS NULL OR (SELECT count(*) = 2 FROM itam.code_alias WHERE active AND ((vocabulary = 'vendor_system' AND code = $2)
          OR (vocabulary = 'config_source' AND code = 30)))) AS vendor_mapped,
        ($2::smallint IS NULL OR EXISTS (SELECT 1 FROM itam.code_alias WHERE active AND vocabulary = 'enrichment_status'
          AND code = $3::smallint AND code <> 10)) AS outcome_mapped`, [assetId, vendorSystemCode, enrichmentStatusCode]);
      if (!result.rows[0]?.vendor_mapped) throw new IntakeRefusedError('NEEDS_LIVE_WIRE: vendor enrichment source mappings', 501);
      if (!result.rows[0]?.outcome_mapped) throw new IntakeRefusedError('NEEDS_LIVE_WIRE: enrichment_status outcome mapping', 501);
      if (!result.rows[0]?.mapped) throw new IntakeRefusedError('NEEDS_LIVE_WIRE: manual intake source mappings', 501);
      if (!result.rows[0]?.provenance) throw new IntakeRefusedError('IntakeProvenanceRefusedError', 422);
    },
    async findCapture(id) {
      const result = await tx.query('SELECT asset_id, serial_number, is_reversal FROM itam.intake_capture WHERE capture_id = $1', [id]);
      return result.rows[0] ?? null;
    },
    async listLocations() {
      return (await tx.query('SELECT location_id,name,city FROM itam.asset_location WHERE active ORDER BY city,name,location_id')).rows;
    },
    async findBaselineConfirmation(request) {
      const result = await tx.query(`SELECT m.actor_id AS actor_person_id,
        (m.attribute_delta->'baseline_custody_confirmation'->'request' = $2::jsonb
          AND m.actor_kind_code = 10 AND m.from_state_code IS NULL AND m.to_state_code = 110 AND a.event_id IS NOT NULL) AS payload_matches,
        jsonb_build_object('idempotency_key',$1::text,'asset_id',m.asset_id,'movement_id',m.movement_id,
          'audit_event_id',a.event_id,'state_code',m.to_state_code) AS receipt
        FROM itam.movement m LEFT JOIN itam.audit_event a ON a.entity_id = m.asset_id::text
          AND a.entity_type_code = 30 AND a.action_code = 140 AND a.actor_kind_code = 10 AND a.actor_person_id = m.actor_id
          AND a.delta->'after'->>'baseline_confirmation_key' = $1::text
          AND a.delta->'after'->>'movement_id' = m.movement_id::text AND a.intake_confirmation_key IS NULL
        WHERE m.origin_system_code = 10 AND m.external_id = 'baseline-custody:' || $1::text
        UNION ALL SELECT confirmed_by_actor_id, false, NULL::jsonb FROM itam.intake_confirmation WHERE idempotency_key = $1::uuid`,
        [request.idempotency_key, JSON.stringify(request)]);
      if (result.rows.length > 1) throw new IntakeRefusedError('IdempotencyConflictError');
      return result.rows[0] ?? null;
    },
    async lockUnheldBaseline(assetId, locationId) {
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:' || $1::uuid::text, 0))", [assetId]);
      const result = await tx.query(`SELECT a.active,a.merged_into_id,s.as_of_movement_id,
        EXISTS (SELECT 1 FROM itam.asset_import_row i WHERE i.asset_id=a.asset_id) AS baseline,
        EXISTS (SELECT 1 FROM itam.asset_location l WHERE l.location_id=$2 AND l.active) AS live_location
        FROM itam.asset a LEFT JOIN itam.asset_current_state s USING(asset_id) WHERE a.asset_id=$1`, [assetId, locationId]);
      const row = result.rows[0];
      if (!row) throw new IntakeRefusedError('AssetMissingRefusedError', 404);
      if (!row.active || row.merged_into_id !== null) throw new IntakeRefusedError('IntakeConflictRefusedError');
      if (!row.baseline) throw new IntakeRefusedError('IntakeProvenanceRefusedError', 422);
      if (row.as_of_movement_id !== null) throw new IntakeRefusedError('BaselineCustodyAlreadyRecordedRefusedError');
      if (!row.live_location) throw new IntakeRefusedError('BaselineLocationRefusedError', 422);
    },
    async transactionTime() {
      const result = await tx.query('SELECT transaction_timestamp() AS now');
      return new Date(result.rows[0].now).toISOString();
    },
    async insertConfirmation(request, actorPersonId, receipt) {
      await tx.query(`INSERT INTO itam.intake_confirmation (idempotency_key,asset_id,confirmed_by_actor_id,request_payload,receipt)
        VALUES ($1,$2,$3,$4::jsonb,$5::jsonb)`,
        [request.idempotency_key, request.asset_id, actorPersonId, JSON.stringify(request), JSON.stringify(receipt)]);
    },
    async readContext(assetId) {
      const result = await tx.query(`SELECT a.asset_id, itam.normalise_serial(a.serial_number) AS serial_number,
        itam.normalise_serial(a.serial_number) AS expected_serial, a.current_capture_id AS expected_capture_id,
        (a.active AND a.merged_into_id IS NULL AND s.as_of_movement_id IS NULL
          AND EXISTS (SELECT 1 FROM itam.asset_import_row i WHERE i.asset_id=a.asset_id)) AS baseline_custody_eligible,
        s.as_of_movement_id AS expected_movement_id, c.captured_on::text,
        CASE WHEN c.event_time_is_date_only THEN NULL ELSE to_char(c.event_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END AS observed_at,
        COALESCE(c.confirmed_fields, jsonb_build_object('cpu',a.cpu,'ram',a.ram,'disk',a.disk,'os',a.os,'model',a.model,
          'os_name',NULL,'os_version',NULL,'cpu_family',NULL,'is_intel_mac',NULL)) AS confirmed_fields
        FROM itam.asset a LEFT JOIN itam.asset_current_state s USING (asset_id)
        LEFT JOIN itam.intake_capture c ON c.capture_id = a.current_capture_id WHERE a.asset_id = $1`, [assetId]);
      return result.rows[0] ?? null;
    },
    // proposed_serial is the intended asset identity, which can differ from a
    // nonwinning historical correction's retained observation serial.
    async lockAsset(input: IntakeExpectedVersion & Readonly<{ asset_id: string; proposed_serial: string }>): Promise<void> {
      await tx.query('SELECT itam.intake_lock_asset($1::uuid,$2::text,$3::uuid,$4::uuid,$5::text)', [
        input.asset_id, input.expected_serial, input.expected_capture_id,
        input.expected_movement_id, input.proposed_serial,
      ]);
    },

    async insertCapture(row: IntakeCaptureInsert): Promise<void> {
      await tx.query(`INSERT INTO itam.intake_capture (
        capture_id,confirmation_key,asset_id,confirmed_by_actor_id,is_reversal,
        corrects_capture_id,serial_number,source_code,config_source_code,vendor_system_code,
        enrichment_status_code,raw_vendor_response,confirmed_fields,captured_on,event_at,event_time_is_date_only
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16)`, [
        row.capture_id, row.confirmation_key, row.asset_id, row.confirmed_by_actor_id,
        row.is_reversal, row.corrects_capture_id, row.serial_number, row.source_code,
        row.config_source_code, row.vendor_system_code, row.enrichment_status_code,
        row.raw_vendor_response === null ? null : JSON.stringify(row.raw_vendor_response),
        row.confirmed_fields === null ? null : JSON.stringify(row.confirmed_fields),
        row.captured_on, row.event_at, row.event_time_is_date_only,
      ]);
    },

    async projectCapture(input: IntakeExpectedVersion & Readonly<{ confirmation_key: string }>): Promise<IntakeProjectionResult> {
      const result = await tx.query('SELECT * FROM itam.intake_project_capture($1::uuid,$2::text,$3::uuid,$4::uuid)', [
        input.confirmation_key, input.expected_serial, input.expected_capture_id, input.expected_movement_id,
      ]);
      if (result.rows.length !== 1) throw new Error('intake_project_capture must return one projection result');
      const row = result.rows[0];
      return { capture_id: row.capture_id, current_capture_id: row.current_capture_id, movement_id: row.movement_id };
    },
  };
}
