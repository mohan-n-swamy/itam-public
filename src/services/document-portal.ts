import { activeEmployee } from '../http/google-auth.js';
import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { mkdir, open, link, unlink, lstat, realpath, chmod } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { inflateSync } from 'node:zlib';
import type { DbHandle, Queryable } from '../db/pool.js';
import { createFinanceFactsTxAdapter } from '../db/adapters/money-adapters.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { recordAuditEvent } from './audit-log.js';
import { uploadDocument, getDocumentForAuthenticatedServe, type DocumentRow } from './finance-facts.js';
import { parseIndiaDate } from '../shared/india-time.js';

export const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_BODY_LIMIT = 7 * 1024 * 1024;
export const DOCUMENT_TYPES = [10, 20, 30, 40, 50, 60, 70] as const;
export const DOCUMENT_ENTITY_TYPES = [10, 20, 30, 40, 50, 60, 70, 80] as const;
export type DocumentTag = Readonly<{ entity_type_code: number; entity_id: string }>;
type Financial = Readonly<{ total_paise: string; currency: string; taxable_value_paise: string | null;
  cgst_paise: string | null; sgst_paise: string | null; igst_paise: string | null; other_tax_paise: string | null;
  fx_rate: string | null; fx_date: string | null }>;
export type DocumentUpload = Readonly<{ idempotency_key: string; file_name: string; content_type: string;
  content_base64: string; document_type_code: number; vendor_name: string; invoice_number: string | null;
  invoice_date: string | null; vendor_gstin: string | null; financial: Financial | null; tags: readonly DocumentTag[] }>;
export type DocumentBlob = Readonly<{ sha256: string; byte_length: number; content_type: string;
  file_name: string; audit_event_id: string }>;
export type DocumentMetadata = Readonly<{ document_id: string; document_type_code: number; document_type_alias: string;
  is_financial: boolean; vendor_name: string; invoice_number: string | null; invoice_date: string | null;
  vendor_gstin: string | null; financial: Financial | null; uploaded_by_person_id: string | null;
  recorded_at: string; tags: readonly (DocumentTag & { entity_type_alias: string })[]; blob: DocumentBlob | null }>;
export type DocumentListQuery = Readonly<{ entity_type_code: number; entity_id: string; limit?: number; after?: string }>;
export class DocumentRefusedError extends Error {
  constructor(name: string, readonly statusCode = 400) { super(name); this.name = name; }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_MONEY = 9223372036854775807n;
const FINANCIAL_KEYS = ['total_paise', 'currency', 'taxable_value_paise', 'cgst_paise', 'sgst_paise', 'igst_paise', 'other_tax_paise', 'fx_rate', 'fx_date'];
function refuse(name = 'DocumentInputRefused', status = 400): never { throw new DocumentRefusedError(name, status); }
function exact(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return refuse();
  const row = value as Record<string, unknown>;
  if (Object.keys(row).length !== keys.length || keys.some(key => !Object.hasOwn(row, key))) return refuse();
  return row;
}
function text(value: unknown, max = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) return refuse();
  return value.trim();
}
function uuid(value: unknown): string { const id = text(value, 36); if (!UUID.test(id)) return refuse(); return id.toLowerCase(); }
function day(value: unknown): string { const date = text(value, 10); try { parseIndiaDate(date); } catch { return refuse(); } return date; }
function money(value: unknown): string {
  if (typeof value !== 'string' || !/^(0|[1-9][0-9]{0,18})$/.test(value) || BigInt(value) > MAX_MONEY) return refuse('DocumentMoneyRefused');
  return value;
}
function nullable<T>(value: unknown, parse: (value: unknown) => T): T | null { return value === null ? null : parse(value); }
const financialType = (code: number) => [10, 20, 30].includes(code);
const hash = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');

/** One canonical payload for replay; neither paths, actors nor classification come from the caller. */
export function parseDocumentUpload(input: unknown): DocumentUpload {
  const row = exact(input, ['idempotency_key', 'file_name', 'content_type', 'content_base64', 'document_type_code',
    'vendor_name', 'invoice_number', 'invoice_date', 'vendor_gstin', 'financial', 'tags']);
  if (typeof row.document_type_code !== 'number' || !DOCUMENT_TYPES.includes(row.document_type_code as typeof DOCUMENT_TYPES[number])) return refuse();
  const fileName = text(row.file_name, 180);
  if (/[\\/]/.test(fileName) || fileName === '.' || fileName === '..') return refuse('DocumentFilenameRefused');
  const contentType = text(row.content_type, 40);
  if (!['application/pdf', 'image/png', 'image/jpeg'].includes(contentType)) return refuse('DocumentMediaTypeRefused', 415);
  const suffix = contentType === 'application/pdf' ? /\.pdf$/i : contentType === 'image/png' ? /\.png$/i : /\.jpe?g$/i;
  if (!suffix.test(fileName)) return refuse('DocumentFilenameRefused');
  if (typeof row.content_base64 !== 'string' || row.content_base64.length === 0 ||
      row.content_base64.length > Math.ceil(DOCUMENT_MAX_BYTES / 3) * 4) return refuse('DocumentSizeRefused', 413);
  if (row.content_base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(row.content_base64)) return refuse('DocumentBase64Refused');
  const bytes = Buffer.from(row.content_base64, 'base64');
  if (bytes.toString('base64') !== row.content_base64) return refuse('DocumentBase64Refused');
  validateDocumentFile(bytes, contentType);
  let financial: Financial | null = null;
  if (financialType(row.document_type_code)) {
    const f = exact(row.financial, FINANCIAL_KEYS);
    const currency = text(f.currency, 3); if (!/^[A-Z]{3}$/.test(currency)) return refuse();
    const fxRate = nullable(f.fx_rate, value => {
      const rate = text(value, 40);
      if (!/^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,18})?$/.test(rate) || !/[1-9]/.test(rate)) return refuse();
      return rate;
    });
    const fxDate = nullable(f.fx_date, day); if ((fxRate === null) !== (fxDate === null)) return refuse();
    financial = { total_paise: money(f.total_paise), currency,
      taxable_value_paise: nullable(f.taxable_value_paise, money), cgst_paise: nullable(f.cgst_paise, money),
      sgst_paise: nullable(f.sgst_paise, money), igst_paise: nullable(f.igst_paise, money),
      other_tax_paise: nullable(f.other_tax_paise, money), fx_rate: fxRate, fx_date: fxDate };
    const parts = [financial.taxable_value_paise, financial.cgst_paise, financial.sgst_paise, financial.igst_paise, financial.other_tax_paise];
    if (parts.every(part => part !== null)) {
      const difference = parts.reduce((sum, part) => sum + BigInt(part!), 0n) - BigInt(financial.total_paise);
      if (difference < -1n || difference > 1n) return refuse('DocumentGstRefused', 422);
    }
  } else if (row.financial !== null) return refuse('DocumentFinancialClassificationRefused');
  if (!Array.isArray(row.tags) || row.tags.length < 1 || row.tags.length > 20) return refuse('DocumentTagsRequired');
  const tags = row.tags.map(value => {
    const tag = exact(value, ['entity_type_code', 'entity_id']);
    if (typeof tag.entity_type_code !== 'number' || !DOCUMENT_ENTITY_TYPES.includes(tag.entity_type_code as typeof DOCUMENT_ENTITY_TYPES[number])) return refuse();
    return { entity_type_code: tag.entity_type_code, entity_id: uuid(tag.entity_id) };
  }).sort((a, b) => a.entity_type_code - b.entity_type_code || a.entity_id.localeCompare(b.entity_id));
  if (new Set(tags.map(tag => `${tag.entity_type_code}:${tag.entity_id}`)).size !== tags.length) return refuse('DocumentDuplicateTagRefused');
  return { idempotency_key: uuid(row.idempotency_key), file_name: fileName, content_type: contentType,
    content_base64: row.content_base64, document_type_code: row.document_type_code, vendor_name: text(row.vendor_name),
    invoice_number: nullable(row.invoice_number, value => text(value, 120)), invoice_date: nullable(row.invoice_date, day),
    vendor_gstin: nullable(row.vendor_gstin, value => text(value, 40)), financial, tags };
}

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  return (crc ^ 0xffffffff) >>> 0;
}
/** Validate the actual container, not MIME/extension alone; files are always downloaded as attachments. */
export function validateDocumentFile(bytes: Buffer, contentType: string): void {
  if (bytes.length === 0 || bytes.length > DOCUMENT_MAX_BYTES) return refuse('DocumentSizeRefused', 413);
  const invalid = () => refuse('DocumentBytesRefused', 415);
  if (contentType === 'application/pdf') {
    const value = bytes.toString('latin1');
    if (!/^%PDF-(?:1\.[0-7]|2\.0)(?:\r|\n)/.test(value) || !/startxref\s+\d+\s+%%EOF\s*$/.test(value) ||
        !/\b\d+\s+\d+\s+obj\b/.test(value) || !/\bendobj\b/.test(value) || !/\/Root\s+\d+\s+\d+\s+R\b/.test(value)) return invalid();
    const xref = Number(/startxref\s+(\d+)\s+%%EOF\s*$/.exec(value)![1]);
    if (!Number.isSafeInteger(xref) || xref < 9 || xref >= bytes.length || !/^(?:xref\b|\d+\s+\d+\s+obj\b)/.test(value.slice(xref))) return invalid();
    const names = value.replace(/#([0-9a-f]{2})/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)));
    if (/\/(?:JavaScript|JS|Launch|OpenAction|AA|RichMedia|EmbeddedFile|XFA)(?=[\s/<>[\]()\x00]|$)/.test(names)) return invalid();
    return;
  }
  if (contentType === 'image/png') {
    if (bytes.length < 45 || !bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return invalid();
    let offset = 8, header = false, data = false, width = 0, height = 0, bits = 0, interlaced = false;
    const compressed: Buffer[] = [];
    while (offset + 12 <= bytes.length) {
      const size = bytes.readUInt32BE(offset), end = offset + 12 + size;
      if (end > bytes.length) return invalid();
      const kind = bytes.toString('ascii', offset + 4, offset + 8);
      if (!/^[A-Za-z]{4}$/.test(kind) || bytes.readUInt32BE(end - 4) !== crc32(bytes.subarray(offset + 4, end - 4))) return invalid();
      if (!header) {
        if (kind !== 'IHDR' || size !== 13) return invalid();
        width = bytes.readUInt32BE(offset + 8); height = bytes.readUInt32BE(offset + 12);
        const depth = bytes[offset + 16]!, colour = bytes[offset + 17]!;
        const depths: Record<number, number[]> = { 0: [1,2,4,8,16], 2: [8,16], 3: [1,2,4,8], 4: [8,16], 6: [8,16] };
        if (!width || !height || width * height > 40000000 || !depths[colour]?.includes(depth) ||
            bytes[offset + 18] !== 0 || bytes[offset + 19] !== 0 || bytes[offset + 20]! > 1) return invalid();
        bits = depth * ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colour]!); interlaced = bytes[offset + 20] === 1;
        header = true;
      } else if (kind === 'IHDR') return invalid();
      if (/^[A-Z]/.test(kind) && !['IHDR', 'PLTE', 'IDAT', 'IEND'].includes(kind)) return invalid();
      if (kind === 'IDAT' && size > 0) { data = true; compressed.push(bytes.subarray(offset + 8, end - 4)); }
      if (kind === 'IEND') {
        if (size !== 0 || !data || end !== bytes.length) return invalid();
        const passes = interlaced ? [[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]] : [[0,0,1,1]];
        const scans = passes.map(([x,y,dx,dy]) => {
          const columns = Math.max(0, Math.ceil((width - x) / dx)), rows = Math.max(0, Math.ceil((height - y) / dy));
          return { rows: columns ? rows : 0, stride: Math.ceil(columns * bits / 8) + 1 };
        });
        const expected = scans.reduce((sum, pass) => sum + pass.rows * pass.stride, 0);
        if (expected > 64 * 1024 * 1024) return invalid();
        let pixels: Buffer;
        try { pixels = inflateSync(Buffer.concat(compressed), { maxOutputLength: expected }); } catch { return invalid(); }
        if (pixels.length !== expected) return invalid();
        let cursor = 0;
        for (const pass of scans) for (let n = 0; n < pass.rows; n++, cursor += pass.stride) if (pixels[cursor]! > 4) return invalid();
        return;
      }
      offset = end;
    }
    return invalid();
  }
  if (contentType === 'image/jpeg') {
    if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return invalid();
    let offset = 2, frame = false, scan = false;
    while (offset < bytes.length) {
      if (bytes[offset++] !== 0xff) return invalid();
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === 0xd9) { if (!frame || !scan || offset !== bytes.length) return invalid(); return; }
      if (marker === undefined || marker === 0 || marker === 0xd8 || offset + 2 > bytes.length) return invalid();
      const size = bytes.readUInt16BE(offset); if (size < 2 || offset + size > bytes.length) return invalid();
      if ([0xc0, 0xc1, 0xc2].includes(marker)) {
        if (size < 8) return invalid();
        const height = bytes.readUInt16BE(offset + 3), width = bytes.readUInt16BE(offset + 5);
        if (!width || !height || width * height > 40000000) return invalid(); frame = true;
      }
      offset += size;
      if (marker === 0xda) {
        if (!frame) return invalid(); scan = true;
        while (offset < bytes.length) {
          if (bytes[offset] !== 0xff) { offset++; continue; }
          const next = bytes[offset + 1];
          if (next === 0 || (next !== undefined && next >= 0xd0 && next <= 0xd7)) { offset += 2; continue; }
          break;
        }
      }
    }
    return invalid();
  }
  return invalid();
}

type Store = Readonly<{ put(bytes: Buffer): Promise<string>; read(sha256: string, length: number): Promise<Buffer> }>;
/** No request path enters this class. Final objects are never removed, including after failed COMMIT. */
export function createPrivateDocumentStore(storageRoot: string, webRoot = resolve('web/dist')): Store {
  if (!isAbsolute(storageRoot) || resolve(storageRoot) === sep) return refuse('DocumentStorageConfigRefused', 503);
  let rootPromise: Promise<string> | undefined;
  const root = () => rootPromise ??= (async () => {
    const lexical = relative(resolve(webRoot), resolve(storageRoot));
    if (lexical === '' || (!lexical.startsWith(`..${sep}`) && lexical !== '..' && !isAbsolute(lexical))) return refuse('DocumentStorageConfigRefused', 503);
    // Deployment provisions this private persistent root. A missing mount must fail, not create an ephemeral substitute.
    if (!(await lstat(storageRoot)).isDirectory()) return refuse('DocumentStorageConfigRefused', 503);
    const actual = await realpath(storageRoot), publicRoot = await realpath(webRoot).catch(() => resolve(webRoot));
    const distance = relative(publicRoot, actual);
    if (distance === '' || (!distance.startsWith(`..${sep}`) && distance !== '..' && !isAbsolute(distance))) return refuse('DocumentStorageConfigRefused', 503);
    await chmod(actual, 0o700); return actual;
  })();
  const objectPath = async (sha: string, create: boolean) => {
    if (!/^[0-9a-f]{64}$/.test(sha)) return refuse('DocumentStorageIntegrityRefused', 503);
    let directory = await root();
    for (const part of ['sha256', sha.slice(0, 2)]) {
      directory = join(directory, part);
      if (create) await mkdir(directory, { mode: 0o700 }).catch(error => { if (error.code !== 'EEXIST') throw error; });
      if (!(await lstat(directory)).isDirectory()) return refuse('DocumentStorageIntegrityRefused', 503);
    }
    return join(directory, sha);
  };
  const read = async (sha: string, length: number): Promise<Buffer> => {
    if (!Number.isInteger(length) || length < 1 || length > DOCUMENT_MAX_BYTES) return refuse('DocumentStorageIntegrityRefused', 503);
    const file = await open(await objectPath(sha, false), constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      const stat = await file.stat(); if (!stat.isFile() || stat.size !== length) return refuse('DocumentStorageIntegrityRefused', 503);
      const bytes = await file.readFile(); if (bytes.length !== length || hash(bytes) !== sha) return refuse('DocumentStorageIntegrityRefused', 503);
      return bytes;
    } finally { await file.close(); }
  };
  return { read, async put(bytes) {
    const sha = hash(bytes), destination = await objectPath(sha, true), temporary = `${destination}.${randomUUID()}.tmp`;
    const file = await open(temporary, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | constants.O_NOFOLLOW, 0o600);
    try { await file.writeFile(bytes); await file.sync(); } finally { await file.close(); }
    try {
      await link(temporary, destination).catch(async error => { if (error.code !== 'EEXIST') throw error; await read(sha, bytes.length); });
      const directory = await open(join(destination, '..'), constants.O_RDONLY);
      try { await directory.sync(); } finally { await directory.close(); }
    } finally { await unlink(temporary); }
    return sha;
  } };
}

async function roles(tx: Queryable, actor: string, readOnly = false): Promise<number[]> {
  text(actor, 128);
  const found = await tx.query(`SELECT r.role_code FROM itam.auth_role_member r JOIN itam.people_employee p USING(person_id)
    WHERE p.person_id=$1 AND p.status='active' AND r.revoked_at IS NULL AND (r.role_code IN (10,40,50) OR ($2 AND r.role_code=70))
    AND (p.date_of_exit IS NULL OR p.date_of_exit>=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
    AND EXISTS(SELECT 1 FROM itam.sync_state s WHERE s.source='hrms.employee_master' AND s.status='ok'
      AND s.last_synced_at<=clock_timestamp() AND s.last_synced_at>=clock_timestamp()-interval '24 hours')`, [actor, readOnly]);
  if (!found.rows.length) return refuse('DocumentScopeRefused', 403);
  return found.rows.map(row => row.role_code as number);
}
async function assertTags(tx: Queryable, actor: string, type: number, tags: readonly DocumentTag[], readOnly = false): Promise<void> {
  const current = await roles(tx, actor, readOnly);
  // Fault-report evidence80: IT writes nonfinancial Evidence40 only; IT/sysadmin read. List probes carry no document type.
  if (tags.some(tag => tag.entity_type_code === 80) && ((!readOnly && type !== 40) || !(current.includes(10) || (readOnly && current.includes(70))))) return refuse('DocumentScopeRefused', 403);
  if (readOnly && tags.some(tag => tag.entity_type_code === 70) && !current.some(role => [40,70].includes(role))) return refuse('DocumentScopeRefused', 403);
  if (!readOnly && tags.some(tag => tag.entity_type_code === 70)) {
    try { if (!(await activeEmployee(tx, 'staff1@ops.example.org', actor)).roles.includes(40)) return refuse('DocumentScopeRefused', 403); }
    catch { return refuse('DocumentScopeRefused', 403); }
    if (type !== 40) return refuse('DocumentFinancialClassificationRefused', 422);
  }
  if (!tags.length || (!(readOnly && current.includes(70)) && !current.includes(10) && !current.includes(40) &&
      (type !== 70 || tags.some(tag => ![10, 20].includes(tag.entity_type_code))))) return refuse('DocumentScopeRefused', 403);
  const queries: Record<number, string> = {
    // Historical records retain evidence after retirement, merge or location closure.
    10: 'SELECT asset_id FROM itam.asset WHERE asset_id=$1',
    20: 'SELECT location_id FROM itam.asset_location WHERE location_id=$1',
    30: 'SELECT request_id FROM itam.request WHERE request_id=$1',
    40: 'SELECT vendor_id FROM itam.procurement_vendor_event WHERE vendor_id=$1 LIMIT 1',
    50: 'SELECT contract_id FROM itam.procurement_contract_period WHERE contract_id=$1 LIMIT 1',
    60: 'SELECT order_id FROM itam.procurement_order WHERE order_id=$1',
    70: 'SELECT source_id FROM itam.finance_source WHERE source_id=$1',
    80: 'SELECT report_id FROM itam.fault_report WHERE report_id=$1',
  };
  for (const tag of tags) {
    const query = queries[tag.entity_type_code];
    if (!query || (await tx.query(query, [tag.entity_id])).rows.length !== 1) return refuse('DocumentEntityUnavailable', 422);
  }
}
async function vocabulary(tx: Queryable, domain: string, code: number, history = false): Promise<string> {
  const found = await tx.query('SELECT alias FROM itam.code_alias WHERE vocabulary=$1 AND code=$2 AND (active OR $3)', [domain, code, history]);
  if (found.rows.length !== 1) return refuse('DocumentVocabularyUnavailable', 422);
  return found.rows[0]!.alias as string;
}
async function tagsFor(tx: Queryable, id: string): Promise<DocumentTag[]> {
  return (await tx.query('SELECT DISTINCT entity_type_code,entity_id FROM itam.document_tag WHERE document_id=$1 ORDER BY entity_type_code,entity_id', [id])).rows;
}
async function readRow(tx: Queryable, id: string, actor: string): Promise<{ row: DocumentRow; tags: DocumentTag[] }> {
  await roles(tx, actor, true);
  const facts = createFinanceFactsTxAdapter(tx);
  const tags = await tagsFor(tx, id);
  const row = await facts.findDocument(id); if (!row) return refuse('DocumentNotFound', 404);
  const scoped = { ...facts, canServeDocument: async () => { await assertTags(tx, actor, row.document_type_code, tags, true); return true; } };
  return { row: await getDocumentForAuthenticatedServe(scoped, { document_id: id, actor: { actor_kind: 'human', actor_id: actor } }), tags };
}
function moneyValue(value: bigint | null): string | null { return value === null ? null : value.toString(); }
const dateValue = (value: string | Date | null) => value === null ? null : value instanceof Date ? value.toISOString().slice(0, 10) : value;
async function metadata(tx: Queryable, id: string, actor: string): Promise<DocumentMetadata> {
  const { row, tags } = await readRow(tx, id, actor);
  const blob = (await tx.query('SELECT sha256,byte_length,content_type,file_name,audit_event_id FROM itam.document_blob WHERE document_id=$1', [id])).rows[0] ?? null;
  const labelledTags = [];
  for (const tag of tags) labelledTags.push({ ...tag, entity_type_alias: await vocabulary(tx, 'document_entity_type', tag.entity_type_code, true) });
  return { document_id: id, document_type_code: row.document_type_code, document_type_alias: await vocabulary(tx, 'document_type', row.document_type_code, true),
    is_financial: row.is_financial ?? true, vendor_name: row.vendor_name, invoice_number: row.invoice_number,
    invoice_date: dateValue(row.invoice_date), vendor_gstin: row.vendor_gstin, financial: row.total_paise === null ? null : {
      total_paise: row.total_paise.toString(), currency: row.currency!, taxable_value_paise: moneyValue(row.taxable_value_paise),
      cgst_paise: moneyValue(row.cgst_paise), sgst_paise: moneyValue(row.sgst_paise), igst_paise: moneyValue(row.igst_paise),
      other_tax_paise: moneyValue(row.other_tax_paise), fx_rate: row.fx_rate, fx_date: dateValue(row.fx_date) },
    uploaded_by_person_id: row.uploaded_by_person_id, recorded_at: new Date(row.recorded_at).toISOString(), tags: labelledTags, blob };
}

export function createDocumentPortal(db: DbHandle, config: Readonly<{ storageRoot: string; webRoot?: string }>) {
  const storage = createPrivateDocumentStore(config.storageRoot, config.webRoot);
  return {
    async upload(input: unknown, actor: string): Promise<DocumentMetadata> {
      text(actor, 128);
      const command = parseDocumentUpload(input), bytes = Buffer.from(command.content_base64, 'base64');
      const { content_base64: _content, ...fields } = command;
      const sha = hash(bytes), inputHash = hash(JSON.stringify({ ...fields, sha256: sha }));
      return db.transaction(async tx => {
        await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`document-upload:${command.idempotency_key}`]);
        await assertTags(tx, actor, command.document_type_code, command.tags);
        const prior = (await tx.query(`SELECT b.document_id,b.input_hash,d.uploaded_by_person_id FROM itam.document_blob b
          JOIN itam.document d USING(document_id) WHERE b.upload_key=$1`, [command.idempotency_key])).rows[0];
        if (prior) {
          if (prior.input_hash !== inputHash || prior.uploaded_by_person_id !== actor) return refuse('DocumentIdempotencyConflict', 409);
          const existing = await metadata(tx, prior.document_id, actor);
          await storage.read(existing.blob!.sha256, existing.blob!.byte_length); return existing;
        }
        await vocabulary(tx, 'document_type', command.document_type_code);
        for (const tag of command.tags) await vocabulary(tx, 'document_entity_type', tag.entity_type_code);
        await vocabulary(tx, 'document_tag_role', 10);
        await storage.put(bytes);
        // Bytes survive any later rollback or uncertain COMMIT. All database facts remain one transaction.
        await assertTags(tx, actor, command.document_type_code, command.tags);
        const now = new Date((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now);
        const f = command.financial, amount = (value: string | null | undefined) => value == null ? null : BigInt(value);
        const doc = await uploadDocument(createFinanceFactsTxAdapter(tx), {
          actor: { kind: 'human', person_id: actor }, document: { document_type_code: command.document_type_code,
            is_financial: financialType(command.document_type_code), invoice_number: command.invoice_number,
            invoice_date: command.invoice_date, vendor_name: command.vendor_name, vendor_gstin: command.vendor_gstin,
            total_paise: amount(f?.total_paise), currency: f?.currency ?? null, taxable_value_paise: amount(f?.taxable_value_paise),
            cgst_paise: amount(f?.cgst_paise), sgst_paise: amount(f?.sgst_paise), igst_paise: amount(f?.igst_paise),
            other_tax_paise: amount(f?.other_tax_paise), fx_rate: f?.fx_rate ?? null, fx_date: f?.fx_date ?? null, recorded_at: now },
          tags: command.tags.map(tag => ({ ...tag, tag_role_code: 10, recorded_at: now })) });
        await vocabulary(tx, 'action', 380); await vocabulary(tx, 'entity_type', 380);
        const audit = await recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: actor }, 380, 380, doc.document_id,
          { after: { document_id: doc.document_id, upload_key: command.idempotency_key, sha256: sha,
            byte_length: bytes.length, document_type_code: command.document_type_code, tags: command.tags } }, undefined, now.toISOString(), now);
        await tx.query(`INSERT INTO itam.document_blob(document_id,upload_key,input_hash,sha256,byte_length,content_type,file_name,audit_event_id)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, [doc.document_id, command.idempotency_key, inputHash, sha, bytes.length, command.content_type, command.file_name, audit]);
        return metadata(tx, doc.document_id, actor);
      });
    },
    async readMetadata(documentId: string, actor: string): Promise<DocumentMetadata> {
      const id = uuid(documentId); return db.transaction(tx => metadata(tx, id, actor));
    },
    async readDocumentRow(documentId: string, actor: string): Promise<DocumentRow> {
      const id = uuid(documentId); return db.transaction(async tx => (await readRow(tx, id, actor)).row);
    },
    async download(documentId: string, actor: string): Promise<{ metadata: DocumentMetadata; bytes: Buffer }> {
      const id = uuid(documentId);
      return db.transaction(async tx => {
        const result = await metadata(tx, id, actor); if (!result.blob) return refuse('DocumentFileUnavailable', 409);
        const bytes = await storage.read(result.blob.sha256, result.blob.byte_length);
        await assertTags(tx, actor, result.document_type_code, result.tags, true);
        return { metadata: result, bytes };
      });
    },
    async list(query: DocumentListQuery, actor: string): Promise<{ rows: DocumentMetadata[]; next_cursor: string | null }> {
      const id = uuid(query.entity_id), limit = query.limit ?? 50;
      if (!DOCUMENT_ENTITY_TYPES.includes(query.entity_type_code as typeof DOCUMENT_ENTITY_TYPES[number]) || !Number.isInteger(limit) || limit < 1 || limit > 100) return refuse();
      const after = query.after === undefined ? null : uuid(query.after);
      return db.transaction(async tx => {
        await assertTags(tx, actor, 70, [{ entity_type_code: query.entity_type_code, entity_id: id }], true);
        const ids = (await tx.query(`SELECT DISTINCT document_id FROM itam.document_tag WHERE entity_type_code=$1 AND entity_id=$2
          AND ($3::uuid IS NULL OR document_id>$3) ORDER BY document_id LIMIT $4`, [query.entity_type_code, id, after, limit + 1])).rows;
        const rows: DocumentMetadata[] = [];
        for (const row of ids.slice(0, limit)) {
          try { rows.push(await metadata(tx, row.document_id, actor)); }
          catch (error) { if (!(error instanceof DocumentRefusedError && error.statusCode === 403)) throw error; }
        }
        await roles(tx, actor, true);
        return { rows, next_cursor: ids.length > limit ? ids[limit - 1]!.document_id : null };
      });
    },
  };
}
