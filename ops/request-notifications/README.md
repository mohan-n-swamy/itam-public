# Private request notifications

Disabled by default. Deploying this code or installing the timer does not authorize contacting employees. Obtain explicit outbound authorization, approved Slack credentials/scopes and the intended recipient policy before enabling. No messages were sent during implementation.

The worker polls committed request events from an explicit start timestamp. Unique event/purpose keys with a pinned recipient prevent repeated polling from creating duplicate intents. Primary owner receives action-needed notice; requester receives decision updates and, since C69, status updates when the request starts executing, is issued (the issue receipt), completes a component upgrade or is cancelled; configured authorized IT recipient receives assessment work; on a software request the one named Finance approver (active `staff1@ops.example.org` holding the Finance role) receives the Finance-step notice. Hardware Finance and Security steps resolve by role membership, name no single person and stay on the web queue: no role broadcast. CoFounder remains an alternate web approver. There is no broad-channel fallback. Request links survive same-tab Google login using a validated request UUID, never a redirect URL or authorization grant.

## What a message carries (C69)

Requester, IT and Finance messages carry the request reference, a fixed sentence (for a status update, the recorded status alias) and the authenticated request link. Nothing else.

The owner-decision message becomes a full-context card only when every figure is recorded: requester name, request trigger and submitted asset, the employee's reason, SKU, current catalogue unit price in integer paise, the recorded fulfilment check and the Finance budget evaluation. Otherwise it is the reference and link plus a list naming what is not yet recorded. It never shows a placeholder or a guessed number. With today's workflow order the owner decides before IT confirms the SKU and records the check, so every owner-decision message is the fallback; the card appears only if that order changes.

**At enablement, know this:** a rendered card sends the employee's written justification, the asset model and serial, and the cost out of ITAM into a Slack DM. That is the PRD's design, and it is new: before C69 no justification or cost left the application.

The card's Approve and Reject buttons carry the notification id and no authority. Nothing in ITAM handles them: a Slack interaction is not wired to a request decision, and only Mohan unlocks that. Do not enable delivery of a rendered card to a real approver until that handler exists, or a tap will look like a decision and record nothing. Decisions are recorded on the authenticated web surface.

## Configuration

Set operator-owned runtime env values (`/root/itam-app/runtime.env` on the original host; the private `RUNTIME_ENV_FILE` on a Compose target, see `docs/vps-transfer-RUNBOOK.md`) documented in `.env.example`: `ITAM_REQUEST_NOTIFICATIONS_ENABLED=true`, `ITAM_NOTIFICATION_EVENTS_SINCE` (agreed activation timestamp, not automatic historical fanout); see below), `ITAM_NOTIFICATION_IT_PERSON_ID`, `ITAM_PUBLIC_URL` and `ITAM_SLACK_BOT_TOKEN`. Recreate the app using the canonical deployment path to load runtime environment changes. Retain the primary login tenant restriction. Use the existing approved Slack app with minimum scopes for email lookup, private-DM opening and message send; a missing permission is a failure, never a broadcast fallback.

The worker runs the exact deployed image through `docker exec itam-app node dist/jobs/request-notifications-run.js`. After authorization and one controlled delivery acceptance, install the sibling systemd unit/timer and enable the timer. The unit addresses the container by the name `itam-app` and holds no host path. Do not start it as part of an unrelated deployment. Copying files is not evidence the timer is running.

**Reset `ITAM_NOTIFICATION_EVENTS_SINCE` to the enablement instant every time the gate is opened.** Never copy the value in `.env.example` or reuse an earlier one. The worker scans every request event from that instant, and it is the only fence against historical fan-out: a decision (approval or rejection) and the terminal statuses Issued, Component upgrade completed and Cancelled are never superseded, so an older start instant DMs every requester whose request reached them since then, twenty per run until drained. Transient stages (owner decision, IT assessment, Finance decision, Executing) are skipped once the request has moved on.

## Failure and recovery

Delivery intents/attempts are append-only and also write existing delivery/audit history. A timeout/crash after a possible provider acceptance is uncertain, not automatically resent. Slack message timestamp/channel are retained for confirmed sends. Rate limits are bounded retries; permanent identity/permission failures remain visible. Check the durable attempt rows and systemd exit status. A sent receipt proves provider acceptance, not that the person read it. No exactly-once promise across provider/database failures.

For uncertain or failed delivery, inspect the approved private Slack destination and request state before deciding on any manual follow-up. Do not edit history or blindly replay. Missing/freshness-invalid HR data pauses or refuses delivery. External monitoring of worker failure/backlog must be owned and tested before unattended workforce rollout; this timer alone is not an external alert system.

Disable `ITAM_REQUEST_NOTIFICATIONS_ENABLED` and stop the timer before rotating credentials or transferring environments. Update the single runtime credential, recreate the app, validate in the approved test destination, then re-enable. Transfer database notification history with the rest of ITAM so the new host does not resend already handled events.

## Slack reachability count

The PRD asks for the size of the gap between the Slack member list and the active-employee list. `slack-reachability-run.js` measures it. It has not been run against Slack; the gap is not yet recorded.

The job is read-only. It sends no message and writes no row. It runs only when `ITAM_REQUEST_NOTIFICATIONS_ENABLED=true` and `ITAM_SLACK_BOT_TOKEN` are in its own process environment, and it still needs the same outbound authorization as the worker because it calls Slack.

Do not set the gate in `runtime.env` for this measurement. That flag also mounts `POST /slack/interactions` and arms the notification and reminder workers. Leave `runtime.env` at `false` and pass the gate to this one process only:

```
docker exec --env-file /root/itam-app/slack-reachability.env itam-app node dist/jobs/slack-reachability-run.js
```

`/root/itam-app/slack-reachability.env` is an operator-owned file, mode 600, never committed, holding exactly `ITAM_REQUEST_NOTIFICATIONS_ENABLED=true` and `ITAM_SLACK_BOT_TOKEN=...`. The running app does not read it, so no route is mounted and no worker is armed. Run the job by hand. It has no systemd unit or timer, and none should be installed. Without the file the command prints `Slack reachability count disabled` and exits 0. Delete the file after the run. The token needs `users:read` and `users:read.email`; adding a scope takes effect only after "Reinstall to Workspace".

It prints one JSON line of counts: `active_employees`, `matched`, `unmatched_active` (the gap), `active_without_email`, `slack_members`, `slack_members_without_email`, `slack_not_active_employee`. It prints no name, email or Slack id. An active employee is `status='active'` with no past exit date, matched on lower-cased company email. Deactivated Slack accounts and bots do not count; guests do.

It refuses and exits 1, with no partial count, when the last hrms sync failed or is older than 24 hours, Slack rate-limits or rejects a page, the list holds no countable member (`slack_no_countable_members`: wrong or empty workspace), or the token lacks the email scope. Rerun it later. The count is not split by site or function: that needs a decision on which column defines ServiceHub staff.
