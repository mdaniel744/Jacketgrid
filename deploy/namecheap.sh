#!/usr/bin/env bash
# From a clean, verified Git checkout on the Namecheap host, run:
# bash deploy/namecheap.sh release    (or verify, photos, https)
set -Eeuo pipefail
cd "$(dirname "$0")/.."
[[ $EUID == 0 ]]
exec 9>/run/jacketgrid-deploy.lock
flock -n 9 || { echo "Another deployment is running."; exit 1; }
site=jacketgrid.com
base=/opt/jacketgrid
cfg=/etc/nginx/conf.d/jacketgrid.conf
unit=/etc/systemd/system/jacketgrid.service
acme=/var/www/jacketgrid-acme
work=$(mktemp -d /run/jacketgrid.XXXXXXXX)
chmod 755 "$work"
trap 'rm -f "$work"/{source.tar,body,previous,old.service,challenge}; rmdir "$work"' EXIT
commit=$(git rev-parse HEAD)
git diff --quiet HEAD -- || { echo "Tracked changes in checkout."; exit 1; }

preflight() {
  nginx -t
  if [[ -e "$cfg" ]]; then
    grep -qx '# Managed by JacketGrid' "$cfg" || { echo "Unmanaged virtual host."; exit 1; }
  elif nginx -T 2>/dev/null | grep -E '^[[:space:]]*server_name.*jacketgrid\.com' >/dev/null; then
    echo 'Another site already uses this domain.'; exit 1
  fi
  for name in "$site" "www.$site"; do
    addr=$(getent ahostsv4 "$name." | awk '{print $1}' | sort -u)
    [[ -n "$addr" && "$addr" != *$'\n'* ]] && ip -4 -o addr show | awk '{split($4,a,"/");print a[1]}' | grep -Fx "$addr" >/dev/null || {
      echo "Check DNS for $name."; exit 1
    }
  done
}

ready() {
  curl -fs --max-time 15 -H "Host: $site" http://127.0.0.1:4535/ -o "$work/body" &&
    grep -q 'JacketGrid' "$work/body" &&
    grep -q 'rel="canonical" href="https://jacketgrid.com' "$work/body" &&
    ! grep -qE 'jacketgrid\.example|100 Example Avenue' "$work/body"
}

build() {
  /usr/bin/node -e 'if (+process.versions.node.split(".")[0] < 24) process.exit(1)'
  if [[ -e "$unit" ]]; then
    grep -qx 'Description=JacketGrid storefront' "$unit" || exit 1
    cp "$unit" "$work/old.service"
  elif [[ -e "$base/current" || -e /var/lib/jacketgrid || -e /etc/jacketgrid.env ]] || systemctl is-active --quiet jacketgrid; then
    echo 'Unexpected existing deployment.'; exit 1
  fi
  if ! systemctl is-active --quiet jacketgrid && ss -H -ltn 'sport = :4535' | grep -q .; then
    echo 'Port in use.'; exit 1
  fi
  release="$commit-$(date +%s)"
  dst="$base/releases/$release"
  git archive --format=tar HEAD > "$work/source.tar"
  chmod 644 "$work/source.tar"
  systemd-run --unit="jacketgrid-build-$$" --wait --pipe --collect \
    -p DynamicUser=yes -p PrivateTmp=yes -p ProtectHome=yes \
    -p CacheDirectory=jacketgrid-build -p MemoryMax=3100M -p Nice=10 \
    /bin/bash -s -- "$release" "$work/source.tar" < deploy/build.sh
  output="/var/cache/jacketgrid-build/$release"
  test -s "$output/.next-jacketgrid/BUILD_ID"
  install -d -m 755 "$base/releases"
  mkdir "$dst"
  tar -C "$output" --exclude='./.next-jacketgrid/cache' -cf - . | tar -C "$dst" --no-same-owner -xf -
  chmod -R a+rX "$dst"
  ln -s /var/cache/jacketgrid "$dst/.next-jacketgrid/cache"
  old=$(readlink "$base/current" || true)
  if [[ -s /var/lib/jacketgrid/turn.sqlite ]]; then
    install -d -m 700 "$base/backups"
    (umask 077; /usr/bin/node -e '
      const {DatabaseSync,backup} = require("node:sqlite");
      const db = new DatabaseSync("/var/lib/jacketgrid/turn.sqlite", {readOnly:true});
      backup(db, process.argv[1]).then(() => db.close());
    ' "$base/backups/$release.sqlite")
  fi
  install -m 644 deploy/jacketgrid.service "$unit"
  ln -s "$dst" "$base/new-$$"
  mv -Tf "$base/new-$$" "$base/current"
  systemctl daemon-reload
  if systemctl restart jacketgrid; then
    for i in {1..35}; do
      if ready; then
        systemctl enable jacketgrid
        echo "JacketGrid $commit ready on loopback."
        return
      fi
      sleep 1
    done
  fi
  echo 'Startup failed. Checking for previous version.'
  if [[ -n "$old" && -s "$work/old.service" ]]; then
    ln -sfnT "$old" "$base/current"
    cp "$work/old.service" "$unit"
    systemctl daemon-reload
    systemctl restart jacketgrid
  else
    systemctl stop jacketgrid
  fi
  exit 1
}

publish() {
  if [[ -f "$cfg" ]]; then cp "$cfg" "$work/previous"; fi
  install -m 644 "$1" "$cfg"
  if ! nginx -t || ! systemctl reload nginx; then
    if [[ -f "$work/previous" ]]; then cp "$work/previous" "$cfg"; else unlink "$cfg"; fi
    nginx -t && systemctl reload nginx
    exit 1
  fi
}

https() {
  ready || { echo 'Store failed its loopback check.'; exit 1; }
  install -d -m 755 "$acme/.well-known/acme-challenge"
  if [[ ! -e "$cfg" ]]; then
    cat > "$work/challenge" <<'NGINX'
# Managed by JacketGrid
server {
    listen 80;
    server_name jacketgrid.com www.jacketgrid.com;
    access_log off;
    location ^~ /.well-known/acme-challenge/ { root /var/www/jacketgrid-acme; }
    location / { return 503; }
}
NGINX
    publish "$work/challenge"
  fi
  certbot certonly --non-interactive --webroot --webroot-path "$acme" \
    --cert-name "$site" --keep-until-expiring -d "$site" -d "www.$site" \
    --deploy-hook 'nginx -t && systemctl reload nginx'
  publish deploy/jacketgrid.conf
}

photos() {
  if ! systemctl is-active --quiet jacketgrid-photos; then
    systemd-run --unit=jacketgrid-photos --collect --working-directory="$base/current" \
      -p DynamicUser=yes -p User=jacketgrid -p StateDirectory=jacketgrid -p StateDirectoryMode=0700 \
      -p UMask=0077 -p PrivateTmp=yes -p ProtectHome=yes -p Nice=10 -p MemoryMax=768M \
      --setenv=TURN_DATA=/var/lib/jacketgrid /usr/bin/node --import tsx scripts/cachePhotos.ts --all
  fi
}

verify() {
  ready
  for url in "http://$site" "http://www.$site" "https://www.$site"; do
    [[ "$(curl -sS --max-time 15 -o /dev/null -w '%{redirect_url}' "$url/shop?check=1")" == "https://$site/shop?check=1" ]]
  done
  for path in / /shop /products/ferrari-racing-leather-look-jacket-in-red /cart /checkout /contact /shipping /returns /hero.webp /robots.txt; do
    code=$(curl -fsS --max-time 25 -w '%{http_code}' "https://$site$path" -o "$work/body")
    [[ "$code" == 200 ]]
    if [[ "$path" == / ]]; then
      node - "$work/body" <<'NODE'
const html = require("node:fs").readFileSync(process.argv[2], "utf8");
const head = html.split(/<body\b/i, 1)[0].match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
const tag = '<meta name="google-site-verification" content="21UYVrInuwIMqZBtVzLdkcgTGWYsNRzLCvx4pgzAzcs"';
if (!head?.includes(tag) || html.split(tag).length !== 2) {
  throw Error("Expected a single Google verification tag in the initial homepage head");
}
console.log("Verified Google ownership tag in the public homepage head.");
NODE
    fi
    if [[ "$path" == /contact ]] && grep -qE 'jacketgrid\.example|100 Example Avenue|555-0148' "$work/body"; then
      echo "Sample contact details found."; exit 1
    fi
    echo "HTTPS $code $path"
  done
  /usr/bin/node deploy/check-indexing.mjs
  systemctl is-active jacketgrid nginx
  echo "Verified HTTPS and redirects for https://$site"
}

case "${1:-}" in
  update)
    # Existing HTTPS store. Keep the current virtual host and TLS certificate.
    test -s "$base/current/.next-jacketgrid/BUILD_ID"
    systemctl is-active --quiet jacketgrid
    preflight; build; verify
    /usr/bin/node - <<'NODE'
const {DatabaseSync}=require("node:sqlite");
const db=new DatabaseSync("/var/lib/jacketgrid/turn.sqlite",{readOnly:true});
console.log("JacketGrid administrators", db.prepare("SELECT COUNT(*) AS n FROM customers WHERE role='admin'").get().n);
db.close();
NODE
    ;;
  release) preflight; build; photos; https; verify ;;
  https) preflight; https; verify ;;
  verify) verify ;;
  photos) photos ;;
  *) echo 'Usage: bash deploy/namecheap.sh release|update|https|verify|photos'; exit 2 ;;
esac
