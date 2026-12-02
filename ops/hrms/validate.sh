#!/usr/bin/env bash
# Run on the ITAM VPS after deploying a build containing hrms-validate.js.
# Existing secret files survive deploy-app.sh rewriting .env.
set -euo pipefail
if [ "$#" -gt 1 ] || { [ "$#" -eq 1 ] && [ "$1" != '--baseline' ]; }; then
  echo 'Usage: validate.sh [--baseline] (read-only; no import mode)' >&2
  exit 2
fi
home=${ITAM_HOME:-/root/itam-app}
network=${ITAM_DOCKER_NETWORK:-itam-db_default}
image=$(docker inspect --format '{{.Image}}' itam-app)
exec docker run --rm --read-only --cap-drop=ALL --security-opt no-new-privileges \
  --network "$network" \
  --env-file "$home/.env" \
  --mount "type=bind,src=$home/secrets,dst=/run/itam-secrets,readonly" \
  --env ITAM_hrms_SECRET_DIR=/run/itam-secrets \
  "$image" node dist/jobs/hrms-validate.js "$@"
