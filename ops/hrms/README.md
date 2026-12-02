# Standalone hrms operations

The job uses ITAM's connector credentials and database. It has no dependency on
another application's code, credentials or runtime.

## Deployment sequence

1. Run `bash ops/check-all.sh` to completion on macOS. Review the import changes.
2. Run `ssh ops_host 'bash -s' < ops/hrms/prepare-rehearsal.sh`. Retain the printed backup and
   scratch database names. Apply new forward migrations to that scratch database
   and run `rehearse.mjs` with `ITAM_REHEARSAL_DATABASE` set to its name.
3. Apply reviewed forward migrations through `ops/apply-migration.sh`, in order.
   Never run a down migration against a real database.
4. Commit and deploy the verified tree using `ops/deploy-app.sh`; verify served SHA
   and readiness. The launcher uses the running application's exact image ID.
5. On the VPS, run `/root/itam-app/src/ops/hrms/install.sh --prepare`.
   This installs the independent monitor before registering the job's prerequisite.
6. Run `/root/itam-app/ops/hrms/validate.sh --baseline`, then
   `/root/itam-app/ops/hrms/run.sh --baseline` for an empty initial snapshot.
   Baseline imports employees, identities and audit rows without historical
   lifecycle events. A normal initial run and a second baseline both refuse.
7. Verify employee/identity/audit counts, zero baseline lifecycle events, the
   `hrms.employee_master` watermark and a fresh monitor stamp. Run a normal
   import and verify stable identities and no duplicate lifecycle events.
8. Run `/root/itam-app/src/ops/hrms/install.sh --enable`. This requires a fresh
   success stamp, then enables hourly imports.

Commands above describe the release procedure; their presence is not evidence
that production has been changed.

## Runtime inputs

Paths below are the original host's defaults. On another host export `ITAM_HOME` (plain absolute
path) and `ITAM_DOCKER_NETWORK` (the network the database container is on) before `install.sh`;
it writes both into the installed scripts and units, since a systemd unit expands no variable in a
path. `install.sh --render <empty-directory>` writes exactly what an install would place, without
root, systemd or Docker. Manual `run.sh`/`validate.sh` runs from a checkout read the same two variables.

- Private files: `/root/itam-app/secrets/client_id`, `client_secret`, `dataset_key`.
- Database connection: deploy-generated `/root/itam-app/.env`, using `itam_app`.
- Success state: `/root/itam-app/state/hrms-sync-last-ok`, atomically written
  after the database transaction commits.
- Monitor policy: `/root/itam-app/sync.env`; 86400 seconds is the supplied 24-hour
  staleness limit. The monitor runs every 15 minutes without database credentials.

Each import has a 384 MiB memory limit, 0.5 CPU, 128 PIDs and a 15-minute service
deadline. Docker name exclusion and a PostgreSQL advisory lock cover timer/manual
overlap. Cleanup stops only the container created by that launcher invocation.

## Failure and recovery

Inspect `systemctl status itam-hrms-sync.service` and
`journalctl -u itam-hrms-sync.service`. Job output contains aggregate counts or
a sanitized refusal. Never print vendor payloads or credential files for debugging.

`itam-hrms-monitor.service` exits nonzero for missing, malformed, future or stale
stamps. It writes `hrms-sync-health.json` and records its result in journald.
These are local systemd signals; no external notification delivery is configured.

Validation or write failure rolls back the snapshot and leaves the previous success
stamp unchanged. Correct the cause, run the read-only validator, then run the normal
import. Do not use `--baseline` to bypass a failure on an existing snapshot.

## Verification evidence

`rehearse.mjs` refuses database names outside `itam_rehearsal_*` and uses synthetic
employees. It checks baseline history suppression, stable identities, repeated-exit
suppression, full rollback, unchanged failure stamp, overlap refusal before fetching,
and audits for absence transitions. Python regressions check monitor boundaries and
launcher cleanup ownership; `check-all.sh` runs them automatically.
