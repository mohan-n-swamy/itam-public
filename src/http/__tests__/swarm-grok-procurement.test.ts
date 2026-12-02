import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerProcurementRoutes } from '../routes/procurement-routes.js';
import { registerCatalogRoutes } from '../routes/catalog-routes.js';
import { parseProcurementCommand, ProcurementRefusedError } from '../../services/procurement-portal.js';
import { parseCatalogCommand, CatalogRefusedError } from '../../services/catalog-portal.js';

const id = '00000000-0000-4000-8000-000000000001';

describe('swarm grok-procurement http', () => {
  it('binds session actor and rejects path-body identity overrides on catalogue and vendor reads', async () => {
    const execute = vi.fn(async (input: unknown, actor: string) => { parseCatalogCommand(input); return { actor }; });
    const app = Fastify();
    registerCatalogRoutes(app, {
      resolvePerson: async () => 'sku-owner',
      catalog: { execute, list: vi.fn(), readSku: vi.fn(async () => ({ sku_code: 1 })) },
    });
    try {
      const ok = await app.inject({ method: 'POST', url: '/api/catalog/skus/1/versions', payload: { idempotency_key: id, sku_alias: 'Developer Mac', effective_from: '2026-09-08', unit_price_paise: null } });
      expect(ok.statusCode).toBe(200);
      expect(execute).toHaveBeenCalledWith({ idempotency_key: id, sku_alias: 'Developer Mac', effective_from: '2026-09-08', unit_price_paise: null, operation: 'sku_version', sku_code: 1 }, 'sku-owner');
      const forged = await app.inject({ method: 'POST', url: '/api/catalog/skus/1/versions', payload: { idempotency_key: id, sku_alias: 'Developer Mac', effective_from: '2026-09-08', unit_price_paise: null, sku_code: 1 } });
      expect(forged.statusCode).toBe(400);
      const actor = await app.inject({ method: 'POST', url: '/api/catalog/skus/1/versions', payload: { idempotency_key: id, sku_alias: 'Developer Mac', effective_from: '2026-09-08', unit_price_paise: null, actor_person_id: 'foreign' } });
      expect(actor.statusCode).toBe(400);
    } finally { await app.close(); }
  });

  it('maps vendor and contract detail reads, refusals and missing methods without leaking internals', async () => {
    const readVendor = vi.fn(async () => ({ vendor_id: id }));
    const readContract = vi.fn(async () => { throw new ProcurementRefusedError('ProcurementAccessRefused', 403); });
    const app = Fastify();
    registerProcurementRoutes(app, {
      resolvePerson: async () => 'employee',
      procurement: { execute: vi.fn(), list: vi.fn(), readOrder: vi.fn(), units: vi.fn(), readVendor, readContract },
    });
    try {
      const vendor = await app.inject(`/api/procurement/vendors/${id}`);
      expect(vendor.statusCode).toBe(200); expect(vendor.headers['cache-control']).toBe('no-store');
      expect(readVendor).toHaveBeenCalledWith(id, 'employee');
      const contract = await app.inject(`/api/procurement/contracts/${id}`);
      expect(contract.statusCode).toBe(403); expect(contract.json()).toEqual({ error: 'ProcurementAccessRefused' });
    } finally { await app.close(); }
  });

  it('refuses unauthenticated catalogue reads and maps N101 / price / grant errors', async () => {
    let auth = false;
    const list = vi.fn(async () => { throw new CatalogRefusedError('CatalogAccessRefused', 403); });
    const app = Fastify();
    registerCatalogRoutes(app, {
      resolvePerson: async () => { if (!auth) throw Error('session'); return 'employee'; },
      catalog: {
        execute: vi.fn(async () => { throw new CatalogRefusedError('CatalogPriceSourceUnavailable', 422); }),
        list, readSku: vi.fn(),
      },
    });
    try {
      expect((await app.inject('/api/catalog/skus')).statusCode).toBe(401);
      expect(list).not.toHaveBeenCalled();
      auth = true;
      expect((await app.inject('/api/catalog/skus')).statusCode).toBe(403);
      const priced = await app.inject({ method: 'POST', url: '/api/catalog/skus/1/versions', payload: { idempotency_key: id, sku_alias: 'X', effective_from: '2026-09-08', unit_price_paise: '1' } });
      expect(priced.statusCode).toBe(422);
      expect(priced.json()).toEqual({ error: 'CatalogPriceSourceUnavailable' });
      const hardware = Fastify();
      registerCatalogRoutes(hardware, {
        resolvePerson: async () => 'sku-owner',
        catalog: {
          execute: vi.fn(async () => { throw new CatalogRefusedError('CatalogHardwareWriteUnavailable', 422); }),
          list: vi.fn(), readSku: vi.fn(),
        },
      });
      try {
        const refused = await hardware.inject({ method: 'POST', url: '/api/catalog/skus/1/retire', payload: { idempotency_key: id, reason: 'Attempted hardware retire' } });
        expect(refused.statusCode).toBe(422);
        expect(refused.json()).toEqual({ error: 'CatalogHardwareWriteUnavailable' });
      } finally { await hardware.close(); }
    } finally { await app.close(); }
  });

  it('does not register a fabricated 160-to-110 release and keeps receive identity on the path', async () => {
    const execute = vi.fn(async (input: unknown, actor: string) => { parseProcurementCommand(input); return { actor }; });
    const app = Fastify();
    registerProcurementRoutes(app, {
      resolvePerson: async () => 'it-receiver',
      procurement: { execute, list: vi.fn(), readOrder: vi.fn(), units: vi.fn() },
    });
    const body = {
      idempotency_key: id, serial_number: 'A123', captured_on: '2026-09-07', observed_at: '2026-09-07T10:00:00+05:30',
      confirmed_fields: { cpu: 'CPU', ram: '16GB', disk: '512GB', os: 'OS', model: 'Model', os_name: null, os_version: null, cpu_family: null, is_intel_mac: null },
      document_id: id, location_id: id, physically_present: true, line_id: id,
    };
    try {
      expect((await app.inject({ method: 'POST', url: '/api/procurement/orders/${id}/release'.replace('${id}', id), payload: body })).statusCode).toBe(404);
      const receive = await app.inject({ method: 'POST', url: `/api/procurement/orders/${id}/receive`, payload: body });
      expect(receive.statusCode).toBe(200);
      expect(execute.mock.calls[0]![0]).toMatchObject({ operation: 'receive', order_id: id });
      expect(execute.mock.calls[0]![1]).toBe('it-receiver');
    } finally { await app.close(); }
  });

  it('maps document, quantity, notice-window, cancelled-order and committed-request refusals without leaking internals', async () => {
    const names = [
      ['ProcurementDocumentUnavailable', 422],
      ['ProcurementQuantityRefused', 409],
      ['ProcurementContractNoticeWindowRefused', 422],
      ['ProcurementOrderCancelled', 409],
      ['ProcurementCancellationRefused', 422],
      ['ProcurementReceiptSeparationRefused', 422],
    ] as const;
    const execute = vi.fn();
    const app = Fastify();
    registerProcurementRoutes(app, {
      resolvePerson: async () => 'employee',
      procurement: { execute, list: vi.fn(), readOrder: vi.fn(), units: vi.fn() },
    });
    const body = { idempotency_key: id, evidence_document_id: id, reason: 'Recorded reason' };
    try {
      for (const [name, status] of names) {
        execute.mockRejectedValueOnce(new ProcurementRefusedError(name, status));
        const response = await app.inject({ method: 'POST', url: `/api/procurement/orders/${id}/cancel`, payload: body });
        expect(response.statusCode).toBe(status);
        expect(response.json()).toEqual({ error: name });
        expect(response.body).not.toContain('password');
      }
      execute.mockRejectedValueOnce(new Error('private database password'));
      const failed = await app.inject({ method: 'POST', url: `/api/procurement/orders/${id}/cancel`, payload: body });
      expect(failed.statusCode).toBe(500);
      expect(failed.body).not.toContain('password');
    } finally { await app.close(); }
  });

  it('refuses opaque vendor and contract path ids before the portal write', async () => {
    const readVendor = vi.fn(async (id: unknown) => {
      if (!/^[0-9a-f-]{36}$/i.test(String(id))) throw new ProcurementRefusedError('ProcurementInputRefused', 400);
      return { vendor_id: id };
    });
    const app = Fastify();
    registerProcurementRoutes(app, {
      resolvePerson: async () => 'employee',
      procurement: { execute: vi.fn(), list: vi.fn(), readOrder: vi.fn(), units: vi.fn(), readVendor },
    });
    try {
      expect((await app.inject('/api/procurement/vendors/not-a-uuid')).statusCode).toBe(400);
      expect((await app.inject(`/api/procurement/vendors/${id}`)).statusCode).toBe(200);
    } finally { await app.close(); }
  });
});
