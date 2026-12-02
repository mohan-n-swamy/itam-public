# Operations failure alerts

Not installed and not enabled. These are files and a job. No unit was loaded, no webhook was called and no message was sent during implementation. Adding the files to a host does not start anything.

PRD stabilize exit 5 asks that sync jobs run unattended and that failures alert. `dist/jobs/ops-alert-run.js` is one read-only pass over the durable history the other workers already write. It prints exactly one JSON line and exits 0 only when every count is healthy, so a host supervisor can act on the exit status even with no destination. A read that fails, waits 10 seconds on a lock, or has not answered in 60 seconds ends the pass with `ops_alert_read_failed` or `ops_alert_read_timeout`, still one line, exit 1. That holds when the database connection hangs.

## What it counts

All windows use the database clock. The output holds counts, two booleans and the thresholds. It holds no person, request, asset or notification identifier, in the journal line or in the webhook body.

| Key | Meaning |
|---|---|
| `request_notification_backlog`, `reminder_notification_backlog` | Outbox rows older than `ITAM_ALERT_BACKLOG_MAX_AGE_SECONDS` that nobody claimed: no attempt yet, or a retry (50) whose instant has passed |
| `*_failed_40`, `*_uncertain_80` | Attempts recorded in those states in the last `ITAM_ALERT_LOOKBACK_SECONDS` |
| `request_notification_lease_expired_70` | A sender claim (70) older than the adapter's five-minute lease that no worker has closed |
| `provider_assignment_lease_expired_1520` | A running (1520) provider operation whose lease has passed |
| `provider_assignment_retry_1530`, `provider_assignment_reconciliation_1540` | Provider attempts recorded in those states in the lookback |
| `people_feed_*` | `sync_state` for `hrms.employee_master` against the published dial `people_feed.maximum_snapshot_age_seconds` |

Any count above zero is unhealthy. The people feed is red from birth: a status other than `ok`, a feed that never synced, a stale feed, or an unpublished dial are each unhealthy, and the reason names which.

The job keeps no state, so "since the last run" is the lookback. Set it to at least twice the timer interval. Failed (40) and uncertain (80) attempts are terminal and nothing retries them, so a lookback equal to the interval loses any that land while a pass starts late, and any whose one post failed. With twice the interval the next pass sees them again. A failure inside two overlapping windows is reported twice; that is the chosen bias. A gap longer than the lookback (host down, timer stopped) is still not covered.

Known today: no reminder sender exists (C64), so once the reminder sweep is enabled every enqueued reminder becomes backlog and stays unhealthy until a sender ships or the row is closed as skipped (90).

## Configuration

Operator-owned `/root/itam-app/runtime.env`, documented in `.env.example`.

- `ITAM_ALERT_BACKLOG_MAX_AGE_SECONDS` and `ITAM_ALERT_LOOKBACK_SECONDS` have no default. Unset or malformed, the job prints `missing_input` naming the variable and exits 1 before opening the database.
- Delivery needs `ITAM_ALERTS_ENABLED=true` and `ITAM_ALERT_WEBHOOK_URL` together. Either alone sends nothing and the line says `alert destination not configured`.
- The URL must be HTTPS with no credentials, query or fragment. A path is allowed. Redirects are refused and the post times out after 10 seconds.
- The destination and the person who owns the alert are an operator input. Nothing here supplies them.

The job posts only on an unhealthy pass, with `{text, healthy, reasons, counts, thresholds}`. A pass that could not read posts `{text, healthy, reasons}` with the reason code and no error text; the cause stays in the journal line. A refused or failed post adds `alert_post_refused` or `alert_post_failed` to the reasons and is never retried inside the pass. Silence from the destination therefore does not prove the job ran: check `systemctl status itam-ops-alerts.service` or have the destination own a deadman.

## Installing, when the operator has decided

After the destination, its owner and the two thresholds are agreed: set the variables, recreate the app through the canonical deployment path, run the job once by hand and read its line, then copy the sibling `.service` and `.timer` to `/etc/systemd/system/` and enable the timer. The 15-minute cadence is the existing `ops/hrms/itam-hrms-monitor.timer` cadence, reused; change it with the lookback. The read deadline (60 s) plus the post timeout (10 s) sit under the unit's `TimeoutStartSec=2min`; change those together. Copying files is not evidence the timer is running.

This job does not replace `ops/hrms/monitor.py` (an independent deadman that needs no database) and does not watch `ops/itam-db/backup.sh`; backup failure still reaches only the host journal.
