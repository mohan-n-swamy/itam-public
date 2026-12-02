# S9AssetRegister — COPY claim verification (2026-08-31)

Attempted refutation of the COPY verdict in `ops/audit-S9AssetRegister.json`.
Every piece of quoted evidence was checked line-by-line against
`web/src/screens/generated/S9AssetRegister.tsx` (1537 lines). Result: **claim holds,
refuted=false.**

## Evidence check — all items present as quoted

| Quoted | Actual | Match |
|---|---|---|
| `BAND` at line 24 | `const BAND = [` at 24 | ✓ |
| `ROWS` at line 31 | `const ROWS = [` at 31 (12 rows, A1–A12) | ✓ |
| `READINESS` at 154 | `const READINESS = {` at 154 | ✓ |
| `COVERAGE` at 167 | `const COVERAGE = {` at 167 | ✓ |
| `FILTERED_TOTAL = 48` at 174 | line 174 exactly | ✓ |
| resultLine at 1388 | line 1388: `rows.length + " of the " + ROWS.length + ... + FILTERED_TOTAL + " rows, held server side..."` | ✓ verbatim |
| `FILTERED_TOTAL` in `tableSlice` 1424 | ✓ | ✓ |
| `FILTERED_TOTAL` in `selectFilteredLabel` 1453 | ✓ | ✓ |
| `FILTERED_TOTAL` in `selectionCountLine`/`selectionScopeLine` 1470–1475 | lines 1470, 1473, 1475 | ✓ |
| `filtered()` 1210, `buildDryRun()` 1238, `renderVals()` 1285 | all present, all instance methods on the class | ✓ |
| Inline literals: 216 placeholder `REQ-2026-00417`, 230 `Nikhil Raghavan, IT asset desk`, 234 `Bengaluru. Signed in with SSO OAuth`, 599 `Book value, same rows, as at 23 August 2026`, 671 legend `...as at 23 August 2026, 08:30 IST. Shares are of the `, 1145 `Red, two rows in the unfiltered slice` | all present verbatim in render() JSX | ✓ |

## Refutation attempt — why it fails

**Could a single method override reach all cited content?** No.

- The module-constant-derived strings (`resultLine`, `tableSlice`, `selectFilteredLabel`,
  `selectionScopeLine`) *are* reachable — each is a key in `renderVals()`'s return object,
  and `render()` reads them via `T(v, " resultLine ")` etc. from `vals()`
  (`dc-runtime.ts:194` merges `this.renderVals()` over props). Overriding `renderVals()`
  replaces all four strings; `filtered()` (1210) replaces the row data. But this is exactly
  the "re-supply every derived string wholesale" concession the claim already makes — the
  constants `ROWS`/`FILTERED_TOTAL` are module-private (`const`, no accessor, no
  `seed()`/`data()` seam), so the subclass can't rebind them, only mask their output.
- The inline JSX literals at 216, 230, 234, 599, 671, 1145 sit directly in `render()`'s
  tree, not behind any `v` binding. No view-model method override touches them; clearing
  them requires overriding `render()` itself, i.e. rewriting the screen body. That is the
  design revision the claim says is needed.

So "some sample content cannot be replaced by a subclass overriding methods" is literally
true (six verified literals), the constants genuinely reach rendered text, and the stated
tie-break (module constant reaching rendered text outranks inline-only) applies as claimed.

## Verdict

**refuted = false** — the screen is COPY as claimed; the evidence is accurate and no
method override reaches all of it.
