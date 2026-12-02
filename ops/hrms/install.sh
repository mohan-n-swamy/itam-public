#!/usr/bin/env bash
# Install versioned scripts from the deployed repository. Prepare monitor first;
# enable sync only after the baseline has committed and its success stamp is fresh.
set -euo pipefail
case "${1:-}" in --prepare|--enable|--render) ;; *) echo 'Usage: install.sh --prepare|--enable|--render <empty-directory>' >&2; exit 2;; esac
# Defaults are the original host, so its installed files stay byte-identical. Another host sets
# both before install; the values are written into the installed scripts and units because
# systemd expands no variable in EnvironmentFile=, ReadWritePaths= or an ExecStart= path.
home=${ITAM_HOME:-/root/itam-app}
network=${ITAM_DOCKER_NETWORK:-itam-db_default}
[[ "$home" =~ ^/[A-Za-z0-9._/-]+$ && "$home" != */ && "$network" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]*$ ]] || {
  echo 'ITAM_HOME must be a plain absolute path and ITAM_DOCKER_NETWORK a Docker network name' >&2; exit 2; }
source_dir=$(cd "$(dirname "$0")" && pwd)
scripts=(run.sh validate.sh monitor.py)
units=(itam-hrms-sync.service itam-hrms-sync.timer itam-hrms-monitor.service itam-hrms-monitor.timer)
render() { sed -e "s#/root/itam-app#$home#g" -e "s#itam-db_default#$network#g" "$source_dir/$1" > "$2/$1"; }
if [ "$1" = '--render' ]; then
  # Writes what an install would place, and nothing else: no root, no systemd, no Docker.
  [ -d "${2:-}" ] && [ -z "$(ls -A "$2")" ] || { echo '--render needs an existing empty directory' >&2; exit 2; }
  for file in "${scripts[@]}" "${units[@]}"; do render "$file" "$2"; done
  exit 0
fi
# sudo resets the environment by default, so an exported value may not reach this shell and the
# original host's defaults would install silently. Say what was resolved, and refuse a home that
# lacks the .env every job reads.
echo "ITAM_HOME=$home ITAM_DOCKER_NETWORK=$network" >&2
[ -f "$home/.env" ] || { echo "No $home/.env: wrong ITAM_HOME, or the variables did not reach this shell (sudo drops them; pass them on the sudo command line)" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || { echo 'Run on ITAM VPS as root' >&2; exit 1; }
target=$home/ops/hrms
state=$home/state
install -d -m 700 "$target" "$state"
staged=$(mktemp -d)
trap 'rm -rf "$staged"' EXIT
for file in "${scripts[@]}" "${units[@]}"; do render "$file" "$staged"; done
for script in "${scripts[@]}"; do
  install -m 700 "$staged/$script" "$target/$script"
done
for unit in "${units[@]}"; do
  install -m 644 "$staged/$unit" "/etc/systemd/system/$unit"
done
if [ ! -e "$home/sync.env" ]; then
  (umask 077; printf 'ITAM_hrms_MAX_AGE_SECONDS=86400\n' > "$home/sync.env")
fi
systemd-analyze verify /etc/systemd/system/itam-hrms-{sync,monitor}.{service,timer}
systemctl daemon-reload
systemctl enable --now itam-hrms-monitor.timer
systemctl is-enabled --quiet itam-hrms-monitor.timer
systemctl is-active --quiet itam-hrms-monitor.timer
(umask 077; printf 'itam-hrms-monitor.timer\n' > "$state/hrms-sync-monitor-registered")
if [ "$1" = '--enable' ]; then
  set -a
  . "$home/sync.env"
  set +a
  python3 "$target/monitor.py"
  systemctl enable --now itam-hrms-sync.timer
  systemctl is-enabled --quiet itam-hrms-sync.timer
  systemctl is-active --quiet itam-hrms-sync.timer
fi
systemctl list-timers 'itam-hrms-*' --no-pager
