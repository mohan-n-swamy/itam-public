import { listAssets } from '../asset-registry.js';
import { describe, expect, it } from "vitest";
import {
  applyMovement,
  type AssetMovementInput,
  type AssetMovementResult,
  type AssetRegistryDb,
  type AssetRegistryTx,
  type AssetRow,
  DuplicateNormalisedSerialError,
  getAsset,
  getReissueEligibility,
  mergeAssets,
  MergeSelfRefusedError,
  NeedsLiveWireError,
  normaliseSerial,
  registerAsset,
} from "../asset-registry.js";

type Event = Readonly<{ name: string; value?: unknown }>;

const baseAsset: AssetRow = {
  asset_id: "asset-1",
  serial_number: null,
  asset_tag: null,
  asset_class_code: 10,
  person_issuable: true,
  location_bound: false,
  data_bearing: true,
  vendor_or_seller: null,
  invoice_number: null,
  po_reference: null,
  purchase_date: null,
  warranty_until: null,
  applecare_until: null,
  insurance_until: null,
  cpu: null,
  ram: null,
  disk: null,
  os: null,
  model: null,
  config_source_code: null,
  config_captured_at: null,
  merged_into_id: null,
  active: true,
  created_at: "2026-08-24T00:00:00.000Z",
};

function withState(asset: AssetRow) {
  return {
    ...asset,
    state_code: 110,
    state_alias: "Available",
    as_of_movement_id: "movement-1",
  };
}

class MemoryTx implements AssetRegistryTx {
  readonly events: Event[] = [];
  readonly assets = new Map<string, AssetRow>();
  nextAssetId = 1;
  movementError: Error | null = null;

  async insertAsset(input: Parameters<AssetRegistryTx["insertAsset"]>[0]): Promise<AssetRow> {
    this.events.push({ name: "insertAsset", value: input });
    const asset = {
      ...baseAsset,
      ...input,
      asset_id: `asset-${this.nextAssetId}`,
      serial_number: input.serial_number,
      asset_tag: input.asset_tag,
      merged_into_id: null,
      active: true,
      created_at: "2026-08-24T00:00:00.000Z",
    };
    this.nextAssetId += 1;
    this.assets.set(asset.asset_id, asset);
    return asset;
  }

  async findAssetById(assetId: string): Promise<ReturnType<typeof withState> | null> {
    this.events.push({ name: "findAssetById", value: assetId });
    const asset = this.assets.get(assetId);
    return asset === undefined ? null : withState(asset);
  }

  async findAssetByNormalisedSerial(normalisedSerial: string): Promise<ReturnType<typeof withState> | null> {
    this.events.push({ name: "findAssetByNormalisedSerial", value: normalisedSerial });
    for (const asset of this.assets.values()) {
      if (normaliseSerial(asset.serial_number) === normalisedSerial) {
        return withState(asset);
      }
    }
    return null;
  }

  async findAssetByTag(assetTag: string): Promise<ReturnType<typeof withState> | null> {
    this.events.push({ name: "findAssetByTag", value: assetTag });
    for (const asset of this.assets.values()) {
      if (asset.asset_tag === assetTag) {
        return withState(asset);
      }
    }
    return null;
  }

  async updateAssetIdentity(input: Parameters<AssetRegistryTx["updateAssetIdentity"]>[0]): Promise<AssetRow> {
    this.events.push({ name: "updateAssetIdentity", value: input });
    const asset = this.assets.get(input.asset_id);
    if (asset === undefined) {
      throw new Error("missing asset in memory tx");
    }
    const updated = { ...asset, ...input, serial_number: input.serial_number, asset_tag: input.asset_tag };
    this.assets.set(updated.asset_id, updated);
    return updated;
  }

  async markAssetMerged(input: Parameters<AssetRegistryTx["markAssetMerged"]>[0]): Promise<AssetRow> {
    this.events.push({ name: "markAssetMerged", value: input });
    const asset = this.assets.get(input.losing_asset_id);
    if (asset === undefined) {
      throw new Error("missing asset in memory tx");
    }
    const updated = { ...asset, active: false, merged_into_id: input.winning_asset_id };
    this.assets.set(updated.asset_id, updated);
    return updated;
  }

  async reassignDependentsForMerge(input: Parameters<AssetRegistryTx["reassignDependentsForMerge"]>[0]): Promise<void> {
    this.events.push({ name: "reassignDependentsForMerge", value: input });
  }

  async recordMergeEvent(input: Parameters<AssetRegistryTx["recordMergeEvent"]>[0]): Promise<void> {
    this.events.push({ name: "recordMergeEvent", value: input });
  }

  async applyMovement(input: AssetMovementInput): Promise<AssetMovementResult> {
    this.events.push({ name: "applyMovement", value: input });
    if (this.movementError !== null) {
      throw this.movementError;
    }
    return {
      movement_id: "movement-2",
      state_code: input.to_state_code,
      state_alias: "Issued to person",
      as_of_movement_id: "movement-2",
    };
  }
}

class MemoryDb implements AssetRegistryDb {
  constructor(readonly tx: MemoryTx) {}

  async transaction<T>(fn: (tx: AssetRegistryTx) => Promise<T>): Promise<T> {
    this.tx.events.push({ name: "transaction:start" });
    try {
      const result = await fn(this.tx);
      this.tx.events.push({ name: "transaction:commit" });
      return result;
    } catch (error) {
      this.tx.events.push({ name: "transaction:rollback" });
      throw error;
    }
  }
}

function makeDb(): MemoryDb {
  return new MemoryDb(new MemoryTx());
}

describe("asset-registry service", () => {
  it("normalises serials exactly like M04 normalise_serial", () => {
    expect(normaliseSerial(" sn-1234 ")).toBe("SN1234");
    expect(normaliseSerial("a/b.c_ 09")).toBe("ABC09");
    expect(normaliseSerial(" -- ")).toBeNull();
    expect(normaliseSerial(null)).toBeNull();
  });

  it("registers birth provenance and refuses duplicate normalised serials", async () => {
    const db = makeDb();
    const first = await registerAsset(db, {
      serial_number: " sn-1234 ",
      asset_tag: "ORG-1",
      asset_class_code: 10,
      person_issuable: true,
      location_bound: false,
      data_bearing: true,
      vendor_or_seller: "Vendor",
      invoice_number: "INV-1",
      po_reference: "PO-1",
      purchase_date: "2026-08-24",
      warranty_until: "2027-08-24",
      applecare_until: null,
      insurance_until: "2027-08-24",
    });

    expect(first.asset_id).toBe("asset-1");
    expect(db.tx.events.find((event: Event) => event.name === "insertAsset")?.value).toMatchObject({
      normalised_serial: "SN1234",
      vendor_or_seller: "Vendor",
      invoice_number: "INV-1",
      po_reference: "PO-1",
      warranty_until: "2027-08-24",
    });

    await expect(registerAsset(db, {
      serial_number: "SN 1234",
      asset_class_code: 10,
      person_issuable: true,
      location_bound: false,
      data_bearing: true,
    })).rejects.toEqual(new DuplicateNormalisedSerialError("SN1234"));
  });

  it("reads by id, normalised serial, and asset tag through the db interface", async () => {
    const db = makeDb();
    await registerAsset(db, {
      serial_number: "org.77",
      asset_tag: "ORG-77",
      asset_class_code: 10,
      person_issuable: true,
      location_bound: false,
      data_bearing: true,
    });

    await expect(getAsset(db, { asset_id: "asset-1" })).resolves.toMatchObject({ asset_id: "asset-1" });
    await expect(getAsset(db, { raw_serial: " ORG-77 " })).resolves.toMatchObject({ asset_id: "asset-1" });
    await expect(getAsset(db, { asset_tag: "ORG-77" })).resolves.toMatchObject({ asset_id: "asset-1" });
    expect(db.tx.events.map((event: Event) => event.name)).toContain("findAssetByNormalisedSerial");
  });

  it("merges by soft-retiring losing asset and recording merge order", async () => {
    const db = makeDb();
    await registerAsset(db, {
      serial_number: "win-1",
      asset_class_code: 10,
      person_issuable: true,
      location_bound: false,
      data_bearing: true,
    });
    await registerAsset(db, {
      serial_number: "lose-1",
      asset_class_code: 10,
      person_issuable: true,
      location_bound: false,
      data_bearing: true,
    });

    const merged = await mergeAssets(db, {
      losing_asset_id: "asset-2",
      winning_asset_id: "asset-1",
      actor_id: "actor-1",
      reason: "duplicate serial found in reconciliation",
      merged_at: "2026-08-24T00:00:00.000Z",
    });

    expect(merged).toMatchObject({ asset_id: "asset-2", active: false, merged_into_id: "asset-1" });
    expect(db.tx.events.map((event: Event) => event.name)).toEqual(expect.arrayContaining([
      "reassignDependentsForMerge",
      "markAssetMerged",
      "recordMergeEvent",
    ]));
    await expect(mergeAssets(db, {
      losing_asset_id: "asset-1",
      winning_asset_id: "asset-1",
      actor_id: "actor-1",
      reason: "same row",
      merged_at: "2026-08-24T00:00:00.000Z",
    })).rejects.toEqual(new MergeSelfRefusedError());
  });

  it("surfaces applyMovement db refusals without re-deciding custody rules", async () => {
    const db = makeDb();
    db.tx.movementError = new Error("IllegalTransitionRefusedError");

    await expect(applyMovement(db, {
      asset_id: "asset-1",
      from_state_code: 110,
      to_state_code: 120,
      action_code: 10,
      custodian_kind_code: 10,
      custodian_person_id: "person-1",
      custodian_location_id: null,
      actor_kind_code: 10,
      actor_id: "actor-1",
      origin_system_code: 10,
      movement_kind_code: 10,
      event_at: "2026-08-24T00:00:00.000Z",
      attribute_delta: null,
    })).rejects.toThrow("IllegalTransitionRefusedError");

    expect(db.tx.events.map((event: Event) => event.name)).toEqual([
      "transaction:start",
      "applyMovement",
      "transaction:rollback",
    ]);
  });

  it("refuses reissue eligibility while N23 live wire is unresolved", async () => {
    await expect(getReissueEligibility()).rejects.toEqual(
      new NeedsLiveWireError("N23 minimum-spec and reissue evidence services"),
    );
  });
});

describe('asset list keyset page boundary', () => {
  it('uses lookahead without repeating the boundary row; last page has no cursor', async () => {
    const rows = [1, 2, 3].map((n) => ({ asset_id: `00000000-0000-0000-0000-00000000000${n}` })) as import('../asset-registry.js').AssetWithState[];
    const db = { readAssetPage: async (q: import('../asset-registry.js').AssetListQuery) => rows.filter((r) => !q.after || r.asset_id > q.after).slice(0, q.limit + 1) };
    const first = await listAssets(db, { limit: 2 });
    const second = await listAssets(db, { limit: 2, after: first.next_cursor! });
    expect(first.rows.map((r) => r.asset_id)).toEqual(rows.slice(0, 2).map((r) => r.asset_id));
    expect(second.rows.map((r) => r.asset_id)).toEqual([rows[2]!.asset_id]);
    expect(second.next_cursor).toBeNull();
    expect(await listAssets(db, { limit: 2, after: rows[2]!.asset_id })).toEqual({ rows: [], next_cursor: null });
  });
});
