#!/usr/bin/env bash
# Run from a clean, pinned checkout on the JacketGrid host.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $EUID == 0 ]]
exec 8>/run/jacketgrid-ecom.lock
flock -n 8 || { echo 'Another sync is running'; exit 1; }
git diff --quiet HEAD --
systemctl is-active --quiet jacketgrid
test -s /var/lib/jacketgrid/turn.sqlite
case "${1:-}" in
  plan|sync|verify|enable|check-allocation|confirm-allocation) ;;
  *) echo 'Usage: bash deploy/ecom.sh plan|sync|verify|enable|check-allocation|confirm-allocation'; exit 2 ;;
esac
umask 077
key=/etc/jacketgrid-ecom.key
if [[ ! -f "$key" ]]; then
  # Extract only the approved shared credential into a root-only file.
  /usr/bin/node --input-type=module <<'NODE'
import {readFileSync,writeFileSync} from 'node:fs';
import {parseEnv} from 'node:util';
const key=parseEnv(readFileSync('/etc/apex-relay.env','utf8')).APEX_ECOM_SERVICE_ROLE_KEY;
if(!/^[a-zA-Z0-9._-]{40,2048}$/.test(key || ''))throw Error('Missing ECOM credential');
writeFileSync('/etc/jacketgrid-ecom.key',key,{mode:0o600,flag:'wx'});
NODE
fi
[[ "$(stat -c %u:%a "$key")" == 0:600 && ! -L "$key" ]]
dest=/opt/jacketgrid/sync-$(git rev-parse HEAD)
install -d -m 755 "$dest"
install -m 644 deploy/ecom-{catalog,worker,local,target,allocation}.mjs "$dest/"
if [[ "$1" == *-allocation ]]; then
  install -m 644 data/catalog.json "$dest/baseline.json"
fi
if [[ "$1" == enable ]]; then
  [[ "$(readlink /opt/jacketgrid/current)" == /opt/jacketgrid/releases/"$(git rev-parse HEAD)"-* ]]
  install -m 644 deploy/ecom-refresh.sh "$dest/"
  base=/etc/systemd/system/jacketgrid-ecom
  for suffix in service timer; do
    if [[ -e "$base.$suffix" ]]; then grep -qx '# Managed by JacketGrid' "$base.$suffix"; fi
  done
  cat > "$base.service" <<UNIT
# Managed by JacketGrid
[Unit]
Description=Refresh JacketGrid catalog from ECOM
After=network-online.target jacketgrid.service
[Service]
Type=oneshot
ExecStart=/bin/bash $dest/ecom-refresh.sh
TimeoutStartSec=180
UNIT
  cat > "$base.timer" <<'UNIT'
# Managed by JacketGrid
[Unit]
Description=Check for JacketGrid inventory and price changes
[Timer]
OnBootSec=90s
OnUnitInactiveSec=60s
AccuracySec=5s
[Install]
WantedBy=timers.target
UNIT
  chmod 644 "$base.service" "$base.timer"
  systemctl daemon-reload
  flock -u 8
  systemctl start jacketgrid-ecom.service
  journalctl -u jacketgrid-ecom -n 5 -o cat --no-pager
  systemctl enable --now jacketgrid-ecom.timer
  systemctl is-active jacketgrid-ecom.timer jacketgrid nginx
  exit 0
fi
runner=(systemd-run --quiet --pipe --wait --collect -p DynamicUser=yes -p PrivateTmp=yes
  -p ProtectHome=yes -p ProtectSystem=strict -p NoNewPrivileges=yes -p UMask=0077
  -p StateDirectoryMode=0700 -p MemoryMax=768M -p Nice=8)
"${runner[@]}" -p User=jacketgrid -p StateDirectory=jacketgrid -p PrivateNetwork=yes \
  /usr/bin/node "$dest/ecom-local.mjs" |
"${runner[@]}" -p User=jacketgrid-sync -p StateDirectory=jacketgrid-sync -p LoadCredential=key:"$key" \
  /usr/bin/node "$dest/ecom-worker.mjs" "$1"
