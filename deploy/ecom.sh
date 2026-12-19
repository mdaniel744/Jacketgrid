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
  plan|sync|verify) ;;
  *) echo 'Usage: bash deploy/ecom.sh plan|sync|verify'; exit 2 ;;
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
install -m 644 deploy/ecom-{catalog,worker,local,target}.mjs "$dest/"
runner=(systemd-run --quiet --pipe --wait --collect -p DynamicUser=yes -p PrivateTmp=yes
  -p ProtectHome=yes -p ProtectSystem=strict -p NoNewPrivileges=yes -p UMask=0077
  -p StateDirectoryMode=0700 -p MemoryMax=768M -p Nice=8)
"${runner[@]}" -p User=jacketgrid -p StateDirectory=jacketgrid -p PrivateNetwork=yes \
  /usr/bin/node "$dest/ecom-local.mjs" |
"${runner[@]}" -p User=jacketgrid-sync -p StateDirectory=jacketgrid-sync -p LoadCredential=key:"$key" \
  /usr/bin/node "$dest/ecom-worker.mjs" "$1"
