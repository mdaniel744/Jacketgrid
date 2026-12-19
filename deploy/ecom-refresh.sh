#!/usr/bin/env bash
# Root orchestrates two separate unprivileged processes. Only public SKU fields
# flow over stdout. The storefront never gets the shared ECOM credential.
set -euo pipefail
exec 8>/run/jacketgrid-ecom.lock
flock -n 8 || exit 0
dest=$(dirname "$(realpath "$0")")
key=/etc/jacketgrid-ecom.key
[[ "$(stat -c %u:%a "$key")" == 0:600 && ! -L "$key" ]]
test -s /var/lib/jacketgrid/turn.sqlite
runner=(systemd-run --quiet --pipe --wait --collect -p DynamicUser=yes -p PrivateTmp=yes
  -p ProtectHome=yes -p ProtectSystem=strict -p NoNewPrivileges=yes -p UMask=0077
  -p StateDirectoryMode=0700 -p MemoryMax=384M -p Nice=10 -p RuntimeMaxSec=150)
"${runner[@]}" -p User=jacketgrid-sync -p StateDirectory=jacketgrid-sync -p LoadCredential=key:"$key" \
  /usr/bin/node "$dest/ecom-worker.mjs" refresh |
"${runner[@]}" -p User=jacketgrid -p StateDirectory=jacketgrid -p PrivateNetwork=yes \
  /usr/bin/node "$dest/ecom-local.mjs" apply
