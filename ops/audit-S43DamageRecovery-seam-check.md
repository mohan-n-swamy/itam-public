# Seam audit — web/src/screens/generated/S43DamageRecovery.tsx

Question: is the screen INLINE (no data seam a subclass can override), per the claim
that it needs a design revision before wiring to live services?

Verdict: **CONFIRMED — no seam exists for the quoted content.**

## 1. Every member defined on the class (lines 25–999)

| Member | Line | Kind |
|---|---|---|
| `render()` | 26 | method — the entire template, ~870 lines of JSX |
| `state` | 901 | class field `{ theme, stage, note }` |
| `componentDidMount()` | 903 | lifecycle (theme MutationObserver) |
| `componentWillUnmount()` | 914 | lifecycle |
| `rupees(paise)` | 916 | helper — `₹` + en-IN grouping of paise/100 |
| `renderVals()` | 920 | view-model builder |

That is the complete list. There is **no `seed()`**, **no `data()`**, no `getX()`
accessor, no fetch/lifecycle loader. Inherited from `DCLogic` (dc-runtime.ts:189):
`renderVals()` base and `protected vals()` (dc-runtime.ts:194), which just merges
`{ ...this.props, ...this.renderVals() }`. `render()` reads nothing else.

Contrast: sibling S8ExceptionQueues.tsx defines `seed()` (line 963) and `data()`
(line 1018), and its `renderVals()` (line 1201) derives text from `this.data()`.
S43 has no equivalent — the seam pattern exists in this codebase; this screen lacks it.

## 2. Quoted evidence, verified line by line

All quoted strings are present as JSX literals, and none resolves through `v`:

| Evidence | Cited line | Actual line | Reached via `v` (vals/renderVals)? |
|---|---|---|---|
| `"Damage recovery, case DR-2026-0071"` | 55 | 55 | No — literal in a `<span>` |
| Ananya Krishnan / Bengaluru Westside / OAuth / 23 Aug 2026 11:20 IST | 63 | 63 | No — literal in a `<p>` |
| `"Tag ORG-BLR-14907, serial C0000000000"` | 101 | 101 | No — literal |
| `"₹41,300"` | 181 | 181 | No — literal (also at 254) |
| Sysnet Services / 14 Aug 2026 / Quote QT-2026-0912 | 186 | 186 | No — literal |
| `"₹94,900"` | 205 | 205 | No — literal |
| `"₹79,100"` | 214 | 214 | No — literal |
| `"₹26,500"` | 275 | 275 | No — literal |
| `"₹14,800"` | 289/415 | 289 and 415 | No — literals (also 295, 422, 541) |
| `"Kavya Raghunathan"` | 330 | 330 | No — literal |
| Her judgement blockquote | 358 | 358 | No — literal |
| Accordion `subtitle={"16 terms defined"}` | 737 | 737 | No — literal prop on `<__DS.Accordion>` |

What `renderVals()` actually supplies (line 982–997): `logoTone`, `schedule`,
`routeHeading`, `routeNote`, `consentSentence`, `steps`, `statusHeading`, the six
stage booleans, `note`, and the click handlers. The only interpolated text in
`render()` binds these keys (`T(v," routeHeading ")` line 383, `row.when`/`row.amount`
lines 396/400, `consentSentence` lines 461/495, `statusHeading` line 647,
`step.*` lines 660–676). None of the quoted evidence is in that set.

## 3. Does FIXTURE_PROPS / any module constant feed the quoted text?

Module-level constants: `FIXTURE_PROPS` (line 16, `deductionRoute`/`instalmentMonths`)
and `PREVIEW` (line 23). There is **no `COPY`** constant in this file. `FIXTURE_PROPS`
reaches `render()` only via `vals()`'s props spread and is consumed exclusively inside
`renderVals()` (lines 922–923) to shape `schedule`, `routeHeading`, `routeNote`,
`consentSentence`. It never touches any of the quoted literals. `PREVIEW` is metadata
for the canvas box and is not rendered.

Note the near-miss that proves the point: `renderVals()` builds the instalment
schedule with `this.rupees(total)` (lines 928–934), so the *schedule rows* are
computed — but the totals `"₹14,800"` at lines 289/415 and every basis figure
(₹41,300 / ₹94,900 / ₹79,100 / ₹26,500) remain hard literals, and `renderVals()`
itself hard-codes `total = 1480000` (line 921) and re-embeds ₹14,800/₹26,500/₹41,300
inside `routeHeading`/`consSentence` strings (lines 939–947).

## 4. Can a subclass reach the quoted content?

- Overriding `renderVals()` / `vals()` changes only the keys listed above — a subclass
  cannot alter "DR-2026-0071", the names, dates, tag/serial, rupee literals, vendor
  quote text, or the accordion subtitle, because `render()` never reads those from `v`.
- Overriding `rupees()` changes only schedule-row formatting, and only for values
  `renderVals()` already computed.
- The only method that could replace the quoted content is `render()` itself — i.e.
  rewriting the whole 870-line template, which is replacing the screen, not a seam.

## Verdict

**Claim CONFIRMED (refutation failed).** The class exposes exactly
`render / state / componentDidMount / componentWillUnmount / rupees / renderVals`,
with no `seed()`/`data()`/props-driven data path for the quoted content. Every piece
of quoted evidence is present at its cited line as a JSX literal with no overridable
seam; `FIXTURE_PROPS` (the only module constant besides `PREVIEW`) does not feed any
of it. Wiring this screen to live services requires a design/compiler revision that
lifts the case, person, asset, monetary, vendor, and glossary content into a
`renderVals()`-visible view model or a `seed()`/`data()` seam, as S8 already does.
