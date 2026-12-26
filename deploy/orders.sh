#!/usr/bin/env bash
# Root launches the restricted local and remote workers, but does not read orders.
set -euo pipefail
[[ $EUID == 0 ]]
cd /opt/jacketgrid/current
test -s /var/lib/jacketgrid/turn.sqlite
key=/etc/jacketgrid-ecom.key
[[ "$(stat -c %u:%a "$key")" == 0:600 && ! -L "$key" ]]
systemctl is-active --quiet jacketgrid
base=/etc/systemd/system/jacketgrid-orders
runner=(systemd-run --quiet --pipe --wait --collect -p DynamicUser=yes -p PrivateTmp=yes
  -p ProtectHome=yes -p ProtectSystem=strict -p NoNewPrivileges=yes -p UMask=0077
  -p StateDirectoryMode=0700 -p MemoryMax=350M -p Nice=10 -p RuntimeMaxSec=140
  --working-directory=/opt/jacketgrid/current)
localorders() {
  "${runner[@]}" -p User=jacketgrid -p StateDirectory=jacketgrid -p PrivateNetwork=yes \
    --setenv=TURN_DATA=/var/lib/jacketgrid /usr/bin/node --import tsx scripts/orderSync.ts "$1"
}
remoteorders() {
  "${runner[@]}" -p User=jacketgrid-sync -p StateDirectory=jacketgrid-sync -p LoadCredential=key:"$key" \
    /usr/bin/node deploy/order-worker.mjs "$1"
}
case "${1:-}" in
  refresh)
    exec 8>/run/jacketgrid-orders.lock
    flock -n 8 || exit 0
    localorders export | remoteorders refresh | localorders apply
    ;;
  enable)
    for suffix in service timer; do
      if [[ -e "$base.$suffix" ]]; then grep -qx '# Managed by JacketGrid orders' "$base.$suffix"; fi
    done
    localorders check | remoteorders check | localorders apply
    cat > "$base.service" <<'UNIT'
# Managed by JacketGrid orders
[Unit]
Description=Sync JacketGrid bank orders with ECOM
After=network-online.target jacketgrid.service
[Service]
Type=oneshot
ExecStart=/bin/bash /opt/jacketgrid/current/deploy/orders.sh refresh
TimeoutStartSec=170
UNIT
    cat > "$base.timer" <<'UNIT'
# Managed by JacketGrid orders
[Unit]
Description=Check JacketGrid orders once a minute
[Timer]
OnBootSec=60s
OnUnitInactiveSec=60s
AccuracySec=5s
[Install]
WantedBy=timers.target
UNIT
    systemctl daemon-reload
    systemctl start jacketgrid-orders.service
    systemctl enable --now jacketgrid-orders.timer
    journalctl -u jacketgrid-orders.service -n 6 --no-pager -o cat
    systemctl is-active jacketgrid-orders.timer jacketgrid-ecom.timer jacketgrid
    ;;
  *) echo 'Usage: bash deploy/orders.sh enable|refresh'; exit 2 ;;
esac
