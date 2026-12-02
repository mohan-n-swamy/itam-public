#!/usr/bin/env bash
# Every screen that has been ported to React is re-rendered and diffed against its
# master. Green means the built screens still look exactly like the vendored designs.
#
# This is the rail that keeps "implements the design" a measurement instead of an
# opinion, and it is written to grow: it grades whatever is in the generated manifest,
# so porting screen 2 puts screen 2 under the gate with no edit here. Nothing is
# sampled and no screen is skipped — a port that is not graded is a port nobody checked.
#
#   bash ops/check-screens.sh
#
# Cost: one Chrome and one Vite dev server, roughly ten seconds per screen. That is why
# it is a separate script rather than an inline step — but check-all.sh runs it, because
# a gate you have to remember to run is a gate that stops being run.
set -uo pipefail
cd "$(dirname "$0")/.."

MANIFEST=web/src/screens/generated/manifest.json
CANDIDATES=specs/001-itam-phase1/design/.candidates

if [ ! -f "$MANIFEST" ]; then
  echo "no screens ported yet — $MANIFEST does not exist"
  echo "port one with: node ops/dc-to-tsx.mjs \"S1 Request Something\""
  exit 0
fi

# The component -> screen map the compiler writes. The gate is scoped by the SCREEN
# name, because that is what the masters are named after.
screens=$(node -e '
  const m = require("./web/src/screens/generated/manifest.json");
  for (const s of Object.values(m)) process.stdout.write(s.replace(/\.dc\.html$/, "") + "\n");
' | sort)

count=$(printf '%s\n' "$screens" | grep -c . || true)
total=$(ls specs/001-itam-phase1/design/*.dc.html 2>/dev/null | wc -l | tr -d ' ')
if [ "$count" -eq 0 ]; then
  echo "no screens ported yet — the manifest is empty"
  exit 0
fi

echo "grading $count of $total screens ported to React"

# Every generated file says "do not edit" at the top. This is what makes that true
# rather than polite: recompile into a scratch directory and diff. A hand-edit to
# generated code is invisible to the pixel gate whenever it is the DESIGN that moved —
# the edit would keep the screen matching an old master while the compiler's output no
# longer matches the file on disk, and the next regeneration would silently revert it.
DRIFT=$(mktemp -d)
trap 'rm -rf "$DRIFT"' EXIT
drifted=0
while IFS= read -r screen; do
  [ -n "$screen" ] || continue
  # Only the screens actually ported. Recompiling all 42 would be slow and would fail
  # on screens nobody has ported yet, turning this rail red for a reason that is not a
  # defect — which is how a gate stops being believed.
  if ! out=$(node ops/dc-to-tsx.mjs "$screen" --out "$DRIFT" 2>&1); then
    echo "FAILED to recompile $screen:"
    echo "$out" | sed 's/^/    /' | tail -20
    exit 1
  fi
done <<< "$screens"

for f in web/src/screens/generated/*.tsx web/src/screens/generated/*.pseudo.css web/src/screens/generated/*.helmet.html; do
  [ -e "$f" ] || continue
  b=$(basename "$f")
  if ! cmp -s "$f" "$DRIFT/$b"; then
    echo "  DRIFT $b — the committed file is not what the compiler produces"
    drifted=1
  fi
done
if [ $drifted -ne 0 ]; then
  echo
  echo "generated screens were hand-edited, or the compiler changed without regenerating."
  echo "fix: node ops/dc-to-tsx.mjs --all"
  exit 1
fi

if ! out=$(node ops/render-candidate.mjs --out "$CANDIDATES" 2>&1); then
  echo "FAILED to render candidates:"
  echo "$out" | sed 's/^/    /' | tail -20
  exit 1
fi

fail=0
while IFS= read -r screen; do
  [ -n "$screen" ] || continue
  if out=$(node ops/pixel-gate.mjs "$CANDIDATES" --only "$screen" 2>&1); then
    printf '  PASS  %s\n' "$screen"
  else
    printf '  FAIL  %s\n' "$screen"
    echo "$out" | sed 's/^/        /' | tail -6
    fail=1
  fi
done <<< "$screens"

echo
if [ $fail -eq 0 ]; then
  echo "$count/$count ported screens match their masters ($((total - count)) not ported yet)"
else
  echo "ported screens DO NOT match their masters — see the diffs under design/.diffs/"
fi
exit $fail
