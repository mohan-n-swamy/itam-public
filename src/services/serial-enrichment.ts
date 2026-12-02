import { ProviderFailure } from './providers/provider-http.js';
import type { IntakeConfirmedFields } from './intake.js';

/** C73/M63 vendor_system vocabulary: exactly PRD 168's four names. 10 Dell, 20 Lenovo, 30 HP, 40 Apple Business Manager. */
export const VENDOR_SYSTEM_CODES = [10, 20, 30, 40] as const;
export type VendorSystemCode = typeof VENDOR_SYSTEM_CODES[number];

/** A miss is an answer; an unavailable vendor throws ProviderFailure with the missing input as its code. */
export type EnrichmentLookup =
  | Readonly<{ found: true; raw_vendor_response: Readonly<Record<string, unknown>>; prefill: IntakeConfirmedFields }>
  | Readonly<{ found: false }>;
/** The caller names the vendor: nothing here guesses a manufacturer from a serial's shape. */
export type EnrichmentAdapter = Readonly<{
  vendor_system_code: VendorSystemCode;
  /** False until a real credential and the vendor's verified contract (N10/N11) exist; confirmation refuses a vendor tuple without it. */
  credentialed: boolean;
  lookup(serial_number: string): Promise<EnrichmentLookup>;
}>;
export type EnrichmentSeam = Readonly<Partial<Record<VendorSystemCode, EnrichmentAdapter>>>;

/**
 * The production default. Endpoints, auth modes, field lists and rate limits are NEEDS_LIVE_WIRE (N10; ABM access N11),
 * so these adapters hold no URL, map no field and make no call: each refuses CREDENTIAL_UNAVAILABLE.
 */
export function uncredentialedEnrichment(): EnrichmentSeam {
  return Object.fromEntries(VENDOR_SYSTEM_CODES.map((vendor_system_code) => [vendor_system_code, {
    vendor_system_code, credentialed: false,
    lookup: async () => { throw new ProviderFailure('CREDENTIAL_UNAVAILABLE'); },
  }])) as EnrichmentSeam;
}
