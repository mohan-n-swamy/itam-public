import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { recordAuditEvent } from './audit-log.js';

export class FinanceBudgetRefusedError extends Error {
  constructor(message: string, readonly statusCode = 422) { super(message); this.name = 'FinanceBudgetRefusedError'; }
}
type BudgetLocation = { location: string; location_ids: string[] };
type Category = { category_code: number; source_account_code: string; label: string };
type Common = { idempotency_key: string; reason: string };
export type FinanceBudgetCommand = Common & (
  | { operation: 'prepare_source'; title: string }
  | { operation: 'publish_categories'; source_id: string; document_id: string; expected_publication_id: string | null; categories: Category[]; locations: BudgetLocation[] }
  | { operation: 'load_budget_line'; source_id: string; document_id: string; publication_id: string; expected_budget_line_id: string | null;
      fy: number; quarter: number; category_code: number; location: string; budget_paise: string; currency: string }
);
const refuse = (message: string, status = 422): never => { throw new FinanceBudgetRefusedError(message, status); };
function text(value: unknown, max = 2000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) return refuse('Invalid Finance text', 400);
  return value.trim();
}
function uuid(value: unknown): string { const id = text(value, 36); if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return refuse('Invalid Finance identifier', 400); return id.toLowerCase(); }
function smallint(value: unknown): number { if (typeof value !== 'number' || !Number.isInteger(value) || value < -32768 || value > 32767) return refuse('Invalid Finance integer', 400); return value; }
function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return refuse('Invalid Finance command', 400);
  const r = value as Record<string, unknown>;
  if (Object.keys(r).sort().join(',') !== keys.sort().join(',')) return refuse('Unexpected or missing Finance fields', 400);
  return r;
}
export function parseFinanceBudgetCommand(input: unknown): FinanceBudgetCommand {
  const op = (input as { operation?: unknown } | null)?.operation;
  const extra = op === 'prepare_source' ? ['title'] : op === 'publish_categories' ? ['source_id','document_id','expected_publication_id','categories','locations']
    : op === 'load_budget_line' ? ['source_id','document_id','publication_id','expected_budget_line_id','fy','quarter','category_code','location','budget_paise','currency'] : null;
  if (!extra) return refuse('Unknown Finance operation', 400);
  const r = object(input, ['operation','idempotency_key','reason',...extra]), common = { idempotency_key: uuid(r.idempotency_key), reason: text(r.reason) };
  if (op === 'prepare_source') return { ...common, operation: op, title: text(r.title, 180) };
  const proof = { source_id: uuid(r.source_id), document_id: uuid(r.document_id) };
  if (op === 'publish_categories') {
    if (!Array.isArray(r.categories) || !r.categories.length || r.categories.length > 1000) return refuse('Finance categories required', 400);
    const categories = r.categories.map(value => { const c = object(value, ['category_code','source_account_code','label']);
      return { category_code: smallint(c.category_code), source_account_code: text(c.source_account_code,128), label: text(c.label,180) }; }).sort((a,b)=>a.category_code-b.category_code);
    if (new Set(categories.map(c=>c.category_code)).size !== categories.length || new Set(categories.map(c=>c.source_account_code)).size !== categories.length) return refuse('Duplicate Finance category mapping', 400);
    if(!Array.isArray(r.locations)||!r.locations.length||r.locations.length>1000)return refuse('Finance location mappings required',400);
    const locations=r.locations.map(value=>{const l=object(value,['location','location_ids']);
      if(!Array.isArray(l.location_ids)||!l.location_ids.length||l.location_ids.length>1000)return refuse('Actual location IDs required',400);
      return {location:text(l.location,180),location_ids:l.location_ids.map(uuid).sort()};}).sort((a,b)=>a.location.localeCompare(b.location));
    const locationIds=locations.flatMap(l=>l.location_ids);
    if(new Set(locations.map(l=>l.location)).size!==locations.length || new Set(locationIds).size!==locationIds.length)return refuse('Duplicate or overlapping Finance location mappings',400);
    return { ...common,...proof,operation:op,expected_publication_id:r.expected_publication_id === null ? null : uuid(r.expected_publication_id),categories,locations };
  }
  const amount = text(r.budget_paise,19), quarter = smallint(r.quarter);
  if (!/^(0|[1-9][0-9]*)$/.test(amount) || BigInt(amount) > 9223372036854775807n || quarter < 1 || quarter > 4 || !/^[A-Z]{3}$/.test(String(r.currency))) return refuse('Invalid budget amount, currency or quarter',400);
  return { ...common,...proof,operation:'load_budget_line',publication_id:uuid(r.publication_id),expected_budget_line_id:r.expected_budget_line_id === null ? null : uuid(r.expected_budget_line_id),
    fy:smallint(r.fy),quarter,category_code:smallint(r.category_code),location:text(r.location,180),budget_paise:amount,currency:String(r.currency) };
}
async function authorize(tx: Queryable, actor: string): Promise<void> {
  try { if ((await activeEmployee(tx,'staff1@ops.example.org',actor)).roles.includes(40)) return; } catch { /* Refuse ambiguous, stale or inactive identity. */ }
  return refuse('Only active FinanceLead with current Finance authority may publish or load budgets',403);
}
async function lock(tx: Queryable, key: string) { await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[key]); }
async function proof(tx: Queryable, sourceId: string, documentId: string) {
  const row = (await tx.query(`SELECT b.sha256 FROM itam.document_blob b JOIN itam.document d USING(document_id)
    WHERE b.document_id=$1 AND d.document_type_code=40 AND NOT d.is_financial
      AND EXISTS(SELECT 1 FROM itam.finance_source s WHERE s.source_id=$2)
      AND EXISTS(SELECT 1 FROM itam.document_tag t WHERE t.document_id=b.document_id AND t.entity_type_code=70 AND t.entity_id=$2)`,[documentId,sourceId])).rows[0];
  if (!row) return refuse('Finance source requires an uploaded nonfinancial Approval document tagged to its actual Finance source');
  return String(row.sha256);
}
export function createFinanceBudgetPublication(db: DbHandle) {
  return {
    async read(actor: string, query: { after?: string; budget_line_id?: string } = {}) {
      const after=query.after===undefined?null:uuid(query.after);
      const budgetId=query.budget_line_id===undefined?null:uuid(query.budget_line_id);
      return db.transaction(async tx=>{
        await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        const identity=(await tx.query('SELECT company_email FROM itam.people_employee WHERE person_id=$1',[actor])).rows[0];
        let person;
        try { person=await activeEmployee(tx,String(identity?.company_email??'').toLowerCase(),actor); } catch { return refuse('Finance read access unavailable',403); }
        if(!person.roles.some(role=>[40,60,70].includes(role)))return refuse('Finance read access unavailable',403);
        const canPublish=person.company_email?.toLowerCase()==='staff1@ops.example.org' && person.roles.includes(40);
        const publication=(await tx.query('SELECT * FROM itam.finance_source_publication ORDER BY publication_number DESC LIMIT 1')).rows[0]??null;
        const sources=(await tx.query('SELECT * FROM itam.finance_source WHERE ($1::uuid IS NULL OR source_id>$1) ORDER BY source_id LIMIT 51',[after??null])).rows;
        const evidence=budgetId===null?null:(await tx.query(`SELECT o.operation_id,o.actor_person_id,o.request_payload,o.receipt,o.recorded_at,
          p.categories,p.locations,p.document_id AS category_document_id,p.source_sha256 AS category_source_sha256
          FROM itam.finance_budget_operation o JOIN itam.finance_source_publication p USING(publication_id)
          WHERE o.budget_line_id=$1`,[budgetId])).rows[0]??null;
        const locationOptions=(await tx.query('SELECT location_id,name,city FROM itam.asset_location WHERE active ORDER BY name,location_id')).rows;
        return {publication,location_options:locationOptions,sources:sources.slice(0,50),next_cursor:sources.length>50?sources[49].source_id:null,budget_evidence:evidence,
          actor_person_id:actor,allowed_operations:canPublish?['prepare_source','publish_categories','load_budget_line']:[]};
      });
    },
    async execute(input: unknown, actor: string): Promise<Record<string, unknown>> {
      const command = parseFinanceBudgetCommand(input);
      return db.transaction(async tx => {
        await lock(tx,`finance-budget-operation:${command.idempotency_key}`);
        await lock(tx,'itam.rbac.authority'); await authorize(tx,actor);
        const prior = (await tx.query('SELECT actor_person_id,request_payload=$2::jsonb AS matches,receipt FROM itam.finance_budget_operation WHERE operation_id=$1',[command.idempotency_key,JSON.stringify(command)])).rows[0];
        if (prior) { if(prior.actor_person_id!==actor || !prior.matches)return refuse('Finance idempotency conflict',409); return prior.receipt; }
        await lock(tx,'finance-source-publication');
        let sourceId: string, publicationId: string | null = null, budgetId: string | null = null, digest: string | null = null;
        let previousLine: string | null = null;
        if (command.operation !== 'prepare_source') digest = await proof(tx,command.source_id,command.document_id);
        const now = new Date((await tx.query('SELECT clock_timestamp() AS now')).rows[0].now);
        let receipt: Record<string,unknown>;
        if (command.operation === 'prepare_source') {
          sourceId = randomUUID();
          receipt = { operation:command.operation,source_id:sourceId,recorded_at:now.toISOString() };
          await tx.query('INSERT INTO itam.finance_source(source_id,title,created_by_person_id,created_at) VALUES($1,$2,$3,$4)',[sourceId,command.title,actor,now]);
        } else {
          sourceId=command.source_id;
          const head = (await tx.query('SELECT publication_id,categories,locations FROM itam.finance_source_publication ORDER BY publication_number DESC LIMIT 1')).rows[0];
          if (command.operation === 'publish_categories') {
            if ((head?.publication_id ?? null) !== command.expected_publication_id) return refuse('Finance publication changed; reload before publishing',409);
            const rebound = await tx.query(`SELECT 1 FROM itam.finance_source_publication p CROSS JOIN LATERAL jsonb_array_elements(p.categories) old
              CROSS JOIN LATERAL jsonb_array_elements($1::jsonb) incoming
              WHERE ((old->>'category_code'=incoming->>'category_code') <> (old->>'source_account_code'=incoming->>'source_account_code')) LIMIT 1`,[JSON.stringify(command.categories)]);
            if(rebound.rows.length)return refuse('Published category and source-account identities cannot be reassigned');
            const locations=command.locations.flatMap(l=>l.location_ids);
            const actual=(await tx.query('SELECT location_id FROM itam.asset_location WHERE active AND location_id=ANY($1::uuid[])',[locations])).rows;
            if(actual.length!==locations.length)return refuse('Published location mapping contains unavailable sites');
            const locationRebound=await tx.query(`SELECT 1 FROM itam.finance_source_publication p CROSS JOIN LATERAL jsonb_array_elements(p.locations) old
              CROSS JOIN LATERAL jsonb_array_elements($1::jsonb) incoming WHERE old->>'location'=incoming->>'location' AND old->'location_ids'<>incoming->'location_ids' LIMIT 1`,[JSON.stringify(command.locations)]);
            if(locationRebound.rows.length)return refuse('Published location keys cannot be reassigned');
            publicationId=randomUUID();
            receipt={operation:command.operation,source_id:sourceId,publication_id:publicationId,document_id:command.document_id,source_sha256:digest,categories:command.categories,locations:command.locations,recorded_at:now.toISOString()};
          } else {
            if (!head || head.publication_id !== command.publication_id) return refuse('Finance publication changed or unavailable',409);
            if (!head.categories.some((category: Category)=>category.category_code===command.category_code)) return refuse('Category is absent from the published Finance mapping');
            const scope=head.locations.find((location:BudgetLocation)=>location.location===command.location) as BudgetLocation|undefined;
            if(!scope)return refuse('Location is absent from the published Finance mapping');
            if((await tx.query('SELECT location_id FROM itam.asset_location WHERE active AND location_id=ANY($1::uuid[])',[scope.location_ids])).rows.length!==scope.location_ids.length)return refuse('Published budget location contains unavailable sites');
            publicationId=command.publication_id;
            await lock(tx,`finance-budget-line:${JSON.stringify([command.fy,command.quarter,command.category_code,command.location])}`);
            await authorize(tx,actor);
            const open=(await tx.query('SELECT budget_line_id,currency FROM itam.budget_line WHERE fy=$1 AND quarter=$2 AND category_code=$3 AND location=$4 AND valid_to IS NULL FOR UPDATE',
              [command.fy,command.quarter,command.category_code,command.location])).rows[0];
            previousLine=open?.budget_line_id??null;
            if(previousLine!==command.expected_budget_line_id)return refuse('Budget line changed; reload before superseding',409);
            if(open && open.currency!==command.currency)return refuse('Cannot supersede a budget key with a different currency');
            budgetId=randomUUID();
            if(open)await tx.query('UPDATE itam.budget_line SET valid_to=$2 WHERE budget_line_id=$1 AND valid_to IS NULL',[previousLine,now]);
            await tx.query(`INSERT INTO itam.budget_line(budget_line_id,fy,quarter,category_code,location,budget_paise,currency,loaded_by_actor_id,valid_from,valid_to)
              VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,NULL)`,[budgetId,command.fy,command.quarter,command.category_code,command.location,command.budget_paise,command.currency,actor,now]);
            receipt={operation:command.operation,source_id:sourceId,publication_id:publicationId,budget_line_id:budgetId,superseded_budget_line_id:previousLine,document_id:command.document_id,source_sha256:digest,recorded_at:now.toISOString()};
          }
        }
        const action=command.operation==='load_budget_line'?550:540;
        const savedAudit=await recordAuditEvent(createAuditDb(tx),{kind:'human',person_id:actor},action,action,budgetId??publicationId??sourceId,
          {after:{...receipt,operation_id:command.idempotency_key,command}},undefined,now.toISOString(),now);
        receipt={...receipt,audit_event_id:savedAudit};
        if(command.operation==='publish_categories')await tx.query(`INSERT INTO itam.finance_source_publication(publication_id,previous_publication_id,source_id,document_id,source_sha256,categories,locations,published_by_person_id,published_at,audit_event_id)
          VALUES($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10)`,[publicationId,command.expected_publication_id,sourceId,command.document_id,digest,JSON.stringify(command.categories),JSON.stringify(command.locations),actor,now,savedAudit]);
        await tx.query(`INSERT INTO itam.finance_budget_operation(operation_id,operation_kind,actor_person_id,request_payload,receipt,source_id,publication_id,budget_line_id,audit_event_id,recorded_at)
          VALUES($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,$8,$9,$10)`,[command.idempotency_key,command.operation,actor,JSON.stringify(command),JSON.stringify(receipt),sourceId,publicationId,budgetId,savedAudit,now]);
        return receipt;
      });
    },
  };
}
