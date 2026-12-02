import { describe, expect, it } from 'vitest';
import {
  assertNoFleetTotal,
  assertReportGrainSpecified,
  assertReportRefusal,
  FleetTotalRefusedError,
  getSavedSlice,
  needsLiveWireDigestRenderer,
  OmittedFigureError,
  runSavedSlice,
  saveSlice,
  SavedSliceNotFoundError,
  SchemaPendingReportError,
  type ReportEngineDb,
  type ReportQueryRequest,
  type ReportReader,
  type ReportResult,
  type SavedSliceDimensionRow,
  type SavedSliceRow,
} from '../report-engine.js';

type MemoryDb = ReportEngineDb & Readonly<{ slices: SavedSliceRow[]; dimensions: SavedSliceDimensionRow[] }>;

function makeDb(): MemoryDb {
  const slices: SavedSliceRow[] = [];
  const dimensions: SavedSliceDimensionRow[] = [];
  const db: MemoryDb = {
    slices,
    dimensions,
    async transaction<T>(fn: (tx: ReportEngineDb) => Promise<T>): Promise<T> {
      return fn(db);
    },
    async insertSavedSlice(row: SavedSliceRow): Promise<void> {
      slices.push(row);
    },
    async insertSavedSliceDimension(row: SavedSliceDimensionRow): Promise<void> {
      if (
        dimensions.some(
          (existing: SavedSliceDimensionRow): boolean =>
            existing.saved_slice_id === row.saved_slice_id &&
            existing.dimension === row.dimension &&
            existing.value === row.value,
        )
      ) {
        throw new Error('saved_slice_dimension_one_row_per_value');
      }
      dimensions.push(row);
    },
    async findSavedSlice(saved_slice_id: string): Promise<SavedSliceRow | null> {
      return slices.find((row: SavedSliceRow): boolean => row.saved_slice_id === saved_slice_id) ?? null;
    },
    async listSavedSliceDimensions(saved_slice_id: string): Promise<readonly SavedSliceDimensionRow[]> {
      return dimensions.filter((row: SavedSliceDimensionRow): boolean => row.saved_slice_id === saved_slice_id);
    },
  };
  return db;
}

const NOW = new Date('2026-08-24T04:00:00.000Z');

describe('report-engine: saved slices', () => {
  it('stores a named slice definition over M09 dimensions, never a figure cache', async () => {
    const db = makeDb();
    const definition = await saveSlice(db, {
      saved_slice_id: '11111111-1111-4111-8111-111111111111',
      owner_person_id: 'person-1',
      name: 'Bengaluru lab estate',
      created_at: NOW,
      dimensions: [
        { dimension: 'city', value: 'Bengaluru' },
        { dimension: 'status', value: 'held' },
        { dimension: 'status', value: 'issued' },
      ],
    });

    expect(definition.slice).toEqual({
      saved_slice_id: '11111111-1111-4111-8111-111111111111',
      owner_person_id: 'person-1',
      name: 'Bengaluru lab estate',
      created_at: NOW,
    });
    expect(definition.dimensions).toHaveLength(3);
    expect(Object.keys(definition.slice)).not.toContain('figure_paise');
    expect(Object.keys(definition.slice)).not.toContain('computed_at');
    expect(Object.keys(definition.slice)).not.toContain('visibility');
  });

  it('append-only versions are new saved_slice rows; older definitions remain runnable', async () => {
    const db = makeDb();
    await saveSlice(db, {
      saved_slice_id: 'v1',
      owner_person_id: 'person-1',
      name: 'slice v1',
      created_at: NOW,
      dimensions: [{ dimension: 'city', value: 'Bengaluru' }],
    });
    await saveSlice(db, {
      saved_slice_id: 'v2',
      owner_person_id: 'person-1',
      name: 'slice v2',
      created_at: new Date('2026-08-25T04:00:00.000Z'),
      dimensions: [{ dimension: 'city', value: 'Hyderabad' }],
    });

    expect(db.slices).toHaveLength(2);
    await expect(getSavedSlice(db, 'v1')).resolves.toMatchObject({ slice: { name: 'slice v1' } });
    await expect(getSavedSlice(db, 'v2')).resolves.toMatchObject({ slice: { name: 'slice v2' } });
  });

  it('refuses duplicate identical dimension rows through the table-shaped db boundary', async () => {
    const db = makeDb();
    await expect(
      saveSlice(db, {
        saved_slice_id: 'dup',
        owner_person_id: 'person-1',
        name: 'dup probe',
        dimensions: [
          { dimension: 'city', value: 'Bengaluru' },
          { dimension: 'city', value: 'Bengaluru' },
        ],
      }),
    ).rejects.toThrow('saved_slice_dimension_one_row_per_value');
  });
});

describe('report-engine: runSavedSlice assembles a reader request, never SQL', () => {
  it('passes a typed request object carrying slice, as_of, drill and blend prohibitions', async () => {
    const db = makeDb();
    await saveSlice(db, {
      saved_slice_id: 'slice-1',
      owner_person_id: 'person-1',
      name: 'Deployable stock',
      created_at: NOW,
      dimensions: [
        { dimension: 'city', value: 'Bengaluru' },
        { dimension: 'location', value: 'HQ' },
      ],
    });
    const seen: ReportQueryRequest[] = [];
    const reader: ReportReader = {
      async run(request: ReportQueryRequest): Promise<ReportResult> {
        seen.push(request);
        return { report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures: [], omissions: [] };
      },
    };

    const result = await runSavedSlice(
      { db, reader },
      { saved_slice_id: 'slice-1', report_code: 'R2', requested_by_person_id: 'person-1', as_of: '2026-08-24' },
    );

    expect(result.report_code).toBe('R2');
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      report_code: 'R2',
      as_of: '2026-08-24',
      requested_by_person_id: 'person-1',
      require_slice_and_as_at: true,
      require_drillable_evidence: true,
      prohibit_blended_money: true,
      prohibit_fleet_total: true,
    });
    expect(JSON.stringify(seen[0])).not.toMatch(/\bselect\b|\bfrom\b/i);
  });

  it('requires live admin read permission on every cross-owner run and retains the requesting actor', async () => {
    const db = makeDb();
    await saveSlice(db, { saved_slice_id: 'private', owner_person_id: 'owner', name: 'private', dimensions: [] });
    let allowed = true;
    const checked: string[] = [];
    const seen: ReportQueryRequest[] = [];
    const deps = { db, canReadOrganizationSlices: async (person: string) => { checked.push(person); return allowed; },
      reader: { run: async (request: ReportQueryRequest): Promise<ReportResult> => {
        seen.push(request);
        return { report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures: [], omissions: [] };
      } } };
    const input = { saved_slice_id: 'private', requested_by_person_id: 'admin', report_code: 'R2' as const, as_of: '2026-08-24' };
    await runSavedSlice(deps, input);
    expect(seen[0]?.requested_by_person_id).toBe('admin');
    expect(seen[0]?.slice.slice.owner_person_id).toBe('owner');
    allowed = false;
    await expect(runSavedSlice(deps, input)).rejects.toThrow('private to its creator');
    expect(checked).toEqual(['admin', 'admin']);
    expect(seen).toHaveLength(1);
  });

  it('refuses missing or private slices instead of replaying a cached figure', async () => {
    const db = makeDb();
    const reader: ReportReader = { run: async (request: ReportQueryRequest): Promise<ReportResult> => ({ report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures: [], omissions: [] }) };
    await expect(
      runSavedSlice(
        { db, reader },
        { saved_slice_id: 'missing', report_code: 'R2', requested_by_person_id: 'person-1', as_of: '2026-08-24' },
      ),
    ).rejects.toThrow(SavedSliceNotFoundError);

    await saveSlice(db, {
      saved_slice_id: 'private',
      owner_person_id: 'person-1',
      name: 'private',
      dimensions: [{ dimension: 'city', value: 'Bengaluru' }],
    });
    await expect(
      runSavedSlice(
        { db, reader },
        { saved_slice_id: 'private', report_code: 'R2', requested_by_person_id: 'person-2', as_of: '2026-08-24' },
      ),
    ).rejects.toThrow('private to its creator');
  });
});

describe('report-engine: refusals and schema-pending wires', () => {
  it('refuses the fleet total with the Claimed nowhere contract wording', () => {
    expect(() => assertNoFleetTotal('R1')).toThrow(FleetTotalRefusedError);
    expect(() => assertNoFleetTotal('R1')).toThrow('Claimed nowhere');
    expect(() => assertNoFleetTotal('R1')).toThrow('no fleet total is printed by any surface');
  });

  it('throws SCHEMA-PENDING / NEEDS_LIVE_WIRE for report grains the LLD never specified', () => {
    expect(() => assertReportGrainSpecified('R30')).toThrow(SchemaPendingReportError);
    expect(() => assertReportGrainSpecified('R30')).toThrow('NEEDS_LIVE_WIRE N99');
    expect(() => assertReportGrainSpecified('R14')).not.toThrow(); // R14's replacement wave is read live by report-finance-readers
    expect(() => assertReportGrainSpecified('R16')).not.toThrow(); // R16 is read by report-finance-readers from budget lines and the spend manifest
    expect(() => needsLiveWireDigestRenderer()).toThrow('NEEDS_LIVE_WIRE N97');
  });

  it('refuses a non-date as_of because every number must be sliced and dated', async () => {
    const db = makeDb();
    const reader: ReportReader = { run: async (request: ReportQueryRequest): Promise<ReportResult> => ({ report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures: [], omissions: [] }) };
    await saveSlice(db, {
      saved_slice_id: 'slice-1',
      owner_person_id: 'person-1',
      name: 'slice',
      dimensions: [{ dimension: 'city', value: 'Bengaluru' }],
    });
    await expect(
      runSavedSlice(
        { db, reader },
        {
          saved_slice_id: 'slice-1',
          report_code: 'R2',
          requested_by_person_id: 'person-1',
          as_of: '2026-08-24T00:00:00.000Z',
        },
      ),
    ).rejects.toThrow(OmittedFigureError);
  });

  it('carries one named refusal per report-engine contract line', () => {
    expect(() => assertReportRefusal('write_path')).toThrow('No write path, anywhere.');
    expect(() => assertReportRefusal('invented_figure')).toThrow('No invented figures, ever.');
    expect(() => assertReportRefusal('unsliced_undated')).toThrow('No unsliced, undated number.');
    expect(() => assertReportRefusal('undrillable_figure')).toThrow('No undrillable figure.');
    expect(() => assertReportRefusal('blended_money')).toThrow('No blended money.');
    expect(() => assertReportRefusal('pii_in_channel')).toThrow('No PII in channels.');
    expect(() => assertReportRefusal('silent_digest_failure')).toThrow('No silent failure.');
  });
});
