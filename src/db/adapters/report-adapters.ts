// report-adapters — pg-backed implementations for the report lane over
// src/db/pool.ts's Queryable/DbHandle, following watcher-adapters.ts's own
// convention: parameterised SQL only, row mapping to the service's row types,
// no error translation (whatever pg throws propagates; translation is the
// service's job). search_path is pinned to itam per connection (pool.ts), so
// statements use the same unqualified names the migrations use.
//
// createReportEngineDb mirrors the four ReportEngineDb methods already landed
// in money-adapters.ts (createReportEngineAdapter) column-for-column against
// M09's itam.saved_slice / itam.saved_slice_dimension, and adds the S37 list
// read (SavedSliceListDb, report-engine.ts). It exists because the portal
// needs the engine boundary bound to the portal's own read/write transaction,
// which the DbHandle-level factory cannot express.

import type { DbHandle, Queryable } from '../pool.js';
import type {
  ReportEngineDb,
  SavedSliceDimensionRow,
  SavedSliceListDb,
  SavedSliceRow,
} from '../../services/report-engine.js';

export type ReportPortalEngineDb = ReportEngineDb & SavedSliceListDb;

function mapSavedSliceRow(r: Record<string, unknown>): SavedSliceRow {
  return {
    saved_slice_id: r.saved_slice_id as string,
    owner_person_id: r.owner_person_id as string,
    name: r.name as string,
    created_at: r.created_at as Date,
  };
}

function mapDimensionRow(r: Record<string, unknown>): SavedSliceDimensionRow {
  return {
    saved_slice_id: r.saved_slice_id as string,
    dimension: r.dimension as SavedSliceDimensionRow['dimension'],
    value: r.value as string,
  };
}

function bindReportEngineDb(q: Queryable): ReportPortalEngineDb {
  const self: ReportPortalEngineDb = {
    async transaction<T>(fn: (tx: ReportEngineDb) => Promise<T>): Promise<T> {
      return fn(self);
    },
    async insertSavedSlice(row: SavedSliceRow): Promise<void> {
      await q.query(
        'INSERT INTO saved_slice (saved_slice_id, owner_person_id, name, created_at) VALUES ($1, $2, $3, $4)',
        [row.saved_slice_id, row.owner_person_id, row.name, row.created_at],
      );
    },
    async insertSavedSliceDimension(row: SavedSliceDimensionRow): Promise<void> {
      await q.query(
        'INSERT INTO saved_slice_dimension (saved_slice_id, dimension, value) VALUES ($1, $2, $3)',
        [row.saved_slice_id, row.dimension, row.value],
      );
    },
    async findSavedSlice(saved_slice_id: string): Promise<SavedSliceRow | null> {
      const res = await q.query(
        'SELECT saved_slice_id, owner_person_id, name, created_at FROM saved_slice WHERE saved_slice_id = $1',
        [saved_slice_id],
      );
      return res.rows.length === 0 ? null : mapSavedSliceRow(res.rows[0]);
    },
    async listSavedSliceDimensions(saved_slice_id: string): Promise<readonly SavedSliceDimensionRow[]> {
      const res = await q.query(
        'SELECT saved_slice_id, dimension, value FROM saved_slice_dimension WHERE saved_slice_id = $1 ORDER BY dimension, value',
        [saved_slice_id],
      );
      return res.rows.map(mapDimensionRow);
    },
    async listSavedSlicesForOwner(owner_person_id: string): Promise<readonly SavedSliceRow[]> {
      const res = await q.query(
        'SELECT saved_slice_id, owner_person_id, name, created_at FROM saved_slice WHERE owner_person_id = $1 ORDER BY created_at DESC, saved_slice_id',
        [owner_person_id],
      );
      return res.rows.map(mapSavedSliceRow);
    },
  };
  return self;
}

/** Binds the engine boundary to one transaction (or the pool's top-level
 * query surface). The real BEGIN/COMMIT happens in the caller. */
export function createReportEngineTx(tx: Queryable): ReportPortalEngineDb {
  return bindReportEngineDb(tx);
}

/** DbHandle-level factory mirroring watcher-adapters' createReconciliationDb:
 * the top-level `transaction` is the one real BEGIN/COMMIT/ROLLBACK. */
export function createReportEngineDb(db: DbHandle): ReportPortalEngineDb {
  const top = bindReportEngineDb(db);
  return {
    ...top,
    async transaction<T>(fn: (tx: ReportPortalEngineDb) => Promise<T>): Promise<T> {
      return db.transaction((tx: Queryable) => fn(bindReportEngineDb(tx)));
    },
  };
}
