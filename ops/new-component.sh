#!/usr/bin/env bash
# new-component.sh — scaffold a component spec that cannot be structurally wrong.
#
# Mechanism 1 (template) + mechanism 4 (generator) from the Evidence Doctrine, §4.
# A template can be ignored; a generator emits the invariant form. The seven sections
# arrive already correct — bare labels, in order, unnumbered — because 44 components
# once wrote "## 1. PLACEMENT" where the validator wants "## PLACEMENT", and that one
# missing template cost 161 INVALID lines.
#
# Usage: ops/new-component.sh <pack-dir> <ID> "<surface>" [tier] [rung] [deps] [sources]
# Refuses to overwrite. Validates its own output before returning.
set -euo pipefail

PACK="${1:?pack dir required, e.g. specs/001-itam-phase1}"
ID="${2:?component id required, e.g. C12 or U5}"
SURFACE="${3:?one-line surface required — the ONE thing this component owns}"
TIER="${4:-code}"
RUNG="${5:-the minimum that works}"
DEPS="${6:-none}"
SOURCES="${7:-<name the pack files that specify this component>}"

case "$TIER" in cheap|code|adversarial|native) ;; *)
  echo "tier must be cheap|code|adversarial|native, got '$TIER'" >&2; exit 1 ;; esac
[[ "$ID" =~ ^[CUV][0-9]+[ab]?$ ]] || { echo "id must look like C12, U5, V1, C14a — got '$ID'" >&2; exit 1; }

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TPL="$ROOT/ops/templates/component.md"
OUT="$PACK/components/$ID.md"
[ -f "$TPL" ] || { echo "template missing: $TPL" >&2; exit 1; }
[ -e "$OUT" ] && { echo "refusing to overwrite existing $OUT" >&2; exit 1; }
mkdir -p "$PACK/components"

python3 - "$TPL" "$OUT" "$ID" "$SURFACE" "$TIER" "$RUNG" "$DEPS" "$SOURCES" <<'PY'
import sys
tpl, out, cid, surface, tier, rung, deps, sources = sys.argv[1:9]
s = open(tpl).read()
for k, v in {'ID':cid, 'SURFACE':surface, 'TIER':tier, 'RUNG':rung,
             'DEPS':deps, 'SOURCES':sources}.items():
    s = s.replace('{{%s}}' % k, v)
# Body slots stay as an explicit TODO carrying the halt, so an unfilled spec fails
# loudly rather than reading as finished. Silence is the thing to avoid.
for k in ('PLACEMENT','CODE','COMMANDS','EXPECTED','PRECONDITIONS','POSTCONDITIONS','STOP'):
    s = s.replace('{{%s}}' % k,
                  f'TODO — {k} is not yet written. This component is NOT ready for an '
                  f'executor and must not be listed as done while this line survives.')
open(out, 'w').write(s)
PY

# Self-check: the generator proves its own output before returning it.
MISSING=()
for f in PLACEMENT CODE COMMANDS EXPECTED PRECONDITIONS POSTCONDITIONS STOP; do
  grep -qE "^## $f\$" "$OUT" || MISSING+=("$f")
done
if [ ${#MISSING[@]} -gt 0 ]; then
  echo "generator produced a malformed spec, missing: ${MISSING[*]}" >&2; rm -f "$OUT"; exit 1
fi
grep -qE '^## [0-9]+\.' "$OUT" && { echo "numbered heading leaked in" >&2; rm -f "$OUT"; exit 1; }

echo "$OUT"
echo "  seven sections present, bare labels, unnumbered — structurally valid on creation"
echo "  $(grep -c 'TODO —' "$OUT") sections still TODO; each says so loudly rather than reading as finished"
