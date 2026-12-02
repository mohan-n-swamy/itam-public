#!/usr/bin/env bash
# An applied migration file must never change again. Migrations are append-only, and a
# wave file is GENERATED from component specs -- so editing a spec regenerates the file
# and it silently stops matching the database it built. This compares every applied wave
# against the checksum recorded when it was applied.
cd "$(dirname "$0")/.."
L=migrations/APPLIED.sha256
[ -f "$L" ] || { echo "no applied ledger yet"; exit 0; }
fail=0
while read -r sum name; do
  [ -n "$name" ] || continue
  f="migrations/$name"
  if [ ! -f "$f" ]; then echo "  MISSING  $name (applied, but no longer on disk)"; fail=1; continue; fi
  now=$(shasum -a 256 "$f" | cut -d' ' -f1)
  if [ "$now" != "$sum" ]; then
    echo "  DRIFT    $name changed after it was applied"
    echo "           applied: ${sum:0:12}   now: ${now:0:12}"
    fail=1
  fi
done < "$L"
[ $fail -eq 0 ] && echo "every applied migration still matches what was applied"
exit $fail
