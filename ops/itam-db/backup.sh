#!/usr/bin/env bash
# Nightly dump of the itam database. Installed on the VPS at /root/itam-db/backup.sh,
# run from root's crontab. Keeps 14 daily dumps; older ones are pruned.
# Restore drill (quarterly, per ENGINEERING-GOTCHAS § backup): restore the newest dump
# into a scratch database and assert the migration register matches.
set -euo pipefail
umask 077

DIR=/root/itam-db/backups
KEEP=14
mkdir -p "$DIR"
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
OUT="$DIR/itam-$STAMP.sql.gz"

docker exec itam-db pg_dump -U itam -d itam --clean --if-exists | gzip > "$OUT"

# A dump that cannot be read is not a backup.
gzip -t "$OUT"
test -s "$OUT"

if [ "$(docker exec itam-db psql -X -U itam -d itam -Atc "SELECT to_regclass('itam.document_blob') IS NOT NULL")" = t ]; then
  DOCUMENT_DIR=$(docker volume inspect itam-document-files --format '{{.Mountpoint}}')
  test -d "$DOCUMENT_DIR"
  DOCUMENT_OUT="${OUT%.sql.gz}.documents.tar.gz"
  # Bytes are immutable and durable before their DB commit. Copying after the
  # dump includes every referenced object; later/orphan objects are harmless.
  tar -C "$DOCUMENT_DIR" -czf "$DOCUMENT_OUT" .
  gzip -t "$DOCUMENT_OUT"
fi

while IFS= read -r old; do
  rm -- "$old"
  if [ -f "${old%.sql.gz}.documents.tar.gz" ]; then rm -- "${old%.sql.gz}.documents.tar.gz"; fi
done < <(ls -1t "$DIR"/itam-*.sql.gz | tail -n +$((KEEP + 1)))
echo "$(date -u +%FT%TZ) ok $OUT $(stat -c%s "$OUT") bytes"
