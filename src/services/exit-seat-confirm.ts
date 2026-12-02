import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { recordAuditEvent } from './audit-log.js';
import { SOFTWARE_RECLAIM } from '../db/adapters/software-adapters.js';
import { SoftwareRefusedError, createSqlSoftwareSession, runSoftwareCommand, type VendorAdapters } from './software-portal.js';

// prd.md:403: a reclaim is proposed on the leaver signal and executed only on a human confirm. The confirm IS the Software
// portal's own reclaim_seat command (C71: queue for an API product, manual record for capability none, Google refused),
// run for the proposal's seat by IT role 10, beside one reclaim_confirmed (kind 40) row. No new code is minted:
// the audit is action 480 'Record licence seat' on entity_type 680 'Seat reclaim proposal'.
export class ExitSeatConfirmRefused extends Error {
  constructor(message: string, readonly status = 409, readonly detail?: string) { super(message); }
}
const refuse = (message: string, status = 409, detail?: string): never => { throw new ExitSeatConfirmRefused(message, status, detail); };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const uuid = (value: unknown): string => typeof value === 'string' && UUID.test(value.toLowerCase()) ? value.toLowerCase() : refuse('InvalidExitSeatConfirmInput', 400);
const utc = (column: string) => `to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
const confirmKey = (proposal: string) => `exit-seat-confirm:${proposal}`;
// The portal receipt names the reclaim state by alias; it leaves here as its integer code (10 pending, 30 complete).
const reclaimCode = (receipt: Record<string, unknown>): number | null => SOFTWARE_RECLAIM[receipt.reclaim_state_alias as keyof typeof SOFTWARE_RECLAIM] ?? null;

export function parseExitSeatConfirm(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !['idempotency_key', 'evidence_ref'].includes(key))) return refuse('InvalidExitSeatConfirmInput', 400);
  const row = input as Record<string, unknown>, evidence = typeof row.evidence_ref === 'string' ? row.evidence_ref.trim() : '';
  if (!evidence || evidence.length > 2000 || /[\u0000-\u001f\u007f]/.test(evidence)) return refuse('InvalidExitSeatConfirmInput', 400);
  return { idempotency_key: uuid(row.idempotency_key), evidence_ref: evidence };
}
async function identity(q: Queryable, actor: string, roles: readonly number[]) {
  const row = (await q.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1', [actor])).rows[0];
  try { const person = await activeEmployee(q, String(row?.company_email ?? '').toLowerCase(), actor); if (!roles.some(role => person.roles.includes(role))) throw Error('role'); }
  catch { refuse('ExitSeatConfirmAccessRefused', 403); }
}
// One row per proposal with every fact the confirm decides on. Open = the facts the proposal was legal under (M60 guard) still hold: the signal's
// latest outcome is 10, HR still reports the exit the signal carries, and no joiner signal has landed since, consumed by an exit run or not.
const PROPOSAL = `SELECT q.event_id AS proposal_event_id,q.leaver_signal_id,q.product_id,q.person_id,q.vendor_seat_external_id,c.product_name,c.admin_api_capability,
  ${utc('q.event_at')} AS proposed_at,${utc('q.proposal_expires_at')} AS proposal_expires_at,(q.proposal_expires_at<=clock_timestamp()) AS lapsed,
  COALESCE((SELECT o.outcome_code FROM itam.people_event_outcome o WHERE o.event_id::text=q.leaver_signal_id ORDER BY o.recorded_at DESC,o.outcome_row_id DESC LIMIT 1)=10,false)
   AND EXISTS(SELECT 1 FROM itam.people_movement_event e JOIN itam.people_employee p ON p.person_id=e.person_id WHERE e.event_id::text=q.leaver_signal_id AND e.person_id=q.person_id
    AND p.status='exited' AND p.date_of_exit IS NOT NULL AND p.date_of_exit::text=e.payload->>'date_of_exit'
    AND NOT EXISTS(SELECT 1 FROM itam.people_movement_event j WHERE j.person_id=e.person_id AND j.event_type='joiner' AND j.detected_at>=e.detected_at)) AS signal_open,
  EXISTS(SELECT 1 FROM itam.licence_seat_event r WHERE r.event_kind_code=80 AND r.corrects_event_id=q.event_id) AS reversed,
  EXISTS(SELECT 1 FROM itam.licence_seat_current s WHERE s.product_id=q.product_id AND s.person_id=q.person_id AND s.vendor_seat_external_id=q.vendor_seat_external_id AND s.seat_state_code=1320) AS seat_assigned,
  (SELECT k.event_id FROM itam.licence_seat_event k WHERE k.idempotency_key='exit-seat-confirm:'||q.event_id::text) AS confirmation_event_id,
  (SELECT ${utc('k.event_at')} FROM itam.licence_seat_event k WHERE k.idempotency_key='exit-seat-confirm:'||q.event_id::text) AS confirmed_at,
  -- The Software reverse_event command can correct a confirmation. The key is spent either way, so it is reported, never read as a live confirmation.
  EXISTS(SELECT 1 FROM itam.licence_seat_event k JOIN itam.licence_seat_event r ON r.event_kind_code=80 AND r.corrects_event_id=k.event_id
   WHERE k.idempotency_key='exit-seat-confirm:'||q.event_id::text) AS confirmation_reversed
 FROM itam.licence_seat_event q LEFT JOIN itam.software_product_current c ON c.product_id=q.product_id WHERE q.event_kind_code=30`;
type Row = Record<string, any>;
const view = (row: Row) => ({ proposal_event_id: String(row.proposal_event_id), leaver_signal_id: String(row.leaver_signal_id), product_id: String(row.product_id),
  product_name: row.product_name == null ? null : String(row.product_name), admin_api_capability: row.admin_api_capability == null ? null : String(row.admin_api_capability),
  person_id: String(row.person_id), vendor_seat_external_id: String(row.vendor_seat_external_id), proposed_at: String(row.proposed_at), proposal_expires_at: String(row.proposal_expires_at),
  lapsed: row.lapsed === true, signal_open: row.signal_open === true, reversed: row.reversed === true, seat_assigned: row.seat_assigned === true,
  confirmation_event_id: row.confirmation_event_id == null ? null : String(row.confirmation_event_id), confirmed_at: row.confirmed_at == null ? null : String(row.confirmed_at),
  confirmation_reversed: row.confirmation_reversed === true,
  confirmable: row.lapsed !== true && row.signal_open === true && row.reversed !== true && row.seat_assigned === true && row.confirmation_event_id == null });

export function createExitSeatConfirm(db: DbHandle, adapters?: VendorAdapters) {
  return {
    /** Every seat reclaim proposal one leaver signal raised, open or not. Readers are the proposal workspace's own: IT 10 and sysadmin 70. */
    async list(eventId: unknown, actor: string) {
      const event_id = uuid(eventId);
      return db.transaction(async tx => {
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        await identity(tx, actor, [10, 70]);
        if (!(await tx.query(`SELECT 1 FROM itam.people_movement_event WHERE event_id=$1 AND event_type='leaver'`, [event_id])).rows.length) refuse('ExitProposalNotFound', 404);
        const rows = (await tx.query(`${PROPOSAL} AND q.leaver_signal_id=$1 ORDER BY q.product_id,q.vendor_seat_external_id,q.event_id`, [event_id])).rows;
        return { event_id, seat_proposals: rows.map(view) };
      });
    },
    async confirm(proposalId: unknown, input: unknown, actor: string) {
      const proposal_event_id = uuid(proposalId), body = parseExitSeatConfirm(input);
      return db.transaction(async tx => {
        await tx.query("SET LOCAL statement_timeout='30s'");
        const lock = (kind: string, id: string) => tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`${kind}:${id}`]);
        await lock('software-operation', body.idempotency_key);
        await identity(tx, actor, [10]);
        const read = async () => (await tx.query(`${PROPOSAL} AND q.event_id=$1`, [proposal_event_id])).rows[0] as Row | undefined;
        let row = await read();
        if (!row) return refuse('ExitSeatProposalNotFound', 404);
        const command = { operation: 'reclaim_seat', idempotency_key: body.idempotency_key, product_id: String(row.product_id), person_id: String(row.person_id), evidence_ref: body.evidence_ref };
        const bound = async () => (await tx.query(`SELECT event_id FROM itam.audit_event WHERE action_code=480 AND entity_type_code=680 AND entity_id=$1 AND delta->'after'->>'operation_key'=$2`, [proposal_event_id, body.idempotency_key])).rows[0];
        let audit_event_id: string, receipt: Record<string, unknown>;
        if ((await tx.query('SELECT 1 FROM itam.software_operation WHERE operation_id=$1', [body.idempotency_key])).rows.length) {
          // Same-attempt replay: the key must be this proposal's confirm; the portal then refuses another actor or payload and returns the stored receipt.
          const prior = await bound(); if (!prior) return refuse('ExitSeatConfirmIdempotencyConflict');
          audit_event_id = String(prior.event_id); receipt = await runSoftwareCommand(createSqlSoftwareSession(tx, new Date(), adapters), command, actor);
        } else {
          // The portal's lock order, taken before the proposal is judged, so the verdict cannot go stale under the command.
          await lock('software-actor', actor); await lock('software-product', command.product_id); await lock('software-person', command.person_id);
          // The exit run's own hold on the HR row: the source cannot flip the holder between this verdict and the reclaim.
          await tx.query('SELECT person_id FROM itam.people_employee WHERE person_id=$1 FOR SHARE', [command.person_id]);
          // One instant for the whole confirm, read after every lock wait: the confirmation, the portal's reclaim rows and both audits carry it,
          // so the log never orders a reclaim before the confirmation that caused it. Millisecond grain, as the portal stamps.
          const at = new Date((await tx.query('SELECT clock_timestamp() AS at')).rows[0]!.at), session = createSqlSoftwareSession(tx, at, adapters);
          row = (await read())!;
          if (row.reversed === true) refuse('ExitSeatProposalReversed');
          if (row.confirmation_reversed === true) refuse('ExitSeatConfirmationReversed', 409, 'This proposal was confirmed and the confirmation was reversed. It cannot be confirmed again; reclaim the seat in Software.');
          if (row.confirmation_event_id != null) refuse('ExitSeatProposalAlreadyConfirmed');
          if (row.signal_open !== true) refuse('ExitSeatProposalClosed', 409, 'The leaver signal is no longer an open exit proposal. Nothing was reclaimed.');
          if (row.lapsed === true) refuse('ExitSeatProposalLapsed', 409, 'The proposal expired. Nothing raises it again; review the seat with the Software group.');
          if (row.seat_assigned !== true) refuse('ExitSeatNotAssigned');
          const confirmation = randomUUID();
          await tx.query(`INSERT INTO itam.licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,
            leaver_signal_id,confirmed_by,idempotency_key,event_at,recorded_at) SELECT $1,40,$2,$3,$4,10,$5,10,$6,'human_acknowledgement',$7,$8::timestamptz,$8::timestamptz`,
            [confirmation, command.product_id, command.person_id, row.vendor_seat_external_id, actor, row.leaver_signal_id, confirmKey(proposal_event_id), at.toISOString()]);
          receipt = await runSoftwareCommand(session, command, actor);
          audit_event_id = await recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: actor }, 480, 680, proposal_event_id, { after: { operation_key: body.idempotency_key,
            confirmation_event_id: confirmation, leaver_signal_id: String(row.leaver_signal_id), product_id: command.product_id, person_id: command.person_id,
            vendor_seat_external_id: String(row.vendor_seat_external_id), evidence_ref: body.evidence_ref, reclaim_state_code: reclaimCode(receipt) } }, undefined, at, at);
        }
        const queued = receipt.provider_reclaim as { operation_id?: string; state_code?: number } | undefined, after = view((await read())!);
        return { ...after, idempotency_key: body.idempotency_key, audit_event_id, reclaim_audit_event_id: String(receipt.audit_event_id), reclaim_state_code: reclaimCode(receipt),
          outstanding_steps: Array.isArray(receipt.outstanding_steps) ? receipt.outstanding_steps.map(String) : [], seat_remaining: receipt.seat_remaining === true,
          provider_operation_id: queued?.operation_id ?? null, provider_state_code: queued?.state_code ?? null };
      }).catch(error => {
        if (error instanceof SoftwareRefusedError) refuse(error.name, error.statusCode, error.detail);
        throw error;
      });
    },
  };
}
