import { mkdtemp, rm, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createLocationSourceImport, diffAgainstMaster, FACILITIES_MISSING_FIELDS, LocationSourceFileRefused, MAX_BYTES, parseOccExport, readExportFile, refuseLiveRead } from '../location-source-import.js';
import type { DbHandle } from '../../db/pool.js';

const bytes = (text: string) => new TextEncoder().encode(text);
const CSV = 'ServiceHub ID,Legacy Partner ID,Name,City,Rent,Status\r\nServiceHub-1,9,"ServiceHub ""Alpha"", North",Bangalore,"1,20,000",Live\r\nServiceHub-2,,ServiceHub Beta,Hyderabad,,Closed\r\n,,,,,\r\n';

describe('parseOccExport', () => {
  it('reads quoted CSV, normalises headers, keeps uninterpreted columns as text and skips blank rows', () => {
    const parsed = parseOccExport(bytes(`﻿${CSV}`), 'occ.csv');
    expect(parsed.rows).toEqual([
      { natural_id: 'ServiceHub-1', name: 'ServiceHub "Alpha", North', city: 'Bangalore', status: 'Live',
        raw: { occ_id: 'ServiceHub-1', legacy_partner_id: '9', name: 'ServiceHub "Alpha", North', city: 'Bangalore', rent: '1,20,000', status: 'Live' } },
      { natural_id: 'ServiceHub-2', name: 'ServiceHub Beta', city: 'Hyderabad', status: 'Closed',
        raw: { occ_id: 'ServiceHub-2', legacy_partner_id: '', name: 'ServiceHub Beta', city: 'Hyderabad', rent: '', status: 'Closed' } }]);
    expect(parsed.content_sha256).toMatch(/^[0-9a-f]{64}$/);
  });
  it('reads a JSON array with the same contract and digests the exact bytes', () => {
    const json = JSON.stringify([{ 'ServiceHub ID': 7, Name: ' ServiceHub Gamma ', City: 'Noida', Status: 'live', Phone: null }]);
    expect(parseOccExport(bytes(json), 'occ.JSON').rows[0]).toMatchObject({ natural_id: '7', name: 'ServiceHub Gamma', raw: { phone: '' } });
    expect(parseOccExport(bytes(json), 'a.json').content_sha256).not.toBe(parseOccExport(bytes(`${json} `), 'a.json').content_sha256);
  });
  it.each([
    ['', 'a.csv', /empty/],
    ['Name,City,Status\nA,B,Live\n', 'a.csv', /required column missing: occ_id/],
    ['occ_id,name,city,status\n1,A,B,\n', 'a.csv', /row 1 has no status/],
    ['occ_id,name,city,status\n1,A,B,Live\n1,C,B,Live\n', 'a.csv', /row 2 repeats an occ_id/],
    ['occ_id,name,city,status\n1,A,B,Live\n2,A,B,Live\n', 'a.csv', /row 2 repeats a name/],
    ['occ_id,name,city,status\n1,A,B,Live,extra\n', 'a.csv', /more cells/],
    ['occ_id,name,city,status\n1,"A,B,Live\n', 'a.csv', /never closed/],
    ['occ_id,occ id,name,city,status\n', 'a.csv', /repeated column/],
    ['occ_id,name,city,status\n', 'a.csv', /no data rows/],
    ['{"occ_id":1}', 'a.json', /array of row objects/],
    ['[{"occ_id":1,"name":{"x":1},"city":"B","status":"Live"}]', 'a.json', /not a flat value/],
    ['[', 'a.json', /not valid JSON/],
  ])('refuses a malformed export %#', (text, name, message) => {
    expect(() => parseOccExport(bytes(text), name)).toThrow(LocationSourceFileRefused);
    expect(() => parseOccExport(bytes(text), name)).toThrow(message);
  });
  it('never echoes a file-supplied header: long or nested keys refuse by position', () => {
    const long = 'Pasted cell content '.repeat(10);
    for (const [text, name] of [[`occ_id,name,city,status,${long}\n1,A,B,Live,x\n`, 'a.csv'], [JSON.stringify([{ occ_id: 1, [long]: { x: 1 } }]), 'a.json'],
      [JSON.stringify([{ occ_id: 1, Secret: { x: 1 } }]), 'a.json'], [JSON.stringify([{ occ_id: 1, Secret: 1, secret: 2 }]), 'a.json']] as const) {
      let message = '';
      try { parseOccExport(bytes(text), name); } catch (error) { expect(error).toBeInstanceOf(LocationSourceFileRefused); message = String(error); }
      expect(message).toMatch(/column [235] /); expect(message).not.toMatch(/pasted|secret/i); expect(message.length).toBeLessThan(200);
    }
  });
  it('refuses bytes that are not UTF-8 and never echoes a cell value', () => {
    expect(() => parseOccExport(new Uint8Array([0xff, 0xfe, 0x41]), 'a.csv')).toThrow(/not UTF-8/);
    try { parseOccExport(bytes('occ_id,name,city,status\nSECRET-ID,SecretName,SecretCity,\n'), 'a.csv'); } catch (error) { expect(String(error)).not.toMatch(/secret/i); }
  });
});

describe('refusals that need no database', () => {
  const untouched = { query: () => { throw new Error('database touched'); }, transaction: () => { throw new Error('database touched'); }, end: async () => {} } as unknown as DbHandle;
  const loader = createLocationSourceImport(untouched);
  it('refuses the facilities register naming every missing field, before any read', async () => {
    const attempt = loader.importFile({ source: 'facilities_register', file_name: 'sites.csv', bytes: bytes(CSV) }, 'P1');
    await expect(attempt).rejects.toThrow(/FacilitiesRegisterContractMissing/);
    for (const field of FACILITIES_MISSING_FIELDS) await expect(attempt).rejects.toThrow(field);
  });
  it('never takes provenance, a path or a blank actor from the caller', async () => {
    await expect(loader.importFile({ source: 'it_observation', file_name: 'a.csv', bytes: bytes(CSV) }, 'P1')).rejects.toThrow(/LocationSourceUnknown/);
    await expect(loader.importFile({ source: 'occ_master_sheet', file_name: '../a.csv', bytes: bytes(CSV) }, 'P1')).rejects.toThrow(/LocationSourceFileNameRefused/);
    await expect(loader.importFile({ source: 'occ_master_sheet', file_name: 'a.csv', bytes: bytes(CSV) }, ' ')).rejects.toThrow(/LocationSourceHumanActorRequired/);
  });
  it('keeps the live read off by default and still refuses when switched on', () => {
    expect(() => refuseLiveRead({})).toThrow(/LocationSourceLiveReadDisabled/);
    expect(() => refuseLiveRead({ ITAM_LOCATION_SOURCE_LIVE_ENABLED: 'TRUE' })).toThrow(/LocationSourceLiveReadDisabled/);
    expect(() => refuseLiveRead({ ITAM_LOCATION_SOURCE_LIVE_ENABLED: 'true' })).toThrow(/NEEDS_LIVE_WIRE/);
  });
});

describe('diffAgainstMaster', () => {
  const L = (n: number, name: string, city = 'Pune', active = true) => ({ location_id: `loc-${n}`, name, city, active });
  const R = (id: string, name: string, status = 'Live', location_id?: string | null, city = 'Pune') => ({ row_id: `row-${id}`, natural_id: id, name, city, status, location_id });
  const link = (id: string, name: string, n: number, status = 'Live') => ({ natural_id: id, name, status, location_id: `loc-${n}` });
  const kinds = (result: ReturnType<typeof diffAgainstMaster>) => result.proposals.map(p => `${p.kind_code}:${p.natural_id}`);

  it('keeps a dropped site proposed from the chain for as long as its master location is active', () => {
    const master = [L(1, 'Alpha'), L(6, 'Zeta')], chain = [link('S1', 'Alpha', 1), link('S6', 'Zeta', 6)];
    expect(kinds(diffAgainstMaster([R('S1', 'Alpha')], master, chain))).toEqual(['6950:S6']);
    expect(kinds(diffAgainstMaster([R('S1', 'Alpha')], [L(1, 'Alpha'), L(6, 'Zeta', 'Pune', false)], chain))).toEqual([]);
  });
  it('carries the chain link over a gap: a site returning renamed is a rename, never a new site', () => {
    const result = diffAgainstMaster([R('S6', 'Zeta Renamed')], [L(6, 'Zeta')], [link('S6', 'Zeta', 6)]);
    expect(kinds(result)).toEqual(['6920:S6']); expect(result.staged[0]!.location_id).toBe('loc-6');
  });
  it('never name-links a second ServiceHub ID to a location the chain already holds', () => {
    expect(kinds(diffAgainstMaster([R('S9', 'Zeta')], [L(6, 'Zeta')], [link('S6', 'Zeta', 6)]))).toEqual(['6910:S9', '6950:S6']);
  });
  it('raises Live-in-source over an inactive master, on first name sight and on a carried link', () => {
    const closed = [L(1, 'Alpha', 'Pune', false)];
    expect(kinds(diffAgainstMaster([R('S1', 'Alpha')], closed, []))).toEqual(['6960:S1']);
    expect(kinds(diffAgainstMaster([R('S1', 'Alpha')], closed, [link('S1', 'Alpha', 1)]))).toEqual(['6960:S1']);
    expect(kinds(diffAgainstMaster([R('S1', 'Alpha', 'Closed')], closed, []))).toEqual([]);
    expect(kinds(diffAgainstMaster([R('S1', 'Alpha', 'Closed')], [L(1, 'Alpha')], [link('S1', 'Alpha', 1)]))).toEqual(['6940:S1']);
  });
  it('re-derives stored rows against the master as it is now: a stored link wins over the name', () => {
    const rows = [R('S1', 'Alpha Renamed', 'Live', 'loc-1'), R('S4', 'Delta', 'Live', null)];
    expect(kinds(diffAgainstMaster(rows, [L(1, 'Alpha')], []))).toEqual(['6910:S4', '6920:S1']);
    expect(kinds(diffAgainstMaster(rows, [L(1, 'Alpha Renamed'), L(4, 'Delta')], []))).toEqual([]);
    expect(kinds(diffAgainstMaster([R('S1', 'Alpha', 'Live', 'loc-1')], [L(1, 'Moved Name')], []))).toEqual(['6920:S1']);
  });
});

describe('readExportFile', () => {
  it('reads a bounded prefix and refuses a path that is not a regular file', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'c70-'));
    try {
      const small = join(dir, 'a.csv'), big = join(dir, 'big.csv');
      await writeFile(small, CSV); await writeFile(big, ''); await truncate(big, MAX_BYTES * 4);
      expect(new TextDecoder().decode(await readExportFile(small))).toBe(CSV);
      const read = await readExportFile(big);
      expect(read.length).toBe(MAX_BYTES + 1);
      expect(() => parseOccExport(read, 'big.csv')).toThrow(/larger than/);
      await expect(readExportFile('/dev/zero')).rejects.toThrow(/not a regular file/);
      await expect(readExportFile(dir)).rejects.toThrow(/not a regular file/);
    } finally { await rm(dir, { recursive: true }); }
  });
});
