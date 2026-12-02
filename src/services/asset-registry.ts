// C7 asset-registry service. Sources: specs/001-itam-phase1/components/C7.md
// and registry-and-movement.md §§ 1.1-1.7: registry owns identity,
// provenance, slow attributes, and merge lineage; custody is delegated to the
// movement writer and current-state projection.

export type AssetRow = Readonly<{
  asset_id: string;
  serial_number: string | null;
  asset_tag: string | null;
  asset_class_code: number;
  person_issuable: boolean;
  location_bound: boolean;
  data_bearing: boolean;
  vendor_or_seller: string | null;
  invoice_number: string | null;
  po_reference: string | null;
  purchase_date: string | null;
  warranty_until: string | null;
  applecare_until: string | null;
  insurance_until: string | null;
  cpu: string | null;
  ram: string | null;
  disk: string | null;
  os: string | null;
  model: string | null;
  config_source_code: number | null;
  config_captured_at: string | null;
  merged_into_id: string | null;
  active: boolean;
  created_at: string;
}>;

export type AssetWithState = AssetRow &
  Readonly<{
    asset_class_alias?: string | null;
    state_code: number | null;
    state_alias: string | null;
    as_of_movement_id: string | null;
    register_facts?: Readonly<{ holder: string | null; holder_kind: 'person' | 'location' | null;
      movement_at: string | null; movement_actor: string | null; verified_custody: boolean;
      inspection_at: string | null; scan_at: string | null; procurement_state: 'pending' | 'received' | 'cancelled' | null }>;
  }>;

export type RegisterAssetInput = Readonly<{
  serial_number?: string | null;
  asset_tag?: string | null;
  asset_class_code: number;
  person_issuable: boolean;
  location_bound: boolean;
  data_bearing: boolean;
  vendor_or_seller?: string | null;
  invoice_number?: string | null;
  po_reference?: string | null;
  purchase_date?: string | null;
  warranty_until?: string | null;
  applecare_until?: string | null;
  insurance_until?: string | null;
  cpu?: string | null;
  ram?: string | null;
  disk?: string | null;
  os?: string | null;
  model?: string | null;
  config_source_code?: number | null;
  config_captured_at?: string | null;
}>;

export type InsertAssetInput = RegisterAssetInput &
  Readonly<{
    serial_number: string | null;
    asset_tag: string | null;
    normalised_serial: string | null;
    vendor_or_seller: string | null;
    invoice_number: string | null;
    po_reference: string | null;
    purchase_date: string | null;
    warranty_until: string | null;
    applecare_until: string | null;
    insurance_until: string | null;
    cpu: string | null;
    ram: string | null;
    disk: string | null;
    os: string | null;
    model: string | null;
    config_source_code: number | null;
    config_captured_at: string | null;
  }>;

export type AssetRef =
  | Readonly<{ asset_id: string }>
  | Readonly<{ raw_serial: string }>
  | Readonly<{ asset_tag: string }>;

export type MergeAssetsInput = Readonly<{
  losing_asset_id: string;
  winning_asset_id: string;
  actor_id: string;
  reason: string;
  merged_at: string;
}>;

export type AssetMovementInput = Readonly<{
  asset_id: string;
  from_state_code: number | null;
  to_state_code: number;
  action_code: number;
  custodian_kind_code: number;
  custodian_person_id: string | null;
  custodian_location_id: string | null;
  actor_kind_code: number;
  actor_id: string;
  origin_system_code: number;
  movement_kind_code: number;
  event_at: string | null;
  attribute_delta: unknown;
  corrects_movement_id?: string | null;
  trigger_code?: number | null;
  loaner_return_by?: string | null;
  external_id?: string | null;
  record_hash?: string | null;
}>;

export type AssetMovementResult = Readonly<{
  movement_id: string;
  state_code: number;
  state_alias: string | null;
  as_of_movement_id: string;
}>;

export type AssetRegistryTx = Readonly<{
  insertAsset(input: InsertAssetInput): Promise<AssetRow>;
  findAssetById(assetId: string): Promise<AssetWithState | null>;
  findAssetByNormalisedSerial(normalisedSerial: string): Promise<AssetWithState | null>;
  findAssetByTag(assetTag: string): Promise<AssetWithState | null>;
  updateAssetIdentity(input: Readonly<{ asset_id: string; serial_number: string | null; asset_tag: string | null }>): Promise<AssetRow>;
  reassignDependentsForMerge(input: MergeAssetsInput): Promise<void>;
  markAssetMerged(input: Readonly<{ losing_asset_id: string; winning_asset_id: string }>): Promise<AssetRow>;
  recordMergeEvent(input: MergeAssetsInput): Promise<void>;
  applyMovement(input: AssetMovementInput): Promise<AssetMovementResult>;
}>;

// House pattern from src/shared/job-runner.ts: service code takes a narrow
// injected DB interface and tests supply fakes, so no live database is needed.
export type AssetRegistryDb = Readonly<{
  transaction<T>(fn: (tx: AssetRegistryTx) => Promise<T>): Promise<T>;
}>;

export class DuplicateNormalisedSerialError extends Error {
  constructor(readonly normalised_serial: string) {
    super(`DuplicateNormalisedSerialError: ${normalised_serial}`);
    this.name = 'DuplicateNormalisedSerialError';
  }
}

export class MergeSelfRefusedError extends Error {
  constructor() {
    super('MergeSelfRefusedError');
    this.name = 'MergeSelfRefusedError';
  }
}

export class NeedsLiveWireError extends Error {
  constructor(readonly marker: string) {
    super(`NEEDS_LIVE_WIRE: ${marker}`);
    this.name = 'NeedsLiveWireError';
  }
}

// Matches migrations/M04-spine.up.sql normalise_serial(): upper(trim(serial)),
// strip every non A-Z/0-9 byte, then NULLIF empty.
export function normaliseSerial(serial: string | null): string | null {
  if (serial === null) {
    return null;
  }
  const normalised = serial.trim().toUpperCase().replaceAll(/[^A-Z0-9]/g, '');
  return normalised === '' ? null : normalised;
}

// Birth provenance comes from registry-and-movement.md § 1.1 and C7: duplicate
// normalised serials are refused before insert; asset tags remain nullable.
export async function registerAsset(db: AssetRegistryDb, input: RegisterAssetInput): Promise<AssetRow> {
  return db.transaction(async (tx) => {
    const normalised_serial = normaliseSerial(input.serial_number ?? null);
    if (normalised_serial !== null && (await tx.findAssetByNormalisedSerial(normalised_serial)) !== null) {
      throw new DuplicateNormalisedSerialError(normalised_serial);
    }

    return tx.insertAsset({
      ...input,
      serial_number: input.serial_number ?? null,
      asset_tag: input.asset_tag ?? null,
      normalised_serial,
      vendor_or_seller: input.vendor_or_seller ?? null,
      invoice_number: input.invoice_number ?? null,
      po_reference: input.po_reference ?? null,
      purchase_date: input.purchase_date ?? null,
      warranty_until: input.warranty_until ?? null,
      applecare_until: input.applecare_until ?? null,
      insurance_until: input.insurance_until ?? null,
      cpu: input.cpu ?? null,
      ram: input.ram ?? null,
      disk: input.disk ?? null,
      os: input.os ?? null,
      model: input.model ?? null,
      config_source_code: input.config_source_code ?? null,
      config_captured_at: input.config_captured_at ?? null,
    });
  });
}

// Read contract from registry-and-movement.md § 1.2: id, normalised serial, or
// tag lookup through the DB seam; no fuzzy serial matching lives in service code.
export async function getAsset(db: AssetRegistryDb, ref: AssetRef): Promise<AssetWithState | null> {
  return db.transaction(async (tx) => {
    if ('asset_id' in ref) {
      return tx.findAssetById(ref.asset_id);
    }
    if ('raw_serial' in ref) {
      const normalised = normaliseSerial(ref.raw_serial);
      return normalised === null ? null : tx.findAssetByNormalisedSerial(normalised);
    }
    return tx.findAssetByTag(ref.asset_tag);
  });
}

// Merge contract from registry-and-movement.md § 1.3: re-point dependents,
// soft-retire loser with merged_into_id, then record the merge. Never delete.
export async function mergeAssets(db: AssetRegistryDb, input: MergeAssetsInput): Promise<AssetRow> {
  if (input.losing_asset_id === input.winning_asset_id) {
    throw new MergeSelfRefusedError();
  }

  return db.transaction(async (tx) => {
    await tx.reassignDependentsForMerge(input);
    const losingAsset = await tx.markAssetMerged({
      losing_asset_id: input.losing_asset_id,
      winning_asset_id: input.winning_asset_id,
    });
    await tx.recordMergeEvent(input);
    return losingAsset;
  });
}

// movement-log is the sole custody writer (registry-and-movement.md § 2.3).
// This wrapper deliberately does not re-decide transition legality.
export async function applyMovement(db: AssetRegistryDb, input: AssetMovementInput): Promise<AssetMovementResult> {
  return db.transaction((tx) => tx.applyMovement(input));
}

// N23 is unresolved in registry-and-movement.md § 1.2, so eligibility cannot
// default to true or false.
export async function getReissueEligibility(): Promise<never> {
  throw new NeedsLiveWireError('N23 minimum-spec and reissue evidence services');
}

/** HTTP transport decision: active register, UUID keyset order; no fleet totals. */
export type AssetFilterValue<T> = T | readonly T[];
export type AssetFilters = Readonly<{ asset_class_code?: AssetFilterValue<number>; state_code?: AssetFilterValue<number>; q?: string;
  purchase_year?: AssetFilterValue<string>; configuration?: AssetFilterValue<'recorded' | 'missing'>; holder_kind?: AssetFilterValue<'person' | 'location' | 'unrecorded'>;
  inspection?: AssetFilterValue<'recorded' | 'missing'>; scan?: AssetFilterValue<'recorded' | 'missing'>;
  verified_custody?: AssetFilterValue<boolean>; custody_state_missing?: AssetFilterValue<boolean>; location_id?: string }>;
export type AssetFilterGroup = Readonly<{ id: string; label: string; options: readonly { value: string; label: string }[] }>;
export type AssetListQuery = AssetFilters & Readonly<{ limit: number; after?: string }>;
export type AssetListPage = Readonly<{ rows: readonly AssetWithState[]; next_cursor: string | null; filter_groups?: readonly AssetFilterGroup[] }>;
export type AssetListDb = Readonly<{ readAssetPage(query: AssetListQuery): Promise<readonly AssetWithState[]>;
  readAssetFilters?(): Promise<readonly AssetFilterGroup[]> }>;
export async function listAssets(db: AssetListDb, query: AssetListQuery): Promise<AssetListPage> {
  const [found, filters] = await Promise.all([db.readAssetPage(query), db.readAssetFilters?.()]);
  const rows = found.slice(0, query.limit);
  return { rows, next_cursor: found.length > query.limit ? rows[rows.length - 1]!.asset_id : null,
    ...(filters === undefined ? {} : { filter_groups: filters }) };
}
