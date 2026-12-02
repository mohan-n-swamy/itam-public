#!/usr/bin/env bash
# VPS-only wrapper. Same container name and DB lock cover manual and timer runs.
set -euo pipefail
if [ "$#" -gt 1 ] || { [ "$#" -eq 1 ] && [ "$1" != '--baseline' ]; }; then
  echo 'Usage: run.sh [--baseline]' >&2
  exit 2
fi
# Defaults are the original host. install.sh rewrites them in the installed copy, because a
# systemd unit passes no operator environment to this script.
home=${ITAM_HOME:-/root/itam-app}
network=${ITAM_DOCKER_NETWORK:-itam-db_default}
image=$(docker inspect --format '{{.Image}}' itam-app)
run_dir=$(mktemp -d "$home/state/hrms-run.XXXXXX")
cleanup() {
  # Only stop the container this invocation created. An overlap refusal must
  # never stop the already-running manual import or timer invocation.
  if [ -s "$run_dir/container-id" ]; then
    docker stop --time 30 "$(cat "$run_dir/container-id")" >/dev/null 2>&1 || true
  fi
  rm -f "$run_dir/container-id"
  rmdir "$run_dir"
}
trap cleanup EXIT
trap 'exit 143' TERM
trap 'exit 130' INT
docker run --rm --name itam-hrms-sync --cidfile "$run_dir/container-id" \
  --read-only --cap-drop=ALL --security-opt no-new-privileges \
  --memory=384m --cpus=0.5 --pids-limit=128 \
  --log-driver=json-file --log-opt max-size=5m --log-opt max-file=2 \
  --network "$network" --env-file "$home/.env" \
  --mount "type=bind,src=$home/secrets,dst=/run/itam-secrets,readonly" \
  --mount "type=bind,src=$home/state,dst=/root/state" \
  --env ITAM_hrms_SECRET_DIR=/run/itam-secrets \
  "$image" node dist/jobs/hrms-run.js "$@" &
wait "$!"
