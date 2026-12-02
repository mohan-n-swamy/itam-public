# Seam audit — web/src/screens/generated/S6RequestTracker.tsx

Question: is the screen INLINE (no data seam a subclass can override), per the claim
that it needs a design revision before wiring to live services?

Verdict: **CONFIRMED — no seam exists for the quoted content. refuted = false.**

## 1. Every member defined on the class (lines 24–2562)

| Member | Line | Kind |
|---|---|---|
| `render()` | 25 | method — the entire template, ~2480 lines of JSX |
| `state` | 2505 | class field `{ copied, copied2, copied3 }` |
| `copy(ref, key)` | 2507 | clipboard helper |
| `renderVals()` | 2514 | view-model builder |

That is the complete list (class closes at line 2562). There is **no `seed()`**,
**no `data()`**, no accessor, no fetch/lifecycle loader. Inherited from `DCLogic`
(dc-runtime.ts:190/194): `renderVals()` base and `protected vals()`, which is just
`{ ...this.props, ...this.renderVals() }`. `render()` reads nothing else.

Contrast: sibling S8ExceptionQueues.tsx defines `seed()` and `data()` and derives
text through them — the seam pattern exists in this codebase; this screen lacks it.

## 2. Quoted evidence, verified line by line

All quoted strings are present as JSX literals, and none resolves through `v`:

| Evidence | Cited line | Actual line | Reached via `v` (vals/renderVals)? |
|---|---|---|---|
| `"REQ-2026-00417"` | 113 | 113 | No — literal in a `<span>` (also at 875 `REQ-2026-00392`, 484 `REQ-2026-00431`, 1193 `REQ-2026-00311`, 1502 `REQ-2026-00358`, 1672 `REQ-2026-00204`) |
| `"Waiting on your manager, QualityLead, since Tuesday 18 August, 14:20 IST."` | 158 | 158 | No — literal in a `<span>` (QualityLead also at 177, 256, 609, 628, 706, 1028, 1421, 1594, 1706, 1828, 2287) |
| `"₹18,400"` | 956 | 956 | No — literal in the Money card |
| `"Laptop for a joiner starting on 1 September 2026, at Hyderabad."` | 496 | 496 | No — literal |
| `"Dell Latitude 5440, serial 8KQ2LM3"` | 365 | 365 | No — literal in the loaner card (second loaner `8KQ2LP4` at 2149; MacBook serial `C0000000000` at 1909/2296) |

Also hard literals, same shape: every person name (Kavya Iyer, Sana Fernandes,
Sneha Raghavan, Vikram Desai, Jordan Taylor, Meera Subramanian, Imran Shaikh,
Ananya Bhat, Applewood Service Centre), every date/timestamp, every state code,
the rejected-request policy text (1248–1366), the reminder ladder (1726–1760),
the withdrawn reason quote (1540), the reported-issue quote (1913), the draft
Input's `value` (2330), and the Select's `value={"dock"}` (2326).

## 3. What `renderVals()` (lines 2514–2561) actually supplies

- `copyRef`/`copyRef2`/`copyRef3` click handlers — which **re-embed the sample
  reference IDs as string literals** (`this.copy("REQ-2026-00417", …)` line 2516),
  so even the overridable part carries the sample data.
- `copyLabel`/`copyLabel2`/`copyLabel3` button text.
- `needProps` — the draft Select's four options.
- `definitions` — the DefinitionsPanel items/notes/sources.

None of the card content — references, names, dates, amounts, serials, sites,
quotes, policy text — comes from `v`. The only `T(v,…)` bindings in `render()` are
the three copy-button labels (lines 118, 489, 879).

## 4. Module-level constants

`FIXTURE_PROPS` (line 16, `defaultTheme`) and `PREVIEW` (line 22) only. There is
**no `COPY`** or sample-array constant. `FIXTURE_PROPS` never feeds any rendered
text; `PREVIEW` is canvas metadata.

## 5. Can a subclass reach the quoted content?

- Overriding `renderVals()` changes the copy handlers, the three button labels,
  the Select options, and the DefinitionsPanel — not the references on the cards,
  the names, dates, amounts, serials, or places, because `render()` never reads
  those from `v`.
- Overriding `copy()` changes clipboard behaviour only, and the IDs are literals
  at the `renderVals()` call sites anyway.
- The only method that could replace the quoted content is `render()` itself —
  i.e. rewriting the ~2480-line template, which is replacing the screen, not a seam.

## Verdict

**Claim CONFIRMED (refutation failed) — refuted = false.** Every piece of quoted
evidence is present at its cited line as a JSX literal inside `render()`, with no
`seed()`/`data()`/`COPY` seam anywhere in the file; `renderVals()` covers only the
copy buttons (whose handler arguments re-hard-code the sample REQ ids), the draft
Select options, and the DefinitionsPanel. Wiring to live services needs a compiler
or design revision that lifts the request/joiner/issue/draft content into a
`renderVals()`-visible view model or a `seed()`/`data()` seam, as S8 already does.
