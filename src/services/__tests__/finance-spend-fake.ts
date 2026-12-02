// rigor: small — governed by the root .rigor.md 2026-09-19 Phase1 continuation (slice finance-spend-budget-wire).
// Synthetic Queryable for the published-spend reader: answers exactly the reader's four statements (plus the budget line) and throws on anything else.
import { sources } from '../finance-spend-reader.js';

export type FakeSpend = { manifest?: { manifest_id: string; publication_id: string; source_digest: string } | null; publication_id?: string | null;
  invoices?: unknown[]; orders?: unknown[]; sums?: { actual_paise: string; committed_paise: string };
  /** When set, only these locations have attribution rows and budget lines answer per location; otherwise `sums` answers every asked location. */
  sums_by_location?: Record<string, { actual_paise: string; committed_paise: string }>; budget_line?: Record<string, unknown> | null };
export function fakeSpendQueryable(state: FakeSpend) {
  const sumCalls: (readonly unknown[])[] = []; let headReads = 0;
  const query = async (sql: string, values: readonly unknown[] = []) => {
    if (/FROM itam\.finance_source_publication/.test(sql)) return { rows: state.publication_id === null ? [] : [{ publication_id: state.publication_id ?? 'pub-1' }], rowCount: null };
    if (/FROM itam\.finance_spend_manifest/.test(sql)) headReads++;
    if (/FROM itam\.finance_spend_manifest/.test(sql)) return { rows: state.manifest ? [state.manifest] : [], rowCount: null };
    if (/FROM itam\.document d/.test(sql)) return { rows: [{ invoices: state.invoices ?? [], orders: state.orders ?? [] }], rowCount: null };
    if (/FROM itam\.finance_spend_attribution/.test(sql)) { sumCalls.push(values);
      const rows = (values[4] as string[]).flatMap(location => { const sums = state.sums_by_location ? state.sums_by_location[location] : state.sums; return sums ? [{ location, ...sums }] : []; });
      return { rows, rowCount: null }; }
    if (/FROM budget_line/.test(sql)) return { rows: state.budget_line ? [{ ...state.budget_line, location: values[3] }] : [], rowCount: null };
    throw Error(`unexpected query: ${sql}`);
  };
  return { query, sumCalls, headReads: () => headReads };
}
/** A manifest that is current for the state's recorded sources and publication. */
export async function currentManifest(state: FakeSpend) {
  return { manifest_id: 'manifest-1', publication_id: state.publication_id ?? 'pub-1', source_digest: (await sources(fakeSpendQueryable(state))).digest };
}
