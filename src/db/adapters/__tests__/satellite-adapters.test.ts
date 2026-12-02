import { describe, expect, it } from 'vitest';
import type { Queryable } from '../../pool.js';
import {
  NeedsLiveWireError,
  createBulkRunnerDb,
  createConnectionServiceDb,
  createLicenceEngineDb,
  createNotificationDeliveryDb,
  createSecurityGateDb,
  createWorkProfileDb,
  open_markers,
} from '../satellite-adapters.js';
import type { HolderRef } from '../../../services/connection-service.js';
import type { GateActor } from '../../../services/security-gate.js';
import type { LicenceCodeTable } from '../../../services/licence-engine.js';
import type { NotificationCodeTable } from '../../../services/notification.js';

type CapturedQuery = Readonly<{ text: string; values: readonly unknown[] | undefined }>;

function sql(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

class CapturingQueryable implements Queryable {
  readonly calls: CapturedQuery[] = [];
  private readonly replies: { rows: unknown[]; rowCount: number | null }[];

  constructor(replies: { rows: unknown[]; rowCount?: number | null }[] = []) {
    this.replies = replies.map((reply: { rows: unknown[]; rowCount?: number | null }) => ({
      rows: reply.rows,
      rowCount: reply.rowCount ?? reply.rows.length,
    }));
  }

  async query(text: string, values?: readonly unknown[]): Promise<{ rows: any[]; rowCount: number | null }> {
    this.calls.push({ text, values });
    const reply = this.replies.shift();
    if (!reply) return { rows: [], rowCount: 0 };
    return { rows: reply.rows as any[], rowCount: reply.rowCount };
  }
}

class ThrowingQueryable implements Queryable {
  constructor(private readonly error: Error) {}
  async query(): Promise<{ rows: any[]; rowCount: number | null }> {
    throw this.error;
  }
}

class CapturingHandle extends CapturingQueryable {
  async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
    return fn(this);
  }
  async end(): Promise<void> {}
}

const NULL_HOLDER: HolderRef = { kind: null, holder_person_ref: null, holder_location_ref: null, accountable_person_ref: null };

const HUMAN: GateActor = { actor_kind_code: 10, actor_id: 'P-1' };

const LICENCE_CODES: LicenceCodeTable = {
  codeFor: (vocabulary, alias) => {
    if (vocabulary === 'seat_event_kind') {
      const table: Record<string, number> = { seat_assigned: 1, assignment_blocked: 2, reversal: 8 };
      return table[alias] ?? 0;
    }
    if (vocabulary === 'reclaim_state') {
      const table: Record<string, number> = { pending: 1, incomplete: 2, complete: 3 };
      return table[alias] ?? 0;
    }
    return 0;
  },
  aliasFor: (vocabulary, code) => {
    if (vocabulary === 'seat_event_kind') {
      const table: Record<number, string> = { 1: 'seat_assigned', 2: 'assignment_blocked', 8: 'reversal' };
      return table[code] ?? 'unknown';
    }
    if (vocabulary === 'reclaim_state') {
      const table: Record<number, string> = { 1: 'pending', 2: 'incomplete', 3: 'complete' };
      return table[code] ?? 'unknown';
    }
    return 'unknown';
  },
};

const NOTIFICATION_CODES: NotificationCodeTable = {
  codeFor: (_vocabulary, alias) => {
    const table: Record<string, number> = { queued: 1, sent: 2, delivered: 3, failed: 4 };
    return table[alias] ?? 0;
  },
  aliasFor: (_vocabulary, code) => {
    const table: Record<number, string> = { 1: 'queued', 2: 'sent', 3: 'delivered', 4: 'failed' };
    return table[code] ?? 'unknown';
  },
};

describe('connection-service pg adapter', () => {
  it('inserts a connection with M09 columns, ordered params, bigint through', async () => {
    const now = new Date('2026-08-25T01:00:00.000Z');
    const db = new CapturingHandle();
    await createConnectionServiceDb(db).insertConnection({
      connection_id: 'c-1',
      provider_ref: 'p-1',
      service_class_code: 5,
      provider_identifier: 'ident',
      plan_name: 'plan',
      holder_kind_code: null,
      holder_person_ref: null,
      holder_location_ref: null,
      accountable_person_ref: null,
      asset_ref: null,
      bill_stream_key: 'bill-1',
      contract_ref: null,
      renewal_date: '2027-01-01',
      monthly_cost_paise: 12345n,
      currency: 'INR',
      current_iccid: null,
      state_code: 10,
      recorded_at: now,
    });

    expect(db.calls[0]?.text).toContain('INSERT INTO connection');
    expect(db.calls[0]?.text).not.toContain('itam.connection');
    expect(db.calls[0]?.values).toEqual([
      'c-1', 'p-1', 5, 'ident', 'plan', null, null, null, null, null, 'bill-1', null, '2027-01-01', 12345n, 'INR', null, 10, now,
    ]);
  });

  it('findConnection maps bigint monthly_cost_paise and Date recorded_at through', async () => {
    const now = new Date('2026-08-25T02:00:00.000Z');
    const db = new CapturingHandle([
      { rows: [{ connection_id: 'c-1', provider_ref: 'p-1', service_class_code: 5, provider_identifier: 'i', plan_name: 'p', holder_kind_code: null, holder_person_ref: null, holder_location_ref: null, accountable_person_ref: null, asset_ref: null, bill_stream_key: 'b', contract_ref: null, renewal_date: '2027-01-01', monthly_cost_paise: '99999999999', currency: 'INR', current_iccid: null, state_code: 10, recorded_at: now }] },
    ]);
    const row = await createConnectionServiceDb(db).findConnection('c-1');
    expect(db.calls[0]?.text).toContain('FROM connection WHERE connection_id = $1');
    expect(row?.monthly_cost_paise).toBe(99999999999n);
    expect(row?.recorded_at).toBe(now);
  });

  it('findOpenConnectionRate reads latest open rate by valid_from DESC', async () => {
    const recordedAt = new Date('2026-08-25T02:00:00.000Z');
    const validFrom = new Date('2026-08-01T00:00:00.000Z');
    const db = new CapturingHandle([
      {
        rows: [
          {
            rate_id: 'r-1',
            connection_id: 'c-1',
            from_paise: '10000',
            to_paise: '20000',
            actor_id: 'actor-1',
            recorded_at: recordedAt,
            valid_from: validFrom,
            valid_to: null,
          },
        ],
      },
    ]);

    const row = await createConnectionServiceDb(db).findOpenConnectionRate('c-1');

    expect(sql(db.calls[0]!.text)).toBe(
      'SELECT * FROM connection_rate WHERE connection_id = $1 AND valid_to IS NULL ORDER BY valid_from DESC LIMIT 1',
    );
    expect(db.calls[0]?.values).toEqual(['c-1']);
    expect(row).toEqual({
      rate_id: 'r-1',
      connection_id: 'c-1',
      from_paise: 10000n,
      to_paise: 20000n,
      actor_id: 'actor-1',
      recorded_at: recordedAt,
      valid_from: validFrom,
      valid_to: null,
    });
  });

  it('updateConnectionHolder writes all four holder columns from a HolderRef', async () => {
    const db = new CapturingHandle();
    await createConnectionServiceDb(db).updateConnectionHolder('c-1', NULL_HOLDER);
    expect(db.calls[0]?.text).toContain('UPDATE connection');
    expect(db.calls[0]?.text).toContain('holder_kind_code');
    expect(db.calls[0]?.values).toEqual(['c-1', null, null, null, null]);
  });

  it('listNullHolderConnections filters on holder_kind_code IS NULL', async () => {
    const db = new CapturingHandle([{ rows: [] }]);
    await createConnectionServiceDb(db).listNullHolderConnections();
    expect(db.calls[0]?.text).toContain('holder_kind_code IS NULL');
  });

  it('hasOpenBillStream throws NEEDS_LIVE_WIRE naming the invoice-store gap', async () => {
    const db = new CapturingHandle();
    await expect(createConnectionServiceDb(db).hasOpenBillStream('c-1')).rejects.toBeInstanceOf(NeedsLiveWireError);
    await expect(createConnectionServiceDb(db).hasOpenBillStream('c-1')).rejects.toThrow(
      open_markers.connectionHasOpenBillStream,
    );
  });

  it('recordAuditEvent still refuses: the table is applied, but AuditEventInput carries no actor', async () => {
    const db = new CapturingHandle();
    await expect(
      createConnectionServiceDb(db).recordAuditEvent({ action: 'x', entity_type: 'connection', entity_id: 'c-1', delta: {} }),
    ).rejects.toThrow(open_markers.connectionRecordAuditEvent);
  });

  it('propagates a db error untranslated (adapters are dumb pipes)', async () => {
    const db = new CapturingHandle();
    const dbErr = new Error('connection refused');
    (db as unknown as { query: Queryable['query'] }).query = new ThrowingQueryable(dbErr).query.bind(new ThrowingQueryable(dbErr));
    await expect(createConnectionServiceDb(db).findConnection('c-1')).rejects.toBe(dbErr);
  });

  it('transaction() opens through db.transaction and inner tx methods run on the same connection', async () => {
    const db = new CapturingHandle([{ rows: [] }]);
    const adapter = createConnectionServiceDb(db);
    await adapter.transaction(async (tx) => {
      await tx.listNullHolderConnections();
    });
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0]?.text).toContain('FROM connection WHERE holder_kind_code IS NULL');
  });
});

describe('work-profile pg adapter', () => {
  it('classify-shaped insertWorkProfileRow writes M09 work_profile_row columns', async () => {
    const now = new Date('2026-08-25T03:00:00.000Z');
    const db = new CapturingHandle();
    await createWorkProfileDb(db).insertWorkProfileRow({
      profile_row_id: 'row-1',
      person_id: 'person-1',
      work_profile_code: 40,
      basis: 'declared',
      corroborator_ref: null,
      classifying_hod_person_id: 'hod-1',
      established_on: '2026-08-25',
      recorded_at: now,
    });
    expect(db.calls[0]?.text).toContain('INSERT INTO work_profile_row');
    expect(db.calls[0]?.values).toEqual(['row-1', 'person-1', 40, 'declared', null, 'hod-1', '2026-08-25', now]);
  });

  it('findLatestWorkProfileRow orders by recorded_at desc, limit 1', async () => {
    const db = new CapturingHandle([{ rows: [] }]);
    await createWorkProfileDb(db).findLatestWorkProfileRow('person-1');
    expect(db.calls[0]?.text).toContain('ORDER BY recorded_at DESC LIMIT 1');
    expect(db.calls[0]?.values).toEqual(['person-1']);
  });

  it('listInterviewAnswers maps DATE columns as raw strings, not shifted Dates', async () => {
    const now = new Date('2026-08-25T04:00:00.000Z');
    const db = new CapturingHandle([
      { rows: [{ answer_id: 'a-1', person_id: 'person-1', question_ref: 'q1', answer_value: 'v1', answered_on: '2026-08-25', recorded_at: now }] },
    ]);
    const rows = await createWorkProfileDb(db).listInterviewAnswers('person-1');
    expect(rows[0]?.answered_on).toBe('2026-08-25');
    expect(typeof rows[0]?.answered_on).toBe('string');
  });

  it('recordAuditEvent still refuses: the table is applied, but AuditEventInput carries no actor', async () => {
    const db = new CapturingHandle();
    await expect(
      createWorkProfileDb(db).recordAuditEvent({ action: 'x', entity_type: 'person', entity_id: 'p-1', delta: {} }),
    ).rejects.toThrow(open_markers.workProfileRecordAuditEvent);
  });
});

describe('security-gate pg adapter', () => {
  it('transaction() binds a SecurityGateTx over the tx Queryable', async () => {
    const db = new CapturingHandle([{ rows: [] }]);
    await createSecurityGateDb(db).transaction(async (tx) => {
      await tx.listBarEvents('asset-1');
    });
    expect(db.calls[0]?.text).toContain('FROM bar_event WHERE asset_id = $1');
    expect(db.calls[0]?.values).toEqual(['asset-1']);
  });

  it('insertBarEvent writes M06 bar_event columns in order', async () => {
    const eventAt = new Date('2026-08-25T05:00:00.000Z');
    const recordedAt = new Date('2026-08-25T05:00:01.000Z');
    const db = new CapturingHandle();
    await createSecurityGateDb(db).transaction(async (tx) => {
      await tx.insertBarEvent({
        event_id: 'e-1', asset_id: 'asset-1', event_kind_code: 101, reason_code: null,
        actor_kind_code: HUMAN.actor_kind_code, actor_id: HUMAN.actor_id, event_at: eventAt, recorded_at: recordedAt, corrects_event_id: null,
      });
    });
    expect(db.calls[0]?.text).toContain('INSERT INTO bar_event');
    expect(db.calls[0]?.values).toEqual(['e-1', 'asset-1', 101, null, 10, 'P-1', eventAt, recordedAt, null]);
  });

  it('listBarEventsBulk uses = ANY($1) over the asset_id array', async () => {
    const db = new CapturingHandle([{ rows: [] }]);
    await createSecurityGateDb(db).transaction(async (tx) => {
      await tx.listBarEventsBulk(['a-1', 'a-2']);
    });
    expect(db.calls[0]?.text).toContain('asset_id = ANY($1)');
    expect(db.calls[0]?.values).toEqual([['a-1', 'a-2']]);
  });

  it('insertCompatVerdictEvent keeps captured_on a raw DATE string', async () => {
    const eventAt = new Date('2026-08-25T06:00:00.000Z');
    const db = new CapturingHandle();
    await createSecurityGateDb(db).transaction(async (tx) => {
      await tx.insertCompatVerdictEvent({
        event_id: 'e-2', asset_id: 'asset-1', compat_verdict_code: 1, verdict_source_code: 1,
        captured_on: '2026-08-25', actor_kind_code: 10, actor_id: 'P-1', event_at: eventAt, recorded_at: eventAt, corrects_event_id: null,
      });
    });
    expect(db.calls[0]?.values).toContain('2026-08-25');
  });
});

describe('licence-engine pg adapter', () => {
  it('retains reversal identity and refuses an unscoped historical reversal', async () => {
    const eventAt = new Date('2026-08-25T07:00:00.000Z');
    const reversal = { event_id: 'reverse-1', event_kind_code: 8, corrects_event_id: 'assign-1',
      product_id: 'prod-1', person_id: 'person-1', event_at: eventAt, recorded_at: eventAt };
    const db = new CapturingHandle([{ rows: [reversal] }, { rows: [{ ...reversal, product_id: null }] }]);
    const engine = createLicenceEngineDb(db, { codes: LICENCE_CODES });
    expect(await engine.listSeatEvents('prod-1')).toMatchObject([
      { event_kind: 'reversal', product_id: 'prod-1', person_id: 'person-1', corrects_event_id: 'assign-1' },
    ]);
    await expect(engine.listSeatEvents('prod-1')).rejects.toThrow('LicenceReversalIdentityUnavailable');
  });

  it('insertSeatEvent maps event_kind through the injected LicenceCodeTable and returns the full row', async () => {
    const eventAt = new Date('2026-08-25T07:00:00.000Z');
    const db = new CapturingHandle([
      {
        rows: [
          {
            event_id: 'evt-1', event_kind_code: 1, request_id: 'req-1', product_id: 'prod-1', person_id: 'person-1',
            actor_kind_code: null, actor_id: 'emp-1', origin_system_code: 9, vendor_call_outcome: 'pending',
            pool_position_at_refusal: null, leaver_signal_id: null, snapshot_id: null, proposal_expires_at: null,
            confirmed_by: null, vendor_response: null, revoked: null, resulting_pool_position: null,
            event_at: eventAt, recorded_at: eventAt, corrects_event_id: null,
          },
        ],
      },
    ]);
    const row = await createLicenceEngineDb(db, { codes: LICENCE_CODES }).insertSeatEvent({
      event_kind: 'seat_assigned',
      request_id: 'req-1',
      actor: { actor_employee_id: 'emp-1', actor_role_code: 3, origin_system_code: 9 },
      origin_system_code: 9,
      product_id: 'prod-1',
      person_id: 'person-1',
      vendor_call_outcome: 'pending',
      event_at: eventAt.toISOString(),
      recorded_at: eventAt.toISOString(),
    });
    expect(db.calls[0]?.text).toContain('INSERT INTO licence_seat_event');
    expect(db.calls[0]?.values).toContain(1); // event_kind_code resolved via codeFor
    expect(row.event_kind).toBe('seat_assigned');
    expect(row.event_id).toBe('evt-1');
    if (row.event_kind === 'seat_assigned') {
      expect(row.person_id).toBe('person-1');
    }
  });

  it('insertSeatEvent without a codes table throws the default NEEDS_LIVE_WIRE (N53)', async () => {
    const db = new CapturingHandle();
    await expect(
      createLicenceEngineDb(db).insertSeatEvent({
        event_kind: 'assignment_blocked',
        request_id: 'req-1',
        product_id: 'prod-1',
        pool_position_at_refusal: 0,
        event_at: new Date().toISOString(),
        recorded_at: new Date().toISOString(),
      }),
    ).rejects.toThrow(/NEEDS_LIVE_WIRE/);
  });

  it('getFreePool computes seats_free from seats_owned minus a real COUNT of licence_seat_current', async () => {
    const computedAt = new Date('2026-08-25T08:00:00.000Z');
    const db = new CapturingHandle([{ rows: [{ seats_owned: 10, seats_assigned: '3', computed_at: computedAt }] }]);
    const pool = await createLicenceEngineDb(db).getFreePool('prod-1');
    expect(db.calls[0]?.text).toContain('FROM licence_product_pool');
    expect(pool).toEqual({ product_id: 'prod-1', seats_owned: 10, seats_assigned: 3, seats_free: 7, computed_at: computedAt.toISOString() });
  });

  it('getFreePool throws when no licence_product_pool row exists for the product', async () => {
    const db = new CapturingHandle([{ rows: [] }]);
    await expect(createLicenceEngineDb(db).getFreePool('prod-missing')).rejects.toThrow(/no licence_product_pool row/);
  });

  it('getOrphanSeats real-SQL joins people_employee, no code mapping required', async () => {
    const db = new CapturingHandle([{ rows: [{ product_id: 'p-1', person_id: 'person-1', vendor_seat_external_id: 'v-1', orphan_reason: 'holder_inactive' }] }]);
    const rows = await createLicenceEngineDb(db).getOrphanSeats();
    expect(db.calls[0]?.text).toContain('JOIN people_employee');
    expect(rows[0]?.orphan_reason).toBe('holder_inactive');
  });

  it('upsertSeatCurrent throws NEEDS_LIVE_WIRE — LicenceSeatCurrentRow has no person_id for the NOT NULL PK column', async () => {
    const db = new CapturingHandle();
    await expect(
      createLicenceEngineDb(db).upsertSeatCurrent({ product_id: 'p-1', vendor_seat_external_id: 'v-1', assigned_at: new Date().toISOString(), assignment_source_code: 1 }),
    ).rejects.toThrow(open_markers.licenceUpsertSeatCurrent);
  });

  it('removeSeatCurrent is real SQL — does not need person_id', async () => {
    const db = new CapturingHandle();
    await createLicenceEngineDb(db).removeSeatCurrent('p-1', 'v-1');
    expect(db.calls[0]?.text).toContain('DELETE FROM licence_seat_current');
    expect(db.calls[0]?.values).toEqual(['p-1', 'v-1']);
  });

  it('getReclaimReadiness throws NEEDS_LIVE_WIRE without a reclaim_state code table', async () => {
    const db = new CapturingHandle();
    await expect(createLicenceEngineDb(db).getReclaimReadiness('person-1')).rejects.toThrow(
      open_markers.licenceReclaimStateCode,
    );
  });
});

describe('notification delivery pg adapter', () => {
  it('reads applied delivery aliases including uncertain outcomes without an invented code table', async () => {
    const instant = new Date('2026-09-19T10:00:00Z');
    const db = new CapturingHandle([{ rows: [{ notification_id: 'n-1', destination_type_code: 40,
      slack_channel_or_user_id: 'employee', delivery_state_code: 80, delivery_state_alias: 'uncertain',
      sent_at: null, last_error: 'timeout', retry_count: 0, event_at: instant }] }]);
    const rows = await createNotificationDeliveryDb(db).listDeliveryEvents('n-1');
    expect(rows[0]).toMatchObject({ delivery_state_alias: 'uncertain', sent_at: null, last_error: 'timeout' });
    expect(db.calls[0]?.text).toContain('AND a.active');
    expect(db.calls[0]?.text).toContain('e.event_at, e.delivery_event_id');
  });

  it('refuses delivery rows whose published alias is missing', async () => {
    const instant = new Date();
    const db = new CapturingHandle([{ rows: [{ delivery_state_code: 80, delivery_state_alias: null,
      sent_at: null, event_at: instant }] }]);
    await expect(createNotificationDeliveryDb(db).listDeliveryEvents('n-1')).rejects.toThrow('NEEDS_LIVE_WIRE');
  });
  it('insertDeliveryEvent resolves delivery_state_code via the injected NotificationCodeTable', async () => {
    const eventAt = new Date('2026-08-25T09:00:00.000Z');
    const db = new CapturingHandle();
    await createNotificationDeliveryDb(db, { codes: NOTIFICATION_CODES }).insertDeliveryEvent({
      notification_id: 'n-1',
      destination_type_code: 1,
      slack_channel_or_user_id: 'U1',
      delivery_state_code: undefined as unknown as number,
      delivery_state_alias: 'queued',
      sent_at: null,
      last_error: null,
      retry_count: 0,
      event_at: eventAt.toISOString(),
    });
    expect(db.calls[0]?.text).toContain('INSERT INTO delivery_event');
    expect(db.calls[0]?.values).toContain(1); // resolved delivery_state_code for 'queued'
  });

  it('listDeliveryEvents maps sent_at Date back to an ISO string, null through', async () => {
    const eventAt = new Date('2026-08-25T10:00:00.000Z');
    const db = new CapturingHandle([
      { rows: [{ notification_id: 'n-1', destination_type_code: 1, slack_channel_or_user_id: 'U1', delivery_state_code: 2, sent_at: eventAt, last_error: null, retry_count: 1, event_at: eventAt }] },
    ]);
    const rows = await createNotificationDeliveryDb(db, { codes: NOTIFICATION_CODES }).listDeliveryEvents('n-1');
    expect(rows[0]?.sent_at).toBe(eventAt.toISOString());
    expect(rows[0]?.delivery_state_alias).toBe('sent');
  });

  it('without an injected code table, default NEEDS_LIVE_WIRE refuses to mint delivery_state_code', async () => {
    const db = new CapturingHandle();
    await expect(
      createNotificationDeliveryDb(db).insertDeliveryEvent({
        notification_id: 'n-1', destination_type_code: 1, slack_channel_or_user_id: 'U1',
        delivery_state_code: undefined as unknown as number, delivery_state_alias: 'queued',
        sent_at: null, last_error: null, retry_count: 0, event_at: new Date().toISOString(),
      }),
    ).rejects.toThrow(/NEEDS_LIVE_WIRE/);
  });
});

describe('bulk-runner pg adapter', () => {
  it('serializes a job with a transaction advisory lock and does not request table-update privilege', async () => {
    const db = new CapturingHandle();
    await createBulkRunnerDb(db).lockJob('BJ-2026-00001');
    expect(db.calls[0]?.text).toContain("pg_advisory_xact_lock(hashtextextended('bulk-job:' || $1, 0))");
    expect(db.calls[0]?.text).not.toContain('FOR UPDATE');
    expect(db.calls[0]?.values).toEqual(['BJ-2026-00001']);
  });

  it('insertJob writes M09 bulk_job columns in order', async () => {
    const createdAt = new Date('2026-08-25T11:00:00.000Z');
    const db = new CapturingHandle();
    await createBulkRunnerDb(db).insertJob({
      job_id: 'BJ-2026-00001', file_digest: 'sha256:abc', operation_type: 'Asset intake against a PO',
      declared_scope: 'all', natural_key_column: 'serial', drive_class: null, actor: 'person-1',
      idempotency_key: 'idem-1', created_at: createdAt, recorded_at: createdAt,
    });
    expect(db.calls[0]?.text).toContain('INSERT INTO bulk_job');
    expect(db.calls[0]?.values).toEqual(['BJ-2026-00001', 'sha256:abc', 'Asset intake against a PO', 'all', 'serial', null, 'person-1', 'idem-1', createdAt, createdAt]);
  });

  it('findCurrentStage reads the bulk_job_stage_current projection, never derives by replay', async () => {
    const db = new CapturingHandle([{ rows: [{ stage: 'dry_run' }] }]);
    const stage = await createBulkRunnerDb(db).findCurrentStage('BJ-2026-00001');
    expect(db.calls[0]?.text).toContain('FROM bulk_job_stage_current');
    expect(stage).toBe('dry_run');
  });

  it('insertDryRun serialises row_diff and findLatestDryRun reads node-postgres decoded JSONB', async () => {
    const dryRunId = 'dr-1';
    const scopeAt = new Date('2026-08-25T12:00:00.000Z');
    const diff = [{ natural_key_value: 'SN-1', outcome: 'created' as const, reason: null, before: null, after: { serial: 'SN-1' } }];
    const insertDb = new CapturingHandle();
    await createBulkRunnerDb(insertDb).insertDryRun({
      dry_run_id: dryRunId, job_id: 'BJ-1', n_created: 1, n_updated: 0, n_unchanged: 0, n_skipped: 0, n_rejected: 0,
      blast_radius_count: 1, addressed_scope_count: 10, scope_as_at: scopeAt, row_diff: diff, payload_digest: 'sha256:synthetic', computed_at: scopeAt, recorded_at: scopeAt,
    });
    expect(insertDb.calls[0]?.text).toContain('payload_digest');
    expect(insertDb.calls[0]?.values).toContain(JSON.stringify(diff));
    expect(insertDb.calls[0]?.values).toContain('sha256:synthetic');

    const readDb = new CapturingHandle([
      { rows: [{ dry_run_id: dryRunId, job_id: 'BJ-1', n_created: 1, n_updated: 0, n_unchanged: 0, n_skipped: 0, n_rejected: 0, blast_radius_count: 1, addressed_scope_count: 10, scope_as_at: scopeAt, row_diff: diff, payload_digest: null, computed_at: scopeAt, recorded_at: scopeAt }] },
    ]);
    const found = await createBulkRunnerDb(readDb).findLatestDryRun('BJ-1');
    expect(found?.row_diff).toEqual(diff);
    expect(found?.payload_digest).toBeNull();
  });

  it('listRowOutcomes filters by stage only when supplied', async () => {
    const db1 = new CapturingHandle([{ rows: [] }]);
    await createBulkRunnerDb(db1).listRowOutcomes('BJ-1');
    expect(db1.calls[0]?.text).not.toContain('produced_by_stage = $2');

    const db2 = new CapturingHandle([{ rows: [] }]);
    await createBulkRunnerDb(db2).listRowOutcomes('BJ-1', 'dry_run');
    expect(db2.calls[0]?.text).toContain('produced_by_stage = $2');
    expect(db2.calls[0]?.values).toEqual(['BJ-1', 'dry_run']);
  });

  it('propagates a db error untranslated through transaction()', async () => {
    const db = new CapturingHandle();
    const dbErr = new Error('deadlock detected');
    (db as unknown as { query: Queryable['query'] }).query = new ThrowingQueryable(dbErr).query.bind(new ThrowingQueryable(dbErr));
    await expect(createBulkRunnerDb(db).transaction(async (tx) => tx.findJob('BJ-1'))).rejects.toBe(dbErr);
  });
});
