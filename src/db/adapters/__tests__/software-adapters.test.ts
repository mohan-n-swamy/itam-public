// rigor: small — scoped fix to two named blockers in an existing swarm corrective-review chain
import { describe, expect, it } from 'vitest';
import type { Queryable } from '../../pool.js';
import { createSoftwareLicenceDb, SOFTWARE_ASSIGNMENT_SOURCE } from '../software-adapters.js';

class CapturingQueryable implements Queryable {
  readonly calls: Array<{ text: string; values: readonly unknown[] | undefined }> = [];
  rowsQueue: unknown[][] = [];

  async query(text: string, values?: readonly unknown[]): Promise<{ rows: any[]; rowCount: number | null }> {
    this.calls.push({ text, values });
    const rows = (this.rowsQueue.shift() ?? []) as any[];
    return { rows, rowCount: rows.length };
  }
}

describe('software-adapters insertSeatEvent assignment_source_code roundtrip', () => {
  it('writes assignment_source_code on a seat_assigned insert', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([{
      event_id: 'e1', event_kind_code: 10, request_id: 'r1', product_id: 'p1', person_id: 'per1',
      vendor_seat_external_id: 'pending:r1', vendor_call_outcome: 'pending', origin_system_code: 1,
      assignment_source_code: SOFTWARE_ASSIGNMENT_SOURCE.approved_request,
      event_at: new Date().toISOString(), recorded_at: new Date().toISOString(),
    }]);
    const db = createSoftwareLicenceDb(q as unknown as Queryable);
    const event = await db.insertSeatEvent({
      event_kind: 'seat_assigned', request_id: 'r1', product_id: 'p1', person_id: 'per1',
      actor: { actor_employee_id: 'a1', actor_role_code: 0, origin_system_code: 1 },
      origin_system_code: 1, vendor_call_outcome: 'pending',
      assignment_source_code: SOFTWARE_ASSIGNMENT_SOURCE.approved_request,
      event_at: new Date().toISOString(), recorded_at: new Date().toISOString(),
    });

    expect(q.calls[0]?.text).toContain('assignment_source_code');
    expect(q.calls[0]?.values).toContain(SOFTWARE_ASSIGNMENT_SOURCE.approved_request);
    expect(event.event_kind === 'seat_assigned' && event.assignment_source_code)
      .toBe(SOFTWARE_ASSIGNMENT_SOURCE.approved_request);
  });

  it('omits assignment_source_code on event kinds that do not carry it', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([{
      event_id: 'e2', event_kind_code: 30, person_id: 'per1', leaver_signal_id: 'l1', snapshot_id: 's1',
      proposal_expires_at: new Date().toISOString(),
      event_at: new Date().toISOString(), recorded_at: new Date().toISOString(),
    }]);
    const db = createSoftwareLicenceDb(q as unknown as Queryable);
    await db.insertSeatEvent({
      event_kind: 'reclaim_proposed', person_id: 'per1', leaver_signal_id: 'l1', snapshot_id: 's1',
      proposal_expires_at: new Date().toISOString(),
      event_at: new Date().toISOString(), recorded_at: new Date().toISOString(),
    });
    expect(q.calls[0]?.values?.at(-1)).toBeNull();
  });
});

// rigor: small — corrected per root feedback ("Exact remaining semantics"):
// event-kind inference was rejected as factually wrong (a verified Google
// token with a failed read-back still derived [] from event_kind alone).
// listCurrentSeats no longer joins licence_seat_event or infers steps; the
// adapter always returns outstanding_steps: null, and software-portal.ts's
// session layer reads the true value from the seat's bound
// software_operation receipt instead (tested in swarm-grok-software.test.ts).
describe('software-adapters listCurrentSeats outstanding_steps', () => {
  it('always returns null; this adapter does not infer or store outstanding_steps', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([{
      product_id: 'p1', person_id: 'per1', vendor_seat_external_id: 'pending:r1',
      assigned_at: new Date().toISOString(), assignment_source_code: 1, seat_state_code: 1340,
      last_event_id: 'e2', reclaim_state_code: 20,
    }]);
    const db = createSoftwareLicenceDb(q as unknown as Queryable);
    const [seat] = await db.listCurrentSeats('p1');

    expect(q.calls[0]?.text).not.toContain('LEFT JOIN');
    expect(seat?.outstanding_steps).toBeNull();
  });
});
