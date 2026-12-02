# Adversarial verification of audit-S40ApplicationShell.json (verdict: INLINE)

Task: try to REFUTE the INLINE claim by finding a method a subclass could override
to replace every cited literal. Read the screen
(`web/src/screens/generated/S40ApplicationShell.tsx`) and the runtime it renders
against (`web/src/dc-runtime.ts`). Result: **CONFIRMED** — the claim survives, with
one correction noted below.

## Line-by-line

| Evidence | At line? | Override path? |
|---|---|---|
| `FIXTURE_PROPS = {"defaultTheme": "light"}` | yes, 16–18 | n/a (only module constant; COPY inapplicable) |
| no `seed()`/`data()` | yes | n/a (rules out SEAM) |
| `"RM"` initials | yes, 120 | **none** — plain span text, no binding |
| `"Rohit Menon"` | yes, 126 | **none** |
| `"IT lead, Bengaluru, signed in with SSO OAuth"` | yes, 130 | **none** |
| `"Kavya Iyer asked for a laptop replacement. With you since Tuesday 19 August, 15:40 IST."` | yes, 532 | **none** |
| TopBar subtitle `"Slice: Bengaluru, laptops, excludes disposed. As at 22 August 2026, 09:12 IST."` | yes, 170 | **reachable** — see correction |
| `"…As at 22 August 2026, 09:12 IST."` captions | yes, 50 and 432 | **none** |
| holdings serial/date/site lines | yes, 443, 469, 501 | **none** |
| coverage/overdue lines `until 11 February 2027` / `due back 25 August 2026, not late` / `due 15 August 2026, 7 days past` | yes, 456, 481, 513 | **none** |
| search placeholder `"Scan a tag, or type a serial, or REQ-2026-00417"` | yes, 100 and 359 | **reachable** — see correction |
| tooltip illustration `"Exception queues"` / `"6 breaching"` / `"default landing"` | yes, 238, 244, 250 | **none** |

## Correction to the stated evidence (does not overturn the verdict)

Two cited items are NOT as unreachable as the audit says, because of JSX attribute
order. At lines 170 and 100/359 the literal attributes precede the spread:

  `<__DS.TopBar title={…} subtitle={…} {...DcProps(R(v," topBarProps "))} />`
  `<__DS.Input icon="search" placeholder={…} {...DcProps(R(v," searchProps "))} />`

`DCLogic.vals()` merges `{...props, ...renderVals()}` (dc-runtime.ts:194–196), and a
later spread wins over an earlier literal attribute. So a live subclass CAN replace
the TopBar subtitle and the search placeholder by overriding `renderVals()` and
returning `{...super.renderVals(), topBarProps: {subtitle: live}, searchProps:
{placeholder: live}}`. Note the route is `renderVals()`, not props — `vals()` puts
`renderVals()` second, so the class's own `searchProps`/`topBarProps` shadow any prop
a consumer passes.

## Why the claim stands anyway

The remaining cited content — the signed-in identity block (120/126/130), the Kavya
Iyer decision card (532), both `As at` dates (50, 432), all three mobile holdings
with their serials, sites and coverage dates (443, 456, 469, 481, 501, 513), and the
Panel 2 hover-read illustration (238–250) — is static JSX text with no `R`/`Rs`/`T`
binding and no enclosing method other than `render()` itself. Overriding `render()`
replaces the whole screen; by this repo's own convention (seam-audit.py docstring:
"Reaching that means overriding the screen body, which the U-series STOP calls a
fork") that is a fork, not an override path. `groups()`, `governance()`,
`renderVals()` and the label helpers cover the rail and definitions panel only.

**Verdict: CONFIRMED (INLINE).** Design revision needed before wiring; the seam
would be a vals-backed identity/holdings/decision model plus a bound TopBar subtitle
and search placeholder.
