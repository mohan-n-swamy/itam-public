/** Current custody or accepted location-bound assignment wins; historical import is only a fallback before custody exists. */
export function requestAssetOwnership(asset: string, person: string): string {
  return `(EXISTS (SELECT 1 FROM itam.asset_current_state own WHERE own.asset_id=${asset} AND own.custodian_person_id=${person})
    OR EXISTS (SELECT 1 FROM itam.asset_current_state own JOIN itam.movement accepted ON accepted.movement_id=own.as_of_movement_id
      WHERE own.asset_id=${asset} AND own.state_code=130 AND own.custodian_person_id IS NULL
        AND accepted.attribute_delta->'uploaded_custody_acceptance'->>'asset_id'=${asset}::text
        AND accepted.attribute_delta->'uploaded_custody_acceptance'->'target'->>'assigned_person_id'=${person}
        AND accepted.attribute_delta->'uploaded_custody_acceptance'->'target'->>'state_code'='130'
        AND accepted.attribute_delta->'uploaded_custody_acceptance'->'target'->>'location_id'=own.custodian_location_id::text)
    OR EXISTS (SELECT 1 FROM itam.asset_import_row i JOIN itam.legacy_import_staging s USING(staging_row_id)
      JOIN itam.people_employee p ON p.person_id=${person}
      WHERE i.asset_id=${asset}
        AND NOT EXISTS (SELECT 1 FROM itam.asset_current_state current WHERE current.asset_id=${asset} AND current.as_of_movement_id IS NOT NULL)
        AND s.sheet_tab <> 'Printer Asset Register'
        AND NULLIF(btrim(s.row_payload->>16),'')=p.hrms_employee_id
        AND (SELECT count(*) FROM itam.people_employee other WHERE other.hrms_employee_id=p.hrms_employee_id)=1))`;
}
