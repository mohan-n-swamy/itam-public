import Fastify from 'fastify';
import { expect, it } from 'vitest';
import { registerIntakeRoutes } from '../routes/intake-routes.js';
import { IntakeRefusedError, parseIntakeConfirmation } from '../../services/intake.js';

it('preserves unknown payload fields for rejection and binds the actor outside the payload', async () => {
  const app = Fastify({ logger: false });
  let actor: string | undefined, input: unknown;
  registerIntakeRoutes(app, {
    resolvePerson: async () => 'authenticated-person',
    confirmIntake: async (value, person) => { actor = person; input = value; parseIntakeConfirmation(value); throw new Error('unreachable'); },
    getIntakeContext: async () => { throw new IntakeRefusedError('IntakePermissionRefusedError', 403); },
    getIntakeLocations: async () => ({ locations: [] }),
    confirmBaselineCustody: async () => { throw new IntakeRefusedError('IntakeInputRefusedError', 400); },
    enrichSerial: async () => { throw new Error('unreachable'); },
  });
  try {
    const res = await app.inject({ method: 'POST', url: '/api/intake/confirm', payload: { actor_person_id: 'forged-person' } });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'IntakeInputRefusedError' });
    expect(actor).toBe('authenticated-person');
    expect(input).toEqual({ actor_person_id: 'forged-person' });
    const denied = await app.inject({ method: 'GET', url: '/api/assets/example/intake-context' });
    expect(denied.statusCode).toBe(403);
    expect(denied.json()).toEqual({ error: 'IntakePermissionRefusedError' });
  } finally { await app.close(); }
});

it('answers the enrichment lookup with every declared field, no-store, and 4xx for bad input', async () => {
  const app = Fastify({ logger: false });
  let signedIn = true;
  const seen: unknown[] = [];
  registerIntakeRoutes(app, {
    resolvePerson: async () => { if (!signedIn) throw new Error('no session'); return 'authenticated-person'; },
    confirmIntake: async () => { throw new Error('unreachable'); }, getIntakeContext: async () => { throw new Error('unreachable'); },
    getIntakeLocations: async () => ({ locations: [] }), confirmBaselineCustody: async () => { throw new Error('unreachable'); },
    enrichSerial: async (input, person) => {
      seen.push([input, person]);
      if (input.serial === undefined) throw new IntakeRefusedError('IntakeInputRefusedError', 400);
      return input.serial === 'HIT'
        ? { serial_number: 'HIT', vendor_system_code: 10, available: true, missing_input: null, raw_vendor_response: { synthetic_fixture: true, nested: { ram: '8 GB' } },
            prefill: { cpu: null, ram: '8 GB', disk: null, os: null, model: null, os_name: null, os_version: null, cpu_family: null, is_intel_mac: null } }
        : { serial_number: 'SN01', vendor_system_code: 10, available: false, missing_input: 'ITAM_SERIAL_ENRICHMENT_ENABLED', raw_vendor_response: null, prefill: null };
    },
  });
  try {
    const off = await app.inject({ method: 'GET', url: '/api/intake/enrichment?serial=SN01&vendor_system_code=10' });
    expect(off.statusCode).toBe(200);
    expect(off.headers['cache-control']).toBe('no-store');
    // Nulls survive serialisation as null: a bare-typed schema would have turned them into 0, '' or {}.
    expect(off.json()).toEqual({ serial_number: 'SN01', vendor_system_code: 10, available: false,
      missing_input: 'ITAM_SERIAL_ENRICHMENT_ENABLED', raw_vendor_response: null, prefill: null });
    expect(seen[0]).toEqual([{ serial: 'SN01', vendor_system_code: 10 }, 'authenticated-person']);
    const hit = await app.inject({ method: 'GET', url: '/api/intake/enrichment?serial=HIT&vendor_system_code=10' });
    expect(hit.json()).toMatchObject({ available: true, missing_input: null, raw_vendor_response: { synthetic_fixture: true, nested: { ram: '8 GB' } },
      prefill: { cpu: null, ram: '8 GB', is_intel_mac: null } });
    for (const url of ['/api/intake/enrichment?vendor_system_code=10', '/api/intake/enrichment?serial=SN01&vendor_system_code=ten',
      '/api/intake/enrichment?serial=SN01&vendor_system_code=10&vendor=Dell']) {
      const bad = await app.inject({ method: 'GET', url });
      expect(bad.statusCode, url).toBe(400);
      expect(bad.headers['cache-control']).toBe('no-store');
    }
    signedIn = false;
    const anonymous = await app.inject({ method: 'GET', url: '/api/intake/enrichment?serial=SN01&vendor_system_code=10' });
    expect(anonymous.statusCode).toBe(401);
    expect(seen).toHaveLength(3);
  } finally { await app.close(); }
});
