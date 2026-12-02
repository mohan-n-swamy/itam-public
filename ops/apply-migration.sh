#!/usr/bin/env bash
# Apply one migration wave to the itam database, in order, or refuse.
#
# Ordering is not a matter of care here. M09 assembles and applies cleanly against
# M01-M03 alone -- which is exactly the trap: it would land as register 1,2,3,9 with
# four waves missing, and nothing downstream would notice until something assumed
# M04's spine existed. This script makes that impossible rather than avoided.
#
# It refuses when:
#   - the wave file does not exist
#   - the register already holds that number (migrations are append-only; a re-run
#     is a contradiction of the convention, not merely unsafe)
#   - any lower-numbered wave file exists on disk but is not in the register
#   - the register is unreachable
#
# Usage: ops/apply-migration.sh <wave-number> [--dry-run]
set -euo pipefail

N="${1:?usage: ops/apply-migration.sh <wave-number> [--dry-run]}"
DRY=""; [ "${2:-}" = "--dry-run" ] && DRY=1

REPO="$(cd "$(dirname "$0")/.." && pwd)"
FILE=$(ls "$REPO"/migrations/M$(printf %02d "$N")-*.up.sql 2>/dev/null | head -1 || true)
[ -n "$FILE" ] || { echo "REFUSED: no up-migration file for wave $N"; exit 1; }

psqlq() { ssh -o BatchMode=yes ops_host \
  "docker exec itam-db psql -U itam -d itam -tAc \"$1\"" 2>/dev/null | tr -d '[:space:]'; }

APPLIED=$(psqlq "SELECT coalesce(string_agg(number::text, ',' ORDER BY number), '') FROM itam.migration;") \
  || { echo "REFUSED: cannot read the migration register"; exit 1; }
[ -n "$APPLIED" ] || { echo "REFUSED: register is empty or unreachable; M01 must land first"; exit 1; }

echo "register: $APPLIED"
case ",$APPLIED," in *",$N,"*)
  echo "REFUSED: wave $N is already in the register. Migrations are append-only —"
  echo "         the fix for a wrong migration is a new numbered one, never a re-run."
  exit 1;;
esac

# Every lower-numbered DEFINED wave must already be applied.
#
# Checking only the files on disk is not enough, and that was this script's first
# bug: M05, M06 and M08 refuse to assemble today, so no file exists for them -- and
# a file-based check cannot see a wave it has no file for. M04 lands, then wave 7
# passes because only wave 4 was checked, then wave 9 passes, and the register reads
# 1,2,3,4,7,9 -- the state this script exists to prevent, reached through it. The
# universe is the wave list the LLD defines, read from the assembler's WAVES table.
DEFINED=$(sed -n '/^WAVES = {/,/^}/p' "$REPO/ops/assemble-wave.py" | sed -n 's/^ *\([0-9][0-9]*\) *:.*/\1/p' | sort -n)
[ -n "$DEFINED" ] || { echo "REFUSED: cannot read the defined wave list from ops/assemble-wave.py"; exit 1; }

gap=0
for num in $DEFINED; do
  [ "$num" -lt "$N" ] || continue
  case ",$APPLIED," in *",$num,"*) ;; *)
    f=$(ls "$REPO"/migrations/M$(printf %02d "$num")-*.up.sql 2>/dev/null | head -1 || true)
    if [ -n "$f" ]; then echo "REFUSED: wave $num ($(basename "$f")) is assembled but not applied"
    else echo "REFUSED: wave $num is defined but has no migration file yet"; fi
    gap=1;; esac
done
[ "$gap" -eq 0 ] || {
  echo "         Apply waves in order. Skipping a defined wave is a contract decision,"
  echo "         not a default -- out-of-order leaves a register nothing can explain."
  exit 1; }

echo "ordering ok: every wave below $N that exists on disk is applied"
[ -z "$DRY" ] || { echo "DRY RUN — not applying $(basename "$FILE")"; exit 0; }

echo "applying $(basename "$FILE") ..."
ssh -o BatchMode=yes ops_host \
  'docker exec -i itam-db psql -U itam -d itam -v ON_ERROR_STOP=1 -f -' < "$FILE"

# Record what was actually applied. A wave file is GENERATED from component specs, so
# a later spec edit regenerates it -- and the file then silently stops matching the
# database it built. Migrations are append-only; editing an applied one is exactly what
# that forbids, comment or not. This ledger makes the drift visible instead of silent.
SUM=$(shasum -a 256 "$FILE" | cut -d' ' -f1)
LEDGER="$REPO/migrations/APPLIED.sha256"
touch "$LEDGER"
grep -v " $(basename "$FILE")\$" "$LEDGER" > "$LEDGER.tmp" 2>/dev/null || true
mv "$LEDGER.tmp" "$LEDGER"
printf '%s  %s\n' "$SUM" "$(basename "$FILE")" >> "$LEDGER"
sort -k2 -o "$LEDGER" "$LEDGER"
echo "recorded checksum for $(basename "$FILE")"

AFTER=$(psqlq "SELECT coalesce(string_agg(number::text, ',' ORDER BY number), '') FROM itam.migration;")
echo "register now: $AFTER"
case ",$AFTER," in *",$N,"*) echo "wave $N applied and registered";; *)
  echo "FAILED: wave $N is not in the register after apply"; exit 1;; esac
