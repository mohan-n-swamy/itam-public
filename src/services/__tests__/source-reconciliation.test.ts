import { describe, expect, it, vi } from 'vitest';
import type { DbHandle, Queryable } from '../../db/pool.js';
import { confirmSourceRow, parseSourceReconciliationInput } from '../source-reconciliation.js';

const row = '00000000-0000-4000-8000-000000000001';
const key = '00000000-0000-4000-8000-000000000002';

describe('source reconciliation confirmation', () => {
  it('accepts editable verified fields and rejects unknown fields', () => {
    expect(parseSourceReconciliationInput(row, { idempotency_key: key, observed_at: '2026-09-10T10:00:00+05:30',
      verified_fields: { vendor: 'Dell', employee_id: 'EMP-1', asset_status: 'In Use' } })).toMatchObject({
      staging_row_id: row, idempotency_key: key, verified_fields: { vendor: 'Dell', employee_id: 'EMP-1', asset_status: 'In Use' },
    });
    expect(() => parseSourceReconciliationInput(row, { idempotency_key: key, observed_at: '2026-09-10T10:00:00Z', verified_fields: { forged: 'x' } })).toThrow('SourceReconciliationInputRefused');
  });

  it('inserts an append-only confirmation tied to the staged row and actor', async () => {
    const tx: Queryable = { query: vi.fn()
      .mockResolvedValueOnce({ rows: [{ person_id: 'ItOpsLead' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({ rows: [{ staging_row_id: row, asset_id: '00000000-0000-4000-8000-000000000003' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [{ confirmation_id: '00000000-0000-4000-8000-000000000004', staging_row_id: row, asset_id: '00000000-0000-4000-8000-000000000003', idempotency_key: key, recorded_at: '2026-09-10T05:00:00.000Z' }], rowCount: 1 }) };
    const db = { transaction: async <T>(fn: (tx: Queryable) => Promise<T>) => fn(tx), query: vi.fn(), end: vi.fn() } as unknown as DbHandle;
    const result = await confirmSourceRow(db, 'ItOpsLead', parseSourceReconciliationInput(row, { idempotency_key: key, observed_at: '2026-09-10T10:00:00+05:30', verified_fields: { location: 'HQ Tower' } }));
    expect(result.confirmation_id).toBe('00000000-0000-4000-8000-000000000004');
    expect(vi.mocked(tx.query).mock.calls.at(-1)?.[0]).toContain('INSERT INTO itam.source_reconciliation_confirmation');
  });
});
