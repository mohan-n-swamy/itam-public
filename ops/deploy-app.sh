#!/usr/bin/env bash
# Deploy the application to the VPS, and prove the thing answering requests is the commit
# you meant. PATH-TO-PRODUCTION.md item 2.2.
#
# The done-when for that item is not "the container started". It is "the served commit,
# read from inside the running container, equals the intended SHA" -- because a deploy
# that silently served the previous image looks exactly like a deploy that worked. So the
# last thing this script does is ask the running process what it is, and it exits
# non-zero when the answer is not the SHA it shipped.
#
# It REFUSES to deploy:
#   - a dirty working tree      (the deployed state would have no name)
#   - a commit not on origin    (nobody else could reproduce what is running)
#   - without a reachable database container to attach to
#
# Usage: ops/deploy-app.sh [--dry-run]
set -euo pipefail

HOST_SSH=ops_host
REMOTE=/root/itam-app
PORT_HOST=3110
DRY=""; [ "${1:-}" = "--dry-run" ] && DRY=1

cd "$(dirname "$0")/.."

# ---- refusals, before anything leaves this machine -------------------------------
[ -z "$(git status --porcelain)" ] || {
  echo "REFUSED: working tree is dirty. A deployed state that is not a commit has no name."
  git status --short | sed 's/^/         /'; exit 1; }

SHA=$(git rev-parse HEAD)
SHORT=$(git rev-parse --short HEAD)
git fetch -q origin
if ! git merge-base --is-ancestor "$SHA" origin/main 2>/dev/null; then
  echo "REFUSED: HEAD ($SHORT) is not on origin/main. Push first —"
  echo "         a running commit nobody else can fetch is not reproducible."
  exit 1
fi

ssh -o BatchMode=yes "$HOST_SSH" 'docker inspect itam-db >/dev/null 2>&1' || {
  echo "REFUSED: no itam-db container on $HOST_SSH. The app attaches to its network."; exit 1; }

echo "deploying $SHORT to $HOST_SSH:$REMOTE (published on 127.0.0.1:$PORT_HOST)"
[ -z "$DRY" ] || { echo "DRY RUN — nothing shipped"; exit 0; }

# ---- ship the tree at this commit, not the working directory ---------------------
# git archive takes the COMMIT, so what builds on the far side cannot include an
# uncommitted edit even if the refusal above were somehow wrong.
ssh -o BatchMode=yes "$HOST_SSH" "rm -rf $REMOTE/src && mkdir -p $REMOTE/src"
git archive "$SHA" | ssh -o BatchMode=yes "$HOST_SSH" "tar -x -C $REMOTE/src"

# ---- the application role, and the connection string ------------------------------
#
# The app connects as itam_app, NOT as the database owner, and that is the whole point
# of M04's grant block: REVOKE UPDATE, DELETE ON itam.movement FROM itam_app, the same
# on audit_event, the append-only guarantees the register rests on. Connecting as the
# owner would leave every one of those revocations describing a role nothing uses, and
# the schema's own protections switched off in production while still reading as
# present in the migration.
#
# itam_app existed with login and no password, so nothing could ever authenticate as it.
# This sets one ONCE, on the first deploy, and never touches it again -- a deploy script
# that rotated a credential on every run would be a different kind of hazard. The value
# is generated on the VPS, written 0600, and never printed here or shipped from here.
#
# The password lands in the app's own env file only. The owner credential stays in the
# database's env file and is not copied.
ssh -o BatchMode=yes "$HOST_SSH" "bash -s" <<REMOTE_ENV
set -euo pipefail
umask 077
mkdir -p $REMOTE
# Separate, operator-provisioned runtime settings survive generated .env refreshes.
# An empty initial file keeps unconfigured integrations closed on older installs.
if [ ! -e $REMOTE/runtime.env ]; then
  touch $REMOTE/runtime.env
fi
chmod 600 $REMOTE/runtime.env
set -a; . /root/itam-db/.env; set +a
q() { docker exec itam-db psql -U "\$POSTGRES_USER" -d "\$POSTGRES_DB" -tAc "\$1" | tr -d '[:space:]'; }

if [ -f $REMOTE/.role ]; then
  . $REMOTE/.role
else
  APP_PASSWORD=\$(head -c 32 /dev/urandom | base64 | tr -d '/+=' | head -c 32)
  printf 'APP_PASSWORD=%s\n' "\$APP_PASSWORD" > $REMOTE/.role
  chmod 600 $REMOTE/.role
fi

HAS=\$(q "SELECT rolpassword IS NOT NULL FROM pg_authid WHERE rolname='itam_app'")
if [ "\$HAS" != "t" ]; then
  printf "ALTER ROLE itam_app WITH LOGIN PASSWORD '%s';\n" "\$APP_PASSWORD" | \
    docker exec -i itam-db psql -U "\$POSTGRES_USER" -d "\$POSTGRES_DB" -q -v ON_ERROR_STOP=1 >/dev/null
  echo "itam_app: password provisioned (first deploy)"
else
  echo "itam_app: password already set, left alone"
fi

# ITAM_IMAGE is persisted here (not only passed inline) so any later docker compose
# (vps-update, manual restart) resolves the same image. ITAM_IMAGE_PREV keeps the
# previous tag for rollback. Written to a temp file and renamed: atomic.
PREV=\$(sed -n "s/^ITAM_IMAGE=//p" $REMOTE/.env 2>/dev/null | tail -1)
cat > $REMOTE/.env.tmp <<EOF
DATABASE_URL=postgres://itam_app:\${APP_PASSWORD}@itam-db:5432/\${POSTGRES_DB}
PORT=3000
HOST=0.0.0.0
GIT_SHA=$SHA
ITAM_IMAGE=itam-app:$SHORT
ITAM_IMAGE_PREV=\${PREV}
EOF
chmod 600 $REMOTE/.env.tmp && mv -f $REMOTE/.env.tmp $REMOTE/.env
REMOTE_ENV

scp -q ops/itam-app/docker-compose.yml "$HOST_SSH:$REMOTE/docker-compose.yml"

# ---- build and start ---------------------------------------------------------------
ssh -o BatchMode=yes "$HOST_SSH" "bash -s" <<REMOTE_UP
set -euo pipefail
cd $REMOTE
docker build --build-arg GIT_SHA=$SHA -t itam-app:$SHORT -t itam-app:latest src
# ITAM_IMAGE comes from .env (written above). Rollback: set ITAM_IMAGE to ITAM_IMAGE_PREV
# in .env and run docker compose up -d. Previous itam-app:<sha> tags are never removed here.
docker compose config -q
docker compose up -d --force-recreate
REMOTE_UP

# ---- the proof -----------------------------------------------------------------------
echo "waiting for the process to answer ..."
served=""
for _ in $(seq 1 30); do
  served=$(ssh -o BatchMode=yes "$HOST_SSH" \
    "docker exec itam-app node -e \"fetch('http://127.0.0.1:3000/healthz').then(r=>r.json()).then(j=>console.log(j.commit)).catch(()=>console.log(''))\"" 2>/dev/null | tr -d '[:space:]') || true
  [ -n "$served" ] && break
  sleep 2
done

echo "intended: $SHA"
echo "served:   ${served:-<no answer>}"
if [ "$served" != "$SHA" ]; then
  echo "FAILED: the running container does not serve the commit that was shipped."
  ssh -o BatchMode=yes "$HOST_SSH" "docker logs --tail 30 itam-app" 2>&1 | sed 's/^/         /'
  exit 1
fi

# Readiness is a separate question from identity: the right code can still be unable to
# reach the database, and a deploy that reports success on a dead connection is the
# failure this whole file is written against.
ready=$(ssh -o BatchMode=yes "$HOST_SSH" \
  "docker exec itam-app node -e \"fetch('http://127.0.0.1:3000/readyz').then(r=>r.text()).then(t=>console.log(t)).catch(e=>console.log('unreachable'))\"" 2>/dev/null)
echo "readyz:   $ready"
case "$ready" in *'"ok":true'*) ;; *) echo "FAILED: /readyz did not report ok."; exit 1;; esac

echo "deployed $SHORT — served commit matches, database answers"
