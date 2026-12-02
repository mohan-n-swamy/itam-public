# {{ID}} — {{SURFACE}}

tier: {{TIER}} · YAGNI rung: {{RUNG}} · depends on: {{DEPS}}

Sources used: {{SOURCES}}

<!--
  THE ONE RULE: this spec is Haiku-proof when it has ZERO degrees of freedom. Every
  decision is already made here; the executor is a typist, not a thinker. If reading a
  section leaves them a choice, the section failed — and the failure is this spec's,
  never theirs.

  If this component cannot be reduced to the seven sections with no decisions left,
  say so plainly in STOP and name where it should split. An honest "too big, split
  here" is worth far more than seven sections filled with hedges. C14 did exactly that
  and was right to.

  BANNED ANYWHERE BELOW — each cost real rework on 2026-08-24:
    · "as appropriate" · "handle errors appropriately" · "as needed" · "etc."
      — these hand the executor a decision, which is the one thing this file must not do
    · a CODE section that DESCRIBES code instead of containing it
    · a COMMANDS entry that is prose rather than an exact string
    · an EXPECTED that says "should pass" rather than the literal output
    · dummy / placeholder / sampleData / lorem / fakeUser on a production path
    · asserting what another file CURRENTLY contains ("X still reads Y") — true when
      written, false within the hour; state the standing relationship instead
    · a bare two-digit state code — four digits, flow first (E1a): request 0205-0290,
      custody 0110-0190

  DO NOT renumber these headings. The validator matches the bare label: "## PLACEMENT",
  never "## 1. PLACEMENT". Forty-four components got that wrong once — 161 INVALID lines.
-->

## PLACEMENT

<!-- The exact file, and the anchor within it. Never "the right place".
     For a UI surface: cite the vendored design/<file>.dc.html and implement its
     structure and tokens. Never invent layout, never a parallel CSS system. -->

{{PLACEMENT}}

## CODE

<!-- The verbatim content, or a verbatim before-and-after. The code IS the spec.
     Never "write code that does X". -->

{{CODE}}

## COMMANDS

<!-- Exact command strings, numbered, runnable as written. Never "run the tests". -->

{{COMMANDS}}

## EXPECTED

<!-- The literal expected output of each command above, in the same order, so the
     executor diffs actual against expected and cannot misjudge a pass. -->

{{EXPECTED}}

## PRECONDITIONS

<!-- What must be true before starting. If the slot differs, HALT rather than coding
     against a wrong slot. State the pre-state plainly — a precondition describing what
     is absent before this component runs is correct, not stale. -->

{{PRECONDITIONS}}

## POSTCONDITIONS

<!-- Binary checks only. A grep returning 0. A test count risen by N. A row count.
     Never a judgement, never "looks correct". -->

{{POSTCONDITIONS}}

## STOP

<!-- The halt condition. Any red check halts and reports; never improvise.
     Name the NEEDS_LIVE_WIRE marker for every decision this component waits on, so the
     executor halts at the right moment instead of inventing an answer. -->

{{STOP}}
