# S5 Acknowledge Receipt Or Return — inline-content seam check

File: `web/src/screens/generated/S5AcknowledgeReceiptOrReturn.tsx` (683 lines, read in full).
Claim under test: the screen is INLINE — sample literals are embedded directly in `render()`
JSX and cannot be replaced by a subclass overriding a single data/seed method.

## 1. Literal-by-literal verification

Every quoted literal was found verbatim, at or within 1 line of the cited number:

| Literal | Claimed | Actual | Verbatim? |
|---|---|---|---|
| `MacBook Air M3, 13 inch` | 94 | 94 | yes |
| `Dell Latitude 3440` | 307 | 307 | yes |
| `Now 0120 Issued to person` | 107 | 107 | yes |
| `Return movement, 23 August 2026` | 314 | 314 | yes |
| `Now 0190 Pending inspection` | 320 | 320 | yes |
| `Acknowledgement pending` | 113/326 | 113 and 326 | yes (both) |
| `Apple MacBook Air, M3, 2025 model year` | 149 | 149 | yes |
| `REQ-2026-00417, now 0260 Issued` | 181 | 181 | yes |
| `14 September 2026, in 22 days` | 195 | 195 | yes |
| `In coverage. AppleCare+ live to 22 August 2029.` | 233 | 233 | yes |
| `7XQ4RD3` | 341 | 341 | yes |
| `Asset tag NSO-BLR-04412` | 345 | 345 (single literal `{"Asset tag NSO-BLR-04412"}`) | yes |
| `Anitha Raghavan, IT desk, Bengaluru HQ` | 357 | 357 | yes |
| `23 August 2026, 09:22 IST` | 365 | 365 | yes |
| `Priya Ramesh, Inside Sales, Bengaluru HQ, via SSO OAuth` | 473 | 473 | yes |
| `23 August 2026, 09:41 IST` | 481/544 | 481; at 544 as substring of `Priya Ramesh, 23 August 2026, 09:41 IST` | yes |
| Footer naming Suresh Menon + Anitha Raghavan | 582 | 582 (`Separation of duties. This request was approved by Suresh Menon, ... executed by Anitha Raghavan ...`) | yes |

The footer (lines 575–589) is genuinely unconditional: it sits after all four
`R(v," isX ") ? (...) : null` blocks and is rendered in every mode/state.

Structural claims also hold:
- No `seed()` or `data()` method anywhere in the file.
- `FIXTURE_PROPS` is defined at line 16; `PREVIEW` at line 22; `renderVals()` at line 606.
- The class has exactly two methods plus state: `render()` (25), `state` (604),
  `renderVals()` (606). No other hooks.

## 2. Is there one overridable method that reaches all listed content?

No. The only candidates are:

- `renderVals()` (line 606). `dc-runtime.ts:194-196` shows `vals()` is
  `{ ...this.props, ...this.renderVals() }`, so overriding `renderVals()` replaces
  every `T(v," … ")` / `R(v," … ")` hole. What that reaches:
  `overline, title, who, slice, movementBadge, serial, tag, handedOver, terms,
  confirm, mismatch, doneTitle, doneBody, doneEvent, doneAgainst, doneState,
  defs, defsNotes, defsSources` and the mode booleans
  (`isReceipt, isReturn, isDone, isFlagged, isLoaner, isPermanent`).
  What it does NOT reach — every literal in the table above, plus the other inline
  sample text (config line 157, charger line 165, loan explainer 199, coverage
  paragraph 233, policy version 269, "Was" row 381, late-return row 389,
  "What happens next" 401, serial-mismatch copy 515/528/560/566, footer 582).
  Notably it does not even reach the return-branch serial/tag: `7XQ4RD3` (341) and
  `NSO-BLR-04412` (345) are JSX literals, while the receipt-branch equivalents
  (`C1MXR4KQ7P`, `NSO-BLR-05128`) live in `renderVals()` — the same field is
  parameterised on one branch and hardcoded on the other.
- `render()` (line 25). Overriding it replaces the entire template — that is
  rewriting the screen, not reaching its sample content; there is no partial
  override point inside it.

## 3. FIXTURE_PROPS / PREVIEW interpolation

Confirmed: neither constant is referenced anywhere else in the file. `FIXTURE_PROPS`
appears only at its definition (line 16) and `PREVIEW` only at line 22; neither is
imported into `render()` or `renderVals()`. `renderVals()` reads `this.props.mode`
directly (line 607), not `FIXTURE_PROPS`. No listed literal interpolates either
constant. (They are consumed externally — by the pixel gate / canvas runtime —
not by the rendered text.)

## 4. Verdict

**ACCURATE.** The screen is genuinely inline: all 17 listed sample literals are
hardcoded JSX text inside `render()`, reachable by no overridable method other than
replacing `render()` wholesale. `renderVals()` is the only real seam and it
parameterises a minority of the screen's content; the bulk — including the entire
return branch's serial/tag and the unconditional separation-of-duties footer —
bypasses it entirely.
