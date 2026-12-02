#!/usr/bin/env bash
# Every deterministic gate this repo has, in one command. Exit 0 only if all pass.
# With just two of us on this until release, these rails are the review.
cd "$(dirname "$0")/.."
fail=0
unrun=0
run() {
  printf '%-26s ' "$1"; shift
  if out=$("$@" 2>&1); then
    echo "PASS"
    while IFS= read -r line; do
      if [[ "$line" == UNRUN:* ]]; then
        printf '    %s\n' "$line"
        unrun=$((unrun + 1))
      fi
    done <<< "$out"
  else
    echo "FAIL"; echo "$out" | sed 's/^/    /' | tail -12; fail=1
  fi
}

run "pack-validate"   bash ops/manuf-pack-validate.sh specs/001-itam-phase1
run "lint-citations"  python3 ops/lint-citations.py specs/001-itam-phase1
run "pack-audit"      python3 ops/pack-audit.py specs/001-itam-phase1
run "conform-components" python3 ops/conform-components.py specs/001-itam-phase1
run "applied-unchanged"  bash ops/check-applied.sh
run "assembler-regressions" python3 ops/test-assemble-wave.py
run "intake-postgres" bash ops/check-intake-db.sh
run "sync-monitor" python3 -m unittest discover -s ops/hrms -p 'test_*.py'
# The vendored design surface. Both of these were red when first written, on real
# defects: every screen linked a support.js and a _ds/ tree that were not in the repo,
# and colors.css declared three brand primaries twice so the tint ramp silently won.
run "design-assets"      python3 ops/check-design-assets.py
run "ds-manifest-synced" python3 ops/sync-ds-manifest.py --check
# The built screens against the vendored designs, by pixel. This is the only check in
# the suite that settles "implements the design" by measurement rather than by reading
# the code that produced it. It grades whatever has been ported so far and says how much
# has not, so a green line never reads as a finished front end.
# The pixel gate is macOS-only BY CONSTRUCTION, and that is not a limitation to route
# around. The 84 masters were rasterised by the Chrome at CHROME (ops/lib/capture.mjs)
# under --force-color-profile=srgb --hide-scrollbars --font-render-hinting=none. Another
# platform's Chrome lays out text differently, so a Linux run would not be a weaker
# version of this measurement -- it would be a different one, reported in the same units.
#
# So on a machine without that browser this gate is UNRUN, which is neither PASS nor
# FAIL, and it is printed as its own word. capture.mjs states the rule this follows: a
# timeout and a clean result must never look alike. CI is therefore honest rather than
# green: it says out loud that the screens were not graded, and the laptop is where that
# grade is taken before a push.
# Overridable so the UNRUN branch is testable: CHROME_APP=/nonexistent bash ops/check-all.sh
CHROME_APP="${CHROME_APP:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
if [ -x "$CHROME_APP" ]; then
  run "screens-match-design" bash ops/check-screens.sh
else
  printf '%-26s %s\n' "screens-match-design" "UNRUN"
  echo "    no macOS Chrome here; the 84 masters are macOS-rasterised and another"
  echo "    platform's Chrome would answer a different question in the same units."
  unrun=$((unrun + 1))
fi
# The repo carries TypeScript now (C1 onward). A gate suite that skips the compiler
# and the tests is not the review; these two are the cheapest checks that fail loudest.
# The front-end bundle, built BEFORE the tests. web/dist is a build artefact and is
# gitignored, and the live-route end-to-end test skips itself when it is absent — so on a
# fresh clone that test would report nothing and look exactly like a pass. A skipped
# check and a green check must never be the same colour.
run "build-web"          npm run build:web
run "typecheck"          npx tsc --noEmit
# The front end is a SECOND TypeScript project: DOM types, JSX and bundler resolution,
# which the server's tsconfig neither has nor should have. Its own line here because the
# root tsconfig includes only "src" — web/ was invisible to the gate until it was added,
# and a typecheck that silently skips half the repo is worse than none.
run "typecheck-web"      npx tsc --noEmit -p web/tsconfig.json
run "unit-tests"         npm test
# Check every wave that HAS a file. A wave with no file cannot drift; it is simply not
# assembled yet, and assemble-wave.py refuses it by name with the partition that is missing.
for f in migrations/M*.up.sql; do
  b=$(basename "$f"); n=$((10#${b:1:2}))
  [ "$n" -ge 4 ] || continue          # M01-M03 predate the assembler and are hand-written
  run "wave-M0$n matches specs" python3 ops/assemble-wave.py "$n" --check
done

# Waves that cannot assemble yet are reported, not failed -- the refusal names the gap.
echo
echo "not yet assembled:"
for n in 4 5 6 8; do
  out=$(python3 ops/assemble-wave.py "$n" --check 2>&1 | grep -E '^  - ' | tr '\n' ';' | sed 's/;$//')
  [ -n "$out" ] && printf '  M%02d %s\n' "$n" "$out"
done

echo
if [ $fail -ne 0 ]; then
  echo "GATES FAILED"
elif [ $unrun -ne 0 ]; then
  echo "ALL GATES PASS, $unrun UNRUN — see the UNRUN line(s) above for what was not measured"
else
  echo "ALL GATES PASS"
fi
exit $fail
