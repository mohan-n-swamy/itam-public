import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { parseFaultCapture, parseFaultTicketLink } from '../fault-report.js';
import { parseDocumentUpload } from '../document-portal.js';
const capture = () => ({ idempotency_key: randomUUID(), asset_id: randomUUID(), description: 'Keyboard intermittently stops responding' });
const link = () => ({ idempotency_key: randomUUID(), source_system: 'osticket', source_base_url: 'https://tickets.example.invalid/support/', ticket_no: '000123-A', evidence_document_id: randomUUID() });
describe('local fault capture contract', () => {
  it('preserves written description and canonical retry identity', () => {
    const input = capture(); expect(parseFaultCapture({ ...input, description: ` ${input.description} ` })).toEqual(input);
  });
  it('refuses invented external status/classification and caller actor/snapshot', () => {
    for (const extra of [{ actor: 'other' }, { classification: 'hardware' }, { status: 'open' }, { asset_snapshot: {} }])
      expect(() => parseFaultCapture({ ...capture(), ...extra })).toThrow('InvalidFaultInput');
  });
  it('requires bounded nonempty description and UUID asset/key', () => {
    for (const description of ['', ' ', 'a'.repeat(4001), 'bad\0text']) expect(() => parseFaultCapture({ ...capture(), description })).toThrow();
    expect(() => parseFaultCapture({ ...capture(), asset_id: 'source ticket number' })).toThrow();
  });
  it('keeps ticket number text and normalizes base identity without embedding credentials', () => {
    const input = link(); expect(parseFaultTicketLink(input)).toEqual({ ...input, source_base_url: 'https://tickets.example.invalid/support' });
    for (const source_base_url of ['http://tickets.invalid', 'https://name:secret@tickets.invalid', 'https://tickets.invalid/?token=secret', 'https://tickets.invalid/#secret'])
      expect(() => parseFaultTicketLink({ ...input, source_base_url })).toThrow();
  });
  it('cannot accept a ticket status, unsupported source or arbitrary evidence reference', () => {
    for (const extra of [{ source_system: 'facilities' }, { ticket_status: 'resolved' }, { evidence_document_id: 'claimed email' }])
      expect(() => parseFaultTicketLink({ ...link(), ...extra })).toThrow();
  });
  it('allows report-tagged real nonfinancial evidence input', () => {
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=';
    expect(parseDocumentUpload({ idempotency_key: randomUUID(), file_name: 'proof.png', content_type: 'image/png', content_base64: png,
      document_type_code: 40, vendor_name: 'External support source', invoice_number: null, invoice_date: null, vendor_gstin: null, financial: null,
      tags: [{ entity_type_code: 80, entity_id: randomUUID() }] }).tags[0].entity_type_code).toBe(80);
  });
});
