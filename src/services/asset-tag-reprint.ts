import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { recordAuditEvent } from './audit-log.js';

/** C74. A reprint REQUEST for the tag an asset already carries. It never issues or formats a tag (N51 is open),
 * never renders a QR image, and never says a label was printed or applied. */
export class AssetTagReprintRefused extends Error {
  constructor(message: string, readonly status = 422) { super(message); }
}
function refuse(message: string, status = 422): never { throw new AssetTagReprintRefused(message, status); }
function uuid(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) return refuse('InvalidReprintIdentifier');
  return value.toLowerCase();
}
export function parseReprintRequest(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => key !== 'idempotency_key')) return refuse('InvalidReprintInput');
  return { idempotency_key: uuid((input as Record<string, unknown>).idempotency_key) };
}
// Reads: IT role 10 or Security role 50, the register's own read roles. Requests: IT role 10 only.
async function identity(q: Queryable, actor: string, writer: boolean) {
  const row = typeof actor === 'string' && actor ? (await q.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1', [actor])).rows[0] : null;
  if (!row?.company_email) return refuse('ReprintAccessRefused', 403);
  let person;
  try { person = await activeEmployee(q, String(row.company_email).toLowerCase(), actor); }
  catch { return refuse('ReprintIdentityUnavailable', 403); }
  if (!person.roles.includes(10) && (writer || !person.roles.includes(50))) return refuse('ReprintOperatorRequired', 403);
  return person;
}
// The missing facts are stated on every response so no reader takes a request for a printed or applied label.
const gaps = { print_evidence_recorded: false, tag_issuance_available: false } as const;
const columns = 'reprint_id,asset_id,asset_tag,actor_person_id,audit_event_id,recorded_at';
// Instants leave the service as ISO text; the browser parses them with the shared instant().
const iso = <T extends { recorded_at: Date | string }>(row: T) => ({ ...row, recorded_at: new Date(row.recorded_at).toISOString(), ...gaps });

export function createAssetTagReprints(db: DbHandle) {
  return {
    async request(assetId: string, input: unknown, actor: string) {
      const asset = uuid(assetId), command = parseReprintRequest(input);
      return db.transaction(async q => {
        // Role revocation takes the same authority lock, so a revoked operator cannot slip a request past it.
        await q.query("SELECT pg_advisory_xact_lock(hashtextextended('itam.rbac.authority',0))");
        await q.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`asset-tag-reprint:${command.idempotency_key}`]);
        await identity(q, actor, true);
        const prior = (await q.query(`SELECT ${columns} FROM itam.asset_tag_reprint WHERE idempotency_key=$1`, [command.idempotency_key])).rows[0];
        if (prior) {
          if (prior.asset_id !== asset || prior.actor_person_id !== actor) return refuse('ReprintIdempotencyConflict', 409);
          return iso(prior);
        }
        // No row lock (itam_app holds no UPDATE on asset): the receipt's binding trigger re-reads the tag at insert; a raced change is refused below as 409 ReprintAssetChanged.
        const held = (await q.query('SELECT asset_tag FROM itam.asset WHERE asset_id=$1 AND active', [asset])).rows[0];
        if (!held) return refuse('ReprintAssetUnavailable', 404);
        if (typeof held.asset_tag !== 'string' || !held.asset_tag.trim()) return refuse('AssetTagNotIssued');
        const reprintId = randomUUID(), at = new Date((await q.query('SELECT clock_timestamp() AS now')).rows[0].now);
        const audit = await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: actor }, 700, 700, reprintId,
          { after: { reprint_id: reprintId, asset_id: asset, asset_tag: held.asset_tag } }, undefined, at.toISOString(), at);
        await q.query(`INSERT INTO itam.asset_tag_reprint(reprint_id,idempotency_key,asset_id,asset_tag,actor_person_id,request_payload,audit_event_id,recorded_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, [reprintId, command.idempotency_key, asset, held.asset_tag, actor, command, audit, at])
          // The raced tag or active change is a legal, retryable conflict; the audit binding failing is a server bug and stays a 500.
          .catch((error: { code?: string; message?: string }) => error?.code === 'P0001' && error.message === 'AssetTagReprintTagBindingRequired' ? refuse('ReprintAssetChanged', 409) : Promise.reject(error));
        return iso((await q.query(`SELECT ${columns} FROM itam.asset_tag_reprint WHERE reprint_id=$1`, [reprintId])).rows[0]);
      });
    },
    /** The tag the asset carries now (null names the gap, never a guessed tag) and the reprint requests, newest first. */
    async list(assetId: string, actor: string) {
      const asset = uuid(assetId);
      return db.transaction(async q => {
        await identity(q, actor, false);
        const held = (await q.query('SELECT asset_tag FROM itam.asset WHERE asset_id=$1', [asset])).rows[0];
        if (!held) return refuse('ReprintAssetUnavailable', 404);
        // ponytail: capped at the 200 most recent, no cursor; add one when a single asset passes 200 reprint requests.
        const rows = (await q.query(`SELECT ${columns} FROM itam.asset_tag_reprint WHERE asset_id=$1 ORDER BY recorded_at DESC,reprint_id DESC LIMIT 200`, [asset])).rows;
        return { asset_id: asset, asset_tag: (held.asset_tag as string | null) ?? null, reprints: rows.map(iso), ...gaps };
      });
    },
  };
}
