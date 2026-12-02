<!-- backend-deploy-gate: ignore — this file is documentation. The shell shown below is a
     runbook for a Postgres container, quoted for a human to read; writing this file
     deploys nothing. ship-backend.sh governs backend service deploys, and itam-db is not
     one: it is a database with no application in front of it, because N-STACK is open. -->

# `itam-db` — ITAM's own Postgres

Authorised by **R28** (`specs/001-itam-phase1/prd.md`): ITAM gets its own database in its
own container, not a schema inside `cpo`. The `itam` schema and the numbered append-only
migration convention are unchanged; only the substrate they sit in moved.

## What runs where

| Fact | Value |
|---|---|
| Host | ops_host-vps (`ssh ops_host`) |
| Container | `itam-db`, image `postgres:16-alpine`, `restart: unless-stopped` |
| Database / role | `itam` / `itam` |
| Port | `127.0.0.1:5436` — **localhost only**, never published to the internet |
| Volume | `itam-db_itam-db-data` |
| Compose + env | `/root/itam-db/docker-compose.yml`, `/root/itam-db/.env` (mode 600) |

The compose file here is the vendored copy of what runs. **The `.env` is not in this repo
and never will be** — the password is generated on the host (`openssl rand -hex 24`) and
is not committed, logged or printed. `.env.example` carries the shape and the command.

## Rebuild from scratch

Copy `docker-compose.yml`, `backup.sh` and `restore-drill.sh` to `/root/itam-db/` on the
host, write `.env` beside them from `.env.example` (generating the password on the host,
mode 600), then bring the container up with `docker compose`. Apply the migrations in
numbered order afterwards, `migrations/M01-substrate.up.sql` first.

## What is applied, and what is only assembled

`migrations/` holds two different things, and the difference matters:

| File | State |
|---|---|
| `M01-substrate` · `M02-code-table-seed` · `M03-state-transition-seed` | **applied** to `itam` |
| `M04-spine` · `M07-the-door` · `M09-satellites` | **assembled only** — generated from the specs, never applied |

M09 applies cleanly against M01–M03 in a scratch database; M04 and M07 fail on the missing
`itam.people_employee`. None of the three may be applied to `itam` yet, because M04–M08 are not
in the register and landing M09 first would leave `1,2,3,9`. **`ops/apply-migration.sh` enforces
that** — it refuses a wave whose lower-numbered files exist on disk but are unapplied, refuses one
already in the register, and refuses one with no file. Refusals exit non-zero; only a lawful wave
exits 0. Run it with `--dry-run` to see the verdict without touching the database.

Waves are generated, never hand-written: `ops/assemble-wave.py <n>` writes the file,
`--check` re-generates and diffs it against disk, and `ops/check-all.sh` runs that alongside every
other gate in the repo.

## Applying a migration

Migrations are plain SQL and stack-neutral — **no runtime is required and none is chosen**
(N-STACK is still open). The transport used today is ssh plus `docker exec`, because there
is no application host yet:

```
ssh ops_host 'docker exec -i itam-db psql -U itam -d itam -v ON_ERROR_STOP=1 -f -' < migrations/M01-substrate.up.sql
```

The component specs write their commands as local `psql -d itam …`. That is the same
statement against the same database; only the transport differs. When N-STACK closes and a
migration runner is chosen, it takes over — and it must respect `itam.migration`, which is
append-only **as schema**, not by convention: a `REVOKE` plus a `BEFORE UPDATE OR DELETE`
trigger that raises, covering the superuser and migration paths a grant cannot reach.

## Backup

`backup.sh` — nightly at 02:17 UTC from root's crontab, `pg_dump` piped through gzip into
`/root/itam-db/backups/`, 14 daily dumps retained, log at `/root/itam-db/backup.log`. The
script verifies the gzip and refuses an empty file, because a dump that cannot be read is
not a backup.

`restore-drill.sh` — restores the newest dump into a scratch database, prints the migration
register it recovered, and drops the scratch. **Run it quarterly** (the obligation
`ENGINEERING-GOTCHAS.md` § backup states). First drill ran 2026-08-24 and returned
`1|substrate`.

**`--clean --if-exists` is a loaded gun outside the drill.** The dump emits `DROP` before every
`CREATE`, so restoring it into a database that is *not* empty drops the existing objects first.
That is exactly what makes it safe for `restore-drill.sh`, which always restores into a freshly
created scratch database — and exactly what makes it dangerous anywhere else. **Never restore an
itam dump into a database you have not just created.**

**The drill asserts, and has been proved able to fail.** An earlier version printed the restored
register and then said "drill passed" unconditionally — a check that cannot fail, which is worse
than no check because it reads as evidence. It now compares the restored register, `code_alias`
count and `state_transition` count against the live database and exits non-zero on any mismatch.
Verified by pointing it at a stale dump that predated M02: exit 1. Against the current dump: exit 0.

## Open items

- The dumps live only on the VPS. Off-host copies are not set up.
- **No serialisation on apply.** Nothing takes an advisory lock, so two operators applying
  migrations at once race; the transactions prevent partial writes but the loser sees a duplicate-
  object failure and may "fix" it by editing the register. A `pg_advisory_xact_lock` in each
  migration would close it; that is a convention change and belongs to the LLD.
- **`M01-substrate.down.sql` is on disk and drops the whole schema.** Running it once domain
  tables exist destroys them. Migrations are append-only, so recovery should be a forward repair
  migration; whether that file should exist at all outside scratch tooling is a contract decision.
