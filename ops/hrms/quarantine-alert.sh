#!/usr/bin/env bash
# hrms quarantine alert hook (2026-10-25). run.sh calls this after each successful sync.
# Reads new `quarantine_new` events from state/hrms-events.jsonl (PII-free) and, when
# enabled, would notify HR. DISABLED by default: ALERT_ENABLED=0 only logs; nothing is sent.
# Config: /root/itam-app/ops/hrms/quarantine-alert.env (ALERT_EMAIL_TO, ALERT_ENABLED).
set -euo pipefail
STATE="${ITAM_STATE_DIR:-/root/itam-app/state}"
ENV_FILE="$(dirname "$0")/quarantine-alert.env"
[ -f "$ENV_FILE" ] && . "$ENV_FILE"
ALERT_ENABLED="${ALERT_ENABLED:-0}"; ALERT_EMAIL_TO="${ALERT_EMAIL_TO:-}"
EVENTS="$STATE/hrms-events.jsonl"; CURSOR="$STATE/hrms-events.alerted"
[ -f "$EVENTS" ] || exit 0
total=$(wc -l < "$EVENTS"); done_n=$(cat "$CURSOR" 2>/dev/null || echo 0)
[ "$total" -gt "$done_n" ] || exit 0
tail -n +"$((done_n + 1))" "$EVENTS" | grep '"quarantine_new"' | while IFS= read -r ev; do
  if [ "$ALERT_ENABLED" = "1" ] && [ -n "$ALERT_EMAIL_TO" ]; then
    # Sending is not wired yet; add the chosen mail transport here once approved.
    logger -t hrms-quarantine "would alert ${ALERT_EMAIL_TO} (transport not wired): $ev"
  else
    logger -t hrms-quarantine "alert disabled (to=${ALERT_EMAIL_TO:-unset}): $ev"
  fi
done
echo "$total" > "$CURSOR"
