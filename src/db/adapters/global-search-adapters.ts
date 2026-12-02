import type { DbHandle } from '../pool.js';
import { readPortalRequest } from '../../services/request-workflow.js';
import type { GlobalSearchDb } from '../../services/global-search.js';
import { createRequestPortalDb } from './door-adapters.js';

const ASSET_SCOPE = `EXISTS (
  SELECT 1 FROM people_employee p JOIN auth_role_member role ON role.person_id = p.person_id
   WHERE p.person_id = $2 AND p.status = 'active'
     AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
     AND role.role_code IN (10, 50, 70) AND role.revoked_at IS NULL
     AND EXISTS (SELECT 1 FROM sync_state WHERE source = 'hrms.employee_master' AND status = 'ok'
       AND last_synced_at > now() - interval '24 hours' AND last_synced_at <= now())
)`;

/** Adapter deliberately returns only identifiers; portal/read services own all display fields. */
export function createGlobalSearchDb(db: DbHandle): GlobalSearchDb {
  const portal = createRequestPortalDb(db);
  return {
    async findActiveAssetByTag(tag, person_id) {
      const result = await db.query(`SELECT asset_id FROM asset
        WHERE asset_tag = $1 AND active AND merged_into_id IS NULL AND ${ASSET_SCOPE}`, [tag, person_id]);
      return result.rows[0] ? { asset_id: String(result.rows[0].asset_id) } : null;
    },
    async findActiveAssetByNormalisedSerial(serial, person_id) {
      const result = await db.query(`SELECT asset_id FROM asset
        WHERE normalise_serial(serial_number) = $1 AND active AND merged_into_id IS NULL AND ${ASSET_SCOPE}`, [serial, person_id]);
      return result.rows[0] ? { asset_id: String(result.rows[0].asset_id) } : null;
    },
    async findScopedRequestByReference(reference, person_id) {
      const candidate = await db.query('SELECT request_id FROM request WHERE request_ref = $1', [reference]);
      if (!candidate.rows[0]) return null;
      const read = await readPortalRequest(portal, String(candidate.rows[0].request_id), person_id);
      return read ? { request_id: read.request.request_id } : null;
    },
  };
}
