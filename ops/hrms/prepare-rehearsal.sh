#!/usr/bin/env bash
# VPS-only. Fresh restorable backup and isolated database for launch rehearsal.
# Leaves both artifacts available for inspection; never drops a database.
set -euo pipefail
umask 077
stamp=$(date -u +%Y%m%dT%H%M%S)
backup="/root/itam-db/backups/itam-before-launch-${stamp}.sql.gz"
scratch="itam_rehearsal_${stamp,,}"
mkdir -p /root/itam-db/backups
docker exec itam-db pg_dump -U itam -d itam --clean --if-exists | gzip > "$backup"
gzip -t "$backup"
test -s "$backup"
docker exec itam-db createdb -U itam "$scratch"
gzip -dc "$backup" | docker exec -i itam-db psql -U itam -d "$scratch" -v ON_ERROR_STOP=1 >/dev/null
query="SELECT (SELECT count(*) FROM itam.migration), (SELECT count(*) FROM itam.code_alias), (SELECT count(*) FROM itam.people_employee), (SELECT count(*) FROM itam.audit_event)"
live=$(docker exec itam-db psql -U itam -d itam -tAc "$query")
restored=$(docker exec itam-db psql -U itam -d "$scratch" -tAc "$query")
if [ "$live" != "$restored" ]; then
  echo 'RESTORE CHECK FAILED: live and restored aggregate counts differ' >&2
  exit 1
fi
printf 'backup=%s\nscratch=%s\nverified_counts=%s\n' "$backup" "$scratch" "$restored"
