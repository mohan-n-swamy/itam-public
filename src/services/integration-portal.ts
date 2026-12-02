// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
//
// integration-portal — the S23 surface: truthful integration configuration and
// health over the sources that actually exist (sync_state M04, sync_run and
// breaker_transition M12, the proposed integration_config registry), with the
// sources that do NOT exist surfaced as explicit refusals rather than green
// fakes. A thermometer, not a thermostat (watchers.md § 2.1).
//
// Sources:
//   specs/001-itam-phase1/SCREEN-LIST.md § S23 row — credential "reference by
//     name and location with no value field and no reveal control", staleness
//     limit per integration, manual retry, deliberate breaker reset with a
//     recorded cause, decommission with a still-reads guard.
//   specs/001-itam-phase1/design/services/watchers.md § 2 — sync-health owns
//     neither syncs nor breakers; § 2.7 "no acknowledge turns red green", "no
//     admin write fabricates last_ok_at", red-from-registration.
//   Root owns the hrms sync/auth/staleness integration: this portal
//     exposes the retry and reset surfaces and REFUSES them until root wires
//     the owning runner — no connector operation is faked here.

import type { ActorRef } from './audit-log.js';

export type IntegrationHealth = Readonly<{
  source_code: string;
  /** sync_state.status — the recorded feed verdict, never a derived green. */
  sync_status: string | null;
  last_synced_at: string | null;
  age_seconds: number | null;
  /** The freshness verdict uses exactly the rule the estate reads use
   * (estate-portal's feed_fresh): ok + within 24h. No new policy is minted. */
  freshness: 'fresh' | 'stale' | 'unknown';
  last_attempt_at: string | null;
  last_ok_at: string | null;
  consecutive_failures: number;
  last_error_code: number | null;
  breaker_state_code: number | null;
  breaker_opened_at: string | null;
  /** Unseeded breaker_state vocabulary (M12 names no codes): published raw,
   * never aliased by guesswork. */
  breaker_state_alias: null;
}>;
export type IntegrationConfigView = Readonly<{
  system_code: string; capability: string | null;
  credential_reference_name: string | null; credential_location: string | null;
  staleness_limit_seconds: number | null;
  state_code: number | null; state_alias: string | null;
}>;
export type IntegrationOverview = Readonly<{
  integrations: readonly (IntegrationHealth & Readonly<{ config: IntegrationConfigView | null }>)[];
  /** 'not_migrated' until root assembles the integration_config registry —
   * rendered as an explicit absence, never as an empty-but-green list. */
  registry_status: 'ok' | 'not_migrated';
  computed_at: string;
}>;
export type IntegrationTx = Readonly<{
  assertAccess(personId: string): Promise<readonly number[]>;
  /** One row per source sync_state actually holds; registered sources with no
   * run rows are included and are red-from-registration (watchers.md § 2.7). */
  listSyncState(): Promise<readonly Readonly<{ source: string; last_synced_at: Date | null;
    status: string | null; has_error: boolean; records_synced: number | null }>[]>;
  runSummary(source: string): Promise<Readonly<{ last_attempt_at: Date | null; last_ok_at: Date | null;
    consecutive_failures: number; last_error_code: number | null }>>;
  currentBreaker(source: string): Promise<Readonly<{ breaker_state_code: number; opened_at: Date | null }> | null>;
  /** Reads integration_config; the ADAPTER reports the not-migrated case, this
   * type stays honest about it. */
  listConfigs(): Promise<Readonly<{ status: 'ok' | 'not_migrated'; rows: readonly {
    system_code: string; capability: string; credential_reference_name: string | null; credential_location: string | null;
    staleness_limit_seconds: number | null; state_code: number; state_alias: string | null }[] }>>;
  now(): Promise<string>;
}>;
export type IntegrationPortalDb = Readonly<{ transaction<T>(work: (tx: IntegrationTx) => Promise<T>): Promise<T> }>;
export class IntegrationRefusedError extends Error {
  constructor(code: string, readonly statusCode = 409) { super(code); this.name = code; }
}
function human(actor: ActorRef): string {
  if (actor?.kind !== 'human' || typeof actor.person_id !== 'string' || !actor.person_id.trim()) {
    throw new IntegrationRefusedError('IntegrationHumanActorRequired', 403);
  }
  return actor.person_id;
}
const iso = (value: Date | null): string | null => value === null ? null : new Date(value).toISOString();
export async function readIntegrationOverview(db: IntegrationPortalDb, actor: ActorRef): Promise<IntegrationOverview> {
  const person = human(actor);
  return db.transaction(async tx => {
    await tx.assertAccess(person);
    const now = await tx.now(), nowMs = Date.parse(now);
    // rigor: small — glm-places lane slice (see rigor-lane.md). Astra
    // root-feedback #7: this must be the union of registered sources
    // (integration_config, root's registry) and sync_state's actual runs —
    // a configured-but-never-synced integration is a real S23 row, red from
    // registration (watchers.md § 2.7), never dropped for having no run yet.
    const [configs, sources] = await Promise.all([tx.listConfigs(), tx.listSyncState()]);
    const configBySource = new Map(configs.rows.map(row => [row.system_code, row]));
    const sourceByCode = new Map(sources.map(row => [row.source, row]));
    const allSources = new Set<string>([...sourceByCode.keys(), ...configBySource.keys()]);
    const integrations = [] as (IntegrationHealth & { config: IntegrationConfigView | null })[];
    for (const code of allSources) {
      const source = sourceByCode.get(code) ?? null;
      const runs = await tx.runSummary(code);
      const breaker = await tx.currentBreaker(code);
      const ageSeconds = source?.last_synced_at == null
        ? null : Math.floor((nowMs - source.last_synced_at.getTime()) / 1000);
      const freshness: IntegrationHealth['freshness'] = source === null || source.status !== 'ok' || source.last_synced_at === null
        ? 'unknown'
        : ageSeconds !== null && ageSeconds <= 86400 && source.last_synced_at.getTime() <= nowMs ? 'fresh' : 'stale';
      const config = configBySource.get(code);
      integrations.push({
        source_code: code, sync_status: source?.status ?? null,
        last_synced_at: iso(source?.last_synced_at ?? null), age_seconds: ageSeconds, freshness,
        last_attempt_at: iso(runs.last_attempt_at), last_ok_at: iso(runs.last_ok_at),
        consecutive_failures: runs.consecutive_failures, last_error_code: runs.last_error_code,
        breaker_state_code: breaker?.breaker_state_code ?? null, breaker_opened_at: iso(breaker?.opened_at ?? null),
        breaker_state_alias: null,
        config: config ? { ...config } : null,
      });
    }
    return { integrations, registry_status: configs.status, computed_at: now };
  });
}
/** S23's manual retry, honestly: a retry is a NEW run owned by the connector's
 * runner (watchers.md § 2.3), and no runner is wired into this portal. Root
 * owns the hrms runner; vendor connectors are unverified accounts. The
 * supported operation is the refusal itself — an explicit, named gap. */
export async function retryIntegration(
  _db: IntegrationPortalDb, actor: ActorRef, source: unknown,
): Promise<never> {
  human(actor);
  if (typeof source !== 'string' || !source.trim() || source.length > 120) {
    throw new IntegrationRefusedError('IntegrationInputRefusedError', 400);
  }
  throw new IntegrationRefusedError('IntegrationRetryUnsupportedError', 501);
}
/** watchers.md § 2.7 verbatim: "No acknowledge turns red green" and no admin
 * write fabricates last_ok_at. A deliberate reset publishes a transition the
 * owning integration never made — refused, with the recorded-cause surface
 * left for root to wire against a real owner. */
export function resetBreaker(_actor: ActorRef, _source: unknown): never {
  throw new IntegrationRefusedError('IntegrationBreakerOverrideRefusedError', 403);
}
