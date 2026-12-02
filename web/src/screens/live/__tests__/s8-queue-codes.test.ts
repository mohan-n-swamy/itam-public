// S8 queue-code drift guard. Four sources must agree about what 0801-0812 mean, and
// this file is the one place that checks all four at once:
//
//   1. M15 (applied, append-only) — the seeded meanings, which the approved policy
//      sheet (docs/ACCESS-POLICY-TEMPLATE.md, "S8 exception queue codes") binds to
//      0801-0806 verbatim.
//   2. M21 (assembled from specs/001-itam-phase1/components/C32.md) — restores those
//      meanings on 801-806 and mints 807-812 for the six designed queues.
//   3. The GENERATED screen's QUEUES list — the design's own queue identities and names.
//   4. S8_QUEUE_BY_CODE in the live subclass — the code-to-queue map the live route
//      partitions rows by.
//
// M16 rebound 801-806 to the designed queue names (a repurpose: alias text is the
// mutable column of code_alias, the code->meaning binding is not). M21 unwound it.
// The failure this suite exists to catch is any single source drifting back — a new
// wave quietly re-repurposing 0801-0806, a design queue renamed without its code
// following, or S8_QUEUE_BY_CODE pointing at policy-owned codes again.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { partitionS8Rows, S8_QUEUE_BY_CODE, type QueueRow } from '../S8ExceptionQueues'

const read = (rel: string) =>
  readFileSync(new URL(`../../../../../${rel}`, import.meta.url), 'utf8')

const m15 = read('migrations/M15-s8-exception-queue-seed.up.sql')
const m16 = read('migrations/M16-s8-exception-queue-aliases.up.sql')
const m21Up = read('migrations/M21-s8-queue-code-correction.up.sql')
const generatedSrc = read('web/src/screens/generated/S8ExceptionQueues.tsx')
const policySheet = read('docs/ACCESS-POLICY-TEMPLATE.md')

/** The approved policy values, hardcoded. This list is the authority the other three
 *  sources are held against — if the sheet is ever re-issued, this constant and the
 *  sheet check below fail together, forcing a human re-decision rather than a silent
 *  re-binding. (M15 spells 0803 "or"; the sheet spells it "/"; see the sheet test.) */
const POLICY_MEANINGS: ReadonlyArray<readonly [number, string]> = [
  [801, 'Approval overdue'],
  [802, 'Asset state exception'],
  [803, 'Rental return due or overdue'],
  [804, 'Idle rented asset'],
  [805, 'Consent missing'],
  [806, 'Payroll confirmation missing'],
]

/** INSERT rows into code_alias for the exception_queue vocabulary. */
const insertedAliases = (sql: string): Array<[number, string]> =>
  [...sql.matchAll(/'exception_queue',\s*(\d+),\s*'([^']+)'/g)].map((m) => [
    Number(m[1]),
    m[2] as string,
  ])

/** The code->alias pairs of a CASE-code UPDATE, i.e. what M16 repurposed and M21 restored. */
const caseAliases = (sql: string): Array<[number, string]> =>
  [...sql.matchAll(/WHEN\s+(\d+)\s+THEN\s+'([^']+)'/g)].map((m) => [
    Number(m[1]),
    m[2] as string,
  ])

const toMap = (pairs: ReadonlyArray<readonly [number, string]>) =>
  Object.fromEntries(pairs)

/** The design's own queue list, in the design's own order. Parsed (not imported) so
 *  the invariant survives the generated file being recompiled — only a design change
 *  that renames a queue can move its meaning. Display order is independent of codes. */
const generatedQueues = [...generatedSrc.matchAll(/\{ id: '([a-z]+)', name: '([^']+)', icon:/g)].map(
  (m) => ({ id: m[1] as string, name: m[2] as string }),
)

describe('S8 exception-queue codes — the four-source invariant', () => {
  it('M15 seeds exactly the six policy meanings on 801-806', () => {
    expect(insertedAliases(m15)).toEqual(POLICY_MEANINGS.map(([c, a]) => [c, a]))
  })

  it('the approved policy sheet still binds 0801-0806 to those meanings, and no others', () => {
    // Whitespace-collapse because the sheet pads columns with space runs; the slash
    // normalisation is only for 0803, which the sheet spells "due / overdue" and M15
    // "due or overdue" — same value, two spellings, per C32's precondition 1.
    const flat = policySheet.replace(/\s+/g, ' ').replace(/\s*\/\s*/g, ' or ')
    for (const [code, meaning] of POLICY_MEANINGS) {
      expect(flat).toContain(`${meaning} 0${code}`)
    }
    // The minted designed-queue codes must never leak into policy values: 0801-0806
    // are the only S8 codes the sheet owns.
    expect(flat).not.toMatch(/\b0?8(0[7-9]|1[0-2])\b/)
  })

  it('M21 restores the M15 meanings on 801-806 — unwinding M16, not restating it', () => {
    const restored = toMap(caseAliases(m21Up))
    expect(restored).toEqual(toMap(POLICY_MEANINGS))
    expect(restored).not.toEqual(toMap(caseAliases(m16)))
    // The specific drift M16 introduced, named: a designed queue name on a policy code.
    expect(restored[801]).toBe('Approval overdue')
    expect(restored[801]).not.toBe('Failed syncs')
  })

  it('M21 mints exactly 807-812, aliased to the generated queue identities regardless of display order', () => {
    const minted = insertedAliases(m21Up)
    expect(minted.map(([code]) => code)).toEqual([807, 808, 809, 810, 811, 812])
    for (const [code, alias] of minted) {
      expect(generatedQueues.find((q) => q.id === S8_QUEUE_BY_CODE[code])?.name).toBe(alias)
    }
  })

  it('M21 touches no exception_queue code outside 801-812, and each of the twelve exactly once', () => {
    const touched = [...caseAliases(m21Up), ...insertedAliases(m21Up)].map(([code]) => code)
    expect(new Set(touched).size).toBe(touched.length) // no code bound twice
    expect([...new Set(touched)].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 12 }, (_, i) => 801 + i),
    )
  })

  it('the generated design still draws exactly six queues', () => {
    expect(generatedQueues.map((q) => q.id).sort()).toEqual([
      'syncs', 'overdue', 'retrieval', 'seats', 'wipe', 'security',
    ].sort())
  })

  it('S8_QUEUE_BY_CODE keys are exactly the minted 807-812 retain their stable queue identities', () => {
    expect(Object.keys(S8_QUEUE_BY_CODE).map(Number).sort((a, b) => a - b)).toEqual([
      807, 808, 809, 810, 811, 812,
    ])
    expect(S8_QUEUE_BY_CODE).toEqual({ 807: 'syncs', 808: 'overdue', 809: 'retrieval', 810: 'seats', 811: 'wipe', 812: 'security' })
    // The policy-owned exception types are never queue keys: a code from the sheet
    // must reach the view only through an N53 producer, never by being mapped here.
    for (const code of POLICY_MEANINGS.map(([c]) => c)) {
      expect(S8_QUEUE_BY_CODE[code]).toBeUndefined()
    }
  })

  it('partitionS8Rows routes minted codes and keeps policy codes out of the view', () => {
    const row = (code: number): QueueRow => ({
      exception_row_id: `row-${code}`,
      exception_type_code: code,
      first_due_at: '2026-09-05T00:00:00.000Z',
      is_overdue: false,
      ladder_rung: 0,
      last_chase_at: null,
      last_chased_actor: null,
      snooze_until: null,
      snooze_reason_code: null,
      cleared: false,
    })
    const grouped = partitionS8Rows([row(807), row(812), row(801), row(999)])
    expect(Object.keys(grouped).sort()).toEqual(generatedQueues.map((q) => q.id).sort())
    expect(grouped.syncs.map((r) => (r as QueueRow).exception_row_id)).toEqual(['row-807'])
    expect(grouped.security.map((r) => (r as QueueRow).exception_row_id)).toEqual(['row-812'])
    // 801 is a real code — an approval-overdue exception — but not a designed queue;
    // 999 is not an S8 code at all. Neither may fabricate a queue bucket.
    expect(Object.values(grouped).flat()).toHaveLength(2)
  })
})
