#!/usr/bin/env bash
# Quarterly restore drill. Proves the newest dump actually restores, into a scratch
# database that is dropped afterwards. Never touches the live itam database.
#
# This script ASSERTS. An earlier version printed the register and then said
# "drill passed" unconditionally -- a check that could not fail, which is worse
# than no check because it reads as evidence. It now compares the restored copy
# against the live database and exits non-zero on any mismatch.
set -euo pipefail
umask 077

DRILL=itam_drill
NEWEST=$(ls -1t /root/itam-db/backups/itam-*.sql.gz | head -1)
echo "drilling: $NEWEST"

q() { docker exec itam-db psql -U itam -d "$1" -tAc "$2" | tr -d '[:space:]'; }

# What the live database actually holds, captured before the restore.
LIVE_REG=$(q itam  "SELECT coalesce(string_agg(number || '|' || name, ',' ORDER BY number),'') FROM itam.migration;")
LIVE_CODES=$(q itam "SELECT count(*) FROM itam.code_alias;")
LIVE_TRANS=$(q itam "SELECT count(*) FROM itam.state_transition;")

docker exec itam-db psql -U itam -d postgres -tAc "DROP DATABASE IF EXISTS $DRILL;" >/dev/null
docker exec itam-db psql -U itam -d postgres -tAc "CREATE DATABASE $DRILL;"        >/dev/null
gunzip -c "$NEWEST" | docker exec -i itam-db psql -U itam -d "$DRILL" -v ON_ERROR_STOP=1 >/dev/null

DRILL_REG=$(q   $DRILL "SELECT coalesce(string_agg(number || '|' || name, ',' ORDER BY number),'') FROM itam.migration;")
DRILL_CODES=$(q $DRILL "SELECT count(*) FROM itam.code_alias;")
DRILL_TRANS=$(q $DRILL "SELECT count(*) FROM itam.state_transition;")

if [ "$(q "$DRILL" "SELECT to_regclass('itam.document_blob') IS NOT NULL")" = t ]; then
  DOCUMENT_ARCHIVE="${NEWEST%.sql.gz}.documents.tar.gz"
  test -s "$DOCUMENT_ARCHIVE"
  DOCUMENT_RESTORE=$(mktemp -d /tmp/itam-document-drill.XXXXXX)
  trap 'rm -rf -- "$DOCUMENT_RESTORE"' EXIT
  tar -xzf "$DOCUMENT_ARCHIVE" -C "$DOCUMENT_RESTORE"
  DOCUMENT_METADATA=$(docker exec itam-db psql -X -U itam -d "$DRILL" -At -F '|' -c 'SELECT sha256,byte_length FROM itam.document_blob ORDER BY document_id')
  DOCUMENT_CHECKED=0
  while IFS='|' read -r document_hash document_bytes; do
    [ -n "$document_hash" ] || continue
    [[ "$document_hash" =~ ^[0-9a-f]{64}$ && "$document_bytes" =~ ^[0-9]+$ ]]
    document_file="$DOCUMENT_RESTORE/sha256/${document_hash:0:2}/$document_hash"
    test -f "$document_file"
    test ! -L "$document_file"
    [ "$(stat -c%s "$document_file")" = "$document_bytes" ]
    [ "$(sha256sum "$document_file" | cut -d ' ' -f 1)" = "$document_hash" ]
    DOCUMENT_CHECKED=$((DOCUMENT_CHECKED + 1))
  done <<< "$DOCUMENT_METADATA"
  echo "document restore verified: $DOCUMENT_CHECKED referenced files"
fi

docker exec itam-db psql -U itam -d postgres -tAc "DROP DATABASE $DRILL;" >/dev/null

fail=0
check() { # name expected actual
  if [ "$2" = "$3" ]; then printf '  ok   %-18s %s\n' "$1" "$3"
  else printf '  FAIL %-18s expected=%s restored=%s\n' "$1" "$2" "$3"; fail=1; fi
}
check "migration register" "$LIVE_REG"   "$DRILL_REG"
check "code_alias rows"    "$LIVE_CODES" "$DRILL_CODES"
check "state_transition"   "$LIVE_TRANS" "$DRILL_TRANS"

# An empty register would compare equal if BOTH were empty, which would mean the
# live database is also empty -- never a passing drill.
if [ -z "$LIVE_REG" ]; then echo "  FAIL live register is empty; nothing was proved"; fail=1; fi

[ $fail -eq 0 ] || { echo "DRILL FAILED"; exit 1; }
echo "drill passed, scratch dropped"
