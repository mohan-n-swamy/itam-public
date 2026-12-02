import { describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { ExitSeatConfirmRefused, createExitSeatConfirm, parseExitSeatConfirm } from '../exit-seat-confirm.js';

const body = () => ({ idempotency_key: randomUUID(), evidence_ref: 'HR exit confirmation' });
describe('exit seat reclaim confirm input', () => {
  it('keeps the key and trimmed evidence and nothing else', () => {
    const input = body(); expect(parseExitSeatConfirm({ ...input, evidence_ref: ` ${input.evidence_ref} `, idempotency_key: input.idempotency_key.toUpperCase() })).toEqual(input);
  });
  it('refuses a supplied actor, product, person or proposal: the proposal row decides them', () => {
    for (const extra of [{ actor: 'other' }, { person_id: 'ORG-1' }, { product_id: 'p' }, { proposal_event_id: randomUUID() }, { operation: 'reclaim_seat' }])
      expect(() => parseExitSeatConfirm({ ...body(), ...extra })).toThrow('InvalidExitSeatConfirmInput');
  });
  it('requires bounded printable evidence and a UUID key, as a 400', () => {
    for (const bad of [null, [], 'text', {}, { ...body(), evidence_ref: '' }, { ...body(), evidence_ref: 7 }, { ...body(), evidence_ref: 'a'.repeat(2001) }, { ...body(), evidence_ref: 'a\u0000b' }, { ...body(), idempotency_key: 'key' }]) {
      try { parseExitSeatConfirm(bad); expect.unreachable(); } catch (error) { expect(error).toBeInstanceOf(ExitSeatConfirmRefused); expect((error as ExitSeatConfirmRefused).status).toBe(400); }
    }
  });
  it('refuses a malformed identifier or body before any transaction opens', async () => {
    const transaction = vi.fn(), service = createExitSeatConfirm({ transaction } as never);
    await expect(service.list('not-a-uuid', 'ORG-1')).rejects.toMatchObject({ message: 'InvalidExitSeatConfirmInput', status: 400 });
    await expect(service.confirm('not-a-uuid', body(), 'ORG-1')).rejects.toMatchObject({ status: 400 });
    await expect(service.confirm(randomUUID(), { ...body(), actor: 'x' }, 'ORG-1')).rejects.toMatchObject({ status: 400 });
    expect(transaction).not.toHaveBeenCalled();
  });
});
